/* Problem reports. When something goes wrong in a player's game (an error, a promise that failed, an
   aquarium that tripped or froze), a short report is kept on the device and sent to the cloud
   (Firestore, reports/{id}; firestore.rules lets anyone add one of the right shape and only the
   game's owner read them), so it can be found and fixed. A report says what went wrong and where (the
   message and the top of the stack), which copy of the game it was (when the site was published), what
   kind of device and browser, and a few words of what the game was doing (its phase, the water, the
   level, the aquarium's state); never the player's name, account or save. An install id (random, kept
   on the device) groups reports from one device.
   - Each kind of problem is reported once a session (repeats are counted), and no more than MAX a
     session; noise from the browser itself (extensions, a ResizeObserver loop) is left out.
   - Players can turn sending off in the Settings, and copy the log from there to send by hand.
   - The game's owner opens the game with #reports in the address, signs in, and sees the latest
     reports grouped by problem, with a button to copy them all as text.
   Loaded first, so it hears of problems while the game starts. */
const Report = (() => {
  const LOG_KEY = 'tidesong.errors.v1', DEV_KEY = 'tidesong.dev.v1', OFF_KEY = 'tidesong.reports.off', MAX = 8;
  const ver = (() => { const d = new Date(document.lastModified); return isNaN(d) ? 'unknown' : d.toISOString().slice(0, 16).replace('T', ' '); })();
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  let dev = store.get(DEV_KEY, null);
  if (!dev) { dev = Math.random().toString(36).slice(2, 10); store.set(DEV_KEY, dev); }
  let ctxFn = null, sent = 0;
  const seen = new Map();
  const clip = (s, n) => (s == null ? '' : String(s)).slice(0, n);
  // the stack, from this game's own files only where it can (shorter, and no extension noise)
  function stackOf(err) {
    const s = err && err.stack ? String(err.stack) : '';
    return s.split('\n').map(l => l.trim().replace(/https?:\/\/[^\s)]*\/(js\/[\w.-]+\.js)/g, '$1').replace(/\?[^:\s)]*/g, '')).slice(0, 14).join('\n');
  }
  const msgOf = err => clip(err && err.message ? err.message : typeof err === 'string' ? err : (() => { try { return JSON.stringify(err); } catch (e) { return String(err); } })(), 400);
  // the browser's own noise, and errors from other people's scripts (extensions), are not ours to fix
  const noise = (msg, src) => /ResizeObserver loop|^Script error\.?$|Non-Error promise rejection captured/i.test(msg) || (src && !/\/js\/[\w.-]+\.js/.test(src) && !src.includes(location.host));
  function context() {
    let c = {};
    try { if (ctxFn) c = ctxFn() || {}; } catch (e) { c = { ctxError: msgOf(e) }; }
    c.screen = `${innerWidth}x${innerHeight}@${(window.devicePixelRatio || 1).toFixed(2)}`;
    c.online = navigator.onLine;
    c.app = window.matchMedia && matchMedia('(display-mode: standalone)').matches ? 'installed' : 'browser';
    c.up = Math.round(performance.now() / 1000);
    return c;
  }
  /* A problem: kind ('error', 'rejection', 'tank', 'freeze'), where (a word), the error (or message),
     and anything that helps (extra). */
  function record(kind, where, err, extra) {
    const msg = msgOf(err), stack = stackOf(err);
    if (!msg || noise(msg, extra && extra.src)) return;
    const sig = `${kind}|${msg.slice(0, 120)}|${(stack.split('\n')[1] || '').slice(0, 120)}`;
    const prev = seen.get(sig);
    if (prev) { prev.n++; updateLocal(prev); return; }
    const rec = { sig, kind, where: clip(where, 60), msg, stack: clip(stack, 3000), n: 1, at: Date.now(), ver, dev, ua: clip(navigator.userAgent, 300), ctx: '', sent: false };
    try { rec.ctx = clip(JSON.stringify(Object.assign(context(), extra || {})), 2000); } catch (e) { rec.ctx = '{}'; }
    seen.set(sig, rec);
    addLocal(rec);
    if (typeof console !== 'undefined') console.warn(`[report] ${kind} in ${where}: ${msg}`);
    send(rec);
  }
  // kept on the device: the latest 30, newest first (for Copy in the Settings, and to send later)
  function addLocal(rec) {
    const log = store.get(LOG_KEY, []);
    log.unshift({ ...rec });
    store.set(LOG_KEY, log.slice(0, 30));
  }
  function updateLocal(rec) {
    const log = store.get(LOG_KEY, []), r = log.find(x => x.sig === rec.sig && x.at === rec.at);
    if (r) { r.n = rec.n; store.set(LOG_KEY, log); }
  }
  const off = () => !!store.get(OFF_KEY, false);
  function send(rec) {
    if (off() || sent >= MAX || typeof Sync === 'undefined' || !Sync.enabled || !Sync.report) return;
    sent++;
    // (a moment later, so a burst of the same problem arrives with its count)
    setTimeout(() => {
      const doc = { v: 1, kind: rec.kind, where: rec.where, msg: rec.msg, stack: rec.stack, n: Math.min(1000, rec.n), ver: rec.ver, dev: rec.dev, ua: rec.ua, ctx: rec.ctx };
      Sync.report(doc).then(() => {
        rec.sent = true;
        const log = store.get(LOG_KEY, []), r = log.find(x => x.sig === rec.sig && x.at === rec.at);
        if (r) { r.sent = true; r.n = rec.n; store.set(LOG_KEY, log); }
      }).catch(() => { /* offline, or the cloud said no: it stays in the log, to send next time */ });
    }, 2500);
  }
  // reports kept from before (the game was offline, or closed too soon) go now, a little after it opens
  function sendKept() {
    if (off()) return;
    const log = store.get(LOG_KEY, []).filter(r => !r.sent && Date.now() - r.at < 7 * 864e5).slice(0, 3);
    for (const r of log) { seen.set(r.sig, r); send(r); }
  }
  window.addEventListener('error', e => record('error', 'window', e.error || e.message, { src: e.filename || '', line: e.lineno, col: e.colno }));
  window.addEventListener('unhandledrejection', e => record('rejection', 'promise', e.reason));
  // one of the game's own scripts that didn't arrive (the listener above never hears of these): which file,
  // and what the site says when it's asked again (a status means the site answered; none, that it couldn't
  // be reached, or something on the device stopped it)
  window.addEventListener('error', e => {
    const el = e.target;
    if (!el || el === window || el.tagName !== 'SCRIPT' || !el.src || !/\/js\/[\w.-]+\.js/.test(el.src)) return;
    const file = el.src.replace(/^.*\/(js\/[\w.-]+\.js).*$/, '$1');
    fetch(el.src, { method: 'HEAD', cache: 'no-store' }).then(r => `answered ${r.status}`, () => 'could not be reached')
      .then(why => record('load', 'script', new Error(`${file} did not load (asked again, the site ${why})`), { src: el.src, online: navigator.onLine }));
  }, true);
  window.addEventListener('load', () => setTimeout(sendKept, 6000));

  // the log, as text to copy (for a player to send by hand, or for the owner's viewer)
  function text(list = store.get(LOG_KEY, [])) {
    if (!list.length) return 'No problems recorded on this device.';
    return list.map(r => `[${new Date(r.at).toISOString().slice(0, 19).replace('T', ' ')}] ${r.kind} in ${r.where} ×${r.n} (game ${r.ver}, device ${r.dev})\n${r.msg}\n${r.stack}\ncontext: ${r.ctx}\nbrowser: ${r.ua}`).join('\n\n----\n\n');
  }

  /* ---------- the owner's view: #reports ---------- */
  async function viewer() {
    const el = document.createElement('div');
    el.className = 'rep-view';
    el.innerHTML = '<div class="rep-box"><div class="rep-head"><h2>Problem reports</h2><button type="button" class="close-btn" data-rep="close" aria-label="Close">×</button></div><div class="rep-body">Loading…</div></div>';
    document.body.appendChild(el);
    const body = el.querySelector('.rep-body');
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-rep]');
      if (!b) return;
      if (b.dataset.rep === 'close') { el.remove(); history.replaceState(null, '', location.pathname + location.search); }
      else if (b.dataset.rep === 'signin') Sync.signIn('google');
      else if (b.dataset.rep === 'reload') load();
      else if (b.dataset.rep === 'copy') { navigator.clipboard.writeText(el._text || '').then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Couldn\'t copy'; }); }
    });
    async function load() {
      if (typeof Sync === 'undefined' || !Sync.enabled) { body.textContent = 'The cloud isn\'t set up in this copy of the game.'; return; }
      if (!Sync.uid) {
        body.innerHTML = '<p>Sign in as the game\'s owner to read the reports.</p><button type="button" class="primary-btn" data-rep="signin">Sign in with Google</button> <button type="button" class="secondary-btn" data-rep="reload">I\'ve signed in</button>';
        Sync.warm();
        return;
      }
      body.textContent = 'Loading…';
      let list;
      try { const R = await Sync.reports(); list = await R.list(300); }
      catch (e) {
        body.innerHTML = `<p>The cloud said no (${clip(e && (e.code || e.message), 80)}). To read reports, add a document <b>admins/${Sync.uid}</b> in Firestore (it can be empty), and publish the latest firestore.rules.</p><button type="button" class="secondary-btn" data-rep="reload">Try again</button>`;
        return;
      }
      // grouped by problem, most frequent first
      const groups = new Map();
      for (const r of list) {
        const k = `${r.kind}|${r.msg}|${(String(r.stack).split('\n')[1] || '')}`;
        const g = groups.get(k) || { ...r, count: 0, devs: new Set(), vers: new Set(), last: 0, first: Infinity };
        g.count += r.n || 1; g.devs.add(r.dev); g.vers.add(r.ver); g.last = Math.max(g.last, r.at); g.first = Math.min(g.first, r.at);
        groups.set(k, g);
      }
      const gs = [...groups.values()].sort((a, b) => b.count - a.count);
      el._text = `${list.length} reports, ${gs.length} problems\n\n` + gs.map(g => `=== ${g.kind} in ${g.where}: ×${g.count} on ${g.devs.size} device(s), games ${[...g.vers].join(', ')}, ${new Date(g.first).toISOString().slice(0, 16)} → ${new Date(g.last).toISOString().slice(0, 16)}\n${g.msg}\n${g.stack}\ncontext (latest): ${g.ctx}\nbrowser: ${g.ua}`).join('\n\n');
      const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      body.innerHTML = `<p class="rep-sum">${list.length} reports · ${gs.length} problems <button type="button" class="primary-btn" data-rep="copy">Copy all as text</button> <button type="button" class="secondary-btn" data-rep="reload">Refresh</button></p>` +
        (gs.length ? gs.map(g => `<details class="rep-g"><summary><b>×${g.count}</b> ${esc(g.kind)} · ${esc(g.where)} · ${esc(g.msg.slice(0, 140))} <small>${g.devs.size} device(s) · last ${new Date(g.last).toLocaleString()}</small></summary><pre>${esc(g.stack)}\n\n${esc(g.ctx)}\n\n${esc(g.ua)}</pre></details>`).join('') : '<p>No reports. All quiet.</p>');
    }
    if (typeof Sync !== 'undefined' && Sync.onChange) Sync.onChange(() => { if (document.body.contains(el)) load(); });
    load();
  }
  if (/[#&]reports\b/.test(location.hash)) window.addEventListener('load', () => setTimeout(viewer, 600));

  return {
    error: (where, err, extra) => record('error', where, err, extra),
    tank: (err, extra) => record('tank', 'aquarium', err, extra),
    freeze: (where, err, extra) => record('freeze', where, err, extra),
    setContext: fn => { ctxFn = fn; },
    log: () => store.get(LOG_KEY, []),
    text,
    get off() { return off(); },
    set off(v) { store.set(OFF_KEY, !!v); },
    viewer,
    ver,
  };
})();

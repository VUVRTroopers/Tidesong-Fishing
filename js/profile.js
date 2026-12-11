/* Tidesong — an angler's card (#m-angler).
   Tap a friend in the Lodge's friends list, a visitor's picture in your visitors' book, or anyone's row on
   the leaderboards, and their card opens over the Lodge:

   - who they are: their avatar (an earned one says which badge it came with), name and level, their
     aquarium, how long you have been friends and when you last fed their fish;
   - for a friend (or anyone who left you a note): Visit, with their aquarium alive in a little window,
     and Send a gift, which takes you round with the giving panel already open; Add friend for someone
     not yet in your list, and Remove at the foot;
   - side by side: every figure the leaderboards keep, theirs beside yours, with who leads on each and
     how many each of you leads on, from their leaderboard entry (board/{uid});
   - their badges: how many of each grade, their grandest, and every one by scrapbook page, from their
     showcase (aquaria/{code}, which carries the ids of the badges earned). Badges you haven't found
     yourself are marked, and secrets you haven't found stay secret.

   A friend who keeps their figures off the leaderboards keeps them (and their badges) off their card too.
   What is read is kept for two minutes (js/social.js). */
'use strict';
const Profile = (() => {
  let api = null, who = null, token = 0, removeArmed = false, removeT = 0, winFish = [], winTank = null;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => api.fmt(n);
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICO = {
    tank: svg('<rect x="3" y="6.5" width="18" height="13" rx="2.4"/><path d="M3 11c3 2 6-2 9 0s6-2 9 0"/><circle cx="15.5" cy="15.5" r="1"/>'),
    trade: svg('<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>'),
    gift: svg('<rect x="4" y="10" width="16" height="10" rx="1.5"/><path d="M3 7.5h18V10H3zM12 7.5V20"/><path d="M12 7.5c-1.5-3.5-5.5-4-5.5-1.6 0 1.6 3 1.6 5.5 1.6zM12 7.5c1.5-3.5 5.5-4 5.5-1.6 0 1.6-3 1.6-5.5 1.6z"/>'),
    food: svg('<path d="M7 10h10l-1.4 8.2a2 2 0 0 1-2 1.8h-3.2a2 2 0 0 1-2-1.8z"/><path d="M9 7c.6-1.5 1.6-2.3 3-2.3s2.4.8 3 2.3"/><circle cx="12" cy="14" r=".8"/>'),
    heart: svg('<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    lead: svg('<path d="M4.5 17.5h15M5.2 15l-1.2-8 4.8 3.4L12 5l3.2 5.4L20 7l-1.2 8z"/>'),
  };
  const GRADE = g => Badges.GRADES[g];
  const isOpen = () => { const m = $('#m-angler'); return !!m && !m.hidden && !m.classList.contains('closing'); };
  const shortDate = ms => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  const ago = ms => {
    const m = Math.round((Date.now() - ms) / 60000);
    return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 120 ? 'an hour ago' : m < 48 * 60 ? `${Math.round(m / 60)} hours ago` : `${Math.round(m / 1440)} days ago`;
  };

  /* ================= Opening ================= */
  // o: { code } (a friend, or anyone with an aquarium), or { uid, entry } (a row on the leaderboards)
  function open(o, from) {
    if (!api || !o || (api.canUse && !api.canUse())) return;
    const f = o.code ? Social.friend(o.code) : o.uid ? Social.friends.find(x => x.uid === o.uid) || null : null;
    const code = o.code || (f && f.code) || null;
    who = { code, uid: o.uid || (f && f.uid) || null, name: (o.entry && o.entry.name) || (f && f.name) || o.name || 'An angler', entry: o.entry, shelf: null, loading: Sync.enabled && !!code, err: false, gone: false };
    removeArmed = false;
    winTank = null; winFish = [];
    render();
    const card = $('#m-angler .card');
    if (card) card.scrollTop = 0;
    api.openModal('#m-angler', from);
    if (who.loading) load(false);
    // (a row on the leaderboards: their aquarium, if it's open, found by their uid in the directory)
    else if (!code && who.uid && Sync.enabled && who.uid !== Sync.uid) {
      const w = who;
      Social.cardOf(who.uid).then(d => {
        if (w !== who || !d || !d.code) return;
        w.code = d.code; w.loading = true;
        if (isOpen()) render();
        load(false);
      }).catch(() => {});
    }
  }
  async function load(fresh) {
    const t = ++token, w = who;
    try {
      const d = await Social.anglerData(w.code, fresh);
      if (t !== token || w !== who) return;
      w.shelf = d.shelf; w.gone = !d.shelf;
      if (!w.uid && d.shelf && typeof d.shelf.uid === 'string' && d.shelf.uid) w.uid = d.shelf.uid;
      if (d.entry !== undefined) w.entry = d.entry; else if (w.entry === undefined) w.err = true;
      if (d.shelf && Board.nameOk(d.shelf.name)) w.name = d.shelf.name;
    } catch (e) {
      if (t !== token || w !== who) return;
      w.err = true;
    }
    w.loading = false;
    window_();
    if (isOpen()) render();
  }
  // their aquarium's window: the tank with the most fish in it, and up to eight of them
  function window_() {
    winTank = null; winFish = [];
    let snap = null;
    try { snap = who.shelf && JSON.parse(who.shelf.snap); } catch (e) { snap = null; }
    if (!snap || !Array.isArray(snap.net)) return;
    const tier = Math.max(0, Math.min(TANKS.length - 1, snap.tier | 0)), count = i => snap.net.filter(r => (r.t | 0) === i).length;
    let win = tier;
    for (let i = tier - 1; i >= 0; i--) if (count(i) > count(win)) win = i;
    winTank = TANKS[win].id;
    winFish = snap.net.filter(r => r && (r.t | 0) === win && SPECIES[r.i]).slice(0, 8).map((r, i) => ({ uid: `${who.code}:${i}`, id: r.i, cm: +r.cm || 0, kg: +r.kg || 0, v: r.v | 0 }));
  }
  function paint(t) {
    if (!isOpen() || $('#m-angler').classList.contains('behind')) return;
    const c = document.querySelector('#an-body .an-tank');
    if (c && winTank) Tank.preview(c, winTank, t, winFish);
  }

  /* ================= The card ================= */
  function render() {
    const el = $('#an-body');
    if (!el || !who) return;
    const f = who.code ? Social.friend(who.code) : null, E = who.entry || null, SH = who.shelf, stt = who.code ? Social.stateOf(who.code) : null;
    const level = E && E.xp > 0 ? api.levelOf(E.xp) : SH && SH.level > 0 ? SH.level | 0 : f && f.level ? f.level : 0;
    const avId = E ? Avatars.of(E, true) : Avatars.of({ av: (SH && SH.av) || (f && f.av), name: who.name });
    const A = Avatars.BY[avId];
    const fish = SH ? SH.fish | 0 : f ? f.fish | 0 : 0, tanks = SH ? Math.max(1, SH.tanks | 0) : f ? Math.max(1, f.tanks | 0) : 0;
    const fedAt = who.code ? Social.fedAt(who.code) : 0;
    const fact = (ico, html, cls = '') => `<li${cls ? ` class="${cls}"` : ''}>${ico}<span>${html}</span></li>`;
    const facts = [
      level ? `<li class="an-lv"><b>Level ${level}</b></li>` : '',
      (SH || f) && !who.gone ? fact(ICO.tank, fish ? `<b>${fmt(fish)}</b> fish in ${tanks} ${tanks === 1 ? 'tank' : 'tanks'}` : 'An aquarium waiting for its first fish') : '',
      f && !f.st ? fact(ICO.heart, `Friends since ${shortDate(f.at)}`, 'heart') : f ? fact(ICO.heart, 'Waiting for them to accept your friend request') : stt === 'asked' ? fact(ICO.heart, 'Wants to be your friend', 'heart') : who.code ? fact(ICO.heart, 'Not in your friends list yet') : '',
      f && !f.st && Social.liveOf(who.code) ? fact('<i class="ff-dot" aria-hidden="true"></i>', `<b>${esc(Social.doingWords(Social.liveOf(who.code)).replace(/^./, c => c.toUpperCase()))}</b> now`, 'live') : '',
      fedAt ? fact(ICO.food, `You fed their fish ${ago(fedAt)}`) : '',
      A && A.prem ? `<li class="an-wears g${A.g}">${Avatars.html(avId, 'av-xs')}<span>Wears <b>${esc(A.name)}</b>, ${A.ev ? A.short.charAt(0).toLowerCase() + A.short.slice(1) : `earned with a ${GRADE(A.g).name} badge`}</span></li>` : '',
    ].filter(Boolean).join('');
    $('#an-title').textContent = who.name;
    $('#an-kick').innerHTML = f && !f.st ? `${ICO.heart}Your friend` : 'Angler';
    const hero = `<div class="an-hero">
        <span class="an-pic">${Avatars.html(avId, 'av-xl')}</span>
        <ul class="an-facts">${facts || `<li>${who.loading ? 'Looking them up…' : 'An angler by the water'}</li>`}</ul>
      </div>`;
    // what you can do: visit (their aquarium alive in the window), give, add
    let acts = '';
    if (who.code && !who.gone) {
      acts = `<div class="an-acts">
        <button type="button" class="an-visit" data-an="visit"><span class="an-window" aria-hidden="true">${winTank ? '<canvas class="an-tank"></canvas>' : `<i class="an-window-skel${who.loading ? ' busy' : ''}"></i>`}<i class="fr-glint"></i></span>
          <span class="an-visit-text"><b>Visit their aquarium</b><small>${fish ? `Look round their ${fmt(fish)} fish, and feed them while you're there` : 'Look round, and feed their fish while you\'re there'}</small></span></button>
        <span class="an-side">
          <button type="button" class="secondary-btn an-btn" data-an="gift">${ICO.gift}<span>Send a gift</span></button>
          ${who.uid && Sync.uid && who.uid !== Sync.uid && typeof Market !== 'undefined' ? `<button type="button" class="secondary-btn an-btn" data-an="trade">${ICO.trade}<span>Offer a trade</span></button>` : ''}
          ${stt === 'friend' ? '' : stt === 'sent' ? `<span class="an-req">${ICO.heart}<span>Friend request sent</span></span>`
            : `<button type="button" class="primary-btn an-btn" data-an="add">${ICO.plus}<span>${stt === 'asked' ? 'Accept friend request' : 'Add friend'}</span></button>`}
        </span></div>`;
    } else if (who.gone) acts = `<p class="an-msg">${esc(who.name)}'s aquarium isn't open to visitors any more.</p>`;
    el.innerHTML = `${hero}${acts}${compareHTML(E)}${badgesHTML(E, SH)}${footHTML(f)}`;
  }

  /* ---------- side by side ---------- */
  function compareHTML(E) {
    const name = esc(who.name);
    let msg = '';
    if (!Sync.enabled) msg = 'Comparing figures needs the cloud, which isn\'t available here.';
    else if (who.loading && !E) return `<section class="an-sec"><h4>Side by side</h4><ul class="an-rows">${'<li class="an-skel"></li>'.repeat(4)}</ul></section>`;
    else if (who.err && !E) msg = `Couldn't reach the cloud just now. <button type="button" class="text-btn" data-an="retry">Try again</button>`;
    else if (!E) msg = `${name} keeps their figures off the leaderboards, so there's nothing to set beside yours.`;
    if (msg) return `<section class="an-sec"><h4>Side by side</h4><p class="an-msg">${msg}</p></section>`;
    const me = Board.mine(), V = Board.valueAt;
    let ahead = 0, behind = 0, html = '';
    for (const c of Board.CATS) {
      const list = Board.BOARDS.filter(d => d.cat === c.id);
      if (!list.length) continue;
      html += `<li class="an-cat">${esc(c.name)}</li>`;
      for (const d of list) {
        const a = +V(E, d.k) || 0, b = +V(me, d.k) || 0;
        const win = a > b ? 'them' : b > a ? 'you' : a > 0 ? 'tie' : 'none';
        if (win === 'them') behind++; else if (win === 'you') ahead++;
        const sp = (r, v) => (d.id && v > 0 && SPECIES[r[d.id]] ? `<small>${esc(SPECIES[r[d.id]].name)}</small>` : '');
        const p = a + b > 0 ? a / (a + b) : 0.5;
        html += `<li class="an-row ${win}"><span class="an-lab"><span class="an-ico">${d.ico === 'pearl' ? '<i class="pearl" aria-hidden="true"></i>' : Board.ICO[d.ico] || ''}</span><span>${esc(d.name)}</span></span>
          <span class="an-v an-them"><span class="an-n">${a > 0 ? Board.fmt(d, a) : '—'}</span>${sp(E, a)}</span><span class="an-v an-you"><span class="an-n">${b > 0 ? Board.fmt(d, b) : '—'}</span>${sp(me, b)}</span>
          ${a + b > 0 ? `<i class="an-bar" style="--p:${p.toFixed(3)}" aria-hidden="true"></i>` : ''}</li>`;
      }
    }
    const av = Avatars.html(Avatars.of(E, true), 'av-row'), mine = Avatars.html(Avatars.mine(), 'av-row');
    const sum = ahead === behind ? (ahead ? `Level pegging: you each lead on ${ahead}` : 'Neck and neck') : ahead > behind ? `You lead on ${ahead} of ${ahead + behind}` : `${name} leads on ${behind} of ${ahead + behind}`;
    return `<section class="an-sec an-compare"><h4>Side by side <small>${sum}</small></h4>
      <div class="an-vs" aria-hidden="true"><span></span><span class="an-vs-who them">${av}<b>${name}</b></span><span class="an-vs-who you">${mine}<b>You</b></span></div>
      <ul class="an-rows">${html}</ul></section>`;
  }

  /* ---------- their badges ---------- */
  function badgesHTML(E, SH) {
    const name = esc(who.name);
    // (someone on the boards who isn't a friend: no showcase to read their badges from)
    if (!who.code) return Sync.enabled ? `<section class="an-sec"><h4>Badges</h4><p class="an-msg">${name} hasn't opened their aquarium to visitors, so their badges and aquarium stay private, and they can't be added as a friend just yet.</p></section>` : '';
    if (!Sync.enabled || (who.loading && !SH)) return who.loading ? `<section class="an-sec"><h4>Badges</h4><div class="an-skel-row"></div></section>` : '';
    const ids = SH && typeof SH.ach === 'string' ? [...new Set(SH.ach.split(','))].filter(id => Badges.get(id)) : null;
    if (!ids) {
      const msg = !SH ? '' : E === null ? `${name} keeps their badges to themselves.`
        : `${E && E.badges ? `${name} has earned ${fmt(E.badges)} ${E.badges === 1 ? 'badge' : 'badges'}. ` : ''}Their scrapbook will show here once they next play.`;
      return msg ? `<section class="an-sec"><h4>Badges</h4><p class="an-msg">${msg}</p></section>` : '';
    }
    const list = ids.map(id => Badges.get(id)), total = Badges.list.length;
    const byG = [0, 0, 0, 0, 0, 0];
    for (const b of list) byG[b.g]++;
    const shared = list.filter(b => Badges.has(b.id)).length, newTo = list.length - shared;
    const chips = [5, 4, 3, 2, 1].filter(g => byG[g]).map(g => `<span class="an-chip g${g}"><i style="--gc:${GRADE(g).color}"></i>${GRADE(g).name}<b>${byG[g]}</b></span>`).join('');
    const ord = (x, y) => y.g - x.g || Badges.list.indexOf(x) - Badges.list.indexOf(y);
    let grand = list.filter(b => b.g >= 4).sort(ord);
    if (!grand.length) grand = list.filter(b => b.g === 3).sort(ord);
    grand = grand.slice(0, 10);
    const grandHTML = grand.length ? `<div class="an-grand">${grand.map(b => medalBtn(b, 'big')).join('')}</div>` : '';
    let pages = '';
    for (const P of Badges.PAGES) {
      const mine = list.filter(b => b.p === P.id).sort(ord);
      const n = Badges.list.filter(b => b.p === P.id && (Badges.visible(b.id) || ids.includes(b.id))).length;
      if (!n) continue;
      pages += `<div class="an-page" style="--pc:${P.color}"><div class="an-page-head"><b>${esc(P.name)}</b><small>${mine.length} of ${n}</small><i class="an-page-bar" style="--p:${(mine.length / n).toFixed(3)}"></i></div>
        ${mine.length ? `<div class="an-strip">${mine.map(b => medalBtn(b)).join('')}</div>` : ''}</div>`;
    }
    return `<section class="an-sec an-badges"><h4>Badges <small>${fmt(list.length)} of ${fmt(total)}</small></h4>
      <div class="an-chips">${chips || '<span class="an-msg">None yet</span>'}</div>
      ${list.length ? `<p class="an-shared">${shared ? `You both have ${shared}` : 'None of these are in your scrapbook yet'}${shared && newTo ? ` · <b>${newTo}</b> you haven't earned yet` : ''}</p>` : ''}
      ${grandHTML ? `<h5>Their grandest</h5>${grandHTML}` : ''}
      <h5>By scrapbook page <small>Tap a badge to see what it's for</small></h5>
      <div class="an-pages">${pages}</div></section>`;
  }
  // a medal; one you haven't found (a secret, or out of sight in your scrapbook) shows only its grade
  const hiddenFor = b => !Badges.has(b.id) && (b.secret || !Badges.visible(b.id));
  function medalBtn(b, big) {
    const has = Badges.has(b.id), hid = hiddenFor(b);
    const art = hid ? `<span class="an-secret" style="--gc:${GRADE(b.g).color}">?</span>` : Badges.medal(b);
    const label = hid ? `A secret ${GRADE(b.g).name} badge` : `${b.name}, ${GRADE(b.g).name}${has ? '' : ", one you haven't earned yet"}`;
    return `<button type="button" class="an-medal g${b.g}${big ? ' big' : ''}${has ? '' : ' new-to-you'}" data-an="badge" data-id="${b.id}" aria-label="${esc(label)}">${art}${big ? `<small>${hid ? 'A secret' : esc(b.name)}</small>` : ''}</button>`;
  }
  // a badge tapped: what it is, under its row
  function showBadge(btn) {
    const b = Badges.get(btn.dataset.id);
    if (!b) return;
    const host = btn.closest('.an-page, .an-grand');
    const was = document.querySelector('#an-body .an-pick');
    const same = was && was.dataset.id === b.id;
    if (was) was.remove();
    document.querySelectorAll('#an-body .an-medal.on').forEach(x => x.classList.remove('on'));
    if (same) return;
    btn.classList.add('on');
    const has = Badges.has(b.id), hid = hiddenFor(b);
    const el = document.createElement('div');
    el.className = `an-pick g${b.g}`;
    el.dataset.id = b.id;
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="an-pick-art">${hid ? `<span class="an-secret" style="--gc:${GRADE(b.g).color}">?</span>` : Badges.medal(b)}</span>
      <span class="an-pick-text"><small style="color:${GRADE(b.g).color}">${GRADE(b.g).name} badge</small><b>${hid ? 'A secret' : esc(b.name)}</b><span>${hid ? "Find it for yourself: it's one of the scrapbook's secrets." : esc(b.desc)}</span>
      <em class="${has ? 'yes' : ''}">${has ? 'You have it too' : "Not in your scrapbook yet"}</em></span>`;
    host.after(el);
    api.play('click');
  }

  function footHTML(f) {
    if (!f) return '';
    return `<div class="an-foot">
      <button type="button" class="text-btn an-remove${removeArmed ? ' armed' : ''}" data-an="remove">${f.st ? (removeArmed ? 'Tap again to cancel your request' : 'Cancel friend request') : removeArmed ? `Tap again to remove ${esc(who.name)}` : 'Remove from your friends'}</button></div>`;
  }

  /* ================= Taps ================= */
  function onClick(e) {
    const b = e.target.closest('[data-an]');
    if (!b || !who) return;
    const act = b.dataset.an;
    if (act === 'badge') { showBadge(b); return; }
    if (act === 'retry') { api.play('click'); who.err = false; who.loading = true; render(); load(true); return; }
    if (act === 'visit' || act === 'gift') {
      const code = who.code;
      api.play('click');
      api.closeModal('#m-angler');
      Social.visit(code, b, { gift: act === 'gift' });
      return;
    }
    if (act === 'trade') {
      api.play('click');
      const to = { to: who.uid, tn: who.name, code: who.code };
      api.closeModal('#m-angler');
      setTimeout(() => Social.market(b, { compose: to }), 260);
      return;
    }
    if (act === 'add') {
      api.play('mates');
      Social.befriend(who.code, who.name, who.shelf).then(() => { if (isOpen()) render(); Social.refresh(); });
      render(); Social.refresh();
      return;
    }
    if (act === 'remove') {
      if (!removeArmed) {
        removeArmed = true; api.play('click'); render();
        clearTimeout(removeT); removeT = setTimeout(() => { removeArmed = false; if (isOpen()) render(); }, 3200);
        return;
      }
      removeArmed = false;
      const req = Social.stateOf(who.code) === 'sent';
      Social.removeFriend(who.code);
      api.play('click');
      api.toast(req ? `Your friend request to ${who.name} is cancelled.` : `${who.name} is no longer in your friends list.`, '#ffcf9e', 3200);
      api.closeModal('#m-angler');
    }
  }

  function init(a) {
    api = a;
    $('#m-angler').addEventListener('click', onClick);
  }

  return { init, open, paint, isOpen };
})();

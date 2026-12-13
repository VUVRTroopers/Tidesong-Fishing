/* Tidesong as an app (a Progressive Web App): installed, it has its own icon on the home screen, the
   Start menu or the dock, opens full screen with no browser around it, and plays offline (sw.js keeps
   the game's files; manifest.webmanifest names it and gives its icons).

   How it is installed depends on the browser, so this works out the way for this one:
   - 'prompt': Chrome, Edge and the like on Android and computers offer to install it themselves; the
     game keeps that offer (beforeinstallprompt) and makes it when the player taps Install.
   - 'ios': Safari (and other browsers) on iPhone and iPad have no offer to make; the player adds it from
     the Share menu, so the game shows the steps.
   - 'inapp': a social app's own browser can't install anything: the game says to open it in the real
     browser first.
   - 'android-menu', 'desktop-menu', 'mac-safari': the browser can install it from its own menu (it
     hasn't offered, or never does): the game says where to look.
   - 'firefox': Firefox on a computer can't install web apps.
   - 'installed': this is the app.
   On iPhone and iPad the installed app keeps its own save, apart from Safari's, so the steps there
   ask a player who hasn't signed in to sign in first, in Safari and then in the app, so their progress
   comes along. (Elsewhere the app and the browser share one save.) */
const App = (() => {
  const $ = s => document.querySelector(s);
  const UA = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(UA);
  const mobile = iOS || android || /Mobi/i.test(UA);
  const firefox = /Firefox|FxiOS/i.test(UA);
  const macSafari = !iOS && /Macintosh/.test(UA) && /Safari/.test(UA) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(UA);
  const standalone = () => ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => window.matchMedia && matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
  let deferred = null, api = null, installedNow = false;
  const subs = [];
  const changed = () => subs.forEach(f => { try { f(); } catch (e) { /* a listener's own trouble */ } });

  // the offline copy of the game, and staying up to date (see sw.js)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* no offline copy, the game still plays */ }); });
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; changed(); });
  /* The app marks that it is on this device, in the storage it shares with the browser it came from
     (Android, and computers): a friend's link that opens in the browser there offers to wait for the app
     instead (visit/index.html), and the app takes the visit up as it next comes up (js/game.js). */
  const mark = () => { try { localStorage.setItem('tidesong.app', String(Date.now())); } catch (e) { /* storage unavailable */ } };
  if (standalone()) mark();
  window.addEventListener('appinstalled', mark);
  window.addEventListener('appinstalled', () => {
    deferred = null; installedNow = true; changed();
    if (api) { api.toast('🎣 Tidesong is installed! Open it from your home screen, Start menu or dock any time.', '#9fe3b0', 6000); api.play('buy'); }
    if (isOpen()) render();
  });

  function way() {
    if (standalone()) return 'installed';
    if (installedNow) return 'installed';
    if (typeof Sync !== 'undefined' && Sync.inApp) return 'inapp';
    if (deferred) return 'prompt';
    if (iOS) return 'ios';
    if (android) return 'android-menu';
    if (macSafari) return 'mac-safari';
    if (firefox) return 'firefox';
    if (/Chrome|Chromium|Edg\//.test(UA)) return 'desktop-menu';
    return 'none';
  }
  // worth inviting a player to (somewhere the install is a tap or a few clear steps away)
  const invitable = () => ['prompt', 'ios'].includes(way());

  async function install(from) {
    if (deferred) {
      const ev = deferred;
      deferred = null;
      try {
        await ev.prompt();
        const r = await ev.userChoice;
        if (r && r.outcome === 'accepted') { installedNow = true; if (isOpen()) api.closeModal('#m-app'); }
        else if (api) api.toast('No problem: Install is in the Settings whenever you like.', '#e8c46c', 4200, { go: 'settings:app' });
      } catch (e) { open(from); }
      changed();
      return;
    }
    open(from);
  }

  /* ---------- the sheet: what an app is, and how to install it here ---------- */
  const ICO = {
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14.5V3.5M8 7.2 12 3.3l4 3.9"/><path d="M8.5 10H6.8A1.8 1.8 0 0 0 5 11.8v7.4A1.8 1.8 0 0 0 6.8 21h10.4a1.8 1.8 0 0 0 1.8-1.8v-7.4A1.8 1.8 0 0 0 17.2 10h-1.7"/></svg>',
    add: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    dots: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="18.5" r="1.4"/></svg>',
    screen: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 17v3.5"/><path d="M12 7.5v5.5M9.6 10.8 12 13.2l2.4-2.4"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><rect x="8.6" y="6" width="3" height="3" rx=".8"/><rect x="12.6" y="6" width="3" height="3" rx=".8"/><rect x="8.6" y="10" width="3" height="3" rx=".8"/></svg>',
    offline: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9.5a11 11 0 0 1 15 0M7.3 12.6a7 7 0 0 1 9.4 0M10 15.6a3 3 0 0 1 4 0"/><circle cx="12" cy="18.6" r=".9"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  };
  const step = (n, html) => `<li><span class="ap-n">${n}</span><span>${html}</span></li>`;
  const key = (ico, text) => `<b class="ap-key">${ico}${text}</b>`;
  function stepsHTML(w) {
    const signedOut = typeof Sync !== 'undefined' && Sync.enabled && !Sync.signedIn;
    switch (w) {
      case 'prompt': return `<div class="ap-acts"><button type="button" class="primary-btn ap-go" data-ap="install">${ICO.screen}<span>Install Tidesong</span></button></div>
        <p class="ap-fine">Your browser will ask you to confirm. ${mobile ? 'Tidesong then appears on your home screen and in your apps.' : 'Tidesong then opens in its own window, with a place in your Start menu or dock.'} Your progress is the same in the app and here.</p>`;
      case 'ios': return `${signedOut ? `<div class="ap-warn"><p><b>Sign in first, so your progress comes with you.</b> On iPhone and iPad the app keeps its own save, apart from Safari's. Sign in here, then once more in the app, and everything you've caught is there.</p>
          <div class="ap-acts">${Sync.button(Sync.providers.includes('google') ? 'google' : Sync.providers[0], 'Sign in with Google', 'data-ap="signin"')}</div></div>` : ''}
        <ol class="ap-steps">${step(1, `Tap ${key(ICO.share, 'Share')} ${/iPad/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'at the top of Safari' : 'in Safari\'s toolbar (at the bottom, or behind ··· on newer iPhones)'}.`)}
          ${step(2, `Scroll down and tap ${key(ICO.add, 'Add to Home Screen')}.`)}
          ${step(3, `Tap <b>Add</b>, then open Tidesong from your Home Screen.`)}</ol>`;
      case 'inapp': return `<p class="ap-note">This app's own browser can't install games. Open Tidesong in ${iOS ? 'Safari' : 'Chrome'} first (tap ${key(ICO.dots, '')} or the menu, then <b>Open in browser</b>), and install it from there.</p>
        <div class="ap-acts"><a class="secondary-btn" href="${typeof Sync !== 'undefined' ? Sync.outHref() : location.href}">Open in ${iOS ? 'Safari' : 'Chrome'}</a></div>`;
      case 'android-menu': return `<ol class="ap-steps">${step(1, `Open your browser's menu ${key(ICO.dots, '')} (top right, or at the bottom in some browsers).`)}
          ${step(2, `Tap <b>Install app</b> or <b>Add to Home screen</b>.`)}${step(3, 'Open Tidesong from your home screen.')}</ol>
        <p class="ap-fine">Don't see it? Chrome installs Tidesong best: open this page in Chrome and the Install button here will do it in a tap.</p>`;
      case 'desktop-menu': return `<ol class="ap-steps">${step(1, `Click the install icon ${key(ICO.screen, '')} at the right of the address bar.`)}
          ${step(2, `Or open the browser's menu ${key(ICO.dots, '')} and choose <b>Install Tidesong Fishing</b> (in Edge: <b>Apps › Install this site as an app</b>; in Chrome: <b>Cast, save and share › Install page as app</b>).`)}</ol>`;
      case 'mac-safari': return `<ol class="ap-steps">${step(1, 'In the menu bar, choose <b>File › Add to Dock</b>.')}${step(2, 'Tidesong opens in its own window, from the Dock or Launchpad.')}</ol>
        <p class="ap-fine">This needs Safari 17 (macOS Sonoma) or later.</p>`;
      case 'firefox': return `<p class="ap-note">Firefox on a computer can't install web apps. Open Tidesong in Chrome, Edge or Safari to install it; your progress comes along if you're signed in.</p>`;
      default: return `<p class="ap-note">This browser can't install Tidesong as an app. Chrome or Edge (on Android, Windows or a Mac) and Safari on iPhone and iPad can.</p>`;
    }
  }
  function render() {
    const el = $('#app-body');
    if (!el) return;
    const w = way();
    el.innerHTML = w === 'installed'
      ? `<div class="ap-hero"><img src="icons/icon-192.png" alt="" width="72" height="72"><div><h3>You're playing the app</h3><p>Tidesong is installed on this device. It opens from its own icon, full screen, and plays offline.</p></div></div>`
      : `<div class="ap-hero"><img src="icons/icon-192.png" alt="" width="72" height="72"><div><h3>Tidesong, as an app</h3><p>The same game, with a home of its own.</p></div></div>
        <ul class="ap-perks"><li>${ICO.home}<span><b>Its own icon</b>${mobile ? 'on your home screen' : 'in your Start menu, dock or taskbar'}</span></li>
          <li>${ICO.full}<span><b>Full screen</b>no browser bars in the way</span></li>
          <li>${ICO.offline}<span><b>Plays offline</b>out on the water, or on a train</span></li></ul>
        ${stepsHTML(w)}`;
  }
  const isOpen = () => !!$('#m-app') && !$('#m-app').hidden;
  function open(from) {
    if (!api) return;
    render();
    api.openModal('#m-app', from);
    api.play('open');
  }
  function onClick(e) {
    const b = e.target.closest('[data-ap]');
    if (!b) return;
    if (b.dataset.ap === 'install') install(b);
    else if (b.dataset.ap === 'signin') Sync.signIn(Sync.providers.includes('google') ? 'google' : Sync.providers[0]);
  }
  function init(a) {
    api = a;
    const body = $('#app-body');
    if (body) body.addEventListener('click', onClick);
    if (typeof Sync !== 'undefined' && Sync.onChange) Sync.onChange(() => { if (isOpen()) render(); });
  }

  return {
    init, open, install, way, invitable, onChange: f => subs.push(f),
    get standalone() { return standalone(); },
    get installable() { return !['installed', 'none'].includes(way()); },
    get ios() { return iOS; }, get mobile() { return mobile; },
  };
})();

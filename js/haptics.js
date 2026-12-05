/* Tidesong — touch feedback (haptics).
   Every vibration in the game comes through here, under one switch (Settings › Vibration: Off, Soft,
   Strong), and each is shaped to its moment:

     bite      a fish takes the bait: a sharp tug, then a smaller one
     snap      a perfect catch, the fish snatched out at the bite: a crisp double click
     kick      a hard kick from the fish on the line (at most every 0.35 s): a tick
     beat      the ring nearly empty, the fish about to slip away: a heartbeat, lub-dub
     heave     the fight won, the rod hauling back: a short pull
     burst     the fish breaking the surface: a thump, doubled and tripled for Epic and Legendary
     tada      the fish at the top of its swing: a tap for a common, rising to a flourish for Extreme
     splash    (reduced motion) the fish leaping out of the water
     escape    the fish gets away: a let-down
     sample    the switch itself, so you can feel the level you chose

   How it reaches the hand:
   - Android (Chrome, Samsung Internet, Edge…): the Vibration API. A motor can only be told how long to
     run, so Soft is shorter pulses (about half, none over 22 ms) and Strong the full ones.
   - iPhone: Safari has no Vibration API. Instead a hidden switch control is toggled (Safari 17.4 and
     later gives a switch a light tap as it flips, from iOS 18), once per tap of a pattern; Soft plays
     a single tap where Strong plays the whole pattern, and leaves out the fight's little kicks. Apple
     does not promise this keeps working, so it is tried quietly and never relied on.
   - Elsewhere (Firefox, desktops) there is nothing to feel, and the setting says so.

   Separately, holding a finger on the water to reel is a long press, and Chrome on Android buzzes the
   phone itself for a long press (as it would to open a menu), whatever the game's setting. The game
   stops that gesture on the water (see the touch handler in game.js), so the only vibrations are
   these. */
'use strict';
const Haptics = (() => {
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const canVibrate = typeof nav.vibrate === 'function';
  const touch = (nav.maxTouchPoints || 0) > 0 || (typeof window !== 'undefined' && 'ontouchstart' in window);
  const apple = /iP(hone|od|ad)/.test(nav.platform || '') || /iPhone|iPad|iPod/.test(nav.userAgent || '') || (/Mac/.test(nav.platform || '') && (nav.maxTouchPoints || 0) > 1);
  const hasSwitch = (() => { try { const i = document.createElement('input'); i.type = 'checkbox'; return 'switch' in i; } catch (e) { return false; } })();
  // how this device can be made to vibrate, if at all
  const way = touch && canVibrate ? 'motor' : touch && apple && hasSwitch ? 'switch' : null;

  // each moment: its Strong pattern for a motor (ms on, off, on…) and its taps for an iPhone (ms from
  // the first), how soon it may come again (s), and whether Soft on an iPhone leaves it out
  const FX = {
    bite: { v: [30, 45, 18], taps: [0, 75], gap: 0.4 },
    snap: { v: [14, 28, 34], taps: [0, 42], gap: 0 },
    kick: { v: [9], taps: [0], gap: 0.35, softTaps: false },
    beat: { v: [14, 110, 22], taps: [0, 125], gap: 0.6 },
    heave: { v: [14], taps: [0], gap: 0.2 },
    burst: { v: t => (t >= 3 ? [40, 40, 26, 40, 60] : t >= 2 ? [36, 45, 24] : [30]), taps: t => (t >= 3 ? [0, 80, 160] : t >= 2 ? [0, 90] : [0]), gap: 0.2 },
    tada: {
      v: t => [[10], [18], [22, 50, 30], [28, 45, 28, 45, 50], [32, 40, 32, 40, 32, 40, 70]][Math.max(0, Math.min(4, t | 0))],
      taps: t => [[0], [0], [0, 85], [0, 85, 170], [0, 85, 170, 255]][Math.max(0, Math.min(4, t | 0))], gap: 0.3,
    },
    splash: { v: [26], taps: [0], gap: 0.3 },
    escape: { v: [18, 80, 10], taps: [0], gap: 0.5 },
    sample: { v: [22, 60, 14], taps: [0, 80], gap: 0 },
  };
  let level = 'soft';
  const lastAt = {};
  let timers = [], el = null;

  // Soft on a motor: about half as long, and no pulse over 22 ms (pauses kept, so the rhythm is the same)
  // (never under 7 ms: shorter than that, some motors never spin up and nothing is felt)
  const soften = p => p.map((d, i) => (i % 2 ? d : Math.max(7, Math.min(22, Math.round(d * 0.55)))));

  /* the iPhone's way: a hidden switch, flipped by its label */
  function tap() {
    try {
      if (!el) {
        el = document.createElement('label');
        el.setAttribute('aria-hidden', 'true');
        el.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-10px;top:-10px;';
        const i = document.createElement('input');
        i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1;
        el.appendChild(i);
        // (its clicks are its own business: they never reach the game's listeners)
        el.addEventListener('click', e => e.stopPropagation());
        document.body.appendChild(el);
      }
      el.click();
    } catch (e) { /* not this time */ }
  }

  function stop() {
    for (const t of timers) clearTimeout(t);
    timers = [];
    if (way === 'motor') { try { nav.vibrate(0); } catch (e) { /* not allowed */ } }
  }

  function play(name, arg) {
    if (!way || level === 'off') return false;
    const fx = FX[name];
    if (!fx) return false;
    const now = performance.now() / 1000;
    if (fx.gap && lastAt[name] != null && now - lastAt[name] < fx.gap) return false;
    lastAt[name] = now;
    if (way === 'motor') {
      let p = typeof fx.v === 'function' ? fx.v(arg) : fx.v;
      if (level === 'soft') p = soften(p);
      try { return nav.vibrate(p) !== false; } catch (e) { return false; }
    }
    // iPhone: Soft is one tap (and none for the fight's little kicks); Strong is the whole pattern
    if (level === 'soft' && fx.softTaps === false) return false;
    let taps = typeof fx.taps === 'function' ? fx.taps(arg) : fx.taps;
    if (level === 'soft') taps = [0];
    for (const t of timers) clearTimeout(t);
    timers = [];
    for (const at of taps) { if (at === 0) tap(); else timers.push(setTimeout(tap, at)); }
    return true;
  }

  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  return {
    play, stop,
    // 'motor', 'switch' (an iPhone), or null (nothing to feel here)
    get way() { return way; },
    get supported() { return !!way; },
    get level() { return level; },
    set level(v) { level = v === 'off' || v === 'strong' ? v : 'soft'; if (level === 'off') stop(); },
    FX,
  };
})();

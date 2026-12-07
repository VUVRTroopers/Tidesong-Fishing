/* Tidesong — avatars: a little square picture beside an angler's name, wherever other anglers see it
   (the leaderboards, friends' lists, the visitors' book, a friend's aquarium, gifts and stickers).

   Twelve to choose from at the start, and more earned: sixteen of the Moon badges in the scrapbook, and six
   of the grandest Pearl badges, bring a premium avatar of their own, framed in moonlit silver or pearl
   (Sirensong Journal, Cosmic Collection and Against the Odds share theirs with Every Fish in the Sea, Every
   Last Lure and Dazzling Legacy, so have none of their own). They stay
   hidden until earned; then the helm, the Lodge and your own picture glow until you have been to see.

   save.angler.av is the one you wear; save.angler.avSeen the premium ones you have seen. An angler who has
   never chosen (or whose choice the cloud doesn't carry yet) wears one picked from their name, the same
   one for everybody who sees them. The cloud records carry the id (`av`); a premium one on a leaderboard
   entry whose figures couldn't have earned it is shown as the plain one instead. */
'use strict';
const Avatars = (() => {
  let seq = 0;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /* ================= Drawing kit =================
     Each picture is a 64-unit square with rounded corners, drawn as SVG. Every one gets its own ids
     (k) for its gradients, clip and shadow, so any number can share a page. */
  const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
  const rad = (id, stops, cx = 0.5, cy = 0.5, r = 0.5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
  // a soft shadow under the picture's subject
  const shadowDef = (k, dy = 1.6, sd = 1.3, a = 0.32) => `<filter id="${k}s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="${dy}" stdDeviation="${sd}" flood-color="#000" flood-opacity="${a}"/></filter>`;
  const glowDef = (k, c, sd = 2.4) => `<filter id="${k}g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}" result="b"/><feFlood flood-color="${c}"/><feComposite in2="b" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  // a fish side-on, facing right, 36 long: nose at (18, 1), tail fork at x -19
  const FISH = 'M18 1C10-8.2-6-8.6-12-2.6L-19-8.4Q-16.6 0-19 8.4L-12 2.6C-6 8.6 10 8.2 18 1Z';
  // a four-pointed glint
  const glint = (x, y, r, fill = '#fff', o = 1, cls = '') => `<path${cls ? ` class="${cls}"` : ''} d="M${x} ${y - r}Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z" fill="${fill}" opacity="${o}"/>`;
  const wavesPath = (y, amp, n, x0 = -4, x1 = 68) => {
    const w = (x1 - x0) / n;
    let d = `M${x0} ${y}`;
    for (let i = 0; i < n; i++) d += `q${w / 4} ${-amp} ${w / 2} 0t${w / 2} 0`;
    return d;
  };
  const water = (y, c, o = 1, amp = 2.2, n = 4) => `<path d="${wavesPath(y, amp, n)}V68H-4Z" fill="${c}" opacity="${o}"/>`;

  // the square: its colour, a light from the top left, the picture, a fine inner edge
  function tile(k, c1, c2, body, defs = '') {
    return `<svg class="av-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs>${lin(`${k}b`, [[0, c1], [1, c2]])}<clipPath id="${k}c"><rect width="64" height="64" rx="15"/></clipPath>${shadowDef(k)}${defs}</defs>
      <g clip-path="url(#${k}c)"><rect width="64" height="64" fill="url(#${k}b)"/><ellipse cx="14" cy="4" rx="40" ry="22" fill="#fff" opacity=".1"/>${body}</g>
      <rect x=".75" y=".75" width="62.5" height="62.5" rx="14.3" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.5"/></svg>`;
  }

  /* ================= The twelve to choose from ================= */
  const BASIC = [
    { id: 'bobber', name: 'Bobber', c: ['#2fa3a0', '#16696a'], art: k => `
      ${water(39, '#0d5352', 0.5, 1.6, 3)}
      <ellipse cx="32" cy="41.5" rx="25" ry="5.4" fill="none" stroke="#c4f5ef" stroke-opacity=".22" stroke-width="1.1"/>
      <ellipse cx="32" cy="41" rx="16.5" ry="3.5" fill="none" stroke="#c4f5ef" stroke-opacity=".5" stroke-width="1.3"/>
      <g filter="url(#${k}s)">
        <rect x="30.8" y="10.5" width="2.4" height="11" rx="1.2" fill="#3b2f2b"/><circle cx="32" cy="10.6" r="2" fill="#ffd35c"/>
        <path d="M20 31a12 12 0 0 1 24 0Z" fill="#e8473f"/><path d="M20 31a12 12 0 0 0 24 0Z" fill="#f6f1e7"/>
        <path d="M20.1 29.4h23.8v3.2H20.1z" fill="#2c2b33"/>
        <ellipse cx="26.4" cy="24.2" rx="3.6" ry="2.1" transform="rotate(-32 26.4 24.2)" fill="#fff" opacity=".6"/>
      </g>
      <path d="${wavesPath(39.4, 1.4, 3)}V68H-4Z" fill="#1b8a86" opacity=".42"/>` },
    { id: 'hook', name: 'Hook', c: ['#2b4c80', '#15284a'], defs: k => lin(`${k}m`, [[0, '#ffe593'], [0.55, '#e3a832'], [1, '#b8761b']], 1, 0), art: k => `
      <path d="M38 -2V11" stroke="#dce8f8" stroke-opacity=".55" stroke-width="1.2"/>
      <circle cx="45" cy="46" r="2.2" fill="none" stroke="#9fc4ef" stroke-opacity=".45" stroke-width="1"/><circle cx="49.5" cy="36" r="1.4" fill="none" stroke="#9fc4ef" stroke-opacity=".4" stroke-width=".9"/><circle cx="14" cy="22" r="1.6" fill="none" stroke="#9fc4ef" stroke-opacity=".3" stroke-width=".9"/>
      <g filter="url(#${k}s)">
        <circle cx="38" cy="14.4" r="3.3" fill="none" stroke="url(#${k}m)" stroke-width="2.6"/>
        <path d="M38 17.8V38.4a10 10 0 0 1-20 0V31" fill="none" stroke="url(#${k}m)" stroke-width="4.6" stroke-linecap="round"/>
        <path d="M15.7 31.2 18 24.6l2.3 6.6Z" fill="#e8b23c"/><path d="M19.9 29.6 23.6 34.4 19.8 33.2Z" fill="#c98a24"/>
        <path d="M36.9 20v17" stroke="#fff6cf" stroke-width="1" stroke-linecap="round" opacity=".75"/>
      </g>` },
    { id: 'trout', name: 'Trout', c: ['#86c98a', '#3f8a52'], defs: k => lin(`${k}f`, [[0, '#5f7a35'], [0.46, '#9bab52'], [0.62, '#f2e7c9'], [1, '#fff8e8']]), art: k => `
      ${water(47, '#2c6f45', 0.55, 1.8, 3)}
      <path d="M14 48c3-4 6-4 8 0M44 47c2-3.4 5-3.6 7 0" fill="none" stroke="#e6fff0" stroke-opacity=".6" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="18" cy="41" r="1.2" fill="#e6fff0" opacity=".7"/><circle cx="47" cy="40" r="1" fill="#e6fff0" opacity=".7"/><circle cx="22" cy="37" r=".8" fill="#e6fff0" opacity=".6"/>
      <g filter="url(#${k}s)" transform="translate(32 28) rotate(-22) scale(1.15)">
        <path d="M-1-7.6 3-12.4 7-7.2Z" fill="#5f7a35"/>
        <path d="${FISH}" fill="url(#${k}f)"/>
        <path d="M-11 .6C-4-1.4 8-1.2 15 .6" fill="none" stroke="#ec8f98" stroke-width="2.8" stroke-linecap="round" opacity=".85"/>
        <g fill="#3d4a23"><circle cx="-4" cy="-4.4" r=".9"/><circle cx="1" cy="-5.2" r=".9"/><circle cx="6" cy="-4.6" r=".8"/><circle cx="-8" cy="-2.6" r=".8"/><circle cx="3" cy="-2.4" r=".7"/></g>
        <circle cx="12.4" cy="-1.6" r="1.7" fill="#fff"/><circle cx="12.8" cy="-1.6" r=".95" fill="#1c1c1c"/>
        <path d="M2 4.6 5 8.2 7 4.4Z" fill="#c9b37a"/>
      </g>` },
    { id: 'heron', name: 'Heron', c: ['#f7ad62', '#d9583f'], art: k => `
      <circle cx="40" cy="27" r="13" fill="#ffe3b5" opacity=".9"/>
      <path d="M0 47H64V64H0Z" fill="#b8463a" opacity=".75"/>
      <path d="M30 51h20M34 55h12M37 58.5h6" stroke="#ffd6a3" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>
      <g fill="#2b2236"><path d="M6 47C8 38 8 30 7.4 22l1.2-.2C10 30 10 38 8.4 47ZM11 47c1-6 2.4-11 5-15l.9.6C14.6 36.6 13 41 12.6 47ZM3 47c-.4-5-1.4-9-3-12l.8-.6c2 3 3.2 7.4 3.4 12.6Z"/>
        <ellipse cx="8" cy="22" rx="1.6" ry="4" /></g>
      <g filter="url(#${k}s)" fill="#2b2236" stroke="#2b2236">
        <path d="M22.6 38.2C22.6 31 30.4 28.2 37.4 31.4c4 1.9 3.6 7.8-1.6 9.6-5 1.8-11.4 1.4-13.2-2.8Z" stroke="none"/>
        <path d="M23 38.4 15.4 43l8.6-1.8Z" stroke="none"/>
        <path d="M35.4 32.4C40.6 28.6 31.6 25.4 35 19.8" fill="none" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="35.8" cy="18.6" r="2.8" stroke="none"/>
        <path d="M37.4 17.6 47.4 20.4 37.6 20Z" stroke="none"/>
        <path d="M34.2 17.4 28.4 15.6" fill="none" stroke-width="1" stroke-linecap="round"/>
        <path d="M30.4 41.4V52.6M32.8 41.2l1.8 5-3.4.8" fill="none" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <path d="M25 53.4h11" stroke="#ffd6a3" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>` },
    { id: 'boat', name: 'Rowboat', c: ['#96d6f3', '#4ea2d6'], defs: k => lin(`${k}w`, [[0, '#2a7fb8'], [1, '#18557f']]), art: k => `
      <g fill="#fff" opacity=".92"><ellipse cx="16" cy="15" rx="7" ry="4.2"/><ellipse cx="22.6" cy="13" rx="6" ry="5"/><ellipse cx="27.6" cy="15.6" rx="5" ry="3.6"/></g>
      <path d="M38 34 52.6 11" stroke="#3a2a22" stroke-width="1.3" stroke-linecap="round"/><path d="M52.6 11Q56.6 26 55 44" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/>
      <g filter="url(#${k}s)">
        <path d="M21 33.6 6.6 44.6" stroke="#6b4226" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="6" cy="45.2" rx="3.8" ry="1.7" transform="rotate(-38 6 45.2)" fill="#6b4226"/>
        <path d="M10.6 34.4H53.4L47.6 45.2Q32 49.6 16.4 45.2Z" fill="#a8653c"/><path d="M10.6 34.4H53.4l-1 3H11.6Z" fill="#f0cc94"/><path d="M14 40.6H50" stroke="#7e4628" stroke-width="1.1" opacity=".7"/>
        <path d="M43 33.6 57.4 44.6" stroke="#6b4226" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <path d="${wavesPath(45, 2, 4)}V68H-4Z" fill="url(#${k}w)"/>
      <path d="M6 52q4-2 8 0M30 56q4-2 8 0M46 51q4-2 8 0" fill="none" stroke="#bfe6ff" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>` },
    { id: 'lighthouse', name: 'Lighthouse', c: ['#3a3780', '#1a1944'], defs: k => `<clipPath id="${k}t"><path d="M25.6 48.5 28.4 22h7.2l2.8 26.5Z"/></clipPath>${rad(`${k}l`, [[0, '#fff3c0', 0.9], [1, '#ffe08a', 0]])}`, art: k => `
      <g fill="#fff"><circle cx="9" cy="12" r=".9" opacity=".8"/><circle cx="52" cy="9" r="1.1" opacity=".9"/><circle cx="56" cy="30" r=".7" opacity=".6"/><circle cx="14" cy="32" r=".7" opacity=".55"/><circle cx="46" cy="21" r=".6" opacity=".6"/></g>
      <path d="M32 18.4-4 6V31Z" fill="#ffe9a3" opacity=".2"/><path d="M32 18.4 68 6V31Z" fill="#ffe9a3" opacity=".2"/>
      <circle cx="32" cy="18.4" r="9" fill="url(#${k}l)"/>
      <path d="M8 53Q18 45 28 46.8T50 46Q57 48 60 53V68H8Z" fill="#232246"/>
      <g filter="url(#${k}s)">
        <path d="M25.6 48.5 28.4 22h7.2l2.8 26.5Z" fill="#f4efe6"/>
        <g clip-path="url(#${k}t)" fill="#d23c40"><rect x="20" y="26.5" width="24" height="5"/><rect x="20" y="36.5" width="24" height="5"/></g>
        <rect x="28.2" y="14.6" width="7.6" height="6.4" rx="1" fill="#ffd65c"/><path d="M30.4 14.6v6.4M33.6 14.6v6.4" stroke="#c99a22" stroke-width=".7"/>
        <path d="M26.6 14.8 32 9.4l5.4 5.4Z" fill="#c8343c"/><rect x="26" y="20.8" width="12" height="2" rx=".6" fill="#2a2a3c"/>
      </g>
      <path d="${wavesPath(55, 1.6, 5)}V68H-4Z" fill="#14133a" opacity=".8"/>` },
    { id: 'koi', name: 'Koi', c: ['#2f6e60', '#173b33'], art: k => `
      <path d="M8 14q6-3 12 0M40 56q6-3 12 0M6 44q5-2.4 10 0" fill="none" stroke="#bfeee0" stroke-opacity=".22" stroke-width="1.2" stroke-linecap="round"/>
      <g transform="translate(47 47)"><circle r="13" fill="#4c9a55"/><path d="M0 0 9 -9.6A13 13 0 0 1 13 -2Z" fill="#2f6e60"/><path d="M0 0-8-9M0 0-11.6 3M0 0-2 12.4M0 0 9.6 8" stroke="#3a8044" stroke-width="1" stroke-linecap="round"/></g>
      <circle cx="26" cy="27" r="16" fill="none" stroke="#bfeee0" stroke-opacity=".16" stroke-width="1.1"/>
      <g filter="url(#${k}s)" transform="translate(26 28) rotate(-38)">
        <path d="M-5.6-4.6c-3.6-.4-5.6 1.4-6.2 3.4 2.4 0 4.6-.8 6.4-2.2ZM5.6-4.6c3.6-.4 5.6 1.4 6.2 3.4-2.4 0-4.6-.8-6.4-2.2Z" fill="#fbf6ee" opacity=".92"/>
        <path d="M-2.4 9c-4.6 3.8-4.4 8.6-.8 7.4L0 14.6l1.2 1.8c3.6 1.2 3.8-3.6-.8-7.4Z" fill="#fbe9dc"/>
        <path d="M0-15C6.4-12.8 7-1 2.6 9.6 1.4 11.6-1.4 11.6-2.6 9.6-7-1-6.4-12.8 0-15Z" fill="#fbf6ee"/>
        <path d="M0-15C4.2-13.6 5.4-9 4.6-6.2 2-8 -2-8-4.6-6.2-5.4-9-4.2-13.6 0-15Z" fill="#f2672a"/>
        <path d="M-4.6 0C-2.4-1.6 1.6-2.4 4.2-.2 4 3.6 2.6 6.6.6 7.4-1 6-3.4 3.8-4.6 0Z" fill="#f2672a"/>
        <circle cx="-2.2" cy="-11" r=".8" fill="#1c1c1c"/><circle cx="2.2" cy="-11" r=".8" fill="#1c1c1c"/>
      </g>` },
    { id: 'anchor', name: 'Anchor', c: ['#738396', '#3f4b59'], art: k => `
      <path d="M0 20q8-3 16 0t16 0 16 0 16 0M0 52q8-3 16 0t16 0 16 0 16 0" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="2"/>
      <g filter="url(#${k}s)" fill="#efe6d4">
        <circle cx="32" cy="13.4" r="4.3" fill="none" stroke="#efe6d4" stroke-width="3"/>
        <rect x="30.2" y="17.2" width="3.6" height="31" rx="1.6"/>
        <rect x="21.4" y="22" width="21.2" height="3.4" rx="1.7"/><circle cx="21.4" cy="23.7" r="2.4"/><circle cx="42.6" cy="23.7" r="2.4"/>
        <path d="M16.4 38.6C17.4 47 24 51.6 32 51.6S46.6 47 47.6 38.6" fill="none" stroke="#efe6d4" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M12.2 41.6 16.2 33.6 20.6 40.4Z"/><path d="M51.8 41.6 47.8 33.6 43.4 40.4Z"/>
      </g>
      <path d="M35.6 15.6C47 18 47.6 29.4 38.6 32.4 33.4 34.2 33.6 40.4 40.4 42.6 44 43.8 46.4 46.6 46 50.4" fill="none" stroke="#c98d48" stroke-width="2.2" stroke-linecap="round"/><path d="M35.6 15.6C47 18 47.6 29.4 38.6 32.4 33.4 34.2 33.6 40.4 40.4 42.6 44 43.8 46.4 46.6 46 50.4" fill="none" stroke="#f2cf96" stroke-width="2.2" stroke-dasharray="1.2 2" stroke-linecap="round" opacity=".55"/>` },
    { id: 'fly', name: 'Dry fly', c: ['#94478a', '#55204f'], defs: k => lin(`${k}h`, [[0, '#f2f5f8'], [1, '#8c97a3']]), art: k => `
      <circle cx="12" cy="50" r="1.4" fill="#f6c9ef" opacity=".35"/><circle cx="54" cy="14" r="1.1" fill="#f6c9ef" opacity=".35"/><circle cx="50" cy="54" r=".9" fill="#f6c9ef" opacity=".3"/>
      <g filter="url(#${k}s)">
        <path d="M19.6 37H38.4A7 7 0 1 1 38.4 51H33.4" fill="none" stroke="url(#${k}h)" stroke-width="2" stroke-linecap="round"/>
        <path d="M33.4 51 36 48.6" stroke="#cfd6dd" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M21 36.4 8.6 32.4M21 37 8 36.6M21 37.6 8.8 41" stroke="#e9b84a" stroke-width="1.1" stroke-linecap="round"/>
        <ellipse cx="27.4" cy="37" rx="6.6" ry="3.2" fill="#2f8a5a"/><rect x="25.4" y="33.8" width="3.4" height="6.4" fill="#d3363f"/>
        <path d="M33 34.6C30 26 31 19 35 14.4c1.6 6.4 1.2 13.4-2 20.2ZM34.4 35c.4-8.4 3.6-14 8.4-17-.4 6.6-3.2 12.6-8.4 17Z" fill="#fbf7ef"/>
        <g stroke="#a8692e" stroke-width="1.1" stroke-linecap="round"><path d="M35.6 37 35.6 28.6M35.6 37l-4 -7.2M35.6 37l4-7.2M35.6 37l-6.2-3.6M35.6 37l6.2-3.6M35.6 37l-7 .6M35.6 37l7 .6M35.6 37l-5.6 4.6M35.6 37l5.6 4.6"/></g>
        <circle cx="38.8" cy="37" r="1.6" fill="#2a1d17"/>
      </g>` },
    { id: 'reel', name: 'Reel', c: ['#cc4656', '#7c2134'], defs: k => lin(`${k}r`, [[0, '#f4f7fa'], [0.6, '#b9c3cd'], [1, '#7b8794']], 0.6, 1), art: k => `
      <path d="M22 26C14 18 8 10 4 -2" fill="none" stroke="#f6d34c" stroke-width="1.2" stroke-opacity=".85"/>
      <g filter="url(#${k}s)">
        <rect x="24" y="49" width="16" height="4" rx="2" fill="url(#${k}r)"/><rect x="29" y="44.6" width="6" height="6" fill="#8d98a4"/>
        <circle cx="32" cy="30" r="19" fill="url(#${k}r)"/><circle cx="32" cy="30" r="19" fill="none" stroke="#5b6672" stroke-width="1"/>
        <g fill="#5b6672" opacity=".8"><circle cx="32" cy="14.6" r="1.6"/><circle cx="45.4" cy="22.3" r="1.6"/><circle cx="45.4" cy="37.7" r="1.6"/><circle cx="32" cy="45.4" r="1.6"/><circle cx="18.6" cy="37.7" r="1.6"/><circle cx="18.6" cy="22.3" r="1.6"/></g>
        <circle cx="32" cy="30" r="12" fill="#2a2e35"/><circle cx="32" cy="30" r="10" fill="#f2c94c"/>
        <g fill="none" stroke="#c9a02f" stroke-width=".6"><circle cx="32" cy="30" r="8.2"/><circle cx="32" cy="30" r="6.4"/></g>
        <circle cx="32" cy="30" r="4.4" fill="url(#${k}r)"/>
        <path d="M32 30 43.4 18.6" stroke="#d6dde4" stroke-width="3" stroke-linecap="round"/><circle cx="44" cy="18" r="3.6" fill="#24272c"/><circle cx="42.9" cy="16.9" r="1" fill="#fff" opacity=".5"/>
        <ellipse cx="25" cy="20.4" rx="5" ry="2.2" transform="rotate(-40 25 20.4)" fill="#fff" opacity=".45"/>
      </g>` },
    { id: 'kingfisher', name: 'Kingfisher', c: ['#c9eee0', '#82cdb6'], art: k => `
      <path d="M8 52.4 58 45" stroke="#7a5232" stroke-width="3.4" stroke-linecap="round"/><path d="M45 47 51 40.6" stroke="#7a5232" stroke-width="2" stroke-linecap="round"/><ellipse cx="52.4" cy="39.8" rx="3" ry="1.6" transform="rotate(-40 52.4 39.8)" fill="#5a9a52"/>
      <g filter="url(#${k}s)">
        <path d="M40.6 42.4 47 53 42.6 53.4 37 44.6Z" fill="#1466a8"/>
        <path d="M27.6 29.4C31 22.6 42.4 23.6 43.6 32.4 44.6 40 39.6 46.2 33.2 46 27.6 45.8 25 37 27.6 29.4Z" fill="#f08a24"/>
        <path d="M30.2 26.4C35.4 22 44.4 24.4 44.4 32.6 44.4 37.6 42 42 38.6 44.4 39.4 38 36.4 31.4 30.2 26.4Z" fill="#1f86d9"/>
        <g fill="#9fdcff" opacity=".8"><circle cx="38" cy="30" r=".8"/><circle cx="40.6" cy="33.6" r=".8"/><circle cx="37.8" cy="35.4" r=".7"/></g>
        <circle cx="28.6" cy="24.6" r="7.2" fill="#1f86d9"/>
        <path d="M23.4 25.8C25 29.2 28.2 30.4 31.4 29.6 30.6 32.6 26.6 33 24.4 30.4Z" fill="#fff"/>
        <path d="M24.6 23.6C27 24.8 30 24.8 32.6 23.8 31.6 26.4 27.6 27.2 24.6 23.6Z" fill="#f08a24"/>
        <path d="M22.6 23.4 7.4 27.6 22.4 26.8Z" fill="#2b2b2b"/>
        <circle cx="27.8" cy="22.6" r="1.6" fill="#141414"/><circle cx="27.3" cy="22.1" r=".5" fill="#fff"/>
        <path d="M33 45.6 34.4 50M30.8 45.4 31.4 50" stroke="#e0542a" stroke-width="1.2" stroke-linecap="round"/>
      </g>` },
    { id: 'otter', name: 'Otter', c: ['#56aed1', '#2a6f96'], art: k => `
      <g filter="url(#${k}s)">
        <circle cx="17.8" cy="26.4" r="2.8" fill="#6b4a33"/><circle cx="46.2" cy="26.4" r="2.8" fill="#6b4a33"/><circle cx="18" cy="26.6" r="1.3" fill="#3f2a1c"/><circle cx="46" cy="26.6" r="1.3" fill="#3f2a1c"/>
        <path d="M15.2 34c0-8.4 7.4-13.6 16.8-13.6S48.8 25.6 48.8 34c0 2.6-.8 5-2.4 6.8L45 46H19l-1.4-5.2C16 39 15.2 36.6 15.2 34Z" fill="#7d5a40"/>
        <path d="M24 22.4c2.4-1.2 5.2-1.8 8-1.8s5.6.6 8 1.8" fill="none" stroke="#9a7457" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
        <path d="M18.4 35.4c1.8-3.8 7-6 13.6-6s11.8 2.2 13.6 6c-1.2 5.2-6.6 8.2-13.6 8.2s-12.4-3-13.6-8.2Z" fill="#ecd7bb"/>
        <path d="M28.4 31.8c0-1.8 7.2-1.8 7.2 0 0 1.7-2.2 3.2-3.6 3.2s-3.6-1.5-3.6-3.2Z" fill="#2a1d17"/><ellipse cx="30.6" cy="31.4" rx="1.1" ry=".5" fill="#fff" opacity=".45"/>
        <path d="M32 35v1.4M29.2 37.4c1.6 1.3 4 1.3 5.6 0" fill="none" stroke="#6b4a33" stroke-width=".9" stroke-linecap="round"/>
        <g fill="#b89a7c"><circle cx="25.6" cy="35.4" r=".45"/><circle cx="24.4" cy="37" r=".45"/><circle cx="26.4" cy="37.4" r=".45"/><circle cx="38.4" cy="35.4" r=".45"/><circle cx="39.6" cy="37" r=".45"/><circle cx="37.6" cy="37.4" r=".45"/></g>
        <path d="M23.6 35.8 12.4 33.6M23.4 37.6 12.8 38.6M40.4 35.8 51.6 33.6M40.6 37.6 51.2 38.6" stroke="#fbf3e6" stroke-width=".65" stroke-linecap="round" opacity=".85"/>
        <circle cx="25" cy="28" r="1.9" fill="#1c130e"/><circle cx="39" cy="28" r="1.9" fill="#1c130e"/><circle cx="24.4" cy="27.4" r=".65" fill="#fff"/><circle cx="38.4" cy="27.4" r=".65" fill="#fff"/>
      </g>
      <path d="${wavesPath(44, 1.8, 4)}V68H-4Z" fill="#1d5f86" opacity=".9"/>
      <path d="M20.4 45.2q4-1.8 7.2 0M36.4 45.2q3.2-1.8 7.2 0" fill="none" stroke="#6b4a33" stroke-width="3" stroke-linecap="round"/>
      <path d="M8 51q4-2 8 0M26 55q4-2 8 0M46 51q4-2 8 0" fill="none" stroke="#c4ecff" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>` },
  ];

  /* ================= Earned with badges =================
     Sixteen Moon badges, and six of the grandest Pearl ones. `badge` is the badge that brings it
     ('species-*' is the top step of that ladder, whatever its number); g its grade (5 Moon, 4 Pearl),
     which sets the frame. Ids used in a picture's own defs: never b, c, s or o (the frame's). */
  const GOLD = [[0, '#fff2b0'], [0.48, '#e9b23c'], [1, '#a8661a']];
  const PEARL = [[0, '#ffffff'], [0.55, '#f4edff'], [1, '#ad9ad9']];
  // twinkling stars: [x, y, r, opacity, colour]
  const tw = (pts, fill = '#fff') => pts.map(([x, y, r, o = 1, c]) => glint(x, y, r, c || fill, o, 'av-tw')).join('');
  // a quaver, and two beamed together (fill and stroke come from the group)
  const note = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="2.5" ry="1.8" transform="rotate(-22)" stroke="none"/><path d="M2.2-.5V-10.4Q6-8.6 5.2-4.6" fill="none" stroke-width="1.2" stroke-linecap="round"/></g>`;
  const beamed = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="2.5" ry="1.8" transform="rotate(-22)" stroke="none"/><ellipse cx="6.4" cy="-2" rx="2.5" ry="1.8" transform="rotate(-22 6.4 -2)" stroke="none"/><path d="M2.2-.5V-10M8.6-2.5V-12" fill="none" stroke-width="1.2"/><path d="M1.6-10.6 9.2-12.6V-10.4L1.6-8.4Z" stroke="none"/></g>`;
  // the moon at fraction q of full (0 new, 1 full), lit on the right (waxing) or the left
  function phase(cx, cy, r, q, right, lit = '#f6f0d6', dark = '#22336a') {
    if (q >= 1) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${lit}"/>`;
    const rx = (r * Math.abs(1 - 2 * q)).toFixed(2), cres = q < 0.5;
    const d = right ? `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${rx} ${r} 0 0 ${cres ? 0 : 1} ${cx} ${cy - r}Z`
      : `M${cx} ${cy - r}A${r} ${r} 0 0 0 ${cx} ${cy + r}A${rx} ${r} 0 0 ${cres ? 1 : 0} ${cx} ${cy - r}Z`;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${dark}"/><path d="${d}" fill="${lit}"/>`;
  }
  const deg = a => (a * Math.PI) / 180;
  const f2 = v => +v.toFixed(2);

  const PREMIUM = [
    /* ---------- Moon ---------- */
    { id: 'moonleap', name: 'Tidesong Legend', badge: 'catch-5000', g: 5, c: ['#28407f', '#0a1131'],
      defs: k => rad(`${k}h`, [[0, '#fff3c4', 0.55], [1, '#fff3c4', 0]]) + rad(`${k}m`, [[0, '#fffdf0'], [0.72, '#f5e9bd'], [1, '#d8c182']], 0.42, 0.38, 0.62) + lin(`${k}f`, [[0, '#c27a12'], [0.5, '#f4b935'], [1, '#fff0a6']], 1, 0),
      art: k => `
      <circle cx="38" cy="24" r="25" fill="url(#${k}h)"/>
      ${tw([[11, 12, 1.8], [19, 22, 1, 0.8], [54, 9, 1.2, 0.9], [9, 31, 0.9, 0.7], [57, 39, 1, 0.6]])}
      <circle cx="38" cy="24" r="14" fill="url(#${k}m)"/>
      <circle cx="33" cy="20" r="2.6" fill="#e0cb8c" opacity=".5"/><circle cx="43.4" cy="29" r="3.3" fill="#e0cb8c" opacity=".42"/><circle cx="44" cy="17.4" r="1.5" fill="#e0cb8c" opacity=".5"/><circle cx="35" cy="30.4" r="1.2" fill="#e0cb8c" opacity=".45"/>
      ${water(47, '#16306e', 1, 1.6, 4)}${water(51.4, '#0d1f4d', 1, 1.3, 3)}
      <path d="M32 50.4h12M34.6 54h7M36.4 57.4h3.4" stroke="#f7e6a8" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>
      <path d="M11.6 47.4c.8-3.6 2.8-6 5.2-7.2M15.8 47.6c.4-2.4 1.6-4.2 3.2-5.2" fill="none" stroke="#d7ecff" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>
      <circle cx="10.4" cy="40.6" r="1.1" fill="#d7ecff" opacity=".85"/><circle cx="14.6" cy="37.6" r=".8" fill="#d7ecff" opacity=".7"/><circle cx="21" cy="40" r=".7" fill="#d7ecff" opacity=".7"/>
      <g filter="url(#${k}s)" transform="translate(30 37) rotate(-36)">
        <path d="M-3-6.6 5-12.8 9-6Z" fill="#d98e16"/><path d="M0 6.4 6 11.2 7 6.2Z" fill="#d98e16"/>
        <path d="${FISH}" fill="url(#${k}f)"/>
        <path d="M7.4-4.6q-2.6 4.6 0 9.2" fill="none" stroke="#b06c0e" stroke-width=".9"/>
        <path d="M-6-3q2.6 3 0 6M-1-4q2.8 4 0 8" fill="none" stroke="#fff4c4" stroke-width=".8" opacity=".55"/>
        <circle cx="11.6" cy="-1.4" r="1.7" fill="#3b2306"/><circle cx="12.1" cy="-1.9" r=".55" fill="#fff"/>
      </g>` },

    { id: 'snap', name: 'The Snap', badge: 'perfect-500', g: 5, c: ['#46328f', '#140b33'],
      defs: k => rad(`${k}r`, [[0, '#fff2a6', 0.7], [0.5, '#ffd84a', 0.16], [1, '#ffd84a', 0]]) + lin(`${k}l`, [[0, '#ffffff'], [0.5, '#fff6b8'], [1, '#ffc93c']]) + lin(`${k}m`, [[0, '#ffe593'], [0.55, '#e3a832'], [1, '#b8761b']], 1, 0) + glowDef(k, '#ffe066', 1.8),
      art: k => `
      <circle cx="34" cy="32" r="28" fill="url(#${k}r)"/>
      <path d="M-4 15C2 9 10 9 13 13C16 6 27 6 30 12C34 7 44 8 45 14C51 12 58 14 60 19C64 19 68 21 68 23V-4H-4Z" fill="#2a1c62"/>
      <path d="M-4 9C4 4 12 5 15 8C19 2 28 2 32 7C36 3 45 4 47 9C53 7 62 9 68 13V-4H-4Z" fill="#3a2980"/>
      ${tw([[10, 52, 1.2, 0.7], [55, 50, 1, 0.6], [56, 30, 0.9, 0.7]])}
      <g filter="url(#${k}s)" transform="translate(-4 6)">
        <circle cx="38" cy="14.4" r="3.3" fill="none" stroke="url(#${k}m)" stroke-width="2.6"/>
        <path d="M38 17.8V38.4a10 10 0 0 1-20 0V31" fill="none" stroke="url(#${k}m)" stroke-width="4.6" stroke-linecap="round"/>
        <path d="M15.7 31.2 18 24.6l2.3 6.6Z" fill="#e8b23c"/><path d="M19.9 29.6 23.6 34.4 19.8 33.2Z" fill="#c98a24"/>
        <path d="M36.9 20v17" stroke="#fff6cf" stroke-width="1" stroke-linecap="round" opacity=".75"/>
      </g>
      <path d="M47.4 10 38.8 22.6h5.4L35.6 35.4l14.2-16h-5.8L51.2 10Z" fill="url(#${k}l)" filter="url(#${k}g)"/>
      <path d="M11 27.4 7.6 24M10 31.2H5.6M14 26.2 13.2 21.4" stroke="#fff0a0" stroke-width="1.2" stroke-linecap="round" opacity=".85"/>
      ${tw([[14, 30.6, 2.6, 1, '#fffbe0'], [36.4, 36.2, 2, 0.95, '#fffbe0']])}` },

    { id: 'shoal', name: 'Every Fish in the Sea', badge: 'species-*', g: 5, c: ['#1a97b6', '#0a2f5c'],
      defs: k => rad(`${k}r`, [[0, '#effcff', 0.95], [0.3, '#9be8ff', 0.4], [1, '#9be8ff', 0]]),
      art: k => {
        const ring = (n, R, s, cols, cw, off) => Array.from({ length: n }, (_, i) => {
          const a = off + (i * 360) / n, x = 32 + R * Math.cos(deg(a)), y = 33 + R * Math.sin(deg(a));
          return `<g transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(a + (cw ? 90 : -90))}) scale(${s})"><path d="${FISH}" fill="${cols[i % cols.length]}"/><path d="M-4-5.6q4 5.6 0 11.2" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6"/><circle cx="10.6" cy="-1.6" r="2.6" fill="#fff"/><circle cx="11.2" cy="-1.6" r="1.4" fill="#152033"/></g>`;
        }).join('');
        return `
      <path d="M14-4 4 68H12L22-4ZM34-4 30 68H36L40-4ZM52-4 56 68H62L58-4Z" fill="#fff" opacity=".06"/>
      <circle cx="32" cy="33" r="13" fill="url(#${k}r)"/>
      <circle cx="32" cy="33" r="2.6" fill="#fff" opacity=".9"/>
      <g filter="url(#${k}s)">${ring(9, 19.6, 0.33, ['#ff5f5f', '#ff9b3d', '#ffd23f', '#86dc5a', '#2fd3b5', '#46a9ff', '#7d6bff', '#d66bff', '#ff70b3'], true, -90)}
      ${ring(5, 10, 0.24, ['#fff3a8', '#a8f0ff', '#ffc2e2', '#c8ffb0', '#e0d0ff'], false, -54)}</g>
      <circle cx="52" cy="54" r="1.4" fill="none" stroke="#dff8ff" stroke-opacity=".5" stroke-width=".8"/><circle cx="12" cy="12" r="1.1" fill="none" stroke="#dff8ff" stroke-opacity=".45" stroke-width=".7"/>`;
      } },

    { id: 'baron', name: 'Fish Baron', badge: 'sold-2500', g: 5, c: ['#2b8167', '#0c3328'],
      defs: k => lin(`${k}f`, [[0, '#456f98'], [0.5, '#7fb0d6'], [1, '#d9eef9']]) + lin(`${k}m`, GOLD, 1, 1) + lin(`${k}h`, [[0, '#4a4a58'], [0.45, '#22222b'], [1, '#0f0f15']], 1, 0),
      art: k => `
      <path d="M8-4V68M16-4V68M24-4V68M32-4V68M40-4V68M48-4V68M56-4V68" stroke="#fff" stroke-opacity=".05" stroke-width=".7"/>
      <g filter="url(#${k}s)">
        <path d="M37.6 32.6 30 24.4 26 33.2Z" fill="#3c678f"/>
        <g transform="translate(33 41) scale(-1.15 1.25)"><path d="${FISH}" fill="url(#${k}f)"/><path d="M8.6-5.2q-2.8 5.2 0 10.4" fill="none" stroke="#3c678f" stroke-width=".8"/><path d="M-2 5 4 10.6 6 5.4Z" fill="#3c678f"/></g>
        <path d="M20.6 50.2l-4.2-2.8v5.6ZM20.6 50.2l4.2-2.8v5.6Z" fill="#c8323f"/><circle cx="20.6" cy="50.2" r="1.3" fill="#8f1f2a"/>
        <path d="M14.8 41.9C13 41 11 41.4 10.4 43c-.3.9.4 1.6 1.2 1.2M14.8 41.9c1.8-.9 3.8-.5 4.4 1.1.3.9-.4 1.6-1.2 1.2" fill="none" stroke="#3a2616" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="14.8" cy="42" rx="1.7" ry="1.05" fill="#3a2616"/>
        <circle cx="20.4" cy="38.8" r="3.7" fill="#e8f6ff" fill-opacity=".28" stroke="url(#${k}m)" stroke-width="1.2"/>
        <circle cx="20.4" cy="38.8" r="1.5" fill="#1c140c"/><circle cx="19.8" cy="38.2" r=".5" fill="#fff"/><path d="M18.4 36.4a3 3 0 0 1 3.4-.6" fill="none" stroke="#fff" stroke-width=".7" opacity=".8"/>
        <path d="M22.6 41.8C24.4 46 27.4 48.2 31 48.4" fill="none" stroke="#e9b23c" stroke-width=".8" stroke-dasharray="1.1 .7"/>
        <g transform="rotate(-14 23 30.4)">
          <path d="M16.8 30 17.8 16.6Q23 15 28.2 16.6L29.2 30Z" fill="url(#${k}h)"/>
          <path d="M17.2 26.4H28.8L29.1 29.8H16.9Z" fill="#c8323f"/>
          <ellipse cx="23" cy="30.4" rx="9.8" ry="2.1" fill="#1a1a22"/>
          <path d="M19.4 18.4 19 27" stroke="#fff" stroke-opacity=".22" stroke-width="1.2" stroke-linecap="round"/>
        </g>
      </g>
      <g filter="url(#${k}s)">
        ${[0, 1, 2, 3].map(i => `<ellipse cx="49" cy="${56 - i * 2.3}" rx="6.4" ry="2.1" fill="url(#${k}m)" stroke="#94591a" stroke-width=".5"/>`).join('')}
        <ellipse cx="38.6" cy="57.4" rx="5.6" ry="1.9" fill="url(#${k}m)" stroke="#94591a" stroke-width=".5"/>
      </g>
      ${tw([[54, 47.4, 1.8, 1, '#fffbe0'], [9, 12, 1.1, 0.7]])}` },

    { id: 'hoard', name: 'Moonpearl Millionaire', badge: 'earned-1000000', g: 5, c: ['#54327f', '#170b2e'],
      defs: k => rad(`${k}p`, PEARL, 0.35, 0.3, 0.75) + rad(`${k}r`, [[0, '#f4e7ff', 0.6], [1, '#f4e7ff', 0]]) + lin(`${k}m`, GOLD),
      art: k => {
        const rows = [[56, [8, 16, 24, 32, 40, 48, 56]], [49.4, [12, 20, 28, 36, 44, 52]], [42.8, [16, 24, 32, 40, 48]]];
        const pearls = rows.map(([y, xs]) => xs.map(x => `<circle cx="${x}" cy="${y}" r="4.2" fill="url(#${k}p)"/>`).join('')).join('');
        return `
      <ellipse cx="32" cy="38" rx="31" ry="26" fill="url(#${k}r)"/>
      ${tw([[9, 14, 1.4, 0.8], [55, 12, 1.6, 0.9], [52, 32, 1, 0.7], [11, 33, 1, 0.6]])}
      <g filter="url(#${k}s)">${pearls}</g>
      <g filter="url(#${k}s)">
        <path d="M19.6 39.4 17 23.8l8.2 6.6L32 19.2l6.8 11.2 8.2-6.6-2.6 15.6Z" fill="url(#${k}m)"/>
        <rect x="19" y="34.6" width="26" height="5.6" rx="1.2" fill="#cf9222"/>
        <circle cx="25" cy="37.4" r="1.5" fill="#e2384f"/><circle cx="32" cy="37.4" r="1.7" fill="#3fa1ff"/><circle cx="39" cy="37.4" r="1.5" fill="#3ed18a"/>
        <circle cx="17" cy="23.2" r="2" fill="url(#${k}p)"/><circle cx="32" cy="18.6" r="2.3" fill="url(#${k}p)"/><circle cx="47" cy="23.2" r="2" fill="url(#${k}p)"/>
        <path d="M22.4 32.6 21.4 27.4" stroke="#fff6c8" stroke-width="1" stroke-linecap="round" opacity=".7"/>
      </g>
      ${tw([[40, 43, 1.8, 0.95], [21, 50, 1.4, 0.85]])}`;
      } },

    { id: 'crest', name: 'Every Last Lure', badge: 'gear-*', g: 5, c: ['#26607f', '#0b2335'],
      defs: k => lin(`${k}m`, GOLD, 1, 1),
      art: k => `
      ${tw([[32, 11, 1.6, 0.8], [6, 44, 1, 0.6], [58, 40, 1, 0.6]])}
      <path d="M55 9V26.4M9 9V23.4" stroke="#e6eef6" stroke-opacity=".75" stroke-width=".7"/>
      <g filter="url(#${k}s)">
        <path d="M11 57 55 9M53 57 9 9" stroke="#3a2818" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M12 55.6 54.4 9.4M52 55.6 9.6 9.4" stroke="#8a6644" stroke-width=".7" stroke-linecap="round"/>
        <path d="M11 57 18.2 49.1M53 57 45.8 49.1" stroke="#c99a5b" stroke-width="4" stroke-linecap="round"/>
        <path d="M12.2 54.2 13.6 55.4M14.4 51.8 15.8 53M51.8 54.2 50.4 55.4M49.6 51.8 48.2 53" stroke="#8f6534" stroke-width=".7"/>
        <circle cx="22" cy="47.2" r="3" fill="url(#${k}m)" stroke="#8a5a14" stroke-width=".5"/><circle cx="42" cy="47.2" r="3" fill="url(#${k}m)" stroke="#8a5a14" stroke-width=".5"/>
        <circle cx="22" cy="47.2" r="1" fill="#8a5a14"/><circle cx="42" cy="47.2" r="1" fill="#8a5a14"/>
        <g transform="translate(55 31.4)"><ellipse rx="2.8" ry="5" fill="url(#${k}m)"/><ellipse cx="-.8" cy="-1.4" rx=".9" ry="2.4" fill="#fff" opacity=".6"/><circle cy="-5.4" r=".9" fill="#e2384f"/><path d="M0 5V8.4M0 8.4Q-2 8.4-2 6.6M0 8.4Q2 8.4 2 6.6" stroke="#d5dde6" stroke-width=".7" fill="none"/></g>
        <g transform="translate(9 29.4)"><path d="M-2.6-3.4C-2.6-6.6 2.6-6.6 2.6-3.4V3C2.6 5.8-2.6 5.8-2.6 3Z" fill="#f4f1ea"/><path d="M-2.6-3.4C-2.6-6.6 2.6-6.6 2.6-3.4V-1.6H-2.6Z" fill="#e2384f"/><path d="M-1.8-6.6-2.6-8.8H2.6L1.8-6.6Z" fill="#cfe9f4" opacity=".85"/><circle cx="1" cy="-3.2" r=".8" fill="#1c1c1c"/><path d="M-.4 0V3.2" stroke="#2e6b8f" stroke-width="2.2" opacity=".35"/><path d="M0 5.4V7.8M0 7.8Q-1.8 7.8-1.8 6.2M0 7.8Q1.8 7.8 1.8 6.2" stroke="#d5dde6" stroke-width=".7" fill="none"/></g>
        <circle cx="32" cy="34.2" r="7.6" fill="url(#${k}m)" stroke="#8a5a14" stroke-width=".6"/>
        <circle cx="32" cy="34.2" r="5.6" fill="#1d4b6a"/>
        <g transform="translate(32.4 34.4) scale(.24)"><path d="${FISH}" fill="url(#${k}m)"/></g>
        <path d="M21 51.4H43L41 54.6 43 57.8H21L23 54.6Z" fill="#c4323f"/><path d="M21 51.4H43" stroke="#ff8c8c" stroke-opacity=".5" stroke-width=".7"/>
      </g>` },

    { id: 'clam', name: 'Sea of Pearls', badge: 'found-250000', g: 5, c: ['#2c4ca3', '#0b1240'],
      defs: k => rad(`${k}p`, PEARL, 0.36, 0.32, 0.72) + rad(`${k}r`, [[0, '#fff8ff', 0.85], [0.3, '#e6d8ff', 0.3], [1, '#e6d8ff', 0]]) + lin(`${k}t`, [[0, '#ffe0ee'], [1, '#c387b6']]) + lin(`${k}u`, [[0, '#f6c2da'], [1, '#93578e']]) + lin(`${k}i`, [[0, '#fff2f8'], [1, '#e4b7d3']]),
      art: k => {
        const rays = Array.from({ length: 9 }, (_, i) => { const a = deg(-160 + i * 17.5), b = 0.05; return `<path d="M32 38L${f2(32 + 46 * Math.cos(a - b))} ${f2(38 + 46 * Math.sin(a - b))}L${f2(32 + 46 * Math.cos(a + b))} ${f2(38 + 46 * Math.sin(a + b))}Z"/>`; }).join('');
        const topR = Array.from({ length: 9 }, (_, i) => { const a = deg(-164 + i * 18.5); return `M32 37L${f2(32 + 21 * Math.cos(a))} ${f2(37 + 22.6 * Math.sin(a))}`; }).join('');
        const botR = [12, 17, 22, 27, 32, 37, 42, 47, 52].map(x => `M32 58L${x} ${f2(40 + 5 * Math.sin(deg(((x - 9) / 46) * 180)))}`).join('');
        return `
      <g fill="#fff" opacity=".07">${rays}</g>
      ${tw([[10, 12, 1.4, 0.7], [55, 10, 1.2, 0.8], [8, 30, 0.9, 0.6], [57, 30, 1, 0.6]])}
      <g filter="url(#${k}s)">
        <path d="M10 36C10 22 20 13.4 32 13.4S54 22 54 36C47 34.2 40 35.6 32 38C24 35.6 17 34.2 10 36Z" fill="url(#${k}t)"/>
        <path d="${topR}" stroke="#a66592" stroke-width=".8" opacity=".5"/>
        <path d="M10 36C17 34.2 24 35.6 32 38C40 35.6 47 34.2 54 36L55 39C48 43 40 45 32 45S16 43 9 39Z" fill="url(#${k}i)"/>
        <path d="M9 39C11 52 21 58.6 32 58.6S53 52 55 39C48 43 40 45 32 45S16 43 9 39Z" fill="url(#${k}u)"/>
        <path d="${botR}" stroke="#6e3a6c" stroke-width=".8" opacity=".4"/>
      </g>
      <circle cx="32" cy="39.4" r="13" fill="url(#${k}r)"/>
      <circle cx="32" cy="40" r="5.8" fill="url(#${k}p)" filter="url(#${k}s)"/>
      ${tw([[29.6, 37.6, 2.2, 1], [41, 31, 1.4, 0.8], [22, 30, 1.2, 0.7]])}`;
      } },

    { id: 'prism', name: 'Kaleidoscope', badge: 'forms-20', g: 5, c: ['#30245f', '#0d0922'],
      defs: k => lin(`${k}w`, [[0, '#fff', 0.42], [0.5, '#fff', 0], [1, '#fff', 0.12]], 0.4, 1),
      art: k => {
        const P = { N: [52, 31], T: [35, 17], U: [24, 22.5], J: [17.5, 31], L: [24, 39.5], B: [35, 45], C: [37, 31], M: [27, 31], a: [7, 18.5], n: [12.5, 31], b: [7, 43.5], d: [26.5, 11.5], p: [29, 50] };
        const F = [['TdU', '#ff7a9a'], ['BpL', '#8be0ff'], ['Jan', '#9a7bff'], ['Jnb', '#5fd3ff'], ['NTC', '#6ee7ff'], ['NCB', '#4f8bff'], ['TUC', '#7dffb0'], ['UMC', '#ffe36e'], ['MLC', '#ff8f6b'], ['LBC', '#c86bff'], ['UJM', '#ff6fb8'], ['JLM', '#ffb35c']];
        const d = s => `M${s.split('').map(q => P[q].join(' ')).join('L')}Z`;
        const rays = ['#ff5a5a', '#ffd23f', '#5be37a', '#3fc8ff', '#9b6bff'].map((c, i) => `<path d="M-4 ${-2 + i * 3}L68 ${30 + i * 9}L68 ${36 + i * 9}Z" fill="${c}" opacity=".13"/>`).join('');
        return `${rays}
      ${tw([[10, 52, 1.4, 0.8, '#ffe6ff'], [54, 54, 1.2, 0.7, '#e6fbff'], [56, 12, 1.6, 0.9, '#fff6d6'], [12, 10, 1, 0.6]])}
      <g filter="url(#${k}s)">${F.map(([s, c]) => `<path d="${d(s)}" fill="${c}"/>`).join('')}</g>
      <path d="${F.map(([s]) => d(s)).join('')}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".5" stroke-linejoin="round"/>
      <path d="M52 31 35 17 24 22.5 17.5 31 24 39.5 35 45Z" fill="url(#${k}w)"/>
      <circle cx="44" cy="28.4" r="2.4" fill="#fff"/><circle cx="44.6" cy="28.4" r="1.3" fill="#1a1230"/>
      ${tw([[50, 24, 2, 1], [20, 46, 1.4, 0.85, '#ffe6ff']])}`;
      } },

    { id: 'phases', name: 'A Year of Tides', badge: 'tides-365', g: 5, c: ['#25458a', '#0a1436'],
      defs: k => rad(`${k}r`, [[0, '#fff7da', 0.6], [1, '#fff7da', 0]]) + lin(`${k}e`, [[0, '#1b3a7a'], [1, '#0a1840']]),
      art: k => {
        const M = [[170, 0.24, true], [145, 0.5, true], [120, 0.76, true], [90, 1, true], [60, 0.76, false], [35, 0.5, false], [10, 0.24, false]];
        const moons = M.map(([a, q, right]) => { const x = f2(32 + 21 * Math.cos(deg(a))), y = f2(44 - 21 * Math.sin(deg(a))); return phase(x, y, a === 90 ? 5.4 : 3.4, q, right); }).join('');
        return `
      ${tw([[8, 10, 1.2, 0.8], [24, 9, 0.8, 0.6], [44, 8, 1, 0.7], [57, 18, 1.2, 0.8], [6, 26, 0.8, 0.5], [32, 33, 1.2, 0.8]])}
      <circle cx="32" cy="23" r="12" fill="url(#${k}r)"/>
      <path d="M11.3 40.4A21 21 0 0 1 52.7 40.4" fill="none" stroke="#d6e4ff" stroke-opacity=".3" stroke-width=".7" stroke-dasharray="1 2.2"/>
      <g filter="url(#${k}s)">${moons}</g>
      <path d="${wavesPath(45, 1.8, 4)}V68H-4Z" fill="url(#${k}e)"/>
      <path d="${wavesPath(51, 1.4, 5)}" fill="none" stroke="#9cc0ff" stroke-opacity=".3" stroke-width=".9"/>
      <path d="M27 48.6h10M28.6 52.4h6.8M30 56h4" stroke="#f6edcc" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>`;
      } },

    { id: 'conch', name: 'Tidesinger', badge: 'level-60', g: 5, c: ['#1e7390', '#161a50'],
      defs: k => lin(`${k}h`, [[0, '#fff4e4'], [0.5, '#f6cfae'], [1, '#d18f78']], 0.3, 1) + lin(`${k}i`, [[0, '#ffc6d2'], [1, '#d24f78']], 1, 0) + rad(`${k}r`, [[0, '#ffe9a8', 0.75], [1, '#ffe9a8', 0]]) + glowDef(k, '#ffd86b', 1.3),
      art: k => `
      ${tw([[10, 12, 1.2, 0.7], [24, 8, 0.9, 0.6], [8, 30, 1, 0.6], [57, 52, 1, 0.5]])}
      <circle cx="43" cy="30" r="18" fill="url(#${k}r)"/>
      <g filter="url(#${k}s)">
        <path d="M9 51C13 41 23 28 33.6 21.2L46.4 42.6C36 46.6 22 49.6 9 51Z" fill="url(#${k}h)"/>
        <path d="M16.6 41.4 14.4 37.4 19.2 39.4ZM21.4 35.4 20 31 24.4 33.6ZM26.8 29.8 26.2 25.2 30 28.2Z" fill="#f3d4b8"/>
        <path d="M18 46.6C20 42.4 21 39.4 21.4 36.8M25 45.2C27.6 40.2 28.6 35.2 28.6 31.4M32 43.8C35 39 36.4 32.6 35.8 27.2" fill="none" stroke="#c4866c" stroke-width="1" opacity=".7"/>
        <ellipse cx="40" cy="32" rx="5.8" ry="12.9" transform="rotate(-31 40 32)" fill="#fde9d6"/>
        <ellipse cx="40.9" cy="31.5" rx="3.6" ry="9.7" transform="rotate(-31 40.9 31.5)" fill="url(#${k}i)"/>
        <path d="M36.4 22.6C35 26 35.2 32 37 36" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round"/>
      </g>
      <g fill="#ffe38a" stroke="#ffe38a" filter="url(#${k}g)">${note(50, 25)}${note(55, 19.4, 0.72)}${beamed(41, 15.6, 0.82)}</g>` },

    { id: 'dawn', name: 'A Hundred Tides', badge: 'days-100', g: 5, c: ['#433d93', '#ff9a6a'],
      defs: k => rad(`${k}u`, [[0, '#fffce6'], [0.6, '#ffe27a'], [1, '#ffb347']]) + lin(`${k}e`, [[0, '#4d4a9a'], [1, '#1c1f52']]) + rad(`${k}r`, [[0, '#ffe7a0', 0.85], [1, '#ffd27a', 0]]),
      art: k => {
        const rays = Array.from({ length: 13 }, (_, i) => { const a = deg(180 + i * 15), b = deg(3.2); return `<path d="M32 40L${f2(32 + 44 * Math.cos(a - b))} ${f2(40 + 44 * Math.sin(a - b))}L${f2(32 + 44 * Math.cos(a + b))} ${f2(40 + 44 * Math.sin(a + b))}Z"/>`; }).join('');
        return `
      <circle cx="32" cy="40" r="27" fill="url(#${k}r)"/>
      <g fill="#fff3c0" opacity=".22">${rays}</g>
      <circle cx="32" cy="40" r="11" fill="url(#${k}u)"/>
      <path d="M7 30.4H22M43 25.6H57M38 33.4H58" stroke="#ffd6c6" stroke-width="2" stroke-linecap="round" opacity=".55"/>
      <path d="M13 17q2.2-2.2 4.4 0q2.2-2.2 4.4 0M45 13q1.6-1.6 3.2 0q1.6-1.6 3.2 0" fill="none" stroke="#3a2f66" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-4 40H68V68H-4Z" fill="url(#${k}e)"/>
      <path d="M-4 40H68" stroke="#ffcf8a" stroke-opacity=".7" stroke-width=".8"/>
      <path d="M23 43h18M25.4 46.4h13.2M27.2 50h9.6M28.8 53.6h6.4M30 57.2h4" stroke="#ffd98a" stroke-width="1.4" stroke-linecap="round" opacity=".88"/>
      <path d="M5 47q3-1.6 6 0M49 51q3-1.6 6 0M9 56q3-1.6 6 0M47 58q3-1.6 6 0" fill="none" stroke="#9d96e6" stroke-width=".9" stroke-linecap="round" opacity=".6"/>`;
      } },

    { id: 'comet', name: 'Faster Than Legend', badge: 'perfect-legend', g: 5, c: ['#1d4f8c', '#08112e'],
      defs: k => lin(`${k}t`, [[0, '#ffd34d', 0], [1, '#ffeb94', 0.9]], 1, 0) + lin(`${k}f`, [[0, '#e8a020'], [0.5, '#ffd85a'], [1, '#fffbe6']], 1, 0) + glowDef(k, '#ffe27a', 2.2),
      art: k => `
      <path d="M4 18.6h18M1 25h11M6 41.4h15M2 47.6h10M8 54h8" stroke="#a6e1ff" stroke-width="1.3" stroke-linecap="round" opacity=".5"/>
      ${tw([[54, 12, 1.2, 0.7], [44, 54, 1, 0.6], [12, 34, 0.9, 0.5]])}
      <path d="M-4 27C8 28.4 16 30 23 31.4V37.6C16 39 8 40.6-4 42Z" fill="url(#${k}t)"/>
      <path d="M2 31.6C10 32.4 16 33.2 22 34M4 37.6C10 37.2 16 36.6 22 36" stroke="#fff6cc" stroke-width=".8" stroke-linecap="round" opacity=".7"/>
      <g filter="url(#${k}g)" transform="translate(39 34) rotate(-6) scale(1.02)">
        <path d="M-3-6.6 5-12.4 9-6Z" fill="#e3a01e"/><path d="M0 6.4 6 11 7 6.2Z" fill="#e3a01e"/>
        <path d="${FISH}" fill="url(#${k}f)"/>
        <path d="M7.4-4.6q-2.6 4.6 0 9.2" fill="none" stroke="#c07c10" stroke-width=".9"/>
        <path d="M-8 0H4" stroke="#fff" stroke-opacity=".5" stroke-width="1.1" stroke-linecap="round"/>
        <circle cx="11.6" cy="-1.4" r="1.7" fill="#3b2306"/><circle cx="12.1" cy="-1.9" r=".55" fill="#fff"/>
      </g>
      ${tw([[58, 30, 2.4, 1, '#fffbe0']])}` },

    { id: 'dragon', name: 'Dragon Tamer', badge: 'extreme-5', g: 5, c: ['#741a1a', '#1c0505'],
      defs: k => lin(`${k}j`, [[0, '#7af0b8'], [0.55, '#22a774'], [1, '#0c5a3d']]) + lin(`${k}m`, GOLD, 1, 0) + rad(`${k}r`, [[0, '#ff9a3c', 0.5], [1, '#ff6a2a', 0]]) + glowDef(k, '#ffcf3a', 1),
      art: k => `
      <circle cx="34" cy="34" r="30" fill="url(#${k}r)"/>
      <g fill="#ffb04a">${[[8, 14, 0.9], [14, 56, 0.7], [56, 50, 1], [58, 14, 0.7], [46, 8, 0.6], [6, 34, 0.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity=".8"/>`).join('')}</g>
      <g filter="url(#${k}s)">
        <path d="M22 15 26 23 16 21 22 28 11 29.6 19 34.4 9.4 39.6 19.4 41.4 12.6 48.6 23 46 18.6 54.4 28 47Z" fill="#d4462e"/>
        <path d="M23 21 25.6 26 19 25.4 23 30 15.8 32 21.4 35.4 15 39.6 22 40.6 18 46 25 44Z" fill="#ff8a3c"/>
        <path d="M27 25.4C22 21.4 16 19.4 10 19.2C15 22 18 25 21 28.6Z" fill="#b8801c"/>
        <path d="M31 22.4C27 16.4 21 12 13.6 8.6C19 13.6 22 18 25 24.4Z" fill="url(#${k}m)"/>
        <path d="M18 46.4C16 36 20 26 31 22.2C37 20.2 43 21 47 24.4L55 26.4C58.2 27.2 58.6 31 55.4 31.8L45 33.8C39 35 35 37.4 33 40.6C30 45 25 48.4 18 46.4Z" fill="url(#${k}j)"/>
        <path d="M33.6 41 45 33.8V36.6Z" fill="#5a0d12"/>
        <path d="M45 36.6 52.4 38.4C54.6 39 54.2 41.8 52 42L41 42.8C37 43.2 34 45 31.6 47L33.6 41Z" fill="#168a5e"/>
        <path d="M43.6 34.1l1 2.1 1-2.3ZM40.2 34.8l.9 2 1-2.2ZM37 35.8l.9 1.8.9-2Z" fill="#fff"/>
        <path d="M42.6 37.5l1-1.7 1 1.9ZM39.2 38.6l.9-1.6.9 1.8Z" fill="#fff"/>
        <path d="M34 24.6C38 22.8 42 23.2 45.2 25.4" fill="none" stroke="#0c5a3d" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M24 36q2 2 4 0M27 40q2 2 4 0M21.6 41.4q2 2 4 0M30.4 33q2 2 4 0" fill="none" stroke="#9ff5cc" stroke-width=".8" opacity=".7"/>
        <ellipse cx="53.4" cy="28.2" rx="1.1" ry=".6" fill="#06301f"/>
        <path d="M54 31.6C58 34 60 38 57 42C55 45 57 48 60.6 48.4M50 33C52 38 50 42 46.6 45" fill="none" stroke="url(#${k}m)" stroke-width="1.1" stroke-linecap="round"/>
      </g>
      <g filter="url(#${k}g)"><ellipse cx="40.4" cy="27.4" rx="2.7" ry="1.6" fill="#ffd23a"/><ellipse cx="40.6" cy="27.4" rx=".55" ry="1.4" fill="#2a0d00"/></g>` },

    { id: 'heraldry', name: 'Treasured Set', badge: 'heirloom-set', g: 5, c: ['#2d4396', '#0e1540'],
      defs: k => lin(`${k}m`, GOLD, 1, 1) + `<clipPath id="${k}q"><path d="M32 17 48.6 21.2C48.6 37 44.6 47.6 32 55.6 19.4 47.6 15.4 37 15.4 21.2Z"/></clipPath>`,
      art: k => `
      ${tw([[9, 12, 1.2, 0.7], [56, 34, 1, 0.6], [8, 38, 0.9, 0.5]])}
      <g filter="url(#${k}s)">
        <path d="M10 58 56 9" stroke="#4a2f1a" stroke-width="2.2" stroke-linecap="round"/><path d="M10 58 15.6 52" stroke="#c99a5b" stroke-width="3.8" stroke-linecap="round"/>
        <path d="M56 9Q59.4 18 57.6 25.6" fill="none" stroke="#e6eef6" stroke-opacity=".75" stroke-width=".7"/>
        <path d="M54.4 29.6a3.2 3.2 0 0 1 6.4 0Z" fill="#e8473f"/><path d="M54.4 29.6a3.2 3.2 0 0 0 6.4 0Z" fill="#f6f1e7"/><path d="M57.6 26.4V24.6" stroke="#3b2f2b" stroke-width=".9"/>
        <g clip-path="url(#${k}q)"><rect x="10" y="12" width="44" height="48" fill="#a8283a"/><path d="M10 12H32V35.6H10ZM32 35.6H54V60H32Z" fill="#2d5bb5"/></g>
        <path d="M32 17 48.6 21.2C48.6 37 44.6 47.6 32 55.6 19.4 47.6 15.4 37 15.4 21.2Z" fill="none" stroke="url(#${k}m)" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="32" cy="35.6" r="7" fill="url(#${k}m)" stroke="#7a4c10" stroke-width=".6"/>
        <circle cx="32" cy="35.6" r="4.4" fill="none" stroke="#8a5a14" stroke-width=".8"/>
        <path d="M32 31.2V40M27.6 35.6H36.4M28.9 32.5 35.1 38.7M35.1 32.5 28.9 38.7" stroke="#8a5a14" stroke-width=".7"/>
        <circle cx="32" cy="35.6" r="1.4" fill="#fff2b0"/><path d="M36.6 30.4 39 28" stroke="url(#${k}m)" stroke-width="1.4" stroke-linecap="round"/><circle cx="39.4" cy="27.6" r="1.2" fill="#3a2818"/>
        <path d="M24.4 15.2 23.4 8.2 27.8 11.4 32 6.6 36.2 11.4 40.6 8.2 39.6 15.2Z" fill="url(#${k}m)"/>
        <circle cx="32" cy="12.6" r="1.1" fill="#e2384f"/><circle cx="27.6" cy="13.2" r=".8" fill="#3fa1ff"/><circle cx="36.4" cy="13.2" r=".8" fill="#3fa1ff"/>
      </g>
      <path d="M19 24.6C19.4 32 21.4 39 25 44" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.2" stroke-linecap="round"/>` },

    { id: 'dance', name: 'Dragons’ Dance', badge: 'love-extreme', g: 5, c: ['#832866', '#220822'],
      defs: k => lin(`${k}j`, [[0, '#8af5c4'], [1, '#14845a']]) + lin(`${k}e`, [[0, '#ffbe73'], [1, '#c4253c']]) + rad(`${k}p`, PEARL, 0.36, 0.32, 0.72) + rad(`${k}r`, [[0, '#ffc6e6', 0.55], [1, '#ffc6e6', 0]]) + glowDef(k, '#fff0c8', 1.6),
      art: k => {
        const S = 'M41 58.4C38 56.6 35.4 54.6 32.6 52.4C21 44.2 10 34.6 10.6 23.6C11.2 15 18.4 10.8 24.6 13';
        const one = (g, belly) => `<path d="M41 58.4 46.4 55.8 45.4 61.4Z" fill="url(#${k}${g})"/>
          <path d="${S}" fill="none" stroke="url(#${k}${g})" stroke-width="5.2" stroke-linecap="round"/>
          <path d="${S}" fill="none" stroke="${belly}" stroke-width="1.5" stroke-dasharray="1.2 2.2" stroke-linecap="round" opacity=".8"/>
          <g transform="translate(23.6 13.6) rotate(22) scale(1.3)"><path d="M-1.6-2.8Q-5-4.2-7.4-3.2-5-3-3.4-1.4ZM.6-3.2Q-2-6-5.2-6.2-2.6-5-1.4-2.6Z" fill="#ffe7a0"/>
          <path d="M-3.6-2.6C0-3.8 3.8-2.8 5.8-.6 6.8.6 6.2 2 4.6 2.2L-2.6 3C-4.8 2.6-5.6-1.6-3.6-2.6Z" fill="url(#${k}${g})"/>
          <circle cx="1.4" cy="-1" r=".85" fill="#ffe27a"/><circle cx="1.55" cy="-1" r=".35" fill="#2a0d00"/><path d="M5 1.9Q6.6 4.4 4.6 6.4" stroke="#ffe7a0" stroke-width=".55" fill="none" stroke-linecap="round"/></g>`;
        return `
      <circle cx="32" cy="32" r="28" fill="url(#${k}r)"/>
      ${tw([[8, 10, 1.2, 0.7, '#ffd6ec'], [56, 50, 1.2, 0.6, '#ffd6ec'], [32, 34, 1.6, 0.7, '#fff']])}
      <path d="M30.4 31.6c-1.6-1.6-.4-3.6 1.6-2.2 2-1.4 3.2.6 1.6 2.2L32 33.2Z" fill="#ff8ac4" opacity=".75"/>
      <g filter="url(#${k}s)"><g transform="translate(64 0) scale(-1 1)">${one('e', '#ffe0a0')}</g>${one('j', '#d8ffe9')}</g>
      <circle cx="32" cy="20.4" r="2.6" fill="url(#${k}p)" filter="url(#${k}g)"/>`;
      } },

    { id: 'egg', name: 'Dazzling Legacy', badge: 'breed-shiny-legend', g: 5, c: ['#3f3690', '#11123a'],
      defs: k => lin(`${k}e`, [[0, '#ffe6f6'], [0.35, '#dccfff'], [0.65, '#c3f1ff'], [1, '#fff1c4']], 1, 1) + rad(`${k}i`, [[0, '#fffbe8', 0.95], [0.6, '#fff3d0', 0.3], [1, '#fff', 0]], 0.5, 0.6, 0.55) + lin(`${k}f`, [[0, '#e7a21f'], [1, '#fff2a8']], 1, 0) + rad(`${k}r`, [[0, '#d9c8ff', 0.6], [1, '#d9c8ff', 0]]),
      art: k => {
        const EGG = 'M32 12C40.4 12 47.4 25 47.4 35.4C47.4 45.6 40.6 52.4 32 52.4S16.6 45.6 16.6 35.4C16.6 25 23.6 12 32 12Z';
        return `
      <circle cx="32" cy="34" r="28" fill="url(#${k}r)"/>
      <ellipse cx="32" cy="53.6" rx="17" ry="3.8" fill="#bfa8ff" opacity=".22"/>
      ${tw([[10, 14, 1.8, 0.9, '#ffe0f4'], [54, 16, 1.4, 0.85, '#d8f6ff'], [52, 44, 2, 0.9, '#fff3c4'], [12, 44, 1.2, 0.7, '#e2d8ff'], [24, 8, 0.9, 0.6], [57, 30, 0.9, 0.6]])}
      <path d="${EGG}" fill="url(#${k}e)" filter="url(#${k}s)"/>
      <path d="${EGG}" fill="url(#${k}i)"/>
      <g transform="translate(32.6 37.4) rotate(-16) scale(.42)" opacity=".92"><path d="M-3-6.6 5-12.4 9-6Z" fill="#d18d16"/><path d="${FISH}" fill="url(#${k}f)"/><circle cx="11" cy="-1.4" r="1.9" fill="#4a2a06"/></g>
      <path d="M19.4 30C24 27 30 33 36 29.6S44 28 45.6 30.4" fill="none" stroke="#ffd6ef" stroke-width="1" opacity=".6"/>
      <path d="M17.6 40.4C24 43 30 37.4 37 41S44.6 43 46.8 41" fill="none" stroke="#c6f2ff" stroke-width="1" opacity=".55"/>
      <ellipse cx="25.4" cy="22.8" rx="3.2" ry="6" transform="rotate(24 25.4 22.8)" fill="#fff" opacity=".62"/>
      ${tw([[38.6, 20.6, 1.8, 1], [42.4, 46, 1.2, 0.8, '#fff6d0']])}`;
      } },

    /* ---------- Pearl ---------- */
    { id: 'chart', name: 'Here Be Dragons', badge: 'first-extreme', g: 4, c: ['#f3e1b6', '#cfa569'],
      defs: k => rad(`${k}v`, [[0.5, '#7a4f1e', 0], [1, '#7a4f1e', 0.5]]) + lin(`${k}j`, [[0, '#5aa878'], [1, '#235a3e']]),
      art: k => `
      <rect width="64" height="64" fill="url(#${k}v)"/>
      <path d="M32 0V64M0 32H64" stroke="#7a5228" stroke-opacity=".12" stroke-width="1"/>
      <path d="M-2 3H25C23 7 26 10 22.6 13.2C19.6 16 15 13.4 12.6 17.2C10.6 20.6 6.6 19.6 4.4 23.6C3 26-2 26.4-2 26.4Z" fill="#c69a5c" fill-opacity=".55" stroke="#6b4522" stroke-width=".8"/>
      <path d="M5 8h4M7 12h5M4 16h3M14 7h4" stroke="#6b4522" stroke-width=".6" opacity=".5"/>
      <g fill="none" stroke="#6b4522" stroke-width=".8" stroke-linecap="round" opacity=".6"><path d="M40 12q2-1.6 4 0t4 0M8 32q2-1.6 4 0t4 0M44 47q2-1.6 4 0t4 0M36 54q2-1.6 4 0t4 0"/></g>
      <g transform="translate(13.4 51.2)"><circle r="5.4" fill="none" stroke="#6b4522" stroke-width=".6" opacity=".7"/><path d="M0-7 1.4-1.4 7 0 1.4 1.4 0 7-1.4 1.4-7 0-1.4-1.4Z" fill="#6b4522" opacity=".85"/><path d="M0-7 1.4-1.4 0 0ZM7 0 1.4 1.4 0 0ZM0 7-1.4 1.4 0 0ZM-7 0-1.4-1.4 0 0Z" fill="#f3e1b6"/><path d="M3-3 .8-.8M-3 3-.8.8M3 3 .8.8M-3-3-.8-.8" stroke="#6b4522" stroke-width=".9"/></g>
      <g fill="none" stroke-linecap="round">
        <path d="M11 41.4C11 36.4 16.4 35.6 17 39.4" stroke="#1f4a33" stroke-width="4.4"/><path d="M11 41.4C11 36.4 16.4 35.6 17 39.4" stroke="url(#${k}j)" stroke-width="3"/>
        <path d="M21 42C21 32.4 31.4 32.4 31.4 42" stroke="#1f4a33" stroke-width="5.6"/><path d="M21 42C21 32.4 31.4 32.4 31.4 42" stroke="url(#${k}j)" stroke-width="4.2"/>
        <path d="M36.4 42C36.4 32 41 25.4 47.4 24" stroke="#1f4a33" stroke-width="5.6"/><path d="M36.4 42C36.4 32 41 25.4 47.4 24" stroke="url(#${k}j)" stroke-width="4.2"/>
        <path d="M23 37.4l1.6.6M26.2 34.8v1.6M29.4 37.4l-1.6.6M38.4 35l1.6.4M40 30l1.4.8M43 26.6l1 1.2" stroke="#e8f5c8" stroke-width=".7" opacity=".7"/>
      </g>
      <path d="M9.6 40.6 7 37.4 10.4 38.4ZM36.6 30 33.4 29.4 36.2 27.2 34 24.8 37.6 25.2 37.4 22 40.2 24.2Z" fill="#b8402e"/>
      <g transform="translate(48.6 23.2) rotate(-12)"><path d="M-3.4-3C0-4.6 5-4 7.4-1.4 8.4-.2 7.8 1.2 6.4 1.4L4.6 1.6 7.4 2.8C6.6 4.2 3 4.4-1 3.4-4 2.6-5.6-1.8-3.4-3Z" fill="url(#${k}j)" stroke="#1f4a33" stroke-width=".8" stroke-linejoin="round"/><circle cx="1.6" cy="-1.4" r=".9" fill="#1c1208"/><path d="M8 2.2 10.4 3.4M10.4 3.4 11.6 2.6M10.4 3.4 11.4 4.4" stroke="#b0302a" stroke-width=".6" stroke-linecap="round"/><path d="M-2-3.4-4.4-6.6M.2-4-1.4-7.4" stroke="#1f4a33" stroke-width=".9" stroke-linecap="round"/></g>
      <path d="M8 42.6q1.6-1.2 3.2 0M18 42.8q1.6-1.2 3.2 0 1.6-1.2 3.2 0M28.6 42.8q1.6-1.2 3.2 0M33.8 42.8q1.6-1.2 3.2 0 1.6-1.2 3.2 0" fill="none" stroke="#2e6d8a" stroke-width=".9" stroke-linecap="round"/>
      <path d="M28 58.4C34 54 40 57 46.6 51.6" fill="none" stroke="#a8302a" stroke-width="1.1" stroke-dasharray="1.6 1.6" stroke-linecap="round"/>
      <path d="M48.6 47.4l3.8 3.8M52.4 47.4l-3.8 3.8" stroke="#a8302a" stroke-width="1.5" stroke-linecap="round"/>` },

    { id: 'laurel', name: 'Living Legend', badge: 'legendary-10', g: 4, c: ['#247082', '#0b2a38'],
      defs: k => lin(`${k}m`, GOLD, 1, 1) + rad(`${k}r`, [[0, '#fff4c8', 0.55], [1, '#fff4c8', 0]]) + lin(`${k}f`, [[0, '#f0b030'], [0.5, '#ffe27a'], [1, '#fffbe8']], 1, 0),
      art: k => {
        const R = 19, cx = 32, cy = 33;
        const leaves = [108, 124, 140, 156, 172, 188, 204, 220, 236].map((t, i) => {
          const sx = cx + R * Math.cos(deg(t)), sy = cy + R * Math.sin(deg(t));
          return [t + 55, t + 125].map(a => { const x = sx + 3.1 * Math.cos(deg(a)), y = sy + 3.1 * Math.sin(deg(a)); return `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${i === 8 ? 3 : 3.5}" ry="1.55" transform="rotate(${f2(a)} ${f2(x)} ${f2(y)})"/>`; }).join('');
        }).join('');
        const p = t => `${f2(cx + R * Math.cos(deg(t)))} ${f2(cy + R * Math.sin(deg(t)))}`;
        const branch = `<path d="M${p(100)}A${R} ${R} 0 0 1 ${p(242)}" fill="none" stroke="url(#${k}m)" stroke-width="1.3"/><g fill="url(#${k}m)" stroke="#8a5a14" stroke-width=".35">${leaves}</g>`;
        return `
      <circle cx="32" cy="33" r="20" fill="url(#${k}r)"/>
      ${tw([[9, 12, 1.2, 0.7], [56, 12, 1.2, 0.7], [8, 52, 1, 0.5], [57, 50, 1, 0.5]])}
      <g filter="url(#${k}s)">${branch}<g transform="translate(64 0) scale(-1 1)">${branch}</g>
        <path d="M32 51.2 27.4 48.4 27.8 54.2ZM32 51.2 36.6 48.4 36.2 54.2Z" fill="#c4323f"/><path d="M31 52 27.6 58.4M33 52 36.4 58.4" stroke="#c4323f" stroke-width="1.6" stroke-linecap="round"/><circle cx="32" cy="51.2" r="1.5" fill="#e2485a"/>
        <path d="M32 9.4 33.4 12.4 36.6 12.8 34.2 15 34.9 18.2 32 16.6 29.1 18.2 29.8 15 27.4 12.8 30.6 12.4Z" fill="url(#${k}m)"/>
        <g transform="translate(31.4 33.6) scale(.6)"><path d="M-3-6.6 5-12.4 9-6Z" fill="#d89a1e"/><path d="${FISH}" fill="url(#${k}f)"/><path d="M7.4-4.6q-2.6 4.6 0 9.2" fill="none" stroke="#b97a12" stroke-width="1.2"/><circle cx="11.6" cy="-1.4" r="1.9" fill="#3b2306"/></g>
      </g>`;
      } },

    { id: 'tankful', name: 'Full House', badge: 'full-house', g: 4, c: ['#f4ddb0', '#d6a467'],
      defs: k => lin(`${k}w`, [[0, '#8fe0f5'], [1, '#2a86c0']]) + `<clipPath id="${k}q"><rect x="10.4" y="18" width="43.2" height="30" rx="1.4"/></clipPath>`,
      art: k => {
        const fish = [[20, 25.6, 0.3, '#ff7a4d', 1], [34, 23.4, 0.26, '#ffd23f', -1], [46.4, 27.6, 0.28, '#4fb6ff', -1], [26, 33.6, 0.32, '#ff5fa2', -1], [40, 35.4, 0.3, '#7ed957', 1], [16.4, 40, 0.24, '#b48cff', 1], [48, 40.4, 0.24, '#ffa94d', -1], [31, 41.6, 0.22, '#3fe0c8', 1]];
        return `
      <path d="M0 8H64M0 9H64" stroke="#b98a52" stroke-opacity=".25" stroke-width=".6"/>
      <ellipse cx="32" cy="14" rx="26" ry="6" fill="#fff6dc" opacity=".55"/>
      <g filter="url(#${k}s)">
        <rect x="8" y="50" width="48" height="13" rx="1.5" fill="#7a4e30"/><rect x="8" y="50" width="48" height="2.2" fill="#9c6c45"/><path d="M32 53V63M28.6 57h1.4M34 57h1.4" stroke="#5a361f" stroke-width=".8"/>
        <rect x="9" y="15.4" width="46" height="35" rx="2" fill="#26394a"/>
        <rect x="10.4" y="18" width="43.2" height="30" rx="1.4" fill="url(#${k}w)"/>
        <rect x="8.4" y="13" width="47.2" height="3.8" rx="1.2" fill="#34495c"/><rect x="22" y="13.6" width="20" height="1.4" rx=".7" fill="#fff5c8" opacity=".75"/>
      </g>
      <g clip-path="url(#${k}q)">
        <path d="M22 18 16 48H22L28 18ZM38 18 36 48H40L42 18Z" fill="#fff" opacity=".1"/>
        <path d="M10 45C20 43.4 30 44.6 40 43.6S52 44 54 44.6V49H10Z" fill="#ecd29a"/>
        <g fill="#c8a468"><circle cx="15" cy="46.6" r=".6"/><circle cx="24" cy="46" r=".6"/><circle cx="33" cy="46.4" r=".6"/><circle cx="44" cy="46" r=".6"/><circle cx="50" cy="46.8" r=".6"/></g>
        <path d="M13.4 46C12.4 40 14.4 34 12.6 27.6M15.4 46C17.4 41 16.4 36 18.4 31.4M51.4 46C52.6 40.4 50.4 35 52.4 30" fill="none" stroke="#3aa35c" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M37 46c0-3 2.6-4.8 5.4-4.8S47 43 47 46Z" fill="#7d8a96"/>
        ${fish.map(([x, y, s, c, d]) => `<g transform="translate(${x} ${y}) scale(${d * s} ${s})"><path d="${FISH}" fill="${c}"/><circle cx="10.6" cy="-1.6" r="2.6" fill="#fff"/><circle cx="11.2" cy="-1.6" r="1.4" fill="#152033"/></g>`).join('')}
        <g fill="none" stroke="#e6fbff" stroke-width=".6" opacity=".7"><circle cx="38" cy="28" r="1"/><circle cx="39" cy="24.6" r=".7"/><circle cx="22.6" cy="21.4" r=".8"/></g>
        <path d="M12 18H17L11 40H10.4Z" fill="#fff" opacity=".18"/>
      </g>
      ${tw([[56.4, 10, 1.4, 0.7]])}`;
      } },

    { id: 'shimmer', name: 'Wild Shimmer', badge: 'shiny-wild', g: 4, c: ['#2c938c', '#0e3c48'],
      defs: k => lin(`${k}f`, [[0, '#a9e9ff'], [0.3, '#e9dcff'], [0.55, '#ffd9f0'], [0.8, '#fff8ff'], [1, '#c6fff2']], 1, 1) + rad(`${k}r`, [[0, '#f2fbff', 0.6], [1, '#f2fbff', 0]]),
      art: k => `
      <path d="M-2 13q8-3 16 0t16 0 16 0 16 0M-2 19q8-2.4 16 0t16 0 16 0 16 0" fill="none" stroke="#c4f6ee" stroke-opacity=".22" stroke-width="1"/>
      <path d="M2 64C4 48 4 36 1 22 6 36 8 50 7 64ZM9 64C10 52 12 44 16 36 13 46 12 54 13 64ZM56 64C56 50 58 40 62 30 61 42 60 52 61 64ZM50 64C49 54 47 46 43 40 48 46 52 54 53 64Z" fill="#0b3a35" opacity=".85"/>
      <circle cx="33" cy="35" r="18" fill="url(#${k}r)"/>
      <g filter="url(#${k}s)" transform="translate(33 35.4) rotate(-8) scale(.94)">
        <path d="M-3-6.6 5-12.6 9-6Z" fill="#d9c9ff"/><path d="M0 6.4 6 11 7 6.2Z" fill="#d9c9ff"/>
        <path d="${FISH}" fill="url(#${k}f)"/>
        <path d="M-6-3.4q2.4 3.4 0 6.8M-1.6-4.6q2.6 4.6 0 9.2M2.8-5q2.6 5 0 10" fill="none" stroke="#fff" stroke-width=".8" opacity=".6"/>
        <path d="M7.4-4.6q-2.6 4.6 0 9.2" fill="none" stroke="#9f8bd6" stroke-width=".9"/>
        <circle cx="11.6" cy="-1.4" r="1.7" fill="#28223e"/><circle cx="12.1" cy="-1.9" r=".55" fill="#fff"/>
      </g>
      <path d="M4 64C6 50 9 40 14 32 11 44 9 54 9 64ZM58 64C58 54 55 46 51 40 56 46 60 54 61.6 64Z" fill="#14564d"/>
      <path d="M13.6 33.4V24" stroke="#14564d" stroke-width="1"/><rect x="12.4" y="23" width="2.6" height="7" rx="1.3" fill="#6b4a2e"/>
      ${tw([[20, 22, 2.2, 1, '#fff0fb'], [48, 24, 1.8, 0.95, '#e3fbff'], [44, 46, 1.6, 0.9, '#fff7d6'], [24, 48, 1.3, 0.85, '#efe4ff'], [52, 36, 1, 0.8], [33, 16, 1.1, 0.8]])}` },

    { id: 'key', name: 'Tide Keeper', badge: 'tiderun-30', g: 4, c: ['#216a85', '#0a2636'],
      defs: k => lin(`${k}m`, GOLD, 1, 1) + rad(`${k}p`, PEARL, 0.36, 0.32, 0.72),
      art: k => `
      <g fill="none" stroke="#c4f2ff"><circle cx="32" cy="33" r="13" stroke-opacity=".14"/><circle cx="32" cy="33" r="19" stroke-opacity=".1"/><circle cx="32" cy="33" r="25" stroke-opacity=".07"/></g>
      ${water(52, '#0b3448', 0.8, 1.6, 4)}
      ${tw([[10, 12, 1.2, 0.7], [55, 14, 1, 0.6], [8, 40, 1, 0.5]])}
      <g filter="url(#${k}s)" transform="rotate(-40 32 33)">
        <circle cx="32" cy="6.6" r="2.6" fill="url(#${k}m)"/><circle cx="23.6" cy="15" r="2.6" fill="url(#${k}m)"/><circle cx="40.4" cy="15" r="2.6" fill="url(#${k}m)"/>
        <circle cx="32" cy="15" r="7.4" fill="none" stroke="url(#${k}m)" stroke-width="3.2"/>
        <circle cx="32" cy="15" r="3.4" fill="url(#${k}p)"/>
        <rect x="30.5" y="23" width="3" height="31" rx="1.3" fill="url(#${k}m)"/>
        <rect x="28.6" y="23.2" width="6.8" height="2.2" rx="1" fill="url(#${k}m)"/><rect x="29.2" y="26.6" width="5.6" height="1.8" rx=".9" fill="url(#${k}m)"/>
        <path d="M33.2 42.4H39.6C44.6 42.4 47.4 46.2 46.4 49.8 45.6 52.8 42.2 54.4 39.8 53.2 37.8 52.2 37.6 49.4 39.6 48.6 40.8 48.2 41.8 49 41.6 50.2 43.6 49.4 43.8 46.6 41.6 45.6 40.6 45.2 39.2 45.3 38.2 45.6V54.4H33.2Z" fill="url(#${k}m)"/>
        <circle cx="32" cy="54.4" r="1.7" fill="url(#${k}m)"/>
        <path d="M31.4 30V52" stroke="#fff6cf" stroke-width=".7" opacity=".7"/>
      </g>
      ${tw([[23, 21, 1.6, 1]])}` },

    { id: 'trident', name: 'Master of the Waters', badge: 'level-50', g: 4, c: ['#2c78c0', '#0d2a5e'],
      defs: k => lin(`${k}m`, GOLD, 1, 0) + rad(`${k}r`, [[0, '#e6fbff', 0.6], [1, '#e6fbff', 0]]) + lin(`${k}q`, [[0, '#f0fdff'], [1, '#7fd6ff']], 1, 0),
      art: k => `
      <circle cx="32" cy="16" r="17" fill="url(#${k}r)"/>
      ${tw([[10, 14, 1.2, 0.7], [54, 26, 1, 0.6], [9, 32, 0.9, 0.5]])}
      <path d="M45.6 45.4C51 38.6 41 33.4 31 35.4 22.6 37 16.6 40.6 18.4 44.6M41.4 31.6C43.6 26.4 36.6 24 31.4 25.8 27 27.4 24.6 30 25.6 32.4" fill="none" stroke="url(#${k}q)" stroke-width="2.6" stroke-linecap="round" opacity=".5"/>
      <path d="M32 6 34.4 11.4 33.4 11.2V23.6C36.6 23.4 39 22 40 19.4L41 15.8 39.4 16.6 42.8 10.4 43.6 17.4 42.2 16.6 41.6 20.4C40.4 25 36.6 27.4 33.2 27.8V60H30.8V27.8C27.4 27.4 23.6 25 22.4 20.4L21.8 16.6 20.4 17.4 21.2 10.4 24.6 16.6 23 15.8 24 19.4C25 22 27.4 23.4 30.6 23.6V11.2L29.6 11.4Z" fill="url(#${k}m)" stroke="#8a5a14" stroke-width=".5" stroke-linejoin="round" filter="url(#${k}s)"/>
      <path d="M31.6 30V56" stroke="#fff6cf" stroke-width=".6" opacity=".7"/>
      <path d="M18.4 44.6C21.4 50.6 34.4 52.4 44 48.4 48.6 46.4 50.4 43 49.2 39.6M25.6 32.4C27.6 36 36.6 36.6 41.4 33.8 43.6 32.6 44.4 30.6 43.4 28.8" fill="none" stroke="url(#${k}q)" stroke-width="3" stroke-linecap="round"/>
      <circle cx="50" cy="36" r="1.2" fill="#e6fbff"/><circle cx="16" cy="40" r=".9" fill="#e6fbff" opacity=".8"/><circle cx="45" cy="25" r=".9" fill="#e6fbff" opacity=".8"/>
      ${water(54, '#0c2c66', 0.9, 1.6, 4)}
      <path d="${wavesPath(54, 1.6, 4)}" fill="none" stroke="#bfeaff" stroke-opacity=".6" stroke-width=".8"/>` },
  ];

  /* ================= Won at the festivals and the tournaments =================
     Fifteen more that can't be earned with badges, only in particular weeks (js/events-data.js): the
     three cups, for a place on the podium of a Major cup or a Grand Tournament; the four Grand
     Tournaments' own laurels; and one for each of eight festivals, for doing everything its week asks.
     A festival comes round once a year, so a missed one waits a year. They live in save.events.avs. */
  const METAL = {
    gold: { m: GOLD, rim: { stops: [[0, '#fffbe0'], [0.22, '#ffe08a'], [0.45, '#c9861e'], [0.64, '#fff2c0'], [0.84, '#e0a63a'], [1, '#8a5414']], edge: '#3e2608' } },
    silver: { m: [[0, '#ffffff'], [0.5, '#c9d3e0'], [1, '#6f7c8f']], rim: { stops: [[0, '#ffffff'], [0.25, '#dfe6ef'], [0.45, '#8d98a8'], [0.65, '#f6f9fc'], [0.85, '#aab4c2'], [1, '#6b7584']], edge: '#232a36' } },
    bronze: { m: [[0, '#ffe2c4'], [0.5, '#d08a4e'], [1, '#74401c']], rim: { stops: [[0, '#fff0de'], [0.22, '#f0b47e'], [0.45, '#9c5a2a'], [0.64, '#ffd6ac'], [0.84, '#c47a40'], [1, '#6e3a16']], edge: '#2e1606' } },
  };
  const star = (x, y, r, fill, o = 1, extra = '') => {
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(2)} ${(y + q * Math.sin(a)).toFixed(2)}`; }
    return `<path d="${d}Z" fill="${fill}" opacity="${o}"${extra}/>`;
  };
  // rays from behind a subject
  const rays = (x, y, n, r, c, o) => {
    let d = '';
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = a + Math.PI / n / 1.6; d += `M${x} ${y}L${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}L${(x + r * Math.cos(b)).toFixed(1)} ${(y + r * Math.sin(b)).toFixed(1)}Z`; }
    return `<path d="${d}" fill="${c}" opacity="${o}"/>`;
  };
  function cupArt(metal, stars) {
    return {
      defs: k => lin(`${k}m`, METAL[metal].m, 1, 0.4) + rad(`${k}r`, [[0, '#fff4c8', 0.5], [1, '#fff4c8', 0]]),
      art: k => `
      <circle cx="32" cy="27" r="26" fill="url(#${k}r)"/>${rays(32, 27, 14, 46, '#fff', 0.05)}
      ${[...Array(stars)].map((_, i) => star(32 + (i - (stars - 1) / 2) * 9, 10.8 + (i === (stars - 1) / 2 ? -1 : 0), 3.4, `url(#${k}m)`)).join('')}
      <g filter="url(#${k}s)">
        <path d="M21 19.6H14.6C13.4 27.4 17.4 32.2 23.2 32.6" fill="none" stroke="url(#${k}m)" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M43 19.6H49.4C50.6 27.4 46.6 32.2 40.8 32.6" fill="none" stroke="url(#${k}m)" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M19.4 16.4H44.6V24.4C44.6 32.6 39.4 38.2 32 38.8 24.6 38.2 19.4 32.6 19.4 24.4Z" fill="url(#${k}m)"/>
        <ellipse cx="32" cy="16.6" rx="12.6" ry="2" fill="#000" opacity=".22"/>
        <path d="M30 38.4H34V44.6H30Z" fill="url(#${k}m)"/><ellipse cx="32" cy="41" rx="4.4" ry="1.6" fill="url(#${k}m)"/>
        <path d="M24.4 45H39.6L41.6 50.6H22.4Z" fill="url(#${k}m)"/><rect x="20.4" y="50.2" width="23.2" height="4.6" rx="1.2" fill="url(#${k}m)"/>
        <rect x="26" y="51.3" width="12" height="2.4" rx=".6" fill="#000" opacity=".25"/>
        <path d="${FISH}" transform="translate(32 26.4) scale(.3)" fill="#000" opacity=".28"/>
        <path d="M22.6 19.4V25C22.6 30 25 34 28.4 35.6" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.3" stroke-linecap="round"/>
      </g>
      ${tw([[12, 12, 1.6, 0.9], [52.6, 38, 1.2, 0.7], [11, 44, 1, 0.6]])}` };
  }
  // a laurel round a medal, for the Grand Tournaments
  function laurel(c) {
    let s = '';
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const deg = 180 + side * (24 + i * 20), f = deg * Math.PI / 180, x = (32 + 19.4 * Math.sin(f)).toFixed(2), y = (31 - 19.4 * Math.cos(f)).toFixed(2);
      s += `<ellipse cx="${x}" cy="${y}" rx="2.3" ry="4.9" transform="rotate(${deg + side * 38} ${x} ${y})" fill="${c}"/>`;
    }
    return s;
  }
  const SEASON_ART = {
    winter: (c) => `<g stroke="${c}" stroke-width="1.5" stroke-linecap="round" fill="none">${[0, 60, 120].map(r => `<g transform="rotate(${r} 32 31)"><path d="M32 23.6V38.4M29.8 25.4 32 27.4 34.2 25.4M29.8 36.6 32 34.6 34.2 36.6"/></g>`).join('')}</g>`,
    spring: (c) => `${[0, 72, 144, 216, 288].map(r => `<ellipse cx="32" cy="26.6" rx="3.2" ry="4.4" transform="rotate(${r} 32 31)" fill="${c}"/>`).join('')}<circle cx="32" cy="31" r="2.4" fill="#ffd95a"/>`,
    summer: (c) => `${rays(32, 31, 12, 8.6, c, 0.95)}<circle cx="32" cy="31" r="4.4" fill="${c}"/>`,
    autumn: (c) => `<path d="M32 22.6 33.6 26.6 37.4 25 36.4 29 40.2 29.8 37 32.6 38.6 35.2 34.4 34.8 33 38.6H31L29.6 34.8 25.4 35.2 27 32.6 23.8 29.8 27.6 29 26.6 25 30.4 26.6Z" fill="${c}"/><path d="M32 38.6V41" stroke="${c}" stroke-width="1.2"/>`,
  };
  function grandArt(season, inner, mark, ribbon) {
    return {
      defs: k => lin(`${k}m`, GOLD, 1, 1) + rad(`${k}r`, [[0, '#fff6d0', 0.45], [1, '#fff6d0', 0]]) + rad(`${k}i`, [[0, inner[0]], [1, inner[1]]], 0.4, 0.35, 0.7),
      art: k => `
      <circle cx="32" cy="31" r="25" fill="url(#${k}r)"/>
      <g filter="url(#${k}s)">
        <path d="M24.6 44 19.6 58.4 24 56.4 26.4 60.4 30.6 46.4ZM39.4 44 44.4 58.4 40 56.4 37.6 60.4 33.4 46.4Z" fill="${ribbon}"/>
        <g opacity=".95">${laurel(`url(#${k}m)`)}</g>
        <circle cx="32" cy="31" r="13" fill="url(#${k}m)" stroke="#7a4c10" stroke-width=".7"/>
        <circle cx="32" cy="31" r="10.4" fill="url(#${k}i)"/>
        ${SEASON_ART[season](mark)}
        <path d="M23.6 26.4A9.6 9.6 0 0 1 30 21.8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>
      </g>
      ${tw([[10, 12, 1.5, 0.85], [54, 14, 1.1, 0.7], [53, 50, 1, 0.55]])}` };
  }
  // falling things for a festival's sky
  const motes = (pts, fill) => pts.map(([x, y, r, o = 0.8]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${o}"/>`).join('');
  const heart = (x, y, s, fill, o = 1) => `<path d="M${x} ${y + 3.2 * s}C${x - 4.6 * s} ${y + 0.2 * s} ${x - 4.2 * s} ${y - 3.4 * s} ${x - 1.8 * s} ${y - 3.4 * s}C${x - 0.8 * s} ${y - 3.4 * s} ${x} ${y - 2.6 * s} ${x} ${y - 1.8 * s}C${x} ${y - 2.6 * s} ${x + 0.8 * s} ${y - 3.4 * s} ${x + 1.8 * s} ${y - 3.4 * s}C${x + 4.2 * s} ${y - 3.4 * s} ${x + 4.6 * s} ${y + 0.2 * s} ${x} ${y + 3.2 * s}Z" fill="${fill}" opacity="${o}"/>`;
  const blossom = (x, y, r, c, mid = '#ffe17a') => `${[0, 72, 144, 216, 288].map(a => `<ellipse cx="${x}" cy="${(y - r * 0.55).toFixed(2)}" rx="${(r * 0.42).toFixed(2)}" ry="${(r * 0.58).toFixed(2)}" transform="rotate(${a} ${x} ${y})" fill="${c}"/>`).join('')}<circle cx="${x}" cy="${y}" r="${(r * 0.22).toFixed(2)}" fill="${mid}"/>`;

  const EVENT = [
    Object.assign({ id: 'cup-gold', name: 'Champion’s Cup', g: 7, metal: 'gold', short: 'A tournament prize', how: 'Won for first place in a Major cup or a Grand Tournament', c: ['#2b4f86', '#0b1a3a'] }, cupArt('gold', 3)),
    Object.assign({ id: 'cup-silver', name: 'Silver Cup', g: 7, metal: 'silver', short: 'A tournament prize', how: 'Won for second place in a Major cup or a Grand Tournament', c: ['#335070', '#0d1a2c'] }, cupArt('silver', 2)),
    Object.assign({ id: 'cup-bronze', name: 'Bronze Cup', g: 7, metal: 'bronze', short: 'A tournament prize', how: 'Won for third place in a Major cup or a Grand Tournament', c: ['#4a3a5a', '#160f22'] }, cupArt('bronze', 1)),
    Object.assign({ id: 'grand-winter', name: 'Winter Laurels', g: 7, hol: 'grandwinter', short: 'A Grand Tournament prize', how: 'Won on the podium of the Winter Grand', c: ['#2e5a94', '#0b1938'] }, grandArt('winter', ['#cfeaff', '#5f9fdc'], '#ffffff', '#3f7ac4')),
    Object.assign({ id: 'grand-spring', name: 'Spring Laurels', g: 7, hol: 'grandspring', short: 'A Grand Tournament prize', how: 'Won on the podium of the Spring Grand', c: ['#3c8a52', '#0f2e1a'] }, grandArt('spring', ['#e6ffd8', '#7cc46a'], '#ffc4dc', '#3f9a5a')),
    Object.assign({ id: 'grand-summer', name: 'Summer Laurels', g: 7, hol: 'grandsummer', short: 'A Grand Tournament prize', how: 'Won on the podium of the Summer Grand', c: ['#1f86b0', '#0a3050'] }, grandArt('summer', ['#fff3c2', '#f4a42a'], '#fff7d6', '#e0762a')),
    Object.assign({ id: 'grand-autumn', name: 'Autumn Laurels', g: 7, hol: 'grandautumn', short: 'A Grand Tournament prize', how: 'Won on the podium of the Autumn Grand', c: ['#a2481c', '#3a1206'] }, grandArt('autumn', ['#ffe2b8', '#d9692a'], '#9a2a10', '#b8461c')),

    { id: 'fest-yule', name: 'Yuletide Wreath', g: 6, hol: 'yule', short: 'A festival prize', how: 'Every task of the Yuletide Lights done', c: ['#9c1c32', '#3a0610'],
      defs: k => lin(`${k}f`, [[0, '#e8333f'], [0.14, '#e8333f'], [0.14, '#fff6ee'], [0.3, '#fff6ee'], [0.3, '#e8333f'], [0.46, '#e8333f'], [0.46, '#fff6ee'], [0.62, '#fff6ee'], [0.62, '#e8333f'], [0.78, '#e8333f'], [0.78, '#fff6ee'], [1, '#fff6ee']], 1, 0.5) + glowDef(k, '#ffe7a0', 1.4),
      art: k => `
      ${motes([[10, 12, 1.2], [22, 7, 0.9], [50, 9, 1.3], [56, 22, 0.9], [8, 30, 0.8], [57, 44, 1.1], [13, 52, 1]], '#fff')}
      <g filter="url(#${k}s)">
        <circle cx="32" cy="33" r="17" fill="none" stroke="#1f6a3a" stroke-width="7"/>
        <circle cx="32" cy="33" r="17" fill="none" stroke="#2f9a54" stroke-width="3.4" stroke-dasharray="3 2.6"/>
        ${[[19, 24], [45.6, 23], [16.2, 39.4], [47.6, 41], [26, 49.4], [40, 49.4], [32, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="#ff3b4a" stroke="#7a0a16" stroke-width=".4"/>`).join('')}
        <path d="M32 48 25 55.6 28.6 55.8 29.6 59 32 51.8 34.4 59 35.4 55.8 39 55.6Z" fill="#e8333f"/><circle cx="32" cy="49.6" r="2.6" fill="#ff4a5a"/>
        <g transform="translate(31.4 33) scale(.64)"><path d="${FISH}" fill="url(#${k}f)" stroke="#8a1020" stroke-width="1.1"/><circle cx="11" cy="-1.6" r="1.7" fill="#2a0a10"/></g>
      </g>
      <g filter="url(#${k}g)">${star(32, 9, 3.4, '#ffe58a')}</g>` },

    { id: 'fest-newyear', name: 'First Light', g: 6, hol: 'newyear', short: 'A festival prize', how: 'Every task of First Light done, at New Year', c: ['#1c1a4e', '#070616'],
      defs: k => lin(`${k}t`, [[0, '#1d3f7a'], [0.5, '#5a86c8'], [0.56, '#e4ecf6'], [1, '#ffffff']]) + rad(`${k}u`, [[0, '#ffd86a'], [0.6, '#ff8a3a'], [1, '#ff8a3a', 0]]),
      art: k => {
        const burst = (x, y, r, c) => { let d = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; d += `M${(x + r * 0.35 * Math.cos(a)).toFixed(1)} ${(y + r * 0.35 * Math.sin(a)).toFixed(1)}L${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`; } return `<path d="${d}" stroke="${c}" stroke-width="1.3" stroke-linecap="round"/>${motes(Array.from({ length: 12 }, (_, i) => [+(x + r * 1.15 * Math.cos(i * Math.PI / 6 + 0.26)).toFixed(1), +(y + r * 1.15 * Math.sin(i * Math.PI / 6 + 0.26)).toFixed(1), 0.6, 0.9]), c)}`; };
        return `
      ${burst(17, 15, 8.4, '#ffd86a')}${burst(47, 12, 6.4, '#ff8ac8')}${burst(50, 30, 4.4, '#8ae0ff')}
      <circle cx="32" cy="50" r="15" fill="url(#${k}u)"/>
      ${water(48, '#0e1c46', 1, 1.4, 4)}<path d="M18 52H46M22 55.6H42" stroke="#ffcf6a" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>
      <g filter="url(#${k}s)" transform="translate(31 36) rotate(-22) scale(.62)">
        <path d="${FISH}" fill="url(#${k}t)"/><path d="M-2-7.2-6-13 3-8Z" fill="#244a8a"/><path d="M-4 6.6-6 11.4 1 7.4Z" fill="#244a8a"/>
        <path d="M-10 6.4-8.4 4.4M-12 5.2-10.6 3.2M-8 7.2-6.4 5.2" stroke="#ffd23a" stroke-width="1.4"/><circle cx="11.4" cy="-1.4" r="1.6" fill="#0a1430"/>
      </g>`;
      } },

    { id: 'fest-lunar', name: 'Lantern Ranchu', g: 6, hol: 'lunar', short: 'A festival prize', how: 'Every task of the Lantern Festival done, at Lunar New Year', c: ['#a3141e', '#3a0408'],
      defs: k => rad(`${k}l`, [[0, '#ffcf6a'], [0.45, '#f0442a'], [1, '#9c0c14']], 0.42, 0.42, 0.7) + rad(`${k}o`, [[0, '#fff0b0'], [0.5, '#ff9a2a'], [1, '#d4501a']], 0.4, 0.35, 0.7) + glowDef(k, '#ffb44a', 2.2),
      art: k => {
        const lantern = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-14V-9" stroke="#3a1a10" stroke-width="1"/><rect x="-4" y="-9.6" width="8" height="2.4" rx=".8" fill="#e8b23c"/>
          <ellipse cx="0" cy="0" rx="9" ry="8" fill="url(#${k}l)"/><path d="M-4.6-6.8Q-6.8 0-4.6 6.8M4.6-6.8Q6.8 0 4.6 6.8M0-8V8" fill="none" stroke="#7a0a10" stroke-opacity=".5" stroke-width=".8"/>
          <rect x="-4" y="7.2" width="8" height="2.4" rx=".8" fill="#e8b23c"/><path d="M-1.6 9.6-2 16M0 9.6V17M1.6 9.6 2 16" stroke="#e8b23c" stroke-width=".9"/></g>`;
        return `
      <path d="M-2 4Q32 14 66 4" fill="none" stroke="#2a0a06" stroke-width="1.2"/>
      <g filter="url(#${k}g)">${lantern(16, 19, 1)}${lantern(48, 16, 0.85)}</g>
      ${motes([[30, 10, 0.9], [36, 22, 0.7], [8, 36, 0.8], [57, 34, 0.9]], '#ffd86a')}
      <g filter="url(#${k}s)" transform="translate(33 45)">
        <path d="M-9 0C-15-8-22-4-22 2-22 8-15 10-9 3Z" fill="#ffb24a" opacity=".85"/><path d="M-9 1C-14 6-19 12-14 13-10 14-8 8-8 4Z" fill="#ff9a3a" opacity=".8"/>
        <ellipse cx="0" cy="0" rx="12" ry="9.4" fill="url(#${k}o)"/>
        <path d="M5-8.6C9-9 12.4-5.6 12.4-1.6 10-2.6 7.6-4 5-8.6Z" fill="#ff5a2a"/>
        <circle cx="7.4" cy="-1" r="1.6" fill="#2a0a06"/><circle cx="7.9" cy="-1.5" r=".5" fill="#fff"/>
        <path d="M-2 8C-1 12 2 12 3 8.6" fill="#ffb24a"/>
        <path d="M-6-5Q0-8 4-6" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>
      </g>`;
      } },

    { id: 'fest-heart', name: 'Sweethearts', g: 6, hol: 'heart', short: 'A festival prize', how: 'Every task of Sweethearts’ Tide done, at Valentine’s', c: ['#c43a6e', '#4a0a24'],
      defs: k => lin(`${k}f`, [[0, '#ffd2dc'], [1, '#f07a9a']]) + glowDef(k, '#ffd0e0', 1.8),
      art: k => `
      ${heart(12, 14, 1, '#ff9ab8', 0.5)}${heart(52, 50, 0.8, '#ff9ab8', 0.45)}${heart(54, 12, 0.6, '#ffd0e0', 0.55)}${heart(10, 48, 0.7, '#ffd0e0', 0.4)}
      <g filter="url(#${k}g)">${heart(32, 19, 2.2, '#ff3d6e')}</g>
      <g filter="url(#${k}s)">
        <g transform="translate(21.6 38) scale(.56)"><path d="${FISH}" fill="url(#${k}f)"/><path d="M4-6.6-4-12.4 0-6Z" fill="#f07a9a"/><circle cx="11" cy="-1.6" r="1.7" fill="#4a0a24"/><path d="M17 0.2Q19.6 1 17.6 2.4" fill="none" stroke="#c43a6e" stroke-width="1.4"/></g>
        <g transform="translate(42.4 38) scale(-.56 .56)"><path d="${FISH}" fill="url(#${k}f)"/><path d="M4-6.6-4-12.4 0-6Z" fill="#f07a9a"/><circle cx="11" cy="-1.6" r="1.7" fill="#4a0a24"/><path d="M17 0.2Q19.6 1 17.6 2.4" fill="none" stroke="#c43a6e" stroke-width="1.4"/></g>
      </g>
      ${motes([[32, 32, 1], [30, 28.6, 0.7], [34.6, 26, 0.6]], '#fff', 0.7)}
      ${water(52, '#7a1440', 0.6, 1.4, 4)}` },

    { id: 'fest-hanami', name: 'Blossom Masu', g: 6, hol: 'hanami', short: 'A festival prize', how: 'Every task of Blossom Week done', c: ['#7a3a6c', '#24081e'],
      defs: k => lin(`${k}f`, [[0, '#5a6a8a'], [0.45, '#c2a0b8'], [0.6, '#ffd6e2'], [1, '#fff8fa']]),
      art: k => `
      <path d="M-2 10C10 12 18 9 28 13 36 16 44 13 50 16M28 13C30 7 34 5 38 4M14 11C14 16 17 19 21 20" fill="none" stroke="#3a1a1a" stroke-width="2.2" stroke-linecap="round"/>
      ${blossom(8, 12, 4.6, '#ffc4d8')}${blossom(22, 18, 4, '#ffd8e6')}${blossom(31, 11, 4.4, '#ffb8d0')}${blossom(40, 5, 3.6, '#ffd8e6')}${blossom(48, 17, 4.2, '#ffc4d8')}
      ${[[16, 30, 25], [52, 30, -30], [10, 44, 60], [44, 52, 10], [56, 42, -50]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="2.2" transform="rotate(${r} ${x} ${y})" fill="#ffc4d8" opacity=".85"/>`).join('')}
      ${water(48, '#3a1438', 0.6, 1.4, 4)}
      <g filter="url(#${k}s)" transform="translate(32 41) rotate(-8) scale(.66)">
        <path d="${FISH}" fill="url(#${k}f)"/>
        <path d="M-10 0H14" stroke="#ff8ab0" stroke-width="2.6" stroke-linecap="round" opacity=".55"/>
        ${motes([[-6, -4, 1], [0, -5, 1], [6, -4.6, 1], [-2, -2.4, 0.8]], '#3a2a4a', 0.6)}
        <circle cx="11.6" cy="-1.4" r="1.6" fill="#1a0a14"/>
      </g>` },

    { id: 'fest-midsummer', name: 'Midsummer Dorado', g: 6, hol: 'midsummer', short: 'A festival prize', how: 'Every task of the Midsummer Sun done', c: ['#1a8ab8', '#06324e'],
      defs: k => rad(`${k}u`, [[0, '#fff8d0'], [0.55, '#ffd257'], [1, '#ffb02a']]) + lin(`${k}f`, [[0, '#2aa86a'], [0.45, '#b8d84a'], [1, '#ffe24a']]) + glowDef(k, '#fff0a0', 2.4),
      art: k => `
      <g filter="url(#${k}g)">${rays(40, 20, 16, 17, '#ffe58a', 0.55)}<circle cx="40" cy="20" r="9.6" fill="url(#${k}u)"/></g>
      ${water(46, '#0a4a72', 1, 1.6, 4)}<path d="${wavesPath(46, 1.6, 4)}" fill="none" stroke="#bff2ff" stroke-opacity=".6" stroke-width=".9"/>
      ${motes([[14, 46, 1.2], [19, 42, 0.9], [11, 40, 0.7]], '#dffaff', 0.85)}
      <g filter="url(#${k}s)" transform="translate(26 36) rotate(-34) scale(.7)">
        <path d="M13 1C14-5 10-10 4-10.6-4-11-10-8-12-2.6L-19-8.4Q-16.6 0-19 8.4L-12 2.6C-6 8.6 10 8.2 13 1Z" fill="url(#${k}f)"/>
        <path d="M10-9.6Q0-14-12-4" fill="none" stroke="#1a8a5a" stroke-width="2.6" stroke-linecap="round"/>
        ${motes([[-4, -2, 0.9], [2, -4, 0.9], [-8, 1, 0.8], [4, 2, 0.8]], '#1a7aa0', 0.8)}
        <circle cx="8.6" cy="-3" r="1.5" fill="#0a2a1a"/>
      </g>` },

    { id: 'fest-harvest', name: 'Harvest Moon', g: 6, hol: 'harvest', short: 'A festival prize', how: 'Every task of the Harvest Moon done', c: ['#3a2a66', '#0e0820'],
      defs: k => rad(`${k}u`, [[0, '#fff0c0'], [0.6, '#ffc25a'], [1, '#f0862a']], 0.42, 0.4, 0.7) + glowDef(k, '#ffc870', 3),
      art: k => `
      ${tw([[10, 10, 1.2, 0.8], [54, 8, 1, 0.7], [8, 30, 0.8, 0.6], [57, 30, 0.9, 0.6]])}
      <g filter="url(#${k}g)"><circle cx="34" cy="27" r="15.6" fill="url(#${k}u)"/></g>
      ${motes([[28, 22, 2.4, 0.18], [39, 30, 3, 0.15], [36, 18, 1.4, 0.18]], '#b8601a')}
      <g transform="translate(34 29) rotate(-6) scale(.62)" opacity=".92"><path d="M18 1C12-12-4-14-12-4L-19-8.4Q-16.6 0-19 8.4L-12 4C-4 14 12 12 18 1Z" fill="#3a1a2a"/><path d="M2-11-4-17 6-12Z" fill="#3a1a2a"/></g>
      ${water(50, '#140a2c', 1, 1.2, 4)}<path d="M22 53H46M27 56.4H41" stroke="#ffc25a" stroke-opacity=".5" stroke-width="1.1" stroke-linecap="round"/>
      <g stroke="#e8b04a" stroke-width="1.1" stroke-linecap="round" fill="none">
        <path d="M9 60C10 50 11 42 10.4 36M14 60C14 52 16 44 18 39M5 60C5 52 4 46 2 42"/>
      </g>
      <g fill="#e8b04a">${[[10.4, 36, -6], [18, 39, 20], [2, 42, -24]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="4" transform="rotate(${r} ${x} ${y})"/>`).join('')}</g>` },

    { id: 'fest-hallow', name: 'Hallow Lantern', g: 6, hol: 'hallow', short: 'A festival prize', how: 'Every task of Hallowtide done, at Halloween', c: ['#3a1a5a', '#0c0418'],
      defs: k => rad(`${k}p`, [[0, '#ffb24a'], [0.6, '#f0721a'], [1, '#a83a0a']], 0.42, 0.38, 0.7) + glowDef(k, '#ffb040', 1.8),
      art: k => `
      <path d="M48 7A8.4 8.4 0 1 0 56.4 17.6 6.8 6.8 0 1 1 48 7Z" fill="#fff0c8" opacity=".9"/>
      <path d="M12 16q3-3 6 0q-3-1.4-6 0ZM20 10q2.4-2.4 4.8 0q-2.4-1.2-4.8 0Z" fill="#0c0418" opacity=".9"/>
      ${tw([[9, 30, 1, 0.6], [56, 32, 0.9, 0.5]], '#ffd8a0')}
      <g filter="url(#${k}s)">
        <path d="M32 25.6C33 21 35.6 19 38.6 18.6" fill="none" stroke="#3a5a1a" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="22" cy="40" rx="11" ry="13" fill="url(#${k}p)"/><ellipse cx="42" cy="40" rx="11" ry="13" fill="url(#${k}p)"/>
        <ellipse cx="32" cy="40" rx="11" ry="14" fill="url(#${k}p)"/>
        <path d="M27 27.4Q24 40 27 52.4M37 27.4Q40 40 37 52.4" fill="none" stroke="#a83a0a" stroke-opacity=".5" stroke-width="1"/>
      </g>
      <g filter="url(#${k}g)" fill="#ffe27a">
        <path d="${FISH}" transform="translate(24.4 36) scale(.2)"/><path d="${FISH}" transform="translate(39.6 36) scale(-.2 .2)"/>
        <path d="M22 44.4Q32 51 42 44.4L39.4 45.6 38 48 36 46.6 32 48.6 28 46.6 26 48 24.6 45.6Z"/>
      </g>` },
  ];

  /* ================= The frames ================= */
  const RIMS = {
    5: { stops: [[0, '#ffffff'], [0.2, '#cddcfb'], [0.45, '#7189c2'], [0.62, '#eef4ff'], [0.82, '#93acdc'], [1, '#5d73aa']], edge: '#16204a' },
    4: { stops: [[0, '#fff7fc'], [0.22, '#dccbff'], [0.45, '#c8f2ff'], [0.66, '#ffdcee'], [0.85, '#efe4ff'], [1, '#b9a6dc']], edge: '#4b3d6b' },
    // a festival's: rose gold and coral; a tournament's: gold (or the cup's own metal)
    6: { stops: [[0, '#fff6e6'], [0.22, '#ffc98a'], [0.45, '#e2566e'], [0.64, '#ffe2b0'], [0.84, '#f08a6a'], [1, '#a83a52']], edge: '#4a1220' },
    7: METAL.gold.rim,
  };
  const OUTER = 'M15 0H49A15 15 0 0 1 64 15V49A15 15 0 0 1 49 64H15A15 15 0 0 1 0 49V15A15 15 0 0 1 15 0Z';
  const INNER = 'M15.4 3.4H48.6A12 12 0 0 1 60.6 15.4V48.6A12 12 0 0 1 48.6 60.6H15.4A12 12 0 0 1 3.4 48.6V15.4A12 12 0 0 1 15.4 3.4Z';
  function frame(a, k) {
    const R = (a.metal && METAL[a.metal].rim) || RIMS[a.g];
    const orn = a.g >= 6
      ? star(32, 60.4, 4.2, `url(#${k}o)`, 1, ` stroke="${R.edge}" stroke-opacity=".55" stroke-width=".6"`)
      : a.g === 5
      ? `<circle cx="32" cy="60.6" r="3.6" fill="url(#${k}o)" stroke="${R.edge}" stroke-opacity=".6" stroke-width=".6"/><path d="M33 58.2a2.6 2.6 0 1 0 0 4.8 2.2 2.6 0 0 1 0-4.8Z" fill="#fffbe8"/>`
      : `<circle cx="27" cy="61.3" r="1.4" fill="url(#${k}o2)"/><circle cx="37" cy="61.3" r="1.4" fill="url(#${k}o2)"/><circle cx="32" cy="60.8" r="3.1" fill="url(#${k}o2)" stroke="${R.edge}" stroke-opacity=".4" stroke-width=".5"/>`;
    return `<svg class="av-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs>${lin(`${k}b`, [[0, a.c[0]], [1, a.c[1]]])}${lin(`${k}o`, R.stops, 1, 1)}${rad(`${k}o2`, PEARL, 0.35, 0.3, 0.7)}<clipPath id="${k}c"><path d="${INNER}"/></clipPath>${shadowDef(k)}${a.defs ? a.defs(k) : ''}</defs>
      <g clip-path="url(#${k}c)"><rect width="64" height="64" fill="url(#${k}b)"/><ellipse cx="14" cy="4" rx="40" ry="22" fill="#fff" opacity=".08"/>${a.art(k)}<path d="${INNER}" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="2.4"/></g>
      <path d="${OUTER}${INNER}" fill="url(#${k}o)" fill-rule="evenodd"/>
      <path d="${INNER}" fill="none" stroke="${R.edge}" stroke-opacity=".6" stroke-width=".7"/><path d="${OUTER}" fill="none" stroke="${R.edge}" stroke-opacity=".45" stroke-width=".8"/>
      <path d="M1.7 15A13.3 13.3 0 0 1 15 1.7H40" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".6" stroke-linecap="round"/>
      ${orn}${glint(5.4, 5.4, 2.6, '#fff', 0.95, 'av-tw')}${glint(58.6, 58.4, 1.9, '#fff', 0.75, 'av-tw')}</svg>`;
  }

  const BY = {};
  for (const a of BASIC) BY[a.id] = a;
  for (const a of PREMIUM) BY[a.id] = Object.assign(a, { prem: true });
  for (const a of EVENT) BY[a.id] = Object.assign(a, { prem: true, ev: true });

  function svg(id) {
    const a = BY[id] || BASIC[0], k = `av${(++seq).toString(36)}`;
    if (a.prem) return frame(a, k);
    return tile(k, a.c[0], a.c[1], a.art(k), a.defs ? a.defs(k) : '');
  }

  // one picked from a name: the same for everyone who sees it
  function forName(name) {
    let h = 2166136261;
    for (const ch of String(name || '')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    return BASIC[(h >>> 0) % BASIC.length].id;
  }
  const valid = id => typeof id === 'string' && !!BY[id];
  function html(id, cls = '', label = '') {
    const a = BY[id] || BASIC[0];
    return `<span class="av${a.prem ? ` av-prem av-g${a.g}` : ''}${cls ? ` ${cls}` : ''}" data-av="${a.id}"${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'}>${svg(a.id)}</span>`;
  }
  // a premium one not yet earned: its frame, and a question in the dark
  const LOCK = { 5: ['#b4cbf3', '#2b3758', '#111725'], 4: ['#eadcff', '#3b3354', '#16132a'], 6: ['#ffc6b0', '#4a2430', '#1a0a10'], 7: ['#ffe2a0', '#3e3018', '#16100a'] };
  function locked(g, cls = '', metal) {
    const [c, c1, c2] = LOCK[g] || LOCK[5];
    const svgL = frame({ g, metal, c: [c1, c2], art: () => `
      <circle cx="32" cy="31" r="21" fill="${c}" opacity=".06"/>
      <path d="M24.6 24.2a7.4 7.4 0 1 1 11 6.5c-2.4 1.4-3.6 2.8-3.6 5.4v1.4" fill="none" stroke="${c}" stroke-opacity=".6" stroke-width="4.2" stroke-linecap="round"/>
      <circle cx="32" cy="45.2" r="2.7" fill="${c}" fill-opacity=".6"/>
      ${tw([[14, 15, 1.3, 0.5, c], [50, 47, 1.1, 0.45, c], [49, 15, 0.9, 0.35, c]])}` }, `av${(++seq).toString(36)}`);
    return `<span class="av av-locked av-g${g}${cls ? ` ${cls}` : ''}" aria-hidden="true">${svgL}</span>`;
  }

  /* ================= Earning them, and wearing one ================= */
  // the badge behind a premium avatar ('species-*': the top step of that ladder)
  function badgeOf(a) {
    if (!a.badge.endsWith('*')) return a.badge;
    if (a.bid) return a.bid;
    const pre = a.badge.slice(0, -1), L = typeof Badges !== 'undefined' ? Badges.list : [];
    let top = null;
    for (const b of L) if (b.id.startsWith(pre) && (!top || b.goal > top.goal)) top = b;
    return top ? (a.bid = top.id) : a.badge;
  }
  const forBadge = id => PREMIUM.find(a => badgeOf(a) === id) || null;
  // (a festival's or a tournament's: won in its week, kept in save.events.avs)
  const gotIt = (s, a) => (a.ev ? !!(s && s.events && Array.isArray(s.events.avs) && s.events.avs.includes(a.id)) : !!(s && s.ach && s.ach.got && s.ach.got[badgeOf(a)]));
  const earned = s => PREMIUM.concat(EVENT).filter(a => gotIt(s, a));
  const seenOf = s => (s && s.angler && Array.isArray(s.angler.avSeen) ? s.angler.avSeen : []);
  // earned, and not yet seen: these glow until you have been to look
  const fresh = s => { const seen = seenOf(s); return earned(s).filter(a => !seen.includes(a.id)); };
  const mayWear = (s, id) => valid(id) && (!BY[id].prem || gotIt(s, BY[id]));
  // the one an angler wears: their choice, or else the one their name picks
  function mine(s = api && api.getSave()) {
    const A = s && s.angler, id = A && A.av;
    return mayWear(s, id) ? id : forName(A ? A.name : '');
  }

  /* What another angler's record shows: its avatar, if the game knows it, or the one their name picks.
     On a leaderboard entry (board: true) a premium one must also be one its own figures could have
     earned (a Moon avatar for 5,000 fish on an entry with 40 fish is shown as the plain one). */
  const xpTo = L => { let t = 0; for (let i = 1; i < L; i++) t += xpForLevel(i); return t; };
  const NEED = {
    'catch-5000': n => n('caught') >= 5000, 'perfect-500': n => n('caught') >= 500, 'sold-2500': n => n('caught') >= 2500,
    'species-*': n => n('kinds') >= SPECIES_ORDER.filter(id => SPECIES[id]).length,
    'earned-1000000': n => n('sell') >= 1e6, 'found-250000': n => n('farm') >= 250000, 'days-100': n => n('days') >= 100,
    'level-60': n => n('xp') >= xpTo(MAX_LEVEL), 'level-50': n => n('xp') >= xpTo(50),
    'extreme-5': n => n('legend') >= 5, 'legendary-10': n => n('legend') >= 10, 'first-extreme': n => n('legend') >= 1,
    'perfect-legend': n => n('legend') >= 1, 'love-extreme': n => n('legend') >= 2, 'breed-shiny-legend': n => n('legend') >= 1,
    'shiny-wild': n => n('caught') >= 1, 'full-house': n => n('kept') >= 2, 'tiderun-30': n => n('days') >= 1,
  };
  function of(r, board = false) {
    const id = r && r.av, name = r && r.name;
    if (!valid(id)) return forName(name);
    const a = BY[id];
    if (!a.prem || !board || a.ev) return id;
    const n = k => (typeof r[k] === 'number' ? r[k] : 0), need = NEED[a.badge];
    return n('badges') >= 1 && (!need || need(n)) ? id : forName(name);
  }

  /* The cloud records (a leaderboard entry, your showcase, a note in a friend's visitors' book) carry
     the avatar you chose as `av`. Only a choice actually made is sent (none: the name picks it, the
     same for everyone). If the cloud turns a record down, it goes again without it (rules that don't
     know the field yet), and it stays off for ten minutes if that goes through. */
  let refusedAt = 0;
  function forCloud(s = api && api.getSave()) {
    const id = s && s.angler && s.angler.av;
    return id && mayWear(s, id) && !held() ? id : null;
  }
  // (the same goes for a showcase's list of badges, `ach`, which came with the same rules)
  const NEWER = ['av', 'ach'];
  async function write(data, put) {
    if (!data || !NEWER.some(k => k in data)) return put(data);
    try { return await put(data); } catch (e) {
      const bare = Object.assign({}, data);
      for (const k of NEWER) delete bare[k];
      const r = await put(bare);
      refusedAt = Date.now();
      return r;
    }
  }
  const held = () => Date.now() - refusedAt < 10 * 60e3;

  /* ================= Your angler: choosing one =================
     A sheet (#m-avatar) from your own picture in the Lodge (the Friends page and the Leaderboards), or
     from a badge in the scrapbook: you as others see you, your name, the twelve to choose from, and the
     ones earned with badges (the rest stay hidden: a frame and a question). Ones newly earned are
     uncovered as the sheet opens, with sparkle, and keep a glow while it is open. A tap wears one. */
  let api = null, reveal = [], revealed = false, editing = false, err = '', hint = '', hintEv = '';
  const $ = q => document.querySelector(q);
  const GRADE = { 5: 'Moon', 4: 'Pearl' };
  const EDIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5.5l3 3L9 18H6v-3z"/><path d="M13.5 7.5l3 3"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2 8.8-9.2"/></svg>';
  const waiting = () => (api ? fresh(api.getSave()).length : 0);
  const isOpen = () => { const m = $('#m-avatar'); return !!m && !m.hidden && !m.classList.contains('closing'); };

  function see(ids) {
    const A = Board.angler, seen = Array.isArray(A.avSeen) ? A.avSeen : (A.avSeen = []);
    let n = 0;
    for (const id of ids) if (BY[id] && BY[id].prem && !seen.includes(id)) { seen.push(id); n++; }
    if (n) { api.persist(); api.dot(); }
  }
  function wear(id) {
    const s = api.getSave();
    if (!mayWear(s, id)) return false;
    const A = Board.angler;
    see([id]);
    if (A.av === id) return true;
    A.av = id;
    api.persist();
    api.changed();
    return true;
  }

  function open(from) {
    if (!api || (api.canUse && !api.canUse())) return;
    reveal = fresh(api.getSave()).map(a => a.id);
    revealed = false; editing = false; err = ''; hint = ''; hintEv = '';
    render();
    revealed = true;
    api.openModal('#m-avatar', from);
    if (reveal.length) {
      // (uncovered: seen from now on, though they keep their glow while the sheet is open)
      see(reveal);
      const top = Math.max(...reveal.map(id => BY[id].g));
      setTimeout(() => { if (isOpen()) api.play('badge', top); }, 520);
      setTimeout(() => { const t = document.querySelector('#av-body .av-tile.fresh'); if (t && isOpen()) t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 260);
    }
  }

  function render() {
    const el = $('#av-body');
    if (!el) return;
    const s = api.getSave(), A = Board.angler, cur = mine(s), a = BY[cur], got = new Set(earned(s).map(x => x.id));
    const chosen = valid(A.av) && mayWear(s, A.av);
    const nameHTML = editing
      ? `<form class="av-name-form" data-av-act="save" autocomplete="off"><label for="av-name-in" class="sr-only">Your angler name</label>
          <span class="av-name-row"><input id="av-name-in" type="text" maxlength="20" spellcheck="false" value="${esc(A.name)}" aria-describedby="av-name-help"><button type="submit" class="primary-btn">Save</button><button type="button" class="text-btn" data-av-act="cancel">Cancel</button></span>
          <small id="av-name-help" class="${err ? 'bad' : ''}">${err ? esc(err) : '3 to 20 letters or numbers.'}</small></form>`
      : `<span class="av-name"><b>${esc(A.name)}</b><button type="button" class="lb-ibtn" data-av-act="edit" aria-label="Change your angler name">${EDIT}</button></span>`;
    const what = a.ev ? `<span class="av-what g${a.g}">${esc(a.short)}: <b>${esc(a.name)}</b></span>`
      : a.prem ? `<span class="av-what g${a.g}">Earned with a ${GRADE[a.g]} badge: <b>${esc(a.name)}</b></span>`
      : `<span class="av-what">${chosen ? esc(a.name) : 'Picked for you from your name. Choose any you like!'}</span>`;
    const level = api.levelOf ? api.levelOf(s.xp || 0) : 1;
    const hero = `<div class="av-hero"><span class="av-hero-pic">${html(cur, 'av-xl')}</span><div class="av-hero-text">${nameHTML}${what}
      <span class="av-seen" aria-hidden="true"><small>Others see</small><span class="avs-row">${html(cur, 'av-row')}<b>${esc(A.name)}</b><i>Lv ${level}</i></span></span></div></div>`;
    const tileHTML = x => {
      const on = x.id === cur && (chosen || !x.prem), isNew = reveal.includes(x.id);
      return `<button type="button" class="av-tile${on ? ' on' : ''}${x.prem ? ` prem g${x.g}` : ''}${isNew ? ` fresh${revealed ? ' shown' : ''}` : ''}" data-pick="${x.id}" aria-pressed="${on}" aria-label="${esc(x.name)}${x.ev ? `, ${esc(x.short)}` : x.prem ? `, earned with a ${GRADE[x.g]} badge` : ''}${isNew ? ', new' : ''}">
        ${html(x.id)}${isNew && !revealed ? `<span class="av-cover">${locked(x.g, '', x.metal)}</span>${'<i class="av-spark"></i>'.repeat(8)}` : ''}<i class="av-check" aria-hidden="true">${CHECK}</i>${x.prem ? `<small>${esc(x.name)}</small>` : ''}${isNew ? '<em class="av-newtag">New</em>' : ''}</button>`;
    };
    const lockedHTML = x => `<button type="button" class="av-tile locked prem g${x.g}" data-locked="${x.g}" aria-label="A hidden avatar, earned with a ${GRADE[x.g]} badge">${locked(x.g)}<small>${GRADE[x.g]} badge</small></button>`;
    const lockedEv = x => `<button type="button" class="av-tile locked prem g${x.g}" data-lockev="${x.id}" aria-label="${esc(x.name)}, not won yet">${locked(x.g, '', x.metal)}<small>${esc(x.name)}</small></button>`;
    const n = PREMIUM.filter(x => got.has(x.id)).length, nEv = EVENT.filter(x => got.has(x.id)).length;
    const evNew = EVENT.filter(x => reveal.includes(x.id));
    el.innerHTML = `${hero}
      <section class="av-sec"><h4>Choose your look</h4><div class="av-grid">${BASIC.map(tileHTML).join('')}</div></section>
      <section class="av-sec av-earned"><h4>Earned with badges <small>${n} of ${PREMIUM.length}</small></h4>
        ${reveal.length ? `<p class="av-news">${reveal.length === 1 ? 'A new avatar, uncovered by your latest badge!' : `${reveal.length} new avatars, uncovered by your badges!`} Wear ${reveal.length === 1 ? 'it' : 'one'} to show anglers everywhere.</p>`
          : `<p class="av-intro">Your grandest badges, most of the Moon ones and a few Pearl, each uncover an avatar of their own. They stay hidden until earned.</p>`}
        <div class="av-grid prem">${[
          // the new ones first, then the rest you have, then those still to find
          ...PREMIUM.filter(x => reveal.includes(x.id)), ...PREMIUM.filter(x => got.has(x.id) && !reveal.includes(x.id)), ...PREMIUM.filter(x => !got.has(x.id)),
        ].map(x => (got.has(x.id) ? tileHTML(x) : lockedHTML(x))).join('')}</div>
        <p class="av-hint" role="status">${esc(hint)}</p></section>
      <section class="av-sec av-earned av-events"><h4>Festivals and tournaments <small>${nEv} of ${EVENT.length}</small></h4>
        ${evNew.length ? `<p class="av-news">${evNew.length === 1 ? `Won this week: <b>${esc(evNew[0].name)}</b>!` : `${evNew.length} new prizes to wear!`} Nobody can have one any other way.</p>`
          : `<p class="av-intro">Won only in their own weeks: the cups and laurels for a place on a tournament's podium, and each festival's own for doing everything it asks. Tap one to see when it comes round.</p>`}
        <div class="av-grid prem">${EVENT.map(x => (got.has(x.id) ? tileHTML(x) : lockedEv(x))).join('')}</div>
        <p class="av-hint av-hint-ev" role="status">${esc(hintEv)}</p></section>`;
    if (editing) setTimeout(() => { const i = $('#av-name-in'); if (i) { i.focus(); i.select(); } }, 30);
  }

  function onClick(e) {
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      const id = pick.dataset.pick, was = mine();
      if (!wear(id)) return;
      hint = '';
      api.play(BY[id].prem ? 'badge' : 'select', BY[id].prem ? BY[id].g : undefined);
      if (id === was) return;
      render();
      const pic = document.querySelector('#av-body .av-hero-pic');
      if (pic && !UIFX.reduced()) { pic.classList.remove('pop'); void pic.offsetWidth; pic.classList.add('pop'); }
      return;
    }
    const lk = e.target.closest('[data-locked]');
    if (lk) {
      hint = `Still hidden: one of your ${GRADE[+lk.dataset.locked]} badges to come will uncover it.`;
      api.play('click');
      const h = document.querySelector('#av-body .av-hint');
      if (h) { h.textContent = hint; h.classList.remove('flash'); void h.offsetWidth; h.classList.add('flash'); }
      return;
    }
    const le = e.target.closest('[data-lockev]');
    if (le) {
      const x = BY[le.dataset.lockev], when = typeof Festival !== 'undefined' ? Festival.avWhen(x.id) : '';
      hintEv = `${x.name}: ${x.how.charAt(0).toLowerCase()}${x.how.slice(1)}.${when ? ` ${when}` : ''}`;
      api.play('click');
      const h = document.querySelector('#av-body .av-hint-ev');
      if (h) { h.textContent = hintEv; h.classList.remove('flash'); void h.offsetWidth; h.classList.add('flash'); }
      return;
    }
    const b = e.target.closest('[data-av-act]');
    if (!b || b.tagName === 'FORM') return;
    if (b.dataset.avAct === 'edit') { editing = true; err = ''; api.play('click'); render(); }
    else if (b.dataset.avAct === 'cancel') { editing = false; err = ''; api.play('click'); render(); }
  }
  function onSubmit(e) {
    if (!e.target.matches('form.av-name-form')) return;
    e.preventDefault();
    const v = Board.cleanName($('#av-name-in').value);
    if (!Board.NAME_RE.test(v)) { err = 'Use 3 to 20 letters or numbers (spaces, dots, dashes and apostrophes are fine too).'; render(); return; }
    if (!Board.nameOk(v)) { err = 'Please choose a different name.'; render(); return; }
    const A = Board.angler;
    editing = false; err = '';
    if (A.name !== v) { A.name = v; api.persist(); api.changed(); }
    api.play('select');
    render();
  }

  function init(a) {
    api = a;
    const m = $('#m-avatar');
    m.addEventListener('click', onClick);
    m.addEventListener('submit', onSubmit);
  }

  return {
    BASIC, PREMIUM, EVENT, BY, svg, html, locked, forName, valid, of, mine, forBadge, forCloud, write, held, waiting, wear, open, init,
    badgeOf, earned: () => (api ? earned(api.getSave()) : []),
    name: id => (BY[id] ? BY[id].name : ''),
    get isOpen() { return isOpen(); },
  };
})();

/* Tidesong — the Driftwood Market: bait, gear and aquariums. Fish are kept and sold in the aquarium
   itself (js/tank.js). game.js hands it an api object; all state lives in the shared save. */
'use strict';

const Shop = (() => {
  let api = null;
  let tab = 'bait';
  let theme = 'all';
  const FILTERS = [{ id: 'all', name: 'All' }, ...Gear.THEMES, { id: 'heirloom', name: 'Heirloom' }];
  const matches = (g, f) => f === 'all' || (f === 'heirloom' ? !!g.heir : g.theme === f);
  const themeName = id => (Gear.THEMES.find(x => x.id === id) || { name: '' }).name;
  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const $ = s => document.querySelector(s);
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const pearls = n => `<span class="pearl" aria-hidden="true"></span>${fmt(n)}`;
  // a price, less any sale on that kind of thing this week (js/events.js), and how it reads: the old
  // price struck through beside the new one
  const cost = (kind, p) => Events.cost(kind, p);
  const priceHTML = (kind, p) => { const c = cost(kind, p); return c < p ? `<s class="was">${fmt(p)}</s>${pearls(c)}<em class="ev-off">−${Math.round(Events.off(kind) * 100)}%</em>` : pearls(p); };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const TABS = [
    { id: 'bait', label: 'Bait' },
    { id: 'rods', label: 'Rods' },
    { id: 'bobbers', label: 'Bobbers' },
    { id: 'lines', label: 'Lines' },
    { id: 'tanks', label: 'Aquariums' },
    { id: 'decor', label: 'Decor' },
    { id: 'stickers', label: 'Stickers' },
  ];

  function init(a) {
    api = a;
    const strip = $('#shop-tabs');
    strip.innerHTML = TABS.map(t => `<button type="button" role="tab" class="tab" data-tab="${t.id}" id="tab-${t.id}" aria-controls="shop-panel">${t.label}</button>`).join('');
    strip.addEventListener('click', e => {
      const b = e.target.closest('[data-tab]');
      if (!b || b.dataset.tab === tab) return;
      const order = TABS.map(t => t.id), dir = Math.sign(order.indexOf(b.dataset.tab) - order.indexOf(tab));
      tab = b.dataset.tab;
      api.play('click');
      markTabs();
      // if the panel is scrolled down, glide back up so the new section starts under the tabs (and, on a
      // phone, under the pinned header too); a phone's gear section then opens at your next upgrade
      const card = $('#shop-panel').closest('.card'), tabsEl = $('#shop-tabs');
      const top = Math.max(0, $('#shop-panel').offsetTop - tabsEl.offsetHeight - pinned() - 16);
      if (card.scrollTop > top) card.scrollTo({ top, behavior: UIFX.reduced() ? 'auto' : 'smooth' });
      UIFX.swap(card, $('#shop-panel'), () => { render(); nextUp(); }, dir);
    });
    $('#shop-panel').addEventListener('click', onClick);
    Tank.tipsOn($('#m-shop'));
  }

  function open(which, focus) {
    if (which && TABS.some(t => t.id === which)) tab = which;
    if (focus) theme = 'all';
    render();
    // (it opens at the top of its section, every time: or, for gear on a phone, at your next upgrade)
    $('#m-shop .card').scrollTop = 0;
    api.openModal('#m-shop');
    api.play('open');
    if (focus) spotlight(focus); else nextUp();
  }
  /* Opened from a message (the bait that ran out, the rod that got scuffed or broke, the Heirloom tier a
     level opened): the section it means, scrolled to the piece, which glows a moment so the eye finds it.
     focus is an item's id, or '#' and a tier's number. Already open, it changes section in place. */
  function show(which, focus) {
    if (!isOpen()) { open(which, focus); return; }
    if (focus) theme = 'all';
    if (which && TABS.some(t => t.id === which)) tab = which;
    markTabs();
    UIFX.morph($('#shop-panel').closest('.card'), render);
    if (focus) spotlight(focus); else { $('#shop-panel').closest('.card').scrollTop = 0; nextUp(); }
  }
  function spotlight(focus) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const panel = $('#shop-panel'), card = panel.closest('.card');
      const tier = /^#(\d)$/.exec(focus);
      const hit = tier ? null : [...panel.querySelectorAll('.item [data-id]')].find(x => x.dataset.id === focus);
      const el = tier ? document.getElementById(`tier-${tab}-${tier[1]}`) : hit && hit.closest('.item');
      if (!el || !card) return;
      // (measured by layout, not on screen: the menu may still be growing open from the message)
      const at = n => { let y = 0; for (; n; n = n.offsetParent) y += n.offsetTop; return y; };
      const tabsH = $('#shop-tabs').offsetHeight, y = at(el) - at(card) - card.clientTop;
      card.scrollTo({ top: Math.max(0, y - pinned() - tabsH - 12), behavior: UIFX.reduced() ? 'auto' : 'smooth' });
      const still = UIFX.reduced();
      el.classList.remove('spot', 'still'); void el.offsetWidth;
      el.classList.add('spot'); if (still) el.classList.add('still');
      setTimeout(() => el.classList.remove('spot', 'still'), still ? 3500 : 2800);
    }));
  }
  /* On a phone the market's header is pinned (its height, when it is); and a gear section opens scrolled
     to your next upgrade, the tier after the gear you're using, so buying the next rod is the same few
     taps every time (or, while the piece you're using is scuffed, to that piece and its Repair button).
     Scrolling up shows your kit and the tiers before. */
  const phone = () => window.matchMedia('(max-width: 600px)').matches;
  function pinned() { const h = $('#m-shop .sheet-head'); return h && getComputedStyle(h).position === 'sticky' ? h.offsetHeight : 0; }
  function nextUp() {
    if (!phone() || !Gear.SLOT[tab]) return;
    const s = api.save, cur = Gear.CATALOG[tab].find(g => g.id === s.equip[Gear.SLOT[tab]]) || Gear.CATALOG[tab][0];
    const n = cur.tier + (Gear.isScuffed(s, tab, cur.id) ? 0 : 1);
    requestAnimationFrame(() => {
      const sec = document.getElementById(`tier-${tab}-${n}`), card = $('#shop-panel').closest('.card');
      if (!sec || !card) return;
      const tabsH = $('#shop-tabs').offsetHeight, y = sec.getBoundingClientRect().top - card.getBoundingClientRect().top + card.scrollTop;
      card.scrollTop = Math.max(0, y - pinned() - tabsH - 4);
    });
  }

  const isOpen = () => !$('#m-shop').hidden;

  /* ---------- render ---------- */
  function markTabs() {
    document.querySelectorAll('#shop-tabs .tab').forEach(b => {
      const on = b.dataset.tab === tab, worn = !!Gear.CATALOG[b.dataset.tab] && Gear.scuffList(api.save, b.dataset.tab).length > 0;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.classList.toggle('on', on);
      // (a gear tab with a scuffed piece in it carries a small amber dot)
      b.classList.toggle('worn', worn);
      b.setAttribute('aria-label', `${TABS.find(t => t.id === b.dataset.tab).label}${worn ? ', something to repair' : ''}`);
    });
    const tabEl = document.querySelector(`#shop-tabs [data-tab="${tab}"]`);
    if (tabEl && tabEl.scrollIntoView) tabEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: UIFX.reduced() ? 'auto' : 'smooth' });
  }

  /* Re-render after a change inside the current section: the card glides to its new size. */
  const settle = () => UIFX.morph($('#shop-panel').closest('.card'), render);

  function render() {
    const s = api.save;
    $('#shop-pearls').innerHTML = pearls(s.pearls);
    markTabs();
    const panel = $('#shop-panel');
    panel.setAttribute('aria-labelledby', `tab-${tab}`);
    panel.innerHTML = tab === 'bait' ? renderBait() : tab === 'tanks' ? renderTanks() : tab === 'decor' ? renderDecor() : tab === 'stickers' ? renderStickers() : renderGear(tab);
    Tank.dropTip();
    requestAnimationFrame(() => paint(api.time()));
  }

  function oddsLine(loc, baitId) {
    const base = rarityOdds(loc, null), boosted = rarityOdds(loc, baitId);
    const f = v => (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)) + '%';
    return ['rare', 'epic', 'legendary', 'extreme'].filter(r => base[r]).map(r =>
      `<span><b style="color:${RARITIES[r].color}">${RARITIES[r].name}</b> ${f(base[r])} → ${f(boosted[r])}</span>`).join('');
  }

  function renderBait() {
    const s = api.save, loc = api.loc(), using = s.equip.bait;
    let html = `<p class="tab-note">Bait is used up each time a fish bites, caught or not. It never guarantees a rare catch, but it tilts the odds toward rarer fish and brings bites a little sooner. The figures below are for <b>${esc(loc.name)}</b>.</p><div class="items">`;
    html += `
      <article class="item no-bait${!using ? ' on' : ''}">
        <canvas class="item-art bait-art" data-bait="" aria-hidden="true"></canvas>
        <div class="item-body"><h4>No bait</h4><p>Fish the old-fashioned way. Bites come at their usual pace.</p></div>
        <div class="item-foot">${!using ? '<span class="on-pill">In use</span>' : '<button type="button" class="secondary-btn" data-action="use-bait" data-id="">Fish without bait</button>'}</div>
      </article>`;
    for (const id of BAIT_ORDER) {
      const B = BAITS[id], have = s.bait[id] || 0, on = using === id;
      const afford = s.pearls >= cost('bait', B.price);
      html += `
        <article class="item bait-item${on ? ' on' : ''}">
          <canvas class="item-art bait-art" data-bait="${id}" aria-hidden="true"></canvas>
          <div class="item-body">
            <h4>${B.name} <span class="have">You have ${have}</span></h4>
            <p>${B.blurb}</p>
            <div class="odds-legend">${oddsLine(loc, id)}</div>
            <p class="small">Bites come about ${Math.round((B.bite - 1) * 100)}% sooner.</p>
          </div>
          <div class="item-foot">
            <button type="button" class="buy-btn" data-action="buy-bait" data-id="${id}" ${afford ? '' : 'disabled'}>Buy ${B.pack} · ${priceHTML('bait', B.price)}</button>
            ${on ? '<span class="on-pill">In use</span>' : `<button type="button" class="secondary-btn" data-action="use-bait" data-id="${id}" ${have ? '' : 'disabled'}>Use</button>`}
            ${afford ? '' : `<span class="need">Need ${pearls(cost('bait', B.price) - s.pearls)} more</span>`}
          </div>
        </article>`;
    }
    return html + '</div>';
  }

  const pct = v => `${Math.round(v * 10) / 10}%`;

  /* The equipped piece for this slot, where it sits on the ladder, and what the whole kit adds to a fight. */
  function renderKit(kind) {
    const s = api.save, slot = Gear.SLOT[kind], cur = Gear.CATALOG[kind].find(g => g.id === s.equip[slot]) || Gear.CATALOG[kind][0];
    const T = Gear.TIERS, level = api.level(), P = api.perks();
    const owned = new Set(s.owned[kind].map(id => (Gear.CATALOG[kind].find(g => g.id === id) || {}).tier));
    const pips = T.map(t => {
      const state = t.n < cur.tier ? 'done' : t.n === cur.tier ? 'on' : 'ahead';
      const locked = t.level && level < t.level;
      const label = `${t.name}, ${t.pct ? `${pct(t.pct)} boost` : 'no boost'}${owned.has(t.n) ? ', owned' : ''}${locked ? `, opens at level ${t.level}` : ''}`;
      return `<li${t.n === 6 ? ' class="heir-start"' : ''}><button type="button" class="pip ${state}${t.heir ? ' heir' : ''}${owned.has(t.n) ? ' owned' : ''}${locked ? ' locked' : ''}" data-action="jump" data-tier="${t.n}" aria-label="${label}"${t.n === cur.tier ? ' aria-current="true"' : ''}>
        <i>${t.n ? t.mark : '•'}</i><span>${t.n ? `<em>${kind === 'lines' ? '−' : '+'}</em>${pct(t.pct)}` : '0%'}</span></button></li>`;
    }).join('');
    const nouns = { rods: 'rod', bobbers: 'bobber', lines: 'line' }, worn = Gear.isScuffed(s, kind, cur.id), perk = Gear.perkOf(kind, cur, worn);
    return `
      <div class="kit${worn ? ' worn' : ''}">
        <p class="kit-now"><span class="kit-label">Your ${nouns[kind]}</span><b>${esc(cur.name)}</b>
          <span class="kit-perk${cur.heir ? ' heir' : ''}${worn ? ' worn' : ''}">${T[cur.tier].name}${perk ? ` · ${Gear.perkText(perk)}` : ' · no boost yet'}</span>${worn ? `<span class="scuff-tag">Scuffed</span>${repairBtn(kind, cur, true)}` : ''}</p>
        <ol class="tier-track" style="--fill:${cur.tier / (T.length - 1)}">${pips}</ol>
        <p class="kit-all">Your whole kit in a fight: <b>band +${pct((P.band - 1) * 100)}</b> · <b>fill +${pct((P.fill - 1) * 100)}</b> · <b>drain −${pct((1 - P.drain) * 100)}</b></p>
      </div>`;
  }

  /* Repairing a scuffed piece: a fifth of its price (Gear.WEAR), and it is good as new. */
  const repairCost = g => cost('gear', Gear.repairPrice(g));
  function repairBtn(kind, g, small) {
    const c = repairCost(g), afford = api.save.pearls >= c;
    return `<button type="button" class="repair-btn${small ? ' small' : ''}" data-action="repair" data-kind="${kind}" data-id="${g.id}" aria-label="Repair ${g.name} for ${fmt(c)} Moonpearls" ${afford ? '' : 'disabled'}${afford ? '' : ` title="Need ${fmt(c - api.save.pearls)} more"`}>${WRENCH}<span class="rb-l">Repair ·</span><span class="rb-p">${priceHTML('gear', Gear.repairPrice(g))}</span></button>`;
  }
  const WRENCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.3 5.3L4 17l3 3 5.4-5.4a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>';

  function gearCard(kind, g) {
    const s = api.save, slot = Gear.SLOT[kind], level = api.level();
    const owned = s.owned[kind].includes(g.id), on = s.equip[slot] === g.id, worn = owned && Gear.isScuffed(s, kind, g.id);
    const locked = !owned && g.level && level < g.level;
    const afford = s.pearls >= cost('gear', g.price);
    let foot;
    if (on) foot = '<span class="on-pill">Equipped</span>';
    else if (owned) foot = `<button type="button" class="secondary-btn" data-action="equip" data-kind="${kind}" data-id="${g.id}">Equip</button>`;
    else if (locked) foot = `<span class="lock-pill">${LOCK}Opens at level ${g.level}</span>`;
    else foot = `<button type="button" class="buy-btn" data-action="buy-gear" data-kind="${kind}" data-id="${g.id}" ${afford ? '' : 'disabled'}>Buy · ${priceHTML('gear', g.price)}</button>${afford ? '' : `<span class="need">Need ${pearls(cost('gear', g.price) - s.pearls)} more</span>`}`;
    if (worn) foot += repairBtn(kind, g);
    const now = Gear.pctOf(g, worn);
    return `
        <article class="item gear${on ? ' on' : ''}${owned ? '' : ' unowned'}${g.heir ? ' heirloom' : ''}${worn ? ' worn' : ''}">
          <div class="art-wrap${worn ? ' worn' : ''}">
            <canvas class="item-art gear-art ${kind}" data-gear="${kind}" data-id="${g.id}"${worn ? ' data-worn="1"' : ''} aria-hidden="true"></canvas>
            <span class="theme-tag">${themeName(g.theme)}</span>
            ${g.pct ? `<span class="boost-tag${g.heir ? ' heir' : ''}${worn ? ' worn' : ''}">${Gear.perkShort(kind, now)}</span>` : ''}
          </div>
          <div class="item-body">
            <h4>${esc(g.name)}${g.heir ? '<span class="heir-tag">Heirloom</span>' : ''}${worn ? '<span class="scuff-tag">Scuffed</span>' : ''}</h4>
            ${worn ? `<p class="scuff-line">${Gear.perkShort(kind, now)} instead of ${Gear.perkShort(kind, g.pct).replace(/^\S+ /, '')}. Repair it before it breaks.</p>` : `<p>${esc(g.blurb)}</p>`}
          </div>
          <div class="item-foot">${foot}</div>
        </article>`;
  }

  function renderGear(kind) {
    const all = Gear.CATALOG[kind], level = api.level();
    const notes = {
      rods: 'Rods widen the green band. Every rod on a tier costs the same and gives the same boost, so choose whichever style you love.',
      bobbers: 'Bobbers make the meter fill faster while the fish is in your band. Every bobber on a tier costs the same and does the same.',
      lines: 'Lines slow the meter\u2019s drain when the fish slips out of your band. Every line on a tier costs the same and does the same.',
    };
    if (!all.some(g => matches(g, theme))) theme = 'all';
    let html = `<p class="tab-note">${notes[kind]}</p>${renderKit(kind)}`;
    html += `<div class="filters" role="group" aria-label="Filter by theme">${FILTERS.map(f => {
      const n = all.filter(g => matches(g, f.id)).length;
      if (!n) return '';
      return `<button type="button" class="filter${theme === f.id ? ' on' : ''}${f.id === 'heirloom' ? ' heir' : ''}" data-action="theme" data-id="${f.id}" aria-pressed="${theme === f.id}">${f.name}<span>${n}</span></button>`;
    }).join('')}</div>`;
    const order = Gear.THEMES.map(t => t.id);
    for (const T of Gear.TIERS) {
      const list = all.filter(g => g.tier === T.n && matches(g, theme)).sort((a, b) => order.indexOf(a.theme) - order.indexOf(b.theme));
      if (!list.length) continue;
      const locked = T.level && level < T.level;
      const cost = !T.n ? '<span class="tier-cost free">Where you began</span>'
        : `<span class="tier-cost">${locked ? `${LOCK}Level ${T.level} · ` : ''}${priceHTML('gear', T.price)}</span>`;
      html += `
      <section class="tier-group${T.heir ? ' heir' : ''}${locked ? ' locked' : ''}" id="tier-${kind}-${T.n}" aria-label="${T.name}">
        <header class="tier-head">
          <span class="tier-mark">${T.n ? T.mark : '•'}</span>
          <div class="tier-title"><b>${T.name}</b><span>${T.n ? Gear.perkText(Gear.CATALOG[kind].find(g => g.tier === T.n).perk) : 'No boost'}</span></div>
          ${cost}
        </header>
        <div class="items gear-grid">${list.map(g => gearCard(kind, g)).join('')}</div>
      </section>`;
    }
    return html;
  }

  /* Stickers: little fun things only for giving. Buy them here, then visit a friend's aquarium and tap
     Gift; your friend sticks them on their glass wherever they like. You can't stick your own: the only
     stickers on your tanks are ones friends have given you. */
  function renderStickers() {
    const s = api.save, have = s.stickers || {}, total = Object.values(have).reduce((a, n) => a + n, 0);
    let html = `<p class="tab-note">Stickers are for giving. Buy them here, then visit a friend's aquarium from the Anglers' Lodge and tap <b>Gift</b>: they go into your friend's gift box, and your friend sticks them on whichever glass they like, for every visitor to see. You can't stick them on your own tanks: the only stickers you'll have are ones friends give you. They're just for fun, and make no pearls.</p>
      <div class="tank-visit stick-visit"><span>${total ? `You have <b>${total}</b> ${total === 1 ? 'sticker' : 'stickers'} to give.` : 'You have no stickers to give yet.'}</span><button type="button" class="secondary-btn" data-action="lodge">Visit a friend</button></div>
      <div class="items sticker-grid">`;
    for (const S of Stickers.LIST) {
      const n = have[S.id] || 0, afford = s.pearls >= cost('sticker', S.price);
      html += `
        <article class="item sticker-item">
          <canvas class="item-art sticker-art" data-sticker="${S.id}" aria-hidden="true"></canvas>
          <div class="item-body"><h4>${esc(S.name)}</h4><p>${esc(S.about)}</p>${n ? `<span class="have">${n} to give</span>` : ''}</div>
          <div class="item-foot"><button type="button" class="buy-btn" data-action="buy-sticker" data-id="${S.id}" ${afford ? '' : 'disabled'}>Buy · ${priceHTML('sticker', S.price)}</button></div>
        </article>`;
    }
    return html + '</div>';
  }

  function renderTanks() {
    const s = api.save, cur = s.netTier, room = tanksRoom(cur), inTank = i => s.net.filter(f => (f.t | 0) === i).length;
    let html = `<p class="tab-note">Fish you keep live in your aquariums. Every tank you buy is yours to keep: each one adds its room to the tanks you already have, and is more elaborate than the last. Move fish between tanks whenever you like. Tanks are bought in order. <b>Happy fish make the most Moonpearls:</b> feed them, give them time to make friends, keep pairs of a kind together, and they will make about twice what hungry, lonely fish do; finer tanks please them a little more. <b>The three grand tanks</b> more than double your room, for pairs, families and collections. Past 80 fish, your fish share the moonlight, so each fish beyond 80 adds about half its pearls.</p>
      <div class="tank-visit"><span>${cur ? `Your <b>${cur + 1} tanks</b> hold` : `Your <b>${esc(TANKS[0].name)}</b> holds`} ${s.net.length} of ${room} fish.</span><button type="button" class="secondary-btn" data-action="visit">Visit your ${cur ? 'tanks' : 'tank'}</button></div>
      <div class="items tank-grid">`;
    TANKS.forEach((T, i) => {
      const state = i <= cur ? 'current' : i === cur + 1 ? 'next' : 'later';
      const afford = s.pearls >= cost('tank', T.price);
      let foot;
      if (state === 'current') foot = `<span class="on-pill">Yours · ${inTank(i)} of ${T.cap}</span><button type="button" class="secondary-btn" data-action="visit" data-t="${i}">Visit</button>`;
      else if (state === 'next') foot = `<button type="button" class="buy-btn" data-action="buy-tank" ${afford ? '' : 'disabled'}>Buy · ${priceHTML('tank', T.price)}</button>${afford ? '' : `<span class="need">Need ${pearls(cost('tank', T.price) - s.pearls)} more</span>`}`;
      else foot = `<span class="muted">${pearls(T.price)} · after the ${esc(TANKS[i - 1].name)}</span>`;
      html += `
        <article class="item tank-item ${state}${state === 'current' ? ' on' : ''}${T.grand ? ' grand' : ''}">
          <canvas class="item-art tank-art" data-tank="${T.id}" aria-hidden="true"></canvas>
          <div class="item-body">
            <h4>${esc(T.name)} <span class="have">${i <= cur ? '' : '+'}${T.cap} fish · ${Deco.CAP[T.id] || 0} decorations</span></h4>
            <p>${esc(T.blurb)}</p>
          </div>
          <div class="item-foot">${foot}</div>
        </article>`;
    });
    return html + '</div>';
  }

  /* Decorations, shown rather than told: each piece's picture, hearts for how much it pleases fish,
     icons for what fish do with it (and what a tap does), and a price. The words wait in tips. At the
     top, hearts making pearls, and each tank's spaces as a row of dots. */
  const HEART = on => `<svg class="dl-heart${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4C6 16.2 3 12.9 3 9.4 3 6.8 5 5 7.4 5c1.9 0 3.5 1 4.6 2.7C13.1 6 14.7 5 16.6 5 19 5 21 6.8 21 9.4c0 3.5-3 6.8-9 11z"/></svg>`;
  const PLEASE = ['Pleases fish a little', 'Pleases fish well', 'Delights fish'];
  const BOX = '<svg class="ln-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7h17v4h-17zM5 11v8.5h14V11M10 14.5h4"/></svg>';
  const dots = (n, cap) => `<span class="slot-dots" aria-hidden="true">${'<i class="on"></i>'.repeat(Math.min(n, cap))}${'<i></i>'.repeat(Math.max(0, cap - n))}</span>`;
  function renderDecor() {
    const s = api.save, decos = s.tank.decos || [], have = id => decos.filter(d => d.id === id).length;
    const stored = decos.filter(d => d.t < 0).length;
    const tanksHtml = TANKS.slice(0, s.netTier + 1).map((T, t) => {
      const n = decos.filter(d => d.t === t).length, cap = Deco.CAP[T.id] || 0;
      return `<span class="dv-tank" data-tip="${esc(`${T.name}: ${n} of ${cap}`)}">${dots(n, cap)}</span>`;
    }).join('');
    let html = `<div class="tank-visit deco-visit">
        <span class="deco-why" data-tip="Decorations please fish, and happier fish make more Moonpearls">${HEART(true)}<svg class="dv-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h14M13 7l5 5-5 5"/></svg><span class="pearl"></span></span>
        <span class="dv-tanks">${tanksHtml}${stored ? `<span class="dv-store" data-tip="In your storeroom">${BOX}<b>${stored}</b></span>` : ''}</span>
        <button type="button" class="secondary-btn" data-action="visit">Visit</button>
      </div>${renderLily()}<div class="items deco-grid">`;
    for (const D of Deco.LIST) {
      const n = have(D.id), afford = s.pearls >= cost('decor', D.price);
      html += `
        <article class="item deco-item">
          <div class="deco-art-wrap"><canvas class="item-art deco-art" data-deco="${D.id}" data-tip="${esc(Deco.about(D))}" aria-label="${esc(Deco.about(D))}"></canvas>${n ? `<span class="deco-have" data-tip="You have ${n}">×${n}</span>` : ''}</div>
          <div class="item-body">
            <h4>${esc(D.name)}</h4>
            <div class="deco-meta">
              <span class="delight" data-tip="${PLEASE[D.tier - 1]}. A second one in the same tank, half as much" aria-label="${PLEASE[D.tier - 1]}">${[1, 2, 3].map(i => HEART(i <= D.tier)).join('')}</span>
              <span class="deco-does">${Deco.chips(D)}</span>
            </div>
          </div>
          <div class="item-foot">
            <button type="button" class="buy-btn" data-action="buy-deco" data-id="${D.id}" ${afford ? '' : 'disabled'}>Buy · ${priceHTML('decor', D.price)}</button>
          </div>
        </article>`;
    }
    return html + '</div>';
  }

  /* The Moonlily: not a decoration to keep but one to give. Planted beside a mated pair it blooms for a
     night, and may bring them young; it is used up as it blooms. Dear, as it should be, and given now
     and then by the daily tides. */
  function renderLily() {
    const s = api.save, n = s.moonlilies || 0, afford = s.pearls >= cost('lily', LILY.price), P = Tank.pairs();
    const hint = P.n ? (P.free ? `${P.free === 1 ? 'One pair is' : `${P.free} pairs are`} ready for one` : 'Every pair has one blooming') : 'For a mated pair sharing a tank';
    return `<div class="items"><article class="item lily-item">
        <canvas class="item-art lily-art" data-lily aria-hidden="true"></canvas>
        <div class="item-body">
          <h4>Moonlily <span class="have">You have ${n}</span></h4>
          <p>Planted beside a mated pair, it blooms for ${LILY.hours} hours and may bring them young. The happier the pair, the better its chances.</p>
          <p class="small">${Tank.lilyIcon}${hint} · also from the daily tides</p>
        </div>
        <div class="item-foot">
          <button type="button" class="buy-btn lily-buy" data-action="buy-lily" ${afford ? '' : 'disabled'}>Buy · ${priceHTML('lily', LILY.price)}</button>
          ${afford ? '' : `<span class="need">Need ${pearls(cost('lily', LILY.price) - s.pearls)} more</span>`}
        </div>
      </article></div>`;
  }

  /* ---------- previews ---------- */
  function paint(t) {
    if (!isOpen()) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const view = $('#m-shop .card').getBoundingClientRect();
    document.querySelectorAll('#shop-panel canvas').forEach(c => {
      const b = c.getBoundingClientRect();
      if (b.bottom < view.top || b.top > view.bottom) return;
      if (c.dataset.fish) {
        if (c.dataset.done) return;
        const w = c.clientWidth, h = c.clientHeight;
        if (!w) return;
        c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
        const x = c.getContext('2d');
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        x.drawImage(FishGL.render(c.dataset.fish, 0.6, w * dpr, h * dpr, { still: true, fit: 0.98 }), 0, 0, w, h);
        c.dataset.done = '1';
      } else if (c.dataset.bait !== undefined) {
        Gear.preview(c, 'bait', c.dataset.bait || null, t, dpr);
      } else if (c.dataset.gear) {
        Gear.preview(c, c.dataset.gear, c.dataset.id, t, dpr, !!c.dataset.worn);
      } else if (c.dataset.tank) {
        Tank.preview(c, c.dataset.tank, t);
      } else if (c.dataset.deco) {
        Deco.preview(c, c.dataset.deco, t);
      } else if (c.dataset.lily !== undefined) {
        Tank.lilyPreview(c, t);
      } else if (c.dataset.sticker && !c.dataset.done) {
        Stickers.preview(c, c.dataset.sticker);
        c.dataset.done = '1';
      }
    });
  }

  /* ---------- actions ---------- */
  function spend(price) {
    const s = api.save;
    if (s.pearls < price) { api.play('deny'); return false; }
    s.pearls -= price;
    return true;
  }

  function onClick(e) {
    // (on a phone a section's note is cut to two lines: a tap opens the rest)
    const note = e.target.closest('.tab-note');
    if (note && !e.target.closest('a, button')) { note.classList.toggle('open'); return; }
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    const s = api.save, id = b.dataset.id;
    switch (b.dataset.action) {
      case 'buy-bait': {
        const B = BAITS[id];
        if (!spend(cost('bait', B.price))) return;
        s.bait[id] = (s.bait[id] || 0) + B.pack;
        if (!s.equip.bait) s.equip.bait = id;
        if (api.note) api.note('bait', { id });
        api.play('buy');
        break;
      }
      case 'use-bait':
        s.equip.bait = id || null;
        api.play('equip');
        break;
      case 'theme':
        theme = id;
        api.play('click');
        UIFX.swap($('#shop-panel').closest('.card'), $('#shop-panel'), render, 0);
        return;
      case 'buy-gear': {
        const kind = b.dataset.kind, g = Gear.CATALOG[kind].find(x => x.id === id);
        if (!g || (g.level && api.level() < g.level)) { api.play('deny'); return; }
        if (!spend(cost('gear', g.price))) return;
        s.owned[kind].push(id);
        api.play('buy');
        // a new piece goes straight on, unless it would be a step down the ladder from what is equipped
        const slot = Gear.SLOT[kind], cur = Gear.CATALOG[kind].find(x => x.id === s.equip[slot]);
        if (!cur || g.tier >= cur.tier) {
          s.equip[slot] = id;
          api.toast(`${g.name} is yours and equipped. ${Gear.perkText(g.perk)}.`, '#e8c46c', 3600);
        } else {
          api.toast(`${g.name} is yours. ${cur.name} stays equipped for its higher tier; swap whenever you like.`, '#e8c46c', 4200);
        }
        break;
      }
      case 'jump': {
        const n = +b.dataset.tier, card = $('#shop-panel').closest('.card');
        const go = () => {
          const sec = document.getElementById(`tier-${tab}-${n}`);
          if (!sec) return;
          // the section's scroll-margin keeps its label clear of the sticky tabs
          sec.scrollIntoView({ block: 'start', behavior: UIFX.reduced() ? 'auto' : 'smooth' });
          sec.classList.remove('flash'); void sec.offsetWidth; sec.classList.add('flash');
        };
        api.play('click');
        if (!document.getElementById(`tier-${tab}-${n}`)) { theme = 'all'; UIFX.morph(card, render); requestAnimationFrame(go); } else go();
        return;
      }
      case 'equip':
        s.equip[Gear.SLOT[b.dataset.kind]] = id;
        api.play('equip');
        break;
      case 'repair': {
        const kind = b.dataset.kind, g = Gear.CATALOG[kind] && Gear.CATALOG[kind].find(x => x.id === id);
        if (!g || !Gear.isScuffed(s, kind, id)) return;
        if (!spend(repairCost(g))) return;
        Gear.setScuffed(s, kind, id, false);
        s.stats.repaired = (s.stats.repaired || 0) + 1;
        api.play('repair');
        api.toast(`${g.name} is good as new. ${Gear.perkText(g.perk)}.`, '#9fe3b0', 3400);
        break;
      }
      case 'buy-tank': {
        const next = TANKS[s.netTier + 1];
        if (!next || !spend(cost('tank', next.price))) return;
        s.netTier += 1;
        s.tank.at = s.netTier;
        api.play('buy');
        api.toast(`The ${next.name} is yours: room for ${next.cap} more fish, ${tanksRoom(s.netTier)} in all. Move fish in from your other tanks whenever you like.`, '#9fe3b0', 4800, { go: `tank:${s.netTier}` });
        break;
      }
      case 'buy-deco': {
        const D = Deco.DEF[id];
        if (!D || !spend(cost('decor', D.price))) return;
        const t = Tank.addDecor(id);
        api.play('buy');
        if (api.note) api.note('decorBuy', { id });
        api.toast(t >= 0 ? `${D.name} → ${TANKS[t].name}` : `${D.name} → storeroom (your tanks are full)`, '#9fe3b0', 3600, t >= 0 ? { go: `tank:${t}` } : null);
        break;
      }
      case 'buy-sticker': {
        const D = Stickers.DEF[id];
        if (!D || !spend(cost('sticker', D.price))) return;
        s.stickers = s.stickers || {};
        s.stickers[id] = (s.stickers[id] || 0) + 1;
        api.play('buy');
        if (api.note) api.note('stickerBuy');
        api.toast(`${D.name} sticker: ${s.stickers[id]} to give. Visit a friend and tap Gift.`, '#ffcf9e', 4000, { go: 'lodge:friends' });
        break;
      }
      case 'lodge': api.closeModal('#m-shop'); setTimeout(() => document.querySelector('#btn-board').click(), 330); return;
      case 'buy-lily': {
        if (!spend(cost('lily', LILY.price))) return;
        s.moonlilies = (s.moonlilies || 0) + 1;
        api.play('lilyPlant');
        if (api.note) api.note('lilyBuy');
        const P = Tank.pairs();
        api.toast(P.free ? 'A Moonlily is yours. Plant it from a mated fish\'s card in the aquarium.' : 'A Moonlily is yours, for when two of your fish become mates.', '#e2cfff', 4400, { go: 'tank' });
        break;
      }
      case 'visit':
        api.openTank(b.dataset.t !== undefined ? +b.dataset.t : undefined);
        return;
    }
    api.persist();
    api.refresh();
    settle();
  }

  return { init, open, show, render, isOpen, paint, get tab() { return tab; } };
})();

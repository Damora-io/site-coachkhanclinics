/* Coach Khan Clinics v1: the page's own motion and the register flow (the film itself is film-engine.js, untouched).
   One shared rAF loop drives every scroll-linked move (dock, floating copy, gold path, card stack, register bar), set
   as transforms on a handful of elements; nothing restyles a whole section per frame (speed rule 15). Every move has a
   reduced-motion path. Effects: A2 loader, A15 dock, A6 floating copy + ring cursor, A8 gold path, B8 age chips,
   B1 stacking cards, B6 drawer, B7 +/- athletes, B13 button states (B12 gold burst lives on the success page). */
(() => {
  const C = window.CKC;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const docTop = (el) => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.documentElement;
  const isPhone = () => innerWidth <= 760;

  // ---------------- theme toggle ----------------
  const themeBtn = $('.theme');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    const cur = root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    const next = cur === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('sf-theme', next); } catch (e) {}
  });

  // ---------------- header: clear over the hero, solid after it ----------------
  const top = $('.top');
  let heroEnd = (window.ScrollFilm && window.ScrollFilm.heroEnd) || innerHeight;
  const headerUi = () => { const s = scrollY > heroEnd - 40; top.classList.toggle('solid', s); root.classList.toggle('hdr-solid', s); };
  addEventListener('scrollfilm', (e) => { heroEnd = e.detail.heroEnd; });

  // ================= A2 LOADER: odometer 000 -> 100 + the sketch fills into the painting =================
  const loader = $('.loader'), sketch = $('.sketch'), odo = $('[data-odo]');
  if (odo) $$('i', odo).forEach((col, k) => { col.innerHTML = (k === 0 ? [0, 1] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).map((d) => `<b>${d}</b>`).join(''); });
  const setOdo = (v) => { const s = String(Math.round(v)).padStart(3, '0'); $$('i', odo).forEach((col, k) => { col.style.transform = `translateY(${-(+s[k])}em)`; }); };
  const finishLoader = () => {
    if (!loader || loader.dataset.state === 'done') return;
    loader.dataset.state = 'done';
    setOdo(100);
    setTimeout(() => {
      loader.classList.add('done');
      if (sketch) { sketch.style.transition = ''; sketch.classList.add('gone'); setTimeout(() => sketch.classList.add('done'), 950); }
      setTimeout(() => { loader.hidden = true; }, 520);
    }, 260);
  };
  if (reduce || !loader) { if (loader) loader.hidden = true; if (sketch) sketch.classList.add('done'); }
  else {
    // real progress: the film frames the engine fetches first (every clip's end still + the hero coarse to fine)
    const WANT = 24, t0 = performance.now(), MIN = isPhone() ? 700 : 1050, MAX = 4000;
    let got = 0, shown = 0;
    const seen = new Set();
    const countEntries = (list) => list.forEach((e) => { if (/film\/v\d+\/[dm]\/f\d{4}\.webp/.test(e.name) && !seen.has(e.name)) { seen.add(e.name); got++; } });
    try { countEntries(performance.getEntriesByType('resource')); new PerformanceObserver((l) => countEntries(l.getEntries())).observe({ type: 'resource', buffered: true }); } catch (e) { got = WANT; }
    if (sketch) sketch.style.transition = 'opacity .3s linear';
    setOdo(0);
    const step = () => {
      const el = performance.now() - t0;
      const goal = Math.min(100, (got / WANT) * 100, (el / MIN) * 100);
      shown = el > MAX ? 100 : Math.min(goal, shown + 9);
      setOdo(shown);
      if (sketch) sketch.style.opacity = String(1 - 0.5 * shown / 100);
      if (shown >= 100) finishLoader(); else setTimeout(step, 90);
    };
    // someone landing half way down the page (reload, a shared #link) skips straight to the painting
    if (scrollY > innerHeight * 0.5) finishLoader(); else setTimeout(step, 60);
  }

  // ================= A15 THE TITLE DOCKS INTO THE NAV =================
  const dock = $('.dock'), lockup = $('.hero .lockup'), slot = $('.brand-slot'), stage = $('.hero .stage');
  let D = null;
  const measureDock = () => {
    if (!dock || !lockup || !slot) return;
    // the lockup's box inside the sticky stage (offsets ignore the transforms on the leaving hero words)
    let x = 0, y = 0; for (let e = lockup; e && e !== stage; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    const w = lockup.offsetWidth || 300, h = lockup.offsetHeight || w / 1.523;
    // the img keeps its aspect inside the box (object-fit contain, bottom left)
    const iw = Math.min(w, h * 1.523), ih = iw / 1.523;
    const sr = slot.getBoundingClientRect();
    D = { x0: x, y0: y + (h - ih), w: iw, x1: sr.left, y1: sr.top + (sr.height - sr.width / 1.523) / 2, s1: sr.width / iw, span: innerHeight * 0.34 };
    dock.style.width = iw + 'px';
  };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let dockKey = '';
  const drawDock = () => {
    if (!D) return;
    const p = reduce ? 1 : ease(clamp(scrollY / D.span));
    const x = D.x0 + (D.x1 - D.x0) * p, y = D.y0 + (D.y1 - D.y0) * p, s = 1 + (D.s1 - 1) * p;
    const k = x.toFixed(1) + y.toFixed(1) + s.toFixed(4);
    if (k === dockKey) return; dockKey = k;
    dock.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${s.toFixed(4)})`;
  };

  // ================= A6 FLOATING COPY (scroll-linked depth, direct: no easing on top of a thumb) =================
  let depthEls = [];
  const measureDepth = () => { depthEls = $$('[data-depth]').map((el) => ({ el, d: +el.dataset.depth, y: docTop(el), h: el.offsetHeight, k: '' })); };
  const drawDepth = (vh) => {
    if (reduce) return;
    for (const o of depthEls) {
      const c = o.y + o.h / 2 - scrollY - vh / 2;
      if (c < -vh * 1.2 || c > vh * 1.2) continue;
      const ty = clamp(-c * o.d * 0.6, -34, 34).toFixed(1);
      if (ty !== o.k) { o.k = ty; o.el.style.transform = `translate3d(0,${ty}px,0)`; }
    }
  };

  // gold ring cursor (desk, fine pointer only; the real cursor stays)
  const cursor = $('.cursor');
  if (cursor && finePointer && !reduce) {
    let mx = -100, my = -100, cx = -100, cy = -100, raf = 0;
    const loop = () => { cx += (mx - cx) * 0.24; cy += (my - cy) * 0.24; cursor.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`; raf = Math.abs(mx - cx) + Math.abs(my - cy) > 0.3 ? requestAnimationFrame(loop) : 0; };
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY; cursor.classList.add('on'); cursor.classList.toggle('hot', !!e.target.closest('a, button, label, summary, input, select')); if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
    document.addEventListener('mouseleave', () => cursor.classList.remove('on'));
    addEventListener('pointerdown', () => cursor.classList.add('down')); addEventListener('pointerup', () => cursor.classList.remove('down'));
  }

  // ================= A8 GOLD PATH CHAPTER MAP =================
  const path = $('.path'), stops = path ? $$('.stop', path) : [], inkBox = path && $('.path-ink', path), inkIn = path && $('.path-ink-in', path);
  const navLinks = $$('.nav a');
  let P = null, pathKey = '', stopKey = '';
  const measurePath = () => {
    if (!path) return;
    const vh = innerHeight;
    P = { at: stops.map((s) => { const t = $(s.getAttribute('href')); return t ? docTop(t) - vh * 0.35 : 0; }), f: stops.map((s) => parseFloat(s.style.top) / 100),
      start: heroEnd - vh * 0.4, end: document.documentElement.scrollHeight - vh, foot: docTop($('.foot')), H: path.offsetHeight };
  };
  const drawPath = (vh) => {
    if (!P) return;
    const y = scrollY;
    const on = y > P.start && y + vh < P.foot + 60 && !drawerOpen;
    path.classList.toggle('on', on);
    // piecewise: hero end -> stop 1 -> ... -> stop 5 -> page end
    const xs = [P.start].concat(P.at, [P.end]), fs = [0].concat(P.f, [1]);
    let f = 0;
    for (let i = 1; i < xs.length; i++) { if (y <= xs[i]) { f = fs[i - 1] + (fs[i] - fs[i - 1]) * clamp((y - xs[i - 1]) / Math.max(1, xs[i] - xs[i - 1])); break; } f = fs[i]; }
    let act = -1; P.at.forEach((a, i) => { if (y >= a - 2) act = i; });
    const k = f.toFixed(3);
    if (k !== pathKey) { pathKey = k; const off = ((1 - f) * P.H).toFixed(1); inkBox.style.transform = `translate3d(0,${-off}px,0)`; inkIn.style.transform = `translate3d(0,${off}px,0)`; }
    const sk = act + '|' + on; if (sk === stopKey) return; stopKey = sk;
    stops.forEach((s, i) => { s.classList.toggle('reached', i <= act); s.classList.toggle('active', i === act); if (i === act) s.setAttribute('aria-current', 'true'); else s.removeAttribute('aria-current'); });
    navLinks.forEach((a) => { const i = stops.findIndex((s) => s.getAttribute('href') === a.getAttribute('href')); if (i === act && i >= 0) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };

  // ================= phone sticky register bar =================
  const regbar = $('[data-regbar]');
  let RB = null;
  const measureRegbar = () => { RB = { start: heroEnd + innerHeight * 0.45, end: docTop($('#contact')) - innerHeight * 0.6 }; };
  const drawRegbar = () => { if (!regbar || !RB) return; const on = scrollY > RB.start && scrollY < RB.end && !drawerOpen; if (regbar.classList.contains('on') !== on) { regbar.classList.toggle('on', on); regbar.setAttribute('aria-hidden', on ? 'false' : 'true'); } };

  // ================= B1 card stack (covered cards settle back a little) =================
  let STK = [];
  const measureStacks = () => { STK = $$('[data-stack]').map((st) => ({ cards: $$('.pcard:not([hidden]):not(.skeleton)', st), top: docTop(st), h: st.offsetHeight })).filter((o) => o.cards.length > 1); };
  const drawStacks = (vh) => {
    if (reduce) return;
    for (const o of STK) {
      if (scrollY + vh < o.top || scrollY > o.top + o.h) continue;          // only the stack on screen does any work
      const rs = o.cards.map((c) => c.getBoundingClientRect());
      o.cards.forEach((c, i) => {
        let s = 1;
        if (i < o.cards.length - 1) { const d = rs[i + 1].top - rs[i].top, h = rs[i].height; if (d < h) s = 1 - 0.045 * clamp(1 - d / h); }
        const v = s.toFixed(3); if (c.dataset.s !== v) { c.dataset.s = v; c.style.transform = s === 1 ? '' : `scale(${v})`; }
      });
    }
  };

  // ================= gold brush strokes paint in under the chapter headlines (scroll-linked, compositor only) =================
  let swashes = [];
  const measureSwash = () => { swashes = $$('.swash').map((el) => ({ el, inn: $('.swash-in', el), y: docTop(el), k: '' })); };
  const drawSwash = (vh) => {
    const y0 = scrollY;
    for (const s of swashes) {
      const p = reduce ? 1 : clamp((vh * 0.92 - (s.y - y0)) / (vh * 0.28));
      const k = p.toFixed(3); if (k === s.k) continue; s.k = k;
      const off = ((1 - p) * 100).toFixed(2);
      s.el.style.transform = `translate3d(-${off}%,0,0)`; s.inn.style.transform = `translate3d(${off}%,0,0)`;
    }
  };

  // ================= the ring logo: appears once, when the gold ring has settled and the register plate has passed it =================
  // one class toggle with a gap between the on and off points, so it never flickers in either direction; nothing covers it after
  const ringLogo = $('.ring-logo'), ringImg = ringLogo && $('img', ringLogo);
  let ringOn = false, ringCur = 0, RING = null;
  const measureRing = () => {
    if (!ringLogo) return;
    const sec = $('#register') && $('#register').closest('section'), plate = sec && sec.querySelector('.hold .plate');
    RING = { at: plate ? docTop(plate) + plate.offsetHeight - ringImg.getBoundingClientRect().top + 64 : 0 };
  };
  const drawRing = () => {
    if (!RING) return;
    const want = ringOn ? (ringCur >= 349 && scrollY >= RING.at - 48) : (ringCur >= 356 && scrollY >= RING.at);
    if (want !== ringOn) { ringOn = want; ringLogo.classList.toggle('on', want); }
  };

  // ================= the shared loop =================
  let dirty = true, rafId = 0;
  const frame = () => { rafId = 0; const vh = innerHeight; drawStacks(vh); headerUi(); drawDock(); drawDepth(vh); drawPath(vh); drawRegbar(); drawSwash(vh); drawRing(); dirty = false; };   // reads first, then writes
  const kick = () => { dirty = true; if (!rafId) rafId = requestAnimationFrame(frame); };
  if (ringLogo) addEventListener('scrollfilmtick', (e) => { ringCur = e.detail.cur; kick(); });
  const measureAll = () => { heroEnd = (window.ScrollFilm && window.ScrollFilm.heroEnd) || heroEnd; measureDock(); measureDepth(); measurePath(); measureRegbar(); measureStacks(); measureSwash(); measureRing(); dockKey = ''; pathKey = ''; stopKey = ''; kick(); };
  addEventListener('scroll', kick, { passive: true });
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(measureAll, 80); });
  addEventListener('scrollfilm', () => { if (P && Math.abs(P.start - (heroEnd - innerHeight * 0.4)) > 2) measureAll(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(measureAll, 60); }).observe(document.body);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);
  addEventListener('load', measureAll);
  measureAll();

  // brushed underline on key words: paints once when it comes into view
  const brushes = $$('.brushline');
  if (reduce || !('IntersectionObserver' in window)) brushes.forEach((b) => b.classList.add('in'));
  else { const bio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); bio.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' }); brushes.forEach((b) => bio.observe(b)); }

  // ================= real footage loops: play in view, never on Save-Data or reduced motion =================
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const loops = $$('video[data-loop]');
  if (reduce || saveData) loops.forEach((v) => { v.removeAttribute('loop'); v.setAttribute('controls', ''); });
  else if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { const v = e.target; if (e.isIntersecting) { if (v.preload === 'none') v.preload = 'auto'; const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause(); }), { rootMargin: '120px 0px' });
    loops.forEach((v) => io.observe(v));
  }

  // reveals (kit)
  const els = $$('.reveal');
  if (reduce || !('IntersectionObserver' in window)) els.forEach((e) => e.classList.add('in'));
  else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }); els.forEach((e) => io.observe(e)); }

  // ================= LIVE DATA: cards, finder, lists (B8 + B1) =================
  let CFG = null;
  const PROG = C.PROGRAMS;
  const ageText = (g) => (g.minAge == null ? 'All ages' : `Ages ${g.minAge}–${g.maxAge}`);
  const fromPrice = (g) => Math.min(...g.options.map((o) => o.price));
  const groupOpen = (g) => g.options.some((o) => !o.full && !o.closed);
  const pickDefault = (g) => g.options.find((o) => !o.full && !o.closed) || g.options[0];

  const cardHtml = (g, i, n) => {
    const o0 = pickDefault(g);
    const weeks = g.program === 'khan_holiday' ? `<fieldset class="weeks"><legend>Pick your week</legend>${g.options.map((o) => `
        <label class="wk"><input type="radio" name="wk-${esc(g.id)}" value="${esc(o.key)}" ${o === o0 ? 'checked' : ''} ${o.full || o.closed ? 'disabled' : ''}><span><b>${esc(C.weekName(o))} · ${C.money(o.price)}</b><small>${esc(C.weekDates(o))}${o.closed ? ' · sales closed' : o.full ? ' · full' : ''}</small></span></label>`).join('')}</fieldset>` : '';
    const facts = g.program === 'khan_holiday'
      ? `<div><dt>When</dt><dd>${esc(o0.scheduleText)}</dd></div><div><dt>Ages</dt><dd>${esc(ageText(g))}</dd></div>`
      : `<div><dt>When</dt><dd>${esc(o0.scheduleText)}</dd></div><div><dt>Dates</dt><dd>${esc(o0.datesText)}</dd></div>`;
    const pair = g.pair && !g.pair.full ? `<p class="pc-pair">Two brothers? <b>${C.money(g.pair.price)}</b> for both, one registration.</p>` : '';
    return `<article class="pcard" id="card-${esc(g.id.replace(/[^a-z0-9_-]/gi, '-'))}" data-group="${esc(g.id)}" style="--i:${i}">
      <div class="pc-head"><span class="label">${esc(PROG[g.program])}</span><span class="pc-idx" aria-hidden="true">${String(i + 1).padStart(2, '0')}/${String(n).padStart(2, '0')}</span></div>
      <div class="pc-main"><h4 class="pc-title">${esc(g.title)}</h4><dl class="pc-facts">${facts}</dl>${weeks}${pair}</div>
      <div class="pc-side"><div class="pc-price" aria-label="Price"><span class="cur">$</span><span data-price>${esc(String(o0.price))}</span></div>
        <span data-seats></span>
        <button class="btn btn-gold" type="button" data-register data-key="${esc(o0.key)}">Register</button></div>
    </article>`;
  };
  const seatsHtml = (o) => (o.full ? `<span class="pc-full">${esc(o.reason || 'This group is full.')}</span>` : o.low ? `<span class="pc-seats">${o.remaining} ${o.remaining === 1 ? 'spot' : 'spots'} left</span>` : '');
  const syncCard = (card, g, o) => {
    $('[data-price]', card).textContent = String(o.price);
    $('[data-seats]', card).innerHTML = seatsHtml(o);
    const b = $('[data-register]', card); b.dataset.key = o.key;
    b.disabled = !!(o.full || o.closed); b.textContent = o.full ? 'Full' : 'Register';
  };
  const rowHtml = (g) => `<li><div><span class="prog">${esc(PROG[g.program])}</span><a class="name" href="#card-${esc(g.id.replace(/[^a-z0-9_-]/gi, '-'))}">${esc(g.title)}</a><span class="when">${esc(g.options[0].scheduleText)}${g.pair ? ' · 2 brothers ' + C.money(g.pair.price) : ''}</span></div>
      <span class="price">${g.options.length > 1 ? '<small style="font:600 12px var(--text);letter-spacing:.1em;color:var(--muted)">FROM </small>' : ''}${C.money(fromPrice(g))}</span>
      <button class="btn btn-gold" type="button" data-register data-group="${esc(g.id)}" ${groupOpen(g) ? '' : 'disabled'}>${groupOpen(g) ? 'Register' : 'Full'}</button></li>`;

  // B8: which groups fit a chip
  const fits = (g, chip) => {
    if (chip === 'all') return true;
    if (chip === 'girls') return !g.gender || g.gender === 'girl';
    if (chip === 'brothers') return !!g.pair;
    const [a, b] = chip.split('-').map(Number); const lo = g.minAge == null ? 3 : g.minAge, hi = g.maxAge == null ? 19 : g.maxAge;
    return lo <= b && hi >= a;
  };
  let chip = (C.store.get('ckc-chip') || 'all');
  const applyChip = () => {
    if (!CFG) return;
    const show = CFG.groups.filter((g) => fits(g, chip));
    const fl = $('[data-finder]');
    if (fl) fl.innerHTML = show.length ? show.map(rowHtml).join('') : `<li class="finder-empty">No group for that age this season. Email <a class="link" href="mailto:info@coachkhanclinics.ca">info@coachkhanclinics.ca</a> and Sadeq will tell you what's next.</li>`;
    $$('[data-stack]').forEach((st) => {
      let i = 0; const cards = $$('.pcard[data-group]', st);
      cards.forEach((c) => { const g = CFG.groups.find((x) => x.id === c.dataset.group); const on = !!g && fits(g, chip); c.hidden = !on; if (on) c.style.setProperty('--i', i++); c.style.transform = ''; c.dataset.s = ''; });
      let note = $('.stack-note', st);
      if (!i && cards.length) { if (!note) { note = document.createElement('p'); note.className = 'finder-empty stack-note plate'; st.appendChild(note); } note.textContent = `No ${PROG[st.dataset.stack]} group for that age. Tap "All" to see every group.`; }
      else if (note) note.remove();
    });
    $$('[data-chips] input').forEach((r) => { r.checked = r.value === chip; });
    kick();
  };
  $$('[data-chips] input').forEach((r) => r.addEventListener('change', () => { chip = r.value; C.store.set('ckc-chip', chip); applyChip(); }));

  const renderData = (cfg) => {
    CFG = cfg;
    $$('[data-stack]').forEach((st) => {
      const gs = cfg.groups.filter((g) => g.program === st.dataset.stack);
      st.innerHTML = gs.map((g, i) => cardHtml(g, i, gs.length)).join('') || `<p class="finder-empty plate">No ${PROG[st.dataset.stack]} groups are open right now.</p>`;
      $$('.pcard', st).forEach((card) => {
        const g = cfg.groups.find((x) => x.id === card.dataset.group);
        syncCard(card, g, cfg.byKey[$('[data-register]', card).dataset.key]);
        $$('.weeks input', card).forEach((r) => r.addEventListener('change', () => syncCard(card, g, cfg.byKey[r.value])));
      });
    });
    $$('[data-count-line]').forEach((el) => { const n = cfg.groups.filter((g) => g.program === el.dataset.countLine).length; el.textContent = n ? `${n} ${n === 1 ? 'group' : 'groups'} this winter, by age` : 'No groups open right now'; });
    $$('[data-policy]').forEach((el) => { const t = cfg.refund(el.dataset.policy); el.innerHTML = t ? `<b>Refunds.</b> ${esc(t)}` : ''; });
    $$('[data-about]').forEach((el) => { el.textContent = cfg.about(el.dataset.about); });
    const all = $('[data-allopen]'); if (all) all.innerHTML = cfg.groups.map(rowHtml).join('');
    if (cfg.content.address) $$('[data-address]').forEach((el) => { el.textContent = cfg.content.address.replace(/^The Commons\s*·\s*/, ''); });
    if (cfg.content.drop_off_guidance) $$('[data-dropoff]').forEach((el) => { el.textContent = cfg.content.drop_off_guidance; });
    const min = Math.min(...cfg.groups.map(fromPrice));
    $$('[data-from]').forEach((el) => { el.textContent = `From ${C.money(min)} · Winter + Holidays`; });
    applyChip();
    measureAll();
  };
  const renderFail = () => {
    const msg = 'Programs are loading slowly. Try again in a moment, or email info@coachkhanclinics.ca.';
    $$('[data-finder], [data-allopen]').forEach((el) => { el.innerHTML = `<li class="finder-empty">${esc(msg)} <button class="link" type="button" data-retry style="background:none;border:0;cursor:pointer">Try again</button></li>`; });
    $$('[data-stack]').forEach((st) => { st.innerHTML = `<p class="finder-empty plate">${esc(msg)}</p>`; });
    $$('[data-count-line]').forEach((el) => { el.textContent = 'Programs loading…'; });
  };
  // if camp-config is slow or busy, it keeps trying quietly in the background (8 s, 20 s, 45 s) as well as on Try again
  let autoTries = 0;
  const load = () => C.loadConfig().then(renderData).catch(() => { renderFail(); if (autoTries < 3) setTimeout(() => { if (!CFG) load(); }, [8000, 20000, 45000][autoTries++]); });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) load(); });
  load();

  // ================= B6 REGISTER DRAWER + B7 athletes + B13 button states =================
  const dlg = $('dialog.drawer'), form = dlg && $('form', dlg);
  let drawerOpen = false, step = 1;
  const S = C.store.get('ckc-reg') || { gid: null, key: null, n: 1, f: {} };
  const save = () => C.store.set('ckc-reg', S);
  const group = () => CFG && CFG.groups.find((g) => g.id === S.gid);
  const option = () => {
    const g = group(); if (!g) return null;
    let o = g.options.find((x) => x.key === S.key) || pickDefault(g);
    if (S.n === 2 && g.pair) o = g.pair;
    return o;
  };
  const baseOption = () => { const g = group(); return g ? (g.options.find((x) => x.key === S.key) || pickDefault(g)) : null; };

  const totalEl = $('[data-total]', dlg);
  let lastTotal = '';
  const updateTotal = () => {
    const o = option(); const t = o ? C.money(o.price) : '$0';
    if (t !== lastTotal) { totalEl.textContent = t; if (!reduce && lastTotal) { totalEl.classList.remove('roll'); void totalEl.offsetWidth; totalEl.classList.add('roll'); } lastTotal = t; }
    const lab = $('[data-next-label]', dlg); if (step === 4) lab.textContent = `Register · ${t}`;
  };

  const renderOpts = () => {
    const box = $('[data-opts]', dlg);
    if (!CFG) { box.innerHTML = '<p class="hint">Loading the live schedule…</p>'; return; }
    box.innerHTML = Object.keys(PROG).map((p) => {
      const gs = CFG.groups.filter((g) => g.program === p); if (!gs.length) return '';
      return `<fieldset class="opts opt-group"><legend>${esc(PROG[p])}</legend>${gs.map((g) => `<label class="opt"><input type="radio" name="group" value="${esc(g.id)}" ${g.id === S.gid ? 'checked' : ''} ${groupOpen(g) ? '' : 'disabled'}>
        <span><b>${esc(g.title)}</b><small>${esc(g.options[0].scheduleText)}${groupOpen(g) ? '' : ' · full'}</small><em>${g.options.length > 1 ? '<small style="font:600 11px var(--text);letter-spacing:.08em;color:var(--muted)">FROM </small>' : ''}${C.money(fromPrice(g))}</em></span></label>`).join('')}</fieldset>`;
    }).join('');
    $$('input[name=group]', box).forEach((r) => r.addEventListener('change', () => { S.gid = r.value; const g = group(); S.key = pickDefault(g).key; if (!g.pair) S.n = 1; save(); renderWeeks(); renderCounter(); renderAthletes(); updateTotal(); clearErr(1); }));
    renderWeeks(); renderCounter();
  };
  const renderWeeks = () => {
    const box = $('[data-weeks]', dlg), g = group();
    if (!g || g.options.length < 2) { box.innerHTML = ''; return; }
    box.innerHTML = `<fieldset class="opts opt-group"><legend>Pick your week</legend>${g.options.map((o) => `<label class="opt"><input type="radio" name="week" value="${esc(o.key)}" ${o.key === (baseOption() || {}).key ? 'checked' : ''} ${o.full || o.closed ? 'disabled' : ''}>
      <span><b>${esc(C.weekName(o))}</b><small>${esc(C.weekDates(o))}${o.closed ? ' · sales closed' : o.full ? ' · full' : o.low ? ` · ${o.remaining} left` : ''}</small><em>${C.money(o.price)}</em></span></label>`).join('')}</fieldset>`;
    $$('input[name=week]', box).forEach((r) => r.addEventListener('change', () => { S.key = r.value; save(); updateTotal(); }));
  };
  // "Add a second child" (Nishan 2026-12-10): shown wherever the live config has a 2-child option for the group, which
  // shares the group's seats; the price for both and the saving are worked out from the config, never typed here.
  // A group without one shows nothing (no "register again" line); it lights up by itself once a 2-child row exists.
  const renderCounter = () => {
    const btn = $('[data-addkid]', dlg), g = group();
    const can = !!(g && g.pair && !g.pair.full);
    btn.hidden = !can;
    if (!can) { S.n = 1; return; }
    const one = (baseOption() || {}).price, both = g.pair.price, save2 = one != null && both != null ? one * 2 - both : 0;
    const on = S.n === 2;
    btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    $('[data-addkid-h]', btn).textContent = on ? 'Second child added' : 'Add a second child';
    $('[data-ct-note]', btn).textContent = on
      ? `${C.money(both)} for both${save2 > 0 ? `, you save ${C.money(save2)}` : ''}. Tap to remove.`
      : `${C.money(both)} for both${save2 > 0 ? ` (save ${C.money(save2)})` : ''}, same group, one checkout.`;
  };
  if (dlg) { const ab = $('[data-addkid]', dlg); if (ab) ab.addEventListener('click', () => { S.n = S.n === 2 ? 1 : 2; save(); renderCounter(); renderAthletes(); updateTotal(); }); }

  const ageOptions = (o, val) => { const lo = o.minAge == null ? 3 : o.minAge, hi = o.maxAge == null ? 19 : o.maxAge; let h = `<option value="">Choose</option>`; for (let a = lo; a <= hi; a++) h += `<option value="${a}" ${String(a) === String(val) ? 'selected' : ''}>${a}</option>`; return h; };
  const athleteHtml = (n, o) => {
    const p = n === 1 ? 'child' : 'child2', f = S.f;
    const gender = o.allowedGender
      ? `<div class="f"><span class="lab">Group</span><div class="fixed-note">${o.allowedGender === 'boy' ? 'Boys group' : 'Girls group'}</div><input type="hidden" name="${p}Gender" value="${o.allowedGender}"></div>`
      : `<div class="f" role="radiogroup" aria-labelledby="${p}-g"><span class="lab" id="${p}-g">Gender <span class="opt-tag">(optional)</span></span><div class="seg">
          <label><input type="radio" name="${p}Gender" value="girl" ${f[p + 'Gender'] === 'girl' ? 'checked' : ''}><span>Girl</span></label>
          <label><input type="radio" name="${p}Gender" value="boy" ${f[p + 'Gender'] === 'boy' ? 'checked' : ''}><span>Boy</span></label>
          <label><input type="radio" name="${p}Gender" value="" ${f[p + 'Gender'] === '' ? 'checked' : ''}><span>Rather not say</span></label></div></div>`;
    return `<div class="row2">
        <div class="f"><label for="${p}F">First name</label><input id="${p}F" name="${p}FirstName" autocomplete="off" maxlength="80" value="${esc(f[p + 'FirstName'] || '')}" required><span class="err">Add a first name.</span></div>
        <div class="f"><label for="${p}L">Last name</label><input id="${p}L" name="${p}LastName" autocomplete="off" maxlength="80" value="${esc(f[p + 'LastName'] || '')}" required><span class="err">Add a last name.</span></div>
      </div>
      <div class="f"><label for="${p}A">Age</label><select id="${p}A" name="${p}Age" required>${ageOptions(o, f[p + 'Age'])}</select><span class="err">${o.minAge == null ? 'Pick an age.' : `This group is for ages ${o.minAge}–${o.maxAge}.`}</span></div>
      ${gender}
      <div class="f"><label for="${p}M">Medical notes or allergies <span class="opt-tag">(optional, seen by the coach only)</span></label><textarea id="${p}M" name="${n === 1 ? 'medicalNotes' : 'child2MedicalNotes'}" maxlength="2000">${esc(f[n === 1 ? 'medicalNotes' : 'child2MedicalNotes'] || '')}</textarea></div>`;
  };
  const renderAthletes = () => {
    const o = option(); if (!o) return;
    $('[data-athlete="1"]', dlg).innerHTML = athleteHtml(1, o);
    const two = S.n === 2; $('[data-athlete2]', dlg).hidden = !two;
    $('[data-athlete="2"]', dlg).innerHTML = two ? athleteHtml(2, o) : '';
  };
  const renderReview = () => {
    const o = option(), f = S.f; if (!o) return;
    const kids = [f.childFirstName, S.n === 2 ? f.child2FirstName : null].filter(Boolean).map(esc).join(' and ');
    $('[data-review]', dlg).innerHTML = `<div><dt>Program</dt><dd>${esc(C.optLabel(o))}</dd></div><div><dt>When</dt><dd>${esc(o.scheduleText)}<br>${esc(o.datesText)}</dd></div>
      <div><dt>Athlete${S.n === 2 ? 's' : ''}</dt><dd>${kids || '–'}</dd></div><div><dt>Parent</dt><dd>${esc((f.parentFirstName || '') + ' ' + (f.parentLastName || ''))}<br>${esc(f.parentEmail || '')}</dd></div>
      <div><dt>Where</dt><dd>${esc((CFG.content.address || 'The Commons, Mississauga'))}</dd></div>`;
    $('[data-waiver]', dlg).textContent = CFG.content.waiver_text || '';
    $('[data-refund]', dlg).innerHTML = `<b>Refunds.</b> ${esc(CFG.refund(o.program))}`;
    if (CFG.content.marketing_consent_wording) $('[data-mkt]', dlg).textContent = CFG.content.marketing_consent_wording;
    $('[data-test-ribbon]', dlg).hidden = C.CHECKOUT_MODE !== 'test';
  };

  // iPhone keyboard (Nishan 2026-12-10, live recording): the keyboard covered the emergency contact fields and the
  // total/Next bar sat on top of them. The sheet now rides on the keyboard (visualViewport), the bar hides while a
  // field is focused, and the tapped field scrolls to the middle of the form.
  if (dlg && window.visualViewport) {
    const vv = window.visualViewport;
    const isField = (t) => t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && t.type !== 'checkbox' && t.type !== 'radio';
    const fit = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      const typing = kb > 120 && dlg.contains(document.activeElement) && isField(document.activeElement);
      dlg.style.setProperty('--kb', kb + 'px'); dlg.style.setProperty('--vvh', Math.round(vv.height) + 'px');
      dlg.classList.toggle('kb-open', typing);
    };
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
    dlg.addEventListener('focusin', (e) => {
      const t = e.target; if (!isField(t)) return;
      setTimeout(() => { fit(); const f = t.closest('.f') || t; f.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 320);
    });
    dlg.addEventListener('focusout', () => setTimeout(fit, 120));
  }

  // autosave: every field the moment it is typed (no-data-lost), restored on reopen; sessionStorage only (this tab)
  if (form) form.addEventListener('input', (e) => { const t = e.target; if (!t.name || t.name === 'group' || t.name === 'week') return; S.f[t.name] = t.type === 'checkbox' ? t.checked : t.value; save(); const fw = t.closest('.f'); if (fw) fw.classList.remove('bad'); const tk = t.closest('.tick'); if (tk) tk.classList.remove('bad'); });
  if (form) form.addEventListener('change', (e) => { const t = e.target; if (!t.name || t.name === 'group' || t.name === 'week') return; S.f[t.name] = t.type === 'checkbox' ? t.checked : t.value; save(); });
  const restoreStatic = () => { $$('[data-step="3"] input', dlg).forEach((i) => { if (S.f[i.name] != null) i.value = S.f[i.name]; }); $$('[data-step="4"] input[type=checkbox]', dlg).forEach((i) => { i.checked = !!S.f[i.name]; }); };

  // validation mirrors the create-camp-checkout schema (zod) so the server never sees a request it would refuse
  const bad = (el, on) => { const w = el.closest('.f') || el.closest('.tick'); if (w) w.classList.toggle('bad', on); return on; };
  const clearErr = (n) => { $$(`[data-step="${n}"] .bad`, dlg).forEach((e) => e.classList.remove('bad')); };
  const val = (n) => {
    let first = null; const mark = (el, cond) => { if (bad(el, cond) && !first) first = el; };
    const q = (name) => $(`[name="${name}"]`, dlg);
    if (n === 1) {
      const g = group();
      if (!g) { const r = $('input[name=group]', dlg); if (r) { r.focus(); } return false; }
      const o = baseOption(); if (!o || o.full || o.closed) return false;
      return true;
    }
    if (n === 2) {
      const o = option();
      ['child', ...(S.n === 2 ? ['child2'] : [])].forEach((p) => {
        ['FirstName', 'LastName'].forEach((k) => { const el = q(p + k); mark(el, !el.value.trim() || el.value.trim().length > 80); });
        const a = q(p + 'Age'), v = parseInt(a.value, 10);
        mark(a, !(v >= 3 && v <= 19) || (o.minAge != null && (v < o.minAge || v > o.maxAge)));
      });
    }
    if (n === 3) {
      ['parentFirstName', 'parentLastName'].forEach((k) => { const el = q(k); mark(el, !el.value.trim()); });
      const em = q('parentEmail'); mark(em, !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim()));
      const ph = q('parentPhone'); mark(ph, ph.value.trim().length < 7 || ph.value.replace(/\D/g, '').length < 7);
      const en = q('emergencyContactName'); mark(en, !en.value.trim());
      const ep = q('emergencyContactPhone'); mark(ep, ep.value.trim().length < 7 || ep.value.replace(/\D/g, '').length < 7);
    }
    if (n === 4) { mark(q('waiverAccepted'), !q('waiverAccepted').checked); mark(q('refundPolicyAccepted'), !q('refundPolicyAccepted').checked); }
    if (first) { first.focus(); return false; }
    return true;
  };

  const showStep = (n, focus = true) => {
    step = n;
    $$('.dw-step', dlg).forEach((s) => { s.hidden = +s.dataset.step !== n; });
    $$('.dw-steps li', dlg).forEach((li, i) => { li.classList.toggle('done', i + 1 < n); li.classList.toggle('now', i + 1 === n); if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    $('[data-back]', dlg).hidden = n === 1;
    $('[data-next-label]', dlg).textContent = n === 4 ? 'Register' : 'Next';
    if (n === 2) renderAthletes();
    if (n === 4) renderReview();
    $('.dw-body', dlg).scrollTop = 0;
    updateTotal();
    if (focus) { const h = $(`[data-step="${n}"] h3`, dlg); h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    S.step = n; save();
  };

  const openDrawer = (opts = {}) => {
    if (!dlg) return;
    const doOpen = () => {
      if (opts.key && CFG) { const o = CFG.byKey[opts.key]; const g = o && CFG.groups.find((x) => x.options.includes(o)); if (g) { S.gid = g.id; S.key = o.key; if (!g.pair) S.n = 1; } }
      else if (opts.group && CFG) { const g = CFG.groups.find((x) => x.id === opts.group); if (g) { S.gid = g.id; S.key = pickDefault(g).key; if (!g.pair) S.n = 1; } }
      else if (opts.program && CFG && !(group() && group().program === opts.program)) { S.gid = null; S.key = null; S.n = 1; }
      save(); renderOpts(); restoreStatic(); resetBtn(); $('[data-form-err]', dlg).hidden = true;
      // a parent who closed the drawer half way comes back to the step they left (every field is still there)
      const resume = !opts.key && !opts.group && group() && S.step > 1 ? S.step : 1;
      showStep(resume, false);
    };
    doOpen();
    if (!CFG) C.loadConfig().then((cfg) => { if (!CFG) renderData(cfg); doOpen(); }).catch(() => {});
    dlg.classList.remove('closing');
    dlg.showModal();
    drawerOpen = true; root.style.overflow = 'hidden'; kick();
    const first = $('input[name=group]:checked', dlg) || $('input[name=group]', dlg) || $('[data-close]', dlg);
    if (first) first.focus();
  };
  const closeDrawer = () => {
    if (!dlg || !dlg.open) return;
    const done = () => { dlg.classList.remove('closing'); dlg.close(); drawerOpen = false; root.style.overflow = ''; kick(); };
    if (reduce) done(); else { dlg.classList.add('closing'); setTimeout(done, 300); }
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-register]'); if (!b || b.disabled) return;
    e.preventDefault(); openDrawer({ key: b.dataset.key, group: b.dataset.group, program: b.dataset.program });
  });
  if (dlg) {
    $('[data-close]', dlg).addEventListener('click', closeDrawer);
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDrawer(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDrawer(); });       // a tap on the backdrop
    $('[data-back]', dlg).addEventListener('click', () => showStep(Math.max(1, step - 1)));
  }

  // B13: idle -> "Holding your spot..." (gold spinner) -> success / the server's own error message
  const nextBtn = dlg && $('[data-next]', dlg);
  const resetBtn = () => { if (!nextBtn) return; nextBtn.classList.remove('busy', 'ok', 'fail'); nextBtn.disabled = false; };
  const setBtn = (state, label) => { nextBtn.classList.remove('busy', 'ok', 'fail'); if (state) nextBtn.classList.add(state); $('[data-next-label]', dlg).textContent = label; };

  const payload = () => {
    const f = S.f, o = option(), two = S.n === 2;
    const g = (v) => (v === 'boy' || v === 'girl' ? v : null);
    const body = {
      optionKey: o.key,
      parentFirstName: (f.parentFirstName || '').trim(), parentLastName: (f.parentLastName || '').trim(),
      parentEmail: (f.parentEmail || '').trim(), parentPhone: (f.parentPhone || '').trim(),
      childFirstName: (f.childFirstName || '').trim(), childLastName: (f.childLastName || '').trim(),
      childAge: parseInt(f.childAge, 10), childGender: o.allowedGender || g(f.childGender),
      emergencyContactName: (f.emergencyContactName || '').trim(), emergencyContactPhone: (f.emergencyContactPhone || '').trim(),
      medicalNotes: (f.medicalNotes || '').trim() || null,
      waiverAccepted: true, refundPolicyAccepted: true, marketingConsent: !!f.marketingConsent, captchaToken: null,
    };
    if (two) Object.assign(body, { child2FirstName: (f.child2FirstName || '').trim(), child2LastName: (f.child2LastName || '').trim(), child2Age: parseInt(f.child2Age, 10), child2Gender: o.allowedGender || g(f.child2Gender), child2MedicalNotes: (f.child2MedicalNotes || '').trim() || null });
    return body;
  };

  const submit = async () => {
    const o = option(); if (!o) return;
    const errBox = $('[data-form-err]', dlg); errBox.hidden = true;
    nextBtn.disabled = true; setBtn('busy', 'Holding your spot...');
    const body = payload();
    // begin_checkout: the program and price only, plus the PARENT's hashed email and phone (never a child's data)
    const ud = await C.hashParent(body.parentEmail, body.parentPhone);
    C.store.set('ckc-ud', ud);
    C.track('begin_checkout', { program: C.PROGRAMS[o.program], user_data: ud, ecommerce: { currency: 'CAD', value: o.price, items: [C.item(o)] } });
    const fail = (msg) => { setBtn('fail', 'Try again'); errBox.textContent = msg || 'Something went wrong. Please try again.'; errBox.hidden = false; nextBtn.disabled = false; setTimeout(() => { if (nextBtn.classList.contains('fail')) setBtn(null, `Register · ${C.money(o.price)}`); }, 2600); };
    if (C.CHECKOUT_MODE === 'test') {
      // TEST MODE: nothing leaves the browser. The demo error path (?ckc-test=error) shows a real server message.
      await new Promise((r) => setTimeout(r, 1200));
      if (/[?&]ckc-test=error\b/.test(location.search)) return fail('A few families are checking out for this group right now. Please try again in a few minutes.');
      setBtn('ok', 'Spot held');
      C.store.set('ckc-done', { mode: 'test', key: o.key, names: [body.childFirstName, body.child2FirstName].filter(Boolean), at: Date.now() });
      setTimeout(() => { location.href = 'camp-registration-success/?test=1'; }, 500);
      return;
    }
    // LIVE MODE (only on coachkhanclinics.ca, see CHECKOUT_MODE in ckc-core.js)
    try {
      const r = await C.post('create-camp-checkout', body, 20000);
      if (r.ok && r.json && r.json.url) {
        setBtn('ok', 'Going to payment');
        C.store.set('ckc-done', { mode: 'live', key: o.key, at: Date.now() });   // the form stays saved until the success page (a cancel keeps it)
        location.href = r.json.url; return;
      }
      const j = r.json || {};
      if (j.fields) Object.keys(j.fields).forEach((k) => { const el = $(`[name="${k}"]`, dlg); if (el) bad(el, true); });
      fail(j.error === 'FULL' ? 'This group just filled up.' : j.error);
    } catch (e) { fail('We could not reach the registration server. Check your connection and try again.'); }
  };

  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!CFG || (nextBtn && nextBtn.classList.contains('busy'))) return;
    if (!val(step)) return;
    if (step < 4) showStep(step + 1); else submit();
  });

  // reopen where the parent left off (a refresh mid-registration keeps every typed field)
  // back from a cancelled Stripe checkout (cancel path /coach-khan-clinics#register...) -> the drawer, fields intact
  if (/[?&]resume=1(&|$)/.test(location.search) && S.gid) { const go = () => openDrawer({}); if (CFG) go(); else C.loadConfig().then(go).catch(() => {}); }
})();

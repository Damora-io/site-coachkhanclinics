/* Coach Khan Clinics: success page. B12 gold burst (one colour, canvas, 1.2 s, never under reduced motion), then the
   confirmation details. Test mode reads the test registration from this tab; live mode asks verify-camp-payment
   (the Commons function that confirms the Stripe session) and pushes one purchase event, once per session. */
(() => {
  const C = window.CKC;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const themeBtn = $('.theme');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    const r = document.documentElement;
    const cur = r.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    const next = cur === 'light' ? 'dark' : 'light'; r.setAttribute('data-theme', next); try { localStorage.setItem('sf-theme', next); } catch (e) {}
  });

  // ---------------- B12: gold paint-fleck burst ----------------
  const burst = () => new Promise((done) => {
    const cv = $('canvas.burst');
    if (reduce || !cv || !cv.getContext) { if (cv) cv.remove(); return done(); }
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const h1 = $('[data-status-h]').getBoundingClientRect();
    const ox = Math.min(W * 0.5, h1.left + Math.min(h1.width, 420) * 0.5), oy = h1.top + h1.height * 0.4;
    const N = W < 700 ? 90 : 150, P = [];
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, sp = (0.35 + Math.random() ** 1.6 * 1.25) * Math.max(W, H) * 0.95;
      P.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - H * 0.25, r: 1.5 + Math.random() ** 2 * 9, rot: a, sq: 0.35 + Math.random() * 0.5, al: 0.65 + Math.random() * 0.35, drop: Math.random() < 0.35 });
    }
    const T = 1200, t0 = performance.now();
    let last = t0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = (now - t0) / T;
      ctx.clearRect(0, 0, W, H);
      const fade = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
      for (const p of P) {
        p.vx *= 1 - 2.4 * dt; p.vy = p.vy * (1 - 2.4 * dt) + H * 1.1 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const v = Math.hypot(p.vx, p.vy), st = Math.min(3.2, 1 + v / 900);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.globalAlpha = p.al * fade; ctx.fillStyle = '#D4B54A';
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * st, p.r * p.sq, 0, 0, Math.PI * 2); ctx.fill();
        if (p.drop) { ctx.beginPath(); ctx.arc(-p.r * st * 1.9, 0, p.r * 0.32, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      if (t < 1) requestAnimationFrame(frame); else { cv.remove(); done(); }
    };
    requestAnimationFrame(frame);
  });

  const setHead = (eyebrow, h, p) => { $('[data-status-eyebrow]').textContent = eyebrow; $('[data-status-h]').innerHTML = h; $('[data-status-p]').textContent = p; };
  const showDetails = (rows, bring, refund) => {
    $('[data-summary]').innerHTML = rows.filter((r) => r[1]).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('');
    $('[data-bring]').innerHTML = bring ? `<b>What to bring.</b> ${esc(bring)}` : '';
    $('[data-refund]').innerHTML = refund ? `<b>Refunds.</b> ${esc(refund)}` : '';
    const d = $('[data-details]'); d.hidden = false; d.classList.add('in');
  };

  const sessionId = new URLSearchParams(location.search).get('session_id');
  const done = C.store.get('ckc-done');

  if (C.CHECKOUT_MODE === 'test') {
    $('[data-ribbon]').hidden = false;
    if (!done) { setHead('Registration', 'Nothing to confirm here', 'This page confirms a registration made in this browser tab. Head back to pick a group.'); showDetails([], '', ''); return; }
    setHead('Test registration', `You're <em>in.</em>`, `Test mode: nothing was charged and no spot was held. On the live site the receipt and schedule go to the parent's email.`);
    const burstDone = burst();
    C.loadConfig().then(async (cfg) => {
      const o = cfg.byKey[done.key];
      await burstDone;
      showDetails([
        ['Program', o ? esc(C.optLabel(o)) : esc(done.key)],
        ['Athlete', esc((done.names || []).join(' and '))],
        ['When', o ? `${esc(o.scheduleText)}<br>${esc(o.datesText)}` : ''],
        ['Where', esc(cfg.content.address || 'The Commons, Mississauga')],
        ['Paid', o ? `${C.money(o.price)} CAD <small style="color:var(--muted)">(test, no charge)</small>` : ''],
      ], o && o.whatToBring, o && cfg.refund(o.program));
      // test mode: no purchase event (brief). The registration form data is cleared now it has arrived.
      C.store.del('ckc-reg');
    }).catch(() => { setHead('Test registration', `You're <em>in.</em>`, 'Test mode, no charge.'); showDetails([], '', ''); });
    return;
  }

  // ---------------- LIVE ----------------
  if (!sessionId) { setHead('Registration', 'Nothing to confirm here', 'This page opens after a payment. Head back to pick a group.'); showDetails([], '', ''); return; }
  C.post('verify-camp-payment', { sessionId }, 20000).then(async (r) => {
    const j = r.json || {};
    if (!r.ok || j.status !== 'paid' || !j.registration) {
      setHead('Registration', 'Payment not confirmed', j.error || 'We could not confirm this payment. If you were charged, email info@coachkhanclinics.ca and we will sort it out.');
      showDetails([], '', ''); return;
    }
    const g = j.registration;
    setHead('Registration confirmed', `You're <em>in.</em>`, 'A confirmation email with the details is on its way.');
    // purchase, once per session: value and program, the parent's hashed contact from the drawer, never a child's data
    const key = 'ckc-purchase-' + sessionId;
    if (!C.store.get(key)) {
      C.store.set(key, 1);
      const cfg = await C.loadConfig().catch(() => null);
      const o = cfg && cfg.byKey[g.optionKey];
      C.track('purchase', { program: C.PROGRAMS[g.program] || g.program, user_data: C.store.get('ckc-ud') || {}, ecommerce: { transaction_id: g.reference || g.id, currency: 'CAD', value: g.amountCents / 100,
        items: [o ? C.item(o) : { item_id: g.optionKey, item_name: g.optionLabel, price: g.amountCents / 100, quantity: 1 }] } });
    }
    await burst();
    showDetails([['Reference', esc(g.reference)], ['Program', esc(g.optionLabel)], ['When', `${esc(g.times)}<br>${esc(g.dates)}`], ['Where', esc(g.address)], ['Paid', `${C.money(g.amountCents / 100)} ${esc(String(g.currency || 'cad').toUpperCase())}`]], g.whatToBring, g.refundPolicy);
    C.store.del('ckc-reg');
  }).catch(() => { setHead('Registration', 'Still checking…', 'The confirmation is taking longer than usual. Refresh in a moment, or email info@coachkhanclinics.ca.'); showDetails([], '', ''); });
})();

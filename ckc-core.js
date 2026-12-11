/* Coach Khan Clinics: shared core (index + success page). Live program data, checkout mode, analytics helpers.
   Nothing here holds a price, a date or a seat count: they all come from the Commons camp-config endpoint at runtime
   (front and back together: change a price once in the Commons DB and every card, the drawer and the footer follow). */
(() => {
  // ---------------------------------------------------------------------------------------------------------------
  // CHECKOUT MODE, chosen by the host (Nishan's go, 2026-12-10):
  //   "live" only on the real site (coachkhanclinics.ca / www): the drawer calls the Commons create-camp-checkout
  //          (live Stripe; a real seat is held for 31 minutes) and the success page calls verify-camp-payment. The
  //          Commons CORS lists both origins (read back 2026-12-10).
  //   "test" everywhere else (a local build): the drawer validates, shows "Holding your spot..." for ~1.2 s and goes to
  //          the success page with a "Test mode, no charge" ribbon. Nothing is sent, no seat is held, no Stripe session.
  // ---------------------------------------------------------------------------------------------------------------
  const LIVE_HOSTS = ['coachkhanclinics.ca', 'www.coachkhanclinics.ca'];
  const CHECKOUT_MODE = LIVE_HOSTS.includes(location.hostname) ? 'live' : 'test';

  const API = 'https://emqydstlilckhkxwzzgk.supabase.co/functions/v1/';
  const PROGRAMS = { khan_clinic: 'Winter Sundays', khan_holiday: 'Holidays Camp' };
  const LOW_SEATS = 5;      // "4 spots left" shows only when it is true and low

  const post = (fn, body, ms = 9000) => {
    const ctl = 'AbortController' in window ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), ms) : 0;
    return fetch(API + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: ctl ? ctl.signal : undefined })
      .then(async (r) => { clearTimeout(t); let j = null; try { j = await r.json(); } catch (e) {} return { ok: r.ok, status: r.status, json: j }; });
  };

  // camp-config: public, read-only, no personal data. One retry, then the page shows its "loading" state with a way
  // to reach Sadeq. Never a stale hard-coded price.
  let cfgP = null;
  const loadConfig = () => {
    if (cfgP) return cfgP;
    const once = () => post('camp-config', {}).then((r) => { if (!r.ok || !r.json || !Array.isArray(r.json.options)) throw new Error('config ' + r.status); return r.json; });
    cfgP = once().catch(() => new Promise((res) => setTimeout(res, 1200)).then(once)).then(shape);
    cfgP.catch(() => { cfgP = null; });
    return cfgP;
  };

  const todayToronto = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

  // turn the raw config into what the page needs: sellable options, availability, groups, pair links
  const shape = (raw) => {
    const avail = {}; (raw.availability || []).forEach((a) => { avail[a.optionKey] = a; });
    const today = todayToronto(), now = Date.now();
    // only live Coach Khan options: program khan_clinic / khan_holiday, isActive true, sales not closed, not ended (Toronto
    // date). camp-config returns every Commons program (Little Ballers, retired fall groups): none of those ever show.
    const live = (o) => Object.prototype.hasOwnProperty.call(PROGRAMS, o.program) && o.isActive === true
      && !(o.endDate && o.endDate < today) && !(o.salesCloseAt && Date.parse(o.salesCloseAt) <= now);
    const opts = raw.options.filter(live).map((o) => {
      const a = avail[o.key] || {};
      const closed = !!(o.salesCloseAt && Date.parse(o.salesCloseAt) <= now);
      const remaining = typeof a.remaining === 'number' ? a.remaining : null;
      return { ...o, price: o.priceCents / 100, remaining, full: remaining === 0, closed, reason: a.unavailableReason || null,
        low: remaining !== null && remaining > 0 && remaining <= LOW_SEATS, seats: o.seats || 1 };
    });
    // a 2-seat option (2 brothers) rides on the 1-seat option with the same pools, it is never its own group
    const singles = opts.filter((o) => o.seats === 1);
    const pairOf = {};
    opts.filter((o) => o.seats > 1).forEach((p) => { const base = singles.find((s) => s.program === p.program && s.pools.join() === p.pools.join()); if (base) pairOf[base.key] = p; });
    // groups: winter = one per option; holiday = one per age band, its options are the weeks
    const groups = [];
    singles.forEach((o) => {
      const gid = o.program === 'khan_holiday' ? `${o.program}:${o.minAge}-${o.maxAge}` : o.key;
      let g = groups.find((x) => x.id === gid);
      if (!g) { g = { id: gid, program: o.program, options: [], minAge: o.minAge, maxAge: o.maxAge, gender: o.allowedGender }; groups.push(g); }
      g.options.push(o);
    });
    groups.forEach((g) => {
      g.options.sort((a, b) => a.sortOrder - b.sortOrder);
      // holidays list "Both weeks" first in the DB; the card reads better week 1, week 2, both
      if (g.program === 'khan_holiday') g.options.sort((a, b) => (a.pools.length - b.pools.length) || a.sortOrder - b.sortOrder);
      const first = g.options[0];
      g.title = g.program === 'khan_holiday' ? first.title.split('·')[0].trim() : first.title;
      g.pair = pairOf[first.key] || null;
      g.sort = Math.min(...g.options.map((o) => o.sortOrder));
    });
    groups.sort((a, b) => a.sort - b.sort);
    const byKey = {}; opts.forEach((o) => { byKey[o.key] = o; });
    const content = raw.content || {};
    return { opts, byKey, groups, pairOf, content,
      refund: (program) => (program === 'khan_holiday' && content.khan_holiday_refund_policy) || content.refund_policy || '',
      about: (program) => content[program + '_about'] || '' };
  };

  // week label for holiday options: "Week 1", "Both Weeks" from the title; dates from the subtitle
  const weekName = (o) => { const p = o.title.split('·'); return (p[1] || o.title).trim(); };
  const weekDates = (o) => (o.subtitle || '').split('·')[0].trim();
  const money = (n) => '$' + (Math.round(n * 100) % 100 ? n.toFixed(2) : String(Math.round(n)));
  const optLabel = (o) => `${PROGRAMS[o.program]} · ${o.title}`;

  // ---------------- analytics: dataLayer only (GTM forwards); the parent's hashed email/phone, never a child ----------------
  window.dataLayer = window.dataLayer || [];
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const sha256 = async (s) => {
    if (!s || !(window.crypto && crypto.subtle)) return undefined;
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  };
  const e164 = (p) => { const d = String(p || '').replace(/\D/g, ''); if (d.length === 10) return '+1' + d; if (d.length === 11 && d[0] === '1') return '+' + d; return d.length >= 8 ? '+' + d : ''; };
  const hashParent = async (email, phone) => {
    const ud = {};
    const em = await sha256(String(email || '').trim().toLowerCase()); if (em) ud.sha256_email_address = em;
    const ph = await sha256(e164(phone)); if (ph && e164(phone)) ud.sha256_phone_number = ph;
    return ud;
  };
  const track = (event, params = {}) => {
    const e = { event, event_id: uuid(), ...params };
    if (CHECKOUT_MODE === 'test') e.test_mode = true;
    if (e.ecommerce) window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push(e);
    return e;
  };
  const item = (o) => ({ item_id: o.key, item_name: optLabel(o), item_category: PROGRAMS[o.program], price: o.price, quantity: 1 });

  // click tracking for calls, social and directions (event delegation, works for links added later)
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
    const h = a.getAttribute('href') || '';
    if (h.startsWith('tel:')) track('click_to_call', { link_url: h });
    else if (a.hasAttribute('data-social') || /facebook\.com|instagram\.com|tiktok\.com/.test(h)) track('click_social', { link_url: h });
    else if (a.hasAttribute('data-directions') || /google\.[a-z.]+\/maps|maps\.apple\.com/.test(h)) track('click_directions', { link_url: h });
  }, true);

  const store = {
    get: (k) => { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: (k) => { try { sessionStorage.removeItem(k); } catch (e) {} },
  };

  window.CKC = { CHECKOUT_MODE, API, PROGRAMS, post, loadConfig, weekName, weekDates, money, optLabel, track, item, hashParent, store, uuid };
})();

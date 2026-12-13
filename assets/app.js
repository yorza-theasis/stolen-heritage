(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ?flat renders every pinned stage as one static frame (used for PDF export)
  const FLAT = /[?&]flat\b/.test(location.search);
  const FLAT_P = { hero: 0, wipe: .58, how: .62, network: .78 };
  if (FLAT) document.documentElement.classList.add('flat');
  // Phones and touch-only devices: no pinned scroll stages, sections flow normally
  const noPinMQ = matchMedia('(max-width: 900px), (hover: none) and (pointer: coarse)');
  let NOPIN = !FLAT && noPinMQ.matches;
  document.documentElement.classList.toggle('nopin', NOPIN);

  /* ---------- per-word split ---------- */
  document.querySelectorAll('[data-split]').forEach(el => {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(t => {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.append(t); return; }
            const s = document.createElement('span');
            s.className = 'w'; s.style.setProperty('--wi', i++); s.textContent = t;
            frag.append(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    el.classList.add('split');
  });

  /* ---------- per-atom delays ---------- */
  const groups = new Map();
  document.querySelectorAll('[data-rev]').forEach(el => {
    const k = el.parentElement;
    const idx = groups.get(k) || 0;
    groups.set(k, idx + 1);
    const step = parseInt(el.dataset.rev, 10) || 60;
    el.style.setProperty('--d', Math.min(idx * step, 900) + 'ms');
  });

  /* ---------- one IntersectionObserver ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.12 });
  document.querySelectorAll('[data-split],[data-rev]').forEach(el => io.observe(el));

  /* ---------- timeline series ---------- */
  const MARKS = [0, 18, 42, 66, 85, 100];               // record completeness, %
  const SOURCES_MAX = 24;
  const STEPS = window.SH_STEPS || [
    ['Report',     'Intake',                  'Information received from an institution, researcher or community.'],
    ['Verify',     'Provenance under review', 'Sources, dates and rights holders are checked by experts.'],
    ['Research',   'Researching history',     'Archives, catalogues and ownership records are cross-referenced.'],
    ['Document',   'Status assigned',         'A record is created with an explicit, evidence-based status.'],
    ['Share',      'Shared with institutions','Verified findings reach museums, partners and competent authorities.']
  ];
  const STEP_WORD = window.SH_STEP_WORD || 'Step';
  const rowsEl = document.getElementById('rows');
  STEPS.forEach((s, i) => {
    const r = document.createElement('div');
    r.className = 'row';
    const ts = `${String(MARKS[i]).padStart(3,'0')}→${String(MARKS[i+1]).padStart(3,'0')}`;
    r.innerHTML = `<span class="m ts" data-rev>${ts}</span><span class="d lbl" data-rev>${String(i+1).padStart(2,'0')} ${s[0]}</span><span class="m note" data-rev>${s[2]}</span>`;
    rowsEl.append(r);
    r.querySelectorAll('[data-rev]').forEach((el, k) => { el.style.setProperty('--d', (i*70 + k*50) + 'ms'); io.observe(el); });
  });
  const rows = [...rowsEl.children];
  const clockEl = document.getElementById('clock'), srcEl = document.getElementById('sources'),
        statusEl = document.getElementById('status'), stepEl = document.getElementById('step');
  let lastRow = -1;
  function timeline(p) {
    const x = Math.min(Math.max(p, 0) * 5, 4.99999), i = Math.floor(x), f = x - i;
    const v = MARKS[i] + (MARKS[i + 1] - MARKS[i]) * f;     // one value drives every readout
    clockEl.textContent = String(Math.round(v)).padStart(3, '0');
    srcEl.textContent = String(Math.round(v / 100 * SOURCES_MAX)).padStart(2, '0') + ' / ' + SOURCES_MAX;
    if (i !== lastRow) {
      lastRow = i;
      statusEl.textContent = STEPS[i][1];
      stepEl.textContent = `${STEP_WORD} ${String(i+1).padStart(2,'0')}/05`;
      rows.forEach((r, k) => r.classList.toggle('on', k <= i));
    }
  }

  /* ---------- lattice map ---------- */
  const cv = document.getElementById('lattice'), ctx = cv.getContext('2d');
  const headEl = document.querySelector('.head');
  const traceEl = document.getElementById('nTrace'), linksEl = document.getElementById('nLinks');
  const N = 26;
  let W = 0, H = 0, nodes = [], edges = [], route = [], segs = [], total = 0, mapP = 0;

  function bfs(adj, a, b) {
    const prev = new Array(N).fill(-1), seen = new Array(N).fill(false), q = [a]; seen[a] = true;
    while (q.length) { const u = q.shift(); if (u === b) break; adj[u].forEach(v => { if (!seen[v]) { seen[v] = true; prev[v] = u; q.push(v); } }); }
    const path = []; for (let u = b; u !== -1; u = prev[u]) path.unshift(u);
    return path[0] === a ? path : [a, b];
  }

  function buildMap() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mobile = W < 760;
    // phones: the canvas is its own block, so the whole of it is free for the map
    const copyH = mobile ? 0 : document.querySelector('.map-copy').offsetHeight + 40;
    const top = mobile ? 14 : 70, bottom = mobile ? H - 14 : H - copyH - 24, avail = Math.max(120, bottom - top);
    const cx = mobile ? W * .5 : W * .62, cy = top + avail / 2;
    const R = Math.min(mobile ? W * .46 : W * .3, avail / 2 - 8);
    nodes = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2.399, rr = Math.sqrt((i + .5) / N) * R;
      nodes.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    const th = R * .46, adj = nodes.map(() => []);
    edges = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const d = Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1]);
      if (d < th) { edges.push([i, j]); adj[i].push(j); adj[j].push(i); }
    }
    linksEl.textContent = String(edges.length).padStart(2, '0');
    // fixed route: outer node 25 → centre 0 → farthest outer node from 25
    let end = 18, best = 0;
    for (let i = 16; i < N; i++) { const d = Math.hypot(nodes[i][0]-nodes[25][0], nodes[i][1]-nodes[25][1]); if (d > best) { best = d; end = i; } }
    const p1 = bfs(adj, 25, 0), p2 = bfs(adj, 0, end);
    route = p1.concat(p2.slice(1));
    segs = []; total = 0;
    for (let k = 1; k < route.length; k++) {
      const a = nodes[route[k-1]], b = nodes[route[k]], l = Math.hypot(b[0]-a[0], b[1]-a[1]);
      segs.push([a, b, l]); total += l;
    }
    drawMap(mapP);
  }

  function drawMap(p) {
    mapP = p;
    if (!W) return;
    const t = Math.min(1, Math.max(0, (p - .06) / .8));
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(17,16,16,.26)';
    ctx.beginPath();
    edges.forEach(([i, j]) => { ctx.moveTo(nodes[i][0], nodes[i][1]); ctx.lineTo(nodes[j][0], nodes[j][1]); });
    ctx.stroke();
    // route
    let L = t * total, hx = nodes[route[0]][0], hy = nodes[route[0]][1], reached = 1;
    ctx.strokeStyle = '#DC201E'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy);
    for (const [a, b, l] of segs) {
      if (L <= 0) break;
      const f = Math.min(1, L / l);
      hx = a[0] + (b[0] - a[0]) * f; hy = a[1] + (b[1] - a[1]) * f;
      ctx.lineTo(hx, hy);
      if (f === 1) reached++;
      L -= l;
    }
    ctx.stroke();
    // nodes + labels
    const onRoute = new Set(route.slice(0, reached));
    ctx.font = `400 ${W < 760 ? 10 : 9}px "JetBrains Mono", monospace`;
    nodes.forEach(([x, y], i) => {
      const hit = onRoute.has(i) && t > 0;
      ctx.fillStyle = hit ? '#DC201E' : '#111010';
      ctx.beginPath(); ctx.arc(x, y, hit ? 3.6 : 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hit ? '#DC201E' : '#8C8880';
      ctx.fillText('N' + String(i).padStart(2, '0'), x + 7, y - 6);
    });
    headEl.style.setProperty('--hx', hx + cv.offsetLeft + 'px');
    headEl.style.setProperty('--hy', hy + cv.offsetTop + 'px');
    traceEl.textContent = String(Math.round(t * 100)).padStart(3, '0') + '%';
  }

  /* ---------- join form (Web3Forms / Formspree) ---------- */
  const form = document.getElementById('join-form');
  if (form) {
    const status = form.querySelector('.form-status');
    const btn = form.querySelector('button[type=submit]');
    const say = (msg, cls) => { status.textContent = msg; status.className = 'm form-status ' + (cls || ''); };

    // "Get in touch" buttons preselect the interest and focus the form
    document.querySelectorAll('[data-interest]').forEach(a => a.addEventListener('click', () => {
      form.elements.interest.value = a.dataset.interest;
      setTimeout(() => form.elements.name.focus({ preventScroll: true }), 600);
    }));

    form.addEventListener('input', e => e.target.closest('.f,.consent')?.classList.remove('bad'));

    form.addEventListener('submit', async e => {
      e.preventDefault();
      let ok = true;
      form.querySelectorAll('[required]').forEach(el => {
        const bad = el.type === 'checkbox' ? !el.checked : !el.value.trim() || (el.type === 'email' && !el.checkValidity());
        el.closest('.f,.consent').classList.toggle('bad', bad);
        if (bad) ok = false;
      });
      if (!ok) return;
      if (form.elements.botcheck.checked) return;                       // honeypot: silently drop bots

      const endpoint = form.dataset.endpoint, key = form.dataset.key.trim();
      const isWeb3 = /web3forms\.com/.test(endpoint);
      if (isWeb3 && !key) { say(form.dataset.msgNokey, 'err'); return; }

      const data = Object.fromEntries(new FormData(form));
      delete data.botcheck;
      if (isWeb3) { data.access_key = key; data.replyto = data.email; }

      btn.disabled = true; say(form.dataset.msgSending);
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.success === false) throw new Error(json.message || res.status);
        form.reset();
        say(form.dataset.msgOk, 'ok');
      } catch (err) {
        console.error('Form submit failed:', err);
        say(form.dataset.msgErr, 'err');
      } finally {
        btn.disabled = false;
      }
    });
  }

  /* ---------- one rAF-throttled scroll handler ---------- */
  const stages = [...document.querySelectorAll('.stage')];
  const handlers = { how: timeline, network: drawMap };
  const docEl = document.documentElement;
  let ticking = false;
  // "Skip" button on every pinned stage except the hero
  const isUk = document.documentElement.lang === 'uk';
  stages.forEach(s => {
    if (s.id === 'hero') return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'skip'; b.textContent = isUk ? 'Пропустити ↓' : 'Skip ↓';
    b.addEventListener('click', () => jumpPast(s, 1));
    s.querySelector('.pin').append(b);
  });
  function jumpPast(s, dir) {
    const r = s.getBoundingClientRect();
    const top = dir > 0 ? scrollY + r.bottom - innerHeight + 2 : scrollY + r.top - 2;
    samples.length = 0; cooldown = performance.now() + 500;
    scrollTo({ top, behavior: 'instant' });
  }
  // Fast scroll (flick, fast wheel) through a pinned stage jumps straight past it
  const samples = []; let cooldown = 0;
  function speed(now) {
    samples.push([now, scrollY]);
    while (samples.length > 2 && now - samples[0][0] > 160) samples.shift();
    const [t0, y0] = samples[0];
    return now - t0 > 30 ? (scrollY - y0) / (now - t0) : 0;   // px per ms
  }

  // Phones: each stage plays by itself once it comes into view (not scrubbed by scroll)
  const DUR = { wipe: 1600, how: 3600, network: 2800 };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const played = new Map();   // stage -> current p while/after playing
  function setP(s, p) {
    played.set(s, p);
    s.style.setProperty('--p', p.toFixed(4));
    const fn = handlers[s.id]; if (fn) fn(p);
  }
  function play(s) {
    if (played.has(s)) return;
    const dur = DUR[s.id];
    if (!dur || reduce) { setP(s, dur ? 1 : 0); return; }
    const t0 = performance.now();
    const step = () => {
      const t = Math.min(1, Math.max(0, (performance.now() - t0) / dur));
      setP(s, ease(t));
      if (t < 1) requestAnimationFrame(step);
    };
    setP(s, 0); requestAnimationFrame(step);
  }

  function update() {
    ticking = false;
    if (FLAT) {
      stages.forEach(s => { const p = FLAT_P[s.id] ?? 0; s.style.setProperty('--p', p); const fn = handlers[s.id]; if (fn) fn(p); });
      return;
    }
    const vh = innerHeight, now = performance.now();
    const v = NOPIN ? 0 : speed(now), fast = Math.abs(v) > Math.max(2.4, vh * .003);
    for (const s of stages) {
      const r = s.getBoundingClientRect();
      let p;
      if (NOPIN) {
        if (s.id !== 'hero' && r.top < vh * .6 && r.bottom > vh * .4) play(s);
        if (!played.has(s)) { s.style.setProperty('--p', 0); const fn = handlers[s.id]; if (fn && s.id !== 'network') fn(0); }
        continue;
      } else {
        const span = r.height - vh;
        p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
        const pinned = r.top <= 0 && r.bottom >= vh;
        s.classList.toggle('active', pinned && p > .02 && p < .97);
        if (fast && pinned && p > .02 && p < .97 && now > cooldown && !reduce) { jumpPast(s, Math.sign(v)); return req(); }
      }
      s.style.setProperty('--p', p.toFixed(4));
      const fn = handlers[s.id];
      if (fn && r.bottom > -vh * .2 && r.top < vh * 1.2) fn(p);
    }
    const max = docEl.scrollHeight - vh;
    docEl.style.setProperty('--doc', max > 0 ? (scrollY / max).toFixed(4) : 0);
  }
  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', () => { buildMap(); req(); });
  noPinMQ.addEventListener('change', e => {
    NOPIN = !FLAT && e.matches;
    docEl.classList.toggle('nopin', NOPIN);
    stages.forEach(s => s.classList.remove('active'));
    buildMap(); req();
  });
  buildMap(); timeline(0); update();
  if (document.fonts) document.fonts.ready.then(() => {
    buildMap(); update();
    if (FLAT) {  // size the single PDF page to the full document
      document.querySelectorAll('[data-split],[data-rev]').forEach(el => el.classList.add('in'));
      const st = document.createElement('style');
      st.textContent = `@page{size:${docEl.scrollWidth}px ${docEl.scrollHeight}px;margin:0}`;
      document.head.append(st);
      docEl.dataset.ready = '1';
    }
  });
})();

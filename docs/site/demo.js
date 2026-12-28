// Plays back pages of the real app, recorded with sample data. See tools/demo.py in the app's repository.
(() => {
  // The Greek page lies one folder deeper.
  const root = new URL('..', document.currentScript.src).href;
  const greek = {
    'In the app, this opens your maps app.': 'Στην εφαρμογή, αυτό ανοίγει τους χάρτες σου.',
    'In the app, this opens a website.': 'Στην εφαρμογή, αυτό ανοίγει μια ιστοσελίδα.',
    'This works in the app, but not in the demo.': 'Αυτό δουλεύει στην εφαρμογή, αλλά όχι στη δοκιμή.',
    'The demo could not be loaded. Check your internet connection.': 'Η δοκιμή δεν φόρτωσε. Έλεγξε τη σύνδεσή σου στο internet.',
  };
  const section = document.getElementById('demo');
  const home = section.querySelector('.demo-phone');
  const player = home.querySelector('.player');
  const full = document.getElementById('demo-full');
  const small = matchMedia('(max-width:900px)');
  const night = matchMedia('(prefers-color-scheme:dark)');
  const [top, scroll, nav, note] = ['.p-top', '.p-scroll', '.p-nav', '.p-note'].map(s => player.querySelector(s));
  let data, loading, now, theme = night.matches ? 'dark' : 'light', used = false, noteTimer;
  const back = [], places = {};
  const url = key => `${root}demo/${key}.webp`;

  const load = () => loading ||= fetch(root + 'demo/demo.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { data = d; });

  function picture([key, w, h], alt = '') {
    const box = document.createElement('div');
    box.className = 'p-page';
    const img = new Image(w, h);
    img.alt = alt; img.src = url(key); img.draggable = false; img.decoding = 'sync';
    box.append(img);
    return box;
  }

  function put(node, [x, y, w, h], [, width, height]) {
    node.style.cssText = `left:${x / width * 100}%;top:${y / height * 100}%;width:${w / width * 100}%;height:${h / height * 100}%`;
  }

  function show(id, { place } = {}) {
    const page = data.pages[id], same = now && data.pages[now].name === page.name;
    if (now) places[now] = scroll.scrollTop;
    const keep = same ? scroll.scrollTop : place ?? 0;
    const focused = player.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    now = id;
    const parts = page[theme].map((p, i) => picture(p, i === 1 ? page.text : ''));
    page.spots.forEach(s => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = s.note ? 'spot' : 'spot live';
      b.setAttribute('aria-label', s.label);
      if (s.note) b.tabIndex = -1;
      put(b, s.box, page[theme][s.in]);
      b.addEventListener('click', e => {
        ripple(b, e);
        if (s.note) return tell(s.note);
        if (s.back) return goBack();
        go(s.to, s.in === 2);
      });
      parts[s.in].append(b);
    });
    page.charts.forEach(c => parts[1].append(chart(c, page[theme][1])));
    // Swap once the picture is there, so nothing flashes.
    const main = parts[1].firstChild;
    const swap = () => {
      if (now !== id) return;
      [top, scroll, nav].forEach((bar, i) => bar.replaceChildren(parts[i]));
      player.dataset.theme = theme;
      scroll.scrollTop = keep;
      if (focused) (([...player.querySelectorAll('.spot')].find(b => b.getAttribute('aria-label') === focused)) || scroll).focus({ preventScroll: true });
      if (used && !navigator.connection?.saveData) ahead(page);
    };
    main.decode ? main.decode().then(swap, swap) : swap();
  }

  function go(id, fresh) {
    used = true;
    note.classList.remove('on');
    if (fresh) back.length = 0; else if (data.pages[id].name !== data.pages[now].name) back.push([now, scroll.scrollTop]);
    show(id, { place: fresh && id !== now ? places[id] : 0 });
  }

  function goBack() {
    const [id, place] = back.pop() || [data.starts.car, 0];
    show(id, { place });
  }

  /** A chart whose columns show their value. */
  function chart(c, size) {
    const n = c.values.length, box = document.createElement('div'), area = document.createElement('div');
    const sheet = c[theme], extra = c.height - c.above - c.box[3];
    box.className = 'p-chart';
    put(box, [c.box[0], c.box[1] - c.above, c.box[2], c.height], size);
    area.className = 'p-columns'; area.tabIndex = 0;
    area.style.cssText = `top:${c.above / c.height * 100}%;height:${c.box[3] / c.height * 100}%`;
    for (const [k, v] of Object.entries({ role: 'slider', 'aria-label': c.name, 'aria-valuemin': 1, 'aria-valuemax': n, 'aria-valuenow': n, 'aria-valuetext': 'Use the arrow keys' })) area.setAttribute(k, v);
    let at = -1;
    const pick = i => {
      at = Math.max(0, Math.min(n - 1, i)); used = true;
      box.style.backgroundImage = `url(${url(sheet[0])})`;
      box.style.backgroundSize = `100% ${n * 100}%`;
      box.style.backgroundPosition = `0 ${at / (n - 1) * 100}%`;
      area.setAttribute('aria-valuenow', at + 1); area.setAttribute('aria-valuetext', c.values[at]);
    };
    area.addEventListener('pointerenter', () => { new Image().src = url(sheet[0]); }, { once: true });
    area.addEventListener('click', e => { const r = area.getBoundingClientRect(); pick(Math.floor((e.clientX - r.left) / r.width * n)); });
    area.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (step) { e.preventDefault(); pick(at < 0 ? n - 1 : at + step); }
    });
    box.append(area);
    return box;
  }

  function ahead(page) {
    const next = [...new Set(page.spots.filter(s => s.to).map(s => data.pages[s.to][theme][1][0]))];
    (window.requestIdleCallback || setTimeout)(() => next.forEach(k => { new Image().src = url(k); }));
  }

  function tell(text) {
    note.textContent = document.documentElement.lang === 'el' && greek[text] || text; note.classList.add('on');
    clearTimeout(noteTimer); noteTimer = setTimeout(() => note.classList.remove('on'), 2600);
  }

  function ripple(b, e) {
    if (!e.detail) return;
    const r = b.getBoundingClientRect(), dot = document.createElement('i');
    dot.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`;
    b.append(dot); setTimeout(() => dot.remove(), 400);
  }

  // A tap on nothing in particular shows what can be tapped.
  player.addEventListener('click', e => {
    if (e.target.closest('.spot,.p-columns')) return;
    player.classList.remove('hint'); void player.offsetWidth; player.classList.add('hint');
  });

  function start(id, find) {
    return load().then(() => {
      back.length = 0;
      if (id !== data.starts.car) back.push([data.starts.car, 0]);
      const spot = find && data.pages[id].spots.find(s => s.label === find);
      now = undefined;
      show(id, { place: spot ? (spot.box[1] - 190) / data.pages[id][theme][1][1] * scroll.clientWidth : 0 });
    }).catch(() => { loading = null; tell('The demo could not be loaded. Check your internet connection.'); });
  }

  function open() {
    if (full.open || !small.matches) return;
    full.querySelector('.full-body').append(player);
    full.showModal();
    history.pushState({ demo: true }, '');
  }
  function settle() { if (player.parentNode !== home) home.append(player); }
  full.addEventListener('close', () => { settle(); if (history.state?.demo) history.back(); });
  full.querySelector('.close').addEventListener('click', () => full.close());
  addEventListener('popstate', () => { if (full.open) full.close(); });
  small.addEventListener('change', () => { if (!small.matches && full.open) full.close(); });

  section.querySelectorAll('[data-start]').forEach(b => b.addEventListener('click', () => {
    used = true; open();
    load().then(() => start(data.starts[b.dataset.start], b.dataset.find), () => start());
  }));
  document.querySelectorAll('[data-theme-switch]').forEach(b => b.addEventListener('click', () => setTheme(b.dataset.themeSwitch)));
  function setTheme(to) {
    theme = to;
    document.querySelectorAll('[data-theme-switch]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeSwitch === theme));
    if (now) show(now);
  }
  setTheme(theme);
  night.addEventListener('change', () => setTheme(night.matches ? 'dark' : 'light'));

  section.classList.add('ready');
  new IntersectionObserver((seen, watch) => {
    if (!seen.some(s => s.isIntersecting)) return;
    watch.disconnect();
    load().then(() => { if (!now && !used) start(data.starts.car); }, () => start());
  }, { rootMargin: '600px' }).observe(section);
})();

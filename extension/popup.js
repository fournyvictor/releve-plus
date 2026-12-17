(async () => {
  const api = globalThis.browser ?? globalThis.chrome;
  const inExtension = Boolean(api?.storage?.local);
  const store = {
    async get(key) {
      if (inExtension) return (await api.storage.local.get(key))[key];
      return JSON.parse(localStorage.getItem('rp:' + key) ?? 'null') ?? undefined;
    },
    async set(key, value) {
      if (inExtension) return api.storage.local.set({ [key]: value });
      localStorage.setItem('rp:' + key, JSON.stringify(value));
    },
  };
  const $ = (s) => document.querySelector(s);
  function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...children.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
    return el;
  }
  const fmt = (v, d = 2) => (v === null || v === undefined ? '–' : v.toFixed(d).replace('.', ','));
  const tone = (v) => (v === null ? undefined : v < 8 ? 'low' : v < 10 ? 'mid' : undefined);

  let data = await store.get('data');
  // Sans relevé synchronisé, le popup reste vide ; il se remplit dès que les données arrivent.
  if (inExtension) api.storage.onChanged.addListener((changes) => { if (changes.data && !data?.semesters?.length) location.reload(); });
  if (!data?.semesters?.length) {
    for (const el of document.querySelectorAll('header, main, footer')) el.hidden = true;
    return;
  }
  const settings = (await store.get('settings')) ?? {};
  const save = () => store.set('settings', settings);

  let tab = 'notes';
  let semester = data.semesters.at(-1);
  let board = null, error = '';
  const opened = new Set();

  $('#semester').append(...[...data.semesters].reverse().map((s) => h('option', { value: s.id }, `Semestre ${s.num}`)));
  $('#status').textContent = `À jour du ${new Date(data.syncedAt).toLocaleDateString('fr-FR')}`;

  // Barre de possibilité : étendue encore atteignable, repère à 10, trait sur la moyenne actuelle.
  function track(lo, hi, current) {
    return h('div', { class: 'track', title: `Possible : ${fmt(lo)} à ${fmt(hi)}` },
      lo !== null && h('i', { style: `left:${lo * 5}%;width:${(hi - lo) * 5}%` }), h('s'),
      current !== null && h('em', { style: `left:${current * 5}%` }));
  }
  function gauge(label, current, lo, hi) {
    return h('div', { class: 'gauge' },
      h('div', { class: 'line' }, h('span', {}, label), h('b', { class: tone(current) }, fmt(current))),
      track(lo, hi, current),
      h('div', { class: 'line soft' }, h('span', {}, `min ${fmt(lo)}`), h('span', {}, `max ${fmt(hi)}`)));
  }

  function notesView() {
    const sem = semester;
    const weights = RPCalc.weights(sem);
    const sorted = [...sem.modules].sort((a, b) => weights[b.code] - weights[a.code]);
    const num = (v) => String(v).replace('.', ',');
    const row = (m) => {
      const note = RPCalc.moduleOverall(m);
      const partial = note !== null && RPCalc.pendingEvals(m).length;
      return h('li', {},
        h('button', { type: 'button', class: 'name', id: 'open-' + m.code, 'aria-expanded': String(opened.has(m.code)),
          onclick: () => { opened.has(m.code) ? opened.delete(m.code) : opened.add(m.code); render(); } },
          h('span', { title: `${m.code} · ${m.title}` }, m.title)),
        h('span', { class: 'soft weight' }, `${fmt(weights[m.code] * 100, 1)} %`),
        h('b', {}, fmt(note) + (partial ? ' *' : '')),
        opened.has(m.code) && h('div', { class: 'detail' },
          h('p', { class: 'soft' }, m.code + ' · coefficients : ' + Object.entries(m.coefs).map(([u, c]) => `${u.replace(/^RT/, 'UE ')} : ${num(c)}`).join(' · ')),
          m.evals.filter((e) => e.coef > 0 && e.status !== 'excused').map((e) => h('div', { class: 'eval' },
            h('span', {}, `${e.label} (coef ${num(e.coef)})`), h('b', {}, fmt(e.note))))));
    };

    return [
      gauge('Moyenne générale' + (sem.official.rank ? ` · rang ${sem.official.rank}/${sem.official.total}` : ''),
        RPCalc.general(sem), RPCalc.general(sem, 0), RPCalc.general(sem, 20)),
      h('h2', {}, 'UE'),
      sem.ues.map((u) => gauge(u.code.replace(/^RT/, 'UE '), RPCalc.ueAverage(sem, u), RPCalc.ueAverage(sem, u, 0), RPCalc.ueAverage(sem, u, 20))),
      h('h2', {}, 'Matières'),
      h('p', { class: 'soft' }, 'Poids dans la moyenne générale et note. * : note partielle.'),
      h('ul', {}, sorted.map(row)),
    ];
  }

  function svg(tag, attrs, text) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  // Courbe dans le semestre : abscisse proportionnelle aux dates. rank : 1 en haut, entiers.
  const day = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  function chart(label, points, { rank = false } = {}) {
    const W = 352, H = 150;
    const all = points.flatMap((p) => [p.v, p.lo, p.hi]).filter((v) => v !== undefined && v !== null);
    const min = rank ? 1 : Math.max(0, Math.floor(Math.min(...all)) - 1);
    const max = rank ? Math.max(2, ...points.map((p) => p.total)) : Math.min(20, Math.ceil(Math.max(...all)) + 1);
    const text = (p) => (rank ? `${p.v}ᵉ / ${p.total}` : fmt(p.v));
    const t0 = Date.parse(points[0].date), span = Date.parse(points.at(-1).date) - t0;
    const x = (p) => (span ? 46 + ((Date.parse(p.date) - t0) / span) * (W - 68) : W / 2);
    const share = (v) => (v - min) / (max - min || 1);
    const y = (v) => 18 + (rank ? share(v) : 1 - share(v)) * (H - 44);
    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': `${label} : ${points.map((p) => `${day(p.date)} ${text(p)}`).join(', ')}` });
    for (const v of rank ? [...new Set([min, Math.round((min + max) / 2), max])] : [min, (min + max) / 2, max]) {
      root.append(svg('line', { x1: 24, x2: W - 6, y1: y(v), y2: y(v), stroke: 'var(--rule)' }), svg('text', { x: 0, y: y(v) + 4 }, rank ? `${v}ᵉ` : String(v).replace('.', ',')));
    }
    // Bande des moyennes encore possibles à chaque date ; elle se resserre au fil des notes.
    if (!rank && points.length > 1) {
      const top = points.map((p) => `${x(p)},${y(p.hi)}`), bottom = points.map((p) => `${x(p)},${y(p.lo)}`).reverse();
      root.append(svg('polygon', { points: [...top, ...bottom].join(' '), fill: 'var(--tint)', stroke: 'var(--accent)', 'stroke-width': 0.5 }));
    } else if (!rank) {
      root.append(svg('line', { x1: x(points[0]), x2: x(points[0]), y1: y(points[0].hi), y2: y(points[0].lo), stroke: 'var(--tint)', 'stroke-width': 14 }));
    }
    root.append(svg('path', { d: points.map((p, i) => `${i ? 'L' : 'M'}${x(p)} ${y(p.v)}`).join(''), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2 }));
    points.forEach((p, i) => {
      const dot = svg('circle', { cx: x(p), cy: y(p.v), r: 3, fill: 'var(--accent)' });
      dot.append(svg('title', {}, `${day(p.date)} : ${text(p)}`));
      root.append(dot);
      if (i && i < points.length - 1) return;
      const anchor = points.length === 1 ? 'middle' : i ? 'end' : 'start';
      root.append(svg('text', { x: x(p), y: y(p.v) - 8, 'text-anchor': anchor, class: 'value' }, text(p)),
        svg('text', { x: x(p), y: H - 4, 'text-anchor': anchor }, day(p.date)));
    });
    return root;
  }

  function historyView() {
    const points = RPCalc.timeline(semester).filter((p) => p.general !== null).map((p) => ({ date: p.date, v: p.general, lo: p.min, hi: p.max }));
    const ranks = (data.ranks?.[semester.id] ?? []).map((r) => ({ date: r.date, v: r.value, total: r.total }));
    const last = points.at(-1);
    return [
      h('h2', { style: 'margin-top:0' }, 'Moyenne générale'),
      last ? [chart('Moyenne générale', points), h('p', { class: 'soft' }, last.hi - last.lo < 0.005 ? 'Toutes les notes connues sont tombées.' : `Zone : moyennes encore possibles (${fmt(last.lo)} à ${fmt(last.hi)}).`)]
        : h('p', { class: 'soft' }, 'Aucune note datée pour ce semestre.'),
      h('h2', {}, 'Classement'),
      ranks.length ? chart('Classement', ranks, { rank: true })
        : h('p', { class: 'soft' }, 'Aucun rang publié par ScoDoc pour ce semestre.'),
      ranks.length > 0 && h('p', { class: 'soft' }, 'Rang ScoDoc, relevé à chaque changement depuis l’installation.'),
    ];
  }

  async function loadBoard() {
    error = ''; board = null;
    const c = settings.class;
    if (!c) return;
    try {
      board = await RPClass.request(c.server, '/api/board?sem=' + encodeURIComponent(semester.id), { token: c.token });
    } catch (e) {
      if (e.status !== 403) error = e.status ? e.message : 'Serveur injoignable.';
    }
  }
  async function act(fn) {
    try { await fn(); await loadBoard(); } catch (e) { error = e.status ? e.message : 'Serveur injoignable.'; }
    render();
  }
  const send = (c) => RPClass.request(c.server, '/api/me/results', { method: 'PUT', token: c.token, body: RPClass.payload(semester, c.ranked) });

  function classView() {
    const c = settings.class;
    if (!c) {
      return [
        h('h2', { style: 'margin-top:0' }, 'Rejoindre la classe'),
        h('p', { class: 'soft' }, data.name ? `Nom affiché : ${data.name}. Données envoyées : ce nom, les notes, les moyennes et le rang.` : 'Synchronisation requise : recharger le site des notes.'),
        error && h('p', { class: 'low' }, error),
        h('form', { onsubmit: (e) => {
          e.preventDefault();
          const f = new FormData(e.target);
          const server = String(f.get('server')).trim().replace(/\/+$/, '');
          act(async () => {
            const { token } = await RPClass.request(server, '/api/join', { method: 'POST', body: { classCode: f.get('code'), name: data.name } });
            settings.class = { server, token, name: data.name, ranked: true, auto: true };
            await save();
            await send(settings.class);
          });
        } },
          h('label', {}, 'Code de la classe', h('input', { name: 'code', type: 'password', required: true, autocomplete: 'off' })),
          h('label', {}, 'Adresse du serveur', h('input', { name: 'server', type: 'url', required: true })),
          h('button', { class: 'primary', type: 'submit', disabled: !data.name }, 'Rejoindre et partager')),
        h('p', { class: 'soft', style: 'margin-top:8px' }, 'Envoi à chaque visite du site des notes.'),
      ];
    }
    const arrow = (move) => {
      const [sign, label, cls] = move > 0 ? ['▲', 'En hausse', 'up'] : move < 0 ? ['▼', 'En baisse', 'low'] : ['–', 'Inchangé', 'soft'];
      return h('span', { class: 'move ' + cls, title: label, 'aria-label': label }, sign);
    };

    return [
      error && h('p', { class: 'low' }, error),
      board ? (board.ranking.length
        ? h('ul', { class: 'ranking' }, (settings.unknown ? RPScores.fill(board.ranking, board.total) : board.ranking).map((r) => h('li', { class: r.me ? 'me' : r.name ? undefined : 'unknown' },
          h('span', { class: 'rank' }, String(r.rank)),
          h('div', { class: 'name' }, h('span', {}, r.name ?? 'Inconnu')),
          h('b', {}, r.name ? fmt(r.general) : ''), r.name ? arrow(r.move) : h('span', { class: 'move' }))))
        : h('p', { class: 'soft' }, 'Classement masqué : participation désactivée dans les paramètres.')
      ) : [
        h('p', { class: 'soft' }, 'Semestre non partagé.'),
        h('button', { class: 'primary', type: 'button', onclick: () => act(() => send(c)) }, 'Partager ce semestre'),
      ],
      h('details', { class: 'settings' }, h('summary', {}, 'Paramètres'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.auto, onchange: (e) => { c.auto = e.target.checked; save(); } }), 'Envoi à chaque visite'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.ranked, onchange: (e) => { c.ranked = e.target.checked; save(); if (board) act(() => send(c)); } }), 'Visible dans le classement'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings.unknown, onchange: (e) => { settings.unknown = e.target.checked; save(); render(); } }), 'Afficher les inconnus'),
        h('p', { class: 'soft', style: 'margin-top:8px' }, `${c.name} · ${c.server}`),
        board && h('button', { type: 'button', class: 'link', onclick: () => act(() => send(c)) }, 'Envoyer maintenant'),
        h('button', { type: 'button', class: 'link danger', onclick: (e) => {
          // Deux clics pour confirmer : une boîte de dialogue fermerait le popup sur certains navigateurs.
          if (!e.target.dataset.sure) { e.target.dataset.sure = '1'; e.target.textContent = 'Confirmer la suppression'; return; }
          act(async () => {
            await RPClass.request(c.server, '/api/me', { method: 'DELETE', token: c.token });
            delete settings.class;
            await save();
          });
        } }, 'Supprimer les données et quitter')),
    ];
  }

  function render() {
    const focused = document.activeElement?.id;
    const scroll = $('#view').scrollTop;
    const unfolded = $('details')?.open;
    $('#view').replaceChildren(...[{ notes: notesView, history: historyView, class: classView }[tab]()].flat(3).filter(Boolean));
    if (unfolded && $('details')) $('details').open = true;
    if (focused) document.getElementById(focused)?.focus();
    $('#view').scrollTop = scroll;
  }
  const show = async () => { if (tab !== 'notes') await loadBoard(); render(); };

  $('#tabs').addEventListener('click', (e) => {
    if (!e.target.dataset.tab) return;
    tab = e.target.dataset.tab;
    for (const b of $('#tabs').children) b.toggleAttribute('aria-current', b === e.target);
    show();
  });
  $('#semester').addEventListener('change', (e) => { semester = data.semesters.find((s) => s.id === e.target.value); show(); });
  render();
})();

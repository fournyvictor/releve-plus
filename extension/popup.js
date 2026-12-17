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
  // Un compte ne vaut que pour le serveur qui l'a créé : sinon le choix est redemandé.
  if (settings.account && settings.account.server !== RPClass.SERVER) { delete settings.account; await save(); }

  let tab = 'notes';
  let semester = data.semesters.at(-1);
  let board = null, error = '';
  const opened = new Set();

  $('#semester').append(...[...data.semesters].reverse().map((s) => h('option', { value: s.id }, `Semestre ${s.num}`)));
  // Installées à la main, les extensions ne se mettent pas à jour seules : la dernière version publiée est demandée
  // à GitHub, une fois par jour, sans rien envoyer.
  const manifest = inExtension ? api.runtime.getManifest() : null;
  const current = manifest?.version ?? '';
  // Installée depuis le Chrome Web Store ou signée pour Firefox : le navigateur met à jour, rien à signaler.
  const managed = Boolean(manifest?.update_url || manifest?.browser_specific_settings?.gecko?.update_url);
  const newer = (a, b) => a.localeCompare(b, 'en', { numeric: true }) > 0;
  function footer() {
    const latest = settings.account && settings.update?.version;
    $('#status').replaceChildren(`À jour du ${new Date(data.syncedAt).toLocaleDateString('fr-FR')}${current ? ' · ' + current : ''}`);
    if (current && !managed && latest && newer(latest, current)) {
      $('#status').append(' · ', h('button', { type: 'button', class: 'link', onclick: () => openTab('https://github.com/fournyvictor/releve-plus/releases/latest') }, `Version ${latest} disponible`));
    }
  }
  async function checkUpdate() {
    if (!inExtension || managed || !settings.account || Date.now() - (settings.update?.at ?? 0) < 86_400_000) return;
    try {
      const res = await fetch('https://api.github.com/repos/fournyvictor/releve-plus/releases/latest', { credentials: 'omit', signal: AbortSignal.timeout(8000) });
      const version = String((await res.json()).tag_name ?? '').replace(/^v/, '');
      if (!/^\d+(\.\d+)*$/.test(version)) return;
      settings.update = { version, at: Date.now() };
      await save();
      footer();
    } catch { /* GitHub injoignable : nouvel essai à la prochaine ouverture */ }
  }
  footer();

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

  const api2 = (path, options = {}) => RPClass.request(RPClass.SERVER, path, { token: settings.account?.token, ...options });
  const reason = (e) => (e.status ? e.message : 'Serveur injoignable.');
  const send = () => api2('/api/me/results', { method: 'PUT', body: RPClass.payload(semester) });

  async function loadBoard() {
    error = ''; board = null;
    if (!settings.account) return;
    const url = '/api/board?sem=' + encodeURIComponent(semester.id);
    try {
      try {
        board = await api2(url);
      } catch (e) {
        if (e.status !== 403) throw e;
        await send(); // semestre jamais envoyé : partagé à la première consultation
        board = await api2(url);
      }
      settings.account.anonymous = board.anonymous;
      await save();
    } catch (e) {
      if (e.status === 401) { delete settings.account; await save(); }
      error = reason(e);
    }
  }
  async function act(fn) {
    for (const b of $('#view').querySelectorAll('button, input')) b.disabled = true;
    $('#status').textContent = 'Connexion au serveur…';
    let failed = '';
    try { await fn(); } catch (e) { failed = reason(e); }
    await loadBoard();
    error = failed || error;
    footer();
    render();
  }

  // Écran affiché tant qu'aucun choix n'est enregistré : rien ne part avant.
  const activate = async () => {
    const { token } = await api2('/api/join', { method: 'POST' });
    settings.account = { server: RPClass.SERVER, token, auto: true, anonymous: true };
    await save();
    await send();
  };
  // Après ouverture du message, pas de nouvel envoi proposé pendant 5 minutes : la réception peut traîner.
  const WAIT = 5 * 60_000;
  let checkedAt = null;
  const minutesLeft = () => Math.max(0, Math.ceil(((settings.openedAt ?? 0) + WAIT - Date.now()) / 60_000));
  const compose = async (url) => {
    if (minutesLeft()) return;
    settings.openedAt = Date.now();
    await save(); // avant l'onglet : le popup se ferme
    openTab(url);
    render();
  };
  // Demande de vérification puis message prêt à envoyer dans le webmail.
  const identify = async () => {
    settings.account.pending = await api2('/api/verify', { method: 'POST', body: { name: data.name } });
    await save();
    tab = 'class';
    select();
    watch();
    $('#view').scrollTop = 0; // l'étape en attente s'affiche en haut
    await compose(settings.account.pending.url);
  };
  // Un onglet ne s'ouvre que sur un clic : envoi de l'e-mail ou téléchargement d'une nouvelle version.
  const openTab = (url) => (inExtension ? api.tabs.create({ url }) : window.open(url, '_blank'));

  function welcome() {
    const choice = (cls, text, fn) => h('button', { class: cls, type: 'button', onclick: fn }, text);
    return [
      h('h2', { style: 'margin-top:0' }, 'Vos notes vont être envoyées'),
      error && h('p', { class: 'low' }, error),
      h('p', {}, `Relevé+ envoie vos notes, moyennes et rang à ${new URL(RPClass.SERVER).host}, de façon anonyme, à chaque visite du site des notes. Cela sert aux classements.`),
      h('p', { style: 'margin-top:8px' }, 'Votre nom n’est envoyé que si vous choisissez de préciser votre identité. Les noms des autres ne sont visibles que dans ce cas.'),
      h('p', { class: 'soft', style: 'margin-top:8px' }, 'Serveur tenu par un étudiant, sans lien avec l’université. Données supprimables à tout moment.'),
      h('div', { class: 'choices' },
        choice('primary', 'Rester anonyme', () => act(activate)),
        choice('secondary', 'Préciser mon identité', () => act(async () => { await activate(); await identify(); })),
        choice('link', 'Refuser', () => { if (inExtension) window.close(); })),
    ];
  }

  function waiting() {
    const pending = settings.account?.pending;
    if (!pending) return null;
    const copy = (text, label) => h('button', { type: 'button', class: 'link', onclick: (e) => { navigator.clipboard.writeText(text); e.target.textContent = 'Copié'; } }, label);
    const left = minutesLeft();
    // Annuler invalide le code : pas proposé tant qu'un message peut encore arriver.
    const cancel = h('button', { type: 'button', class: 'link', onclick: () => act(() => anonymize(true)) }, 'Annuler la demande');
    const reload = h('button', { type: 'button', class: 'link', onclick: () => act(async () => {
      await refresh(true);
      checkedAt = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      if (!settings.account.pending) await loadBoard();
    }) }, 'Actualiser');
    return h('div', { class: 'verify' },
      h('p', {}, h('b', {}, 'En attente de votre e-mail.')),
      h('div', { class: 'row' }, h('span', { class: 'soft' }, error ? 'Statut inconnu.' : checkedAt ? `Pas encore reçu à ${checkedAt}.` : 'Statut : pas encore reçu.'), reload),
      h('p', { class: 'soft' }, `Envoyer le message préparé, une seule fois, depuis l’adresse universitaire. Le nom « ${data.name} » s’affiche dès sa réception.`),
      left ? [h('p', { class: 'soft', style: 'margin-top:8px' }, `La réception peut prendre quelques minutes. Nouvel envoi possible dans ${left} min.`)] : [
        h('button', { type: 'button', class: 'primary', style: 'width:100%;margin-top:10px', onclick: () => compose(pending.url) }, 'Ouvrir le message dans Zimbra'),
        h('p', { class: 'soft', style: 'margin-top:8px' }, `Sinon, à la main : un message à ${pending.address} contenant le code ${pending.code}.`),
        h('div', { class: 'row' }, copy(pending.address, 'Copier l’adresse'), copy(pending.code, 'Copier le code'), cancel),
      ]);
  }

  const anonymize = async (anonymous) => {
    await api2('/api/me/anonymous', { method: 'PUT', body: { anonymous } });
    settings.account.anonymous = anonymous;
    if (anonymous) delete settings.account.pending;
    await save();
  };
  const setAnonymous = (box) => act(async () => {
    if (box.checked || settings.account.verified) return anonymize(box.checked);
    await identify(); // nom jamais vérifié
  });

  // État du compte : le message a pu arriver depuis la dernière ouverture.
  async function refresh(strict) {
    if (!settings.account) return;
    try {
      const me = await api2('/api/me');
      Object.assign(settings.account, { anonymous: me.anonymous, verified: me.verified, pending: me.pending ?? undefined });
      await save();
    } catch (e) {
      if (e.status === 401) { delete settings.account; await save(); }
      else if (strict) throw e;
    }
  }
  let timer = null;
  function watch() {
    clearInterval(timer);
    let shown = minutesLeft();
    timer = setInterval(async () => {
      if (!settings.account?.pending) return clearInterval(timer);
      await refresh();
      if (!settings.account?.pending) { await loadBoard(); render(); }
      else if (shown !== minutesLeft()) { shown = minutesLeft(); render(); }
    }, 4000);
  }

  function classView() {
    const account = settings.account;
    const arrow = (move) => {
      const [sign, label, cls] = move > 0 ? ['▲', 'En hausse', 'up'] : move < 0 ? ['▼', 'En baisse', 'low'] : ['–', 'Inchangé', 'soft'];
      return h('span', { class: 'move ' + cls, title: label, 'aria-label': label }, sign);
    };
    const unknown = settings.unknown ?? true;
    // Seuls les inscrits ayant une moyenne ont une ligne : aucune ligne vide pour les rangs manquants.
    const all = !board ? [] : board.ranking.filter((r) => unknown || r.name || r.me);
    const rows = settings.hideStale ? all.filter((r) => r.me || !r.stale) : all;
    const behind = all.some((r) => r.stale && !r.me);
    const label = (r) => (r.me ? data.name : r.name ?? 'Inconnu');

    return [
      error && h('p', { class: 'low' }, error),
      error && !board && h('button', { type: 'button', class: 'link', onclick: () => act(async () => {}) }, 'Réessayer'),
      waiting(),
      h('ul', { class: 'ranking' }, rows.map((r) => h('li', r.stale && !r.me ? { class: 'stale', title: 'Pas à jour depuis la dernière note' } : { class: r.me ? 'me' : r.name ? undefined : 'unknown' },
        h('span', { class: 'rank' }, String(r.rank)),
        h('div', { class: 'name' }, h('span', {}, label(r))),
        h('b', {}, r.general === undefined ? '' : fmt(r.general)), r.move === undefined ? h('span', { class: 'move' }) : arrow(r.move)))),
      behind && h('p', { class: 'soft', style: 'margin-top:8px' }, settings.hideStale ? 'Lignes pas à jour masquées.' : 'En grisé : pas à jour depuis la dernière note.'),
      board && board.anonymous && h('p', { class: 'soft', style: 'margin-top:8px' }, 'Les noms sont visibles par ceux qui affichent le leur.'),
      h('details', { class: 'settings' }, h('summary', {}, 'Paramètres'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: account.anonymous !== false, onchange: (e) => setAnonymous(e.target) }), 'Anonyme'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: account.auto, onchange: (e) => { account.auto = e.target.checked; save(); } }), 'Envoi à chaque visite'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: unknown, onchange: (e) => { settings.unknown = e.target.checked; save(); render(); } }), 'Afficher les inconnus'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: Boolean(settings.hideStale), onchange: (e) => { settings.hideStale = e.target.checked; save(); render(); } }), 'Masquer les lignes pas à jour'),
        h('p', { class: 'soft', style: 'margin-top:8px' }, new URL(RPClass.SERVER).host),
        h('button', { type: 'button', class: 'link', onclick: () => act(send) }, 'Envoyer maintenant'),
        h('button', { type: 'button', class: 'link danger', onclick: (e) => {
          // Deux clics pour confirmer : une boîte de dialogue fermerait le popup sur certains navigateurs.
          if (!e.target.dataset.sure) { e.target.dataset.sure = '1'; e.target.textContent = 'Confirmer la suppression'; return; }
          act(async () => {
            await api2('/api/me', { method: 'DELETE' });
            delete settings.account;
            await save();
          });
        } }, 'Supprimer mes données du serveur')),
    ];
  }

  function render() {
    const focused = document.activeElement?.id;
    const scroll = $('#view').scrollTop;
    const unfolded = $('details')?.open;
    $('header').hidden = !settings.account;
    const view = settings.account ? { notes: notesView, history: historyView, class: classView }[tab] : welcome;
    $('#view').replaceChildren(...[view()].flat(3).filter(Boolean));
    if (unfolded && $('details')) $('details').open = true;
    if (focused) document.getElementById(focused)?.focus();
    $('#view').scrollTop = scroll;
  }
  const show = async () => { if (tab !== 'notes') await loadBoard(); render(); };

  const select = () => { for (const b of $('#tabs').children) b.toggleAttribute('aria-current', b.dataset.tab === tab); };
  $('#tabs').addEventListener('click', (e) => {
    if (!e.target.dataset.tab) return;
    tab = e.target.dataset.tab;
    select();
    show();
  });
  $('#semester').addEventListener('change', (e) => { semester = data.semesters.find((s) => s.id === e.target.value); show(); });
  render();
  refresh().then(() => {
    if (settings.account?.pending) { watch(); tab = 'class'; select(); }
    show();
    checkUpdate();
  });
})();

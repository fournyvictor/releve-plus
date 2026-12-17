// Sur le site des notes : lit les relevés avec la session ouverte et les range en local.
(async () => {
  const api = globalThis.browser ?? globalThis.chrome;
  const onSite = () => api.runtime.sendMessage('on-site')?.catch(() => {});
  onSite();
  addEventListener('pageshow', (e) => { if (e.persisted) onSite(); }); // retour arrière sans rechargement

  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'releve-plus-open';
  button.textContent = 'Relevé+';
  button.addEventListener('click', async () => {
    const ok = await api.runtime.sendMessage('open-popup').catch(() => false);
    if (!ok) button.textContent = 'Ouvrir par l’icône Relevé+ de la barre';
  });

  // Repères superposés au relevé ; recalculés quand on change de semestre ou de réglage.
  const overlay = async () => {
    const releve = document.querySelector('releve-but');
    if (!releve?.shadowRoot) return;
    const { data, settings } = await api.storage.local.get(['data', 'settings']);
    if (settings?.account?.server !== RPClass.SERVER) return; // application non activée
    if (data && RPOverlay.decorate(releve.shadowRoot, data.semesters)) releve.dataset.rp = '1';
  };
  new MutationObserver(() => {
    if (document.querySelector('releve-but:not([data-rp])')) overlay();
  }).observe(document.body, { childList: true, subtree: true });
  api.storage.onChanged.addListener((changes) => { if (changes.data || changes.settings) overlay(); });
  overlay();

  // Histogramme d'une note : le tableau nominatif s'ajoute sous le graphique de ScoDoc.
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const histogram = () => new Promise((resolve) => {
    const found = () => document.querySelector('body > .histogramme:not(.rp-with-list)');
    const watch = new MutationObserver(() => { if (found()) done(found()); });
    const timer = setTimeout(() => done(null), 8000);
    const done = (node) => { watch.disconnect(); clearTimeout(timer); resolve(node); };
    watch.observe(document.body, { childList: true });
  });
  async function scoreboard(evalId, ownNote) {
    const { settings: active } = await api.storage.local.get('settings');
    if (active?.account?.server !== RPClass.SERVER) return;
    const shown = histogram();
    const [list, board, stored] = await Promise.all([
      fetch(location.origin + '/services/data.php?q=listeNotes&eval=' + encodeURIComponent(evalId), { credentials: 'same-origin' })
        .then((r) => r.json()).catch(() => []),
      api.runtime.sendMessage({ type: 'evals', id: evalId }).catch(() => null),
      api.storage.local.get(['data', 'settings']),
    ]);
    const modal = await shown;
    if (!modal) return;

    const myName = stored.data?.name || 'Vous';
    let members = (board?.notes ?? []).map((m) => (m.me ? { ...m, name: myName } : m));
    const own = Number.parseFloat(ownNote);
    if (!members.some((m) => m.me) && Number.isFinite(own)) {
      members = [...members, { name: myName, note: own, me: true }];
    }
    const rows = RPScores.merge(Array.isArray(list) ? list : [], members);
    const settings = stored.settings ?? {};

    const panel = el('section', undefined, 'rp-scores');
    panel.addEventListener('click', (e) => e.stopPropagation()); // un clic ailleurs ferme, comme avant
    const body = el('tbody');
    const draw = () => body.replaceChildren(...rows.filter((r) => r.name || (settings.unknown ?? true)).map((r) => {
      const tr = el('tr', undefined, r.me ? 'me' : r.name ? undefined : 'unknown');
      tr.append(el('td', String(r.rank)), el('td', r.name ?? 'Inconnu'), el('td', r.note.toFixed(2).replace('.', ',')));
      return tr;
    }));
    const toggle = el('input');
    toggle.type = 'checkbox';
    toggle.checked = settings.unknown ?? true;
    toggle.addEventListener('change', async () => {
      settings.unknown = toggle.checked;
      draw();
      const { settings: current } = await api.storage.local.get('settings');
      await api.storage.local.set({ settings: { ...current, unknown: toggle.checked } });
    });
    const label = el('label');
    label.append(toggle, ' Afficher les inconnus');
    const table = el('table');
    table.append(body);
    panel.append(label, table);
    if (board?.error) panel.append(el('p', board.error));
    draw();
    modal.classList.add('rp-with-list');
    modal.append(panel);
  }
  let watched = null;
  const watchHistograms = () => {
    const shadow = document.querySelector('releve-but')?.shadowRoot;
    if (!shadow || shadow === watched) return;
    watched = shadow;
    shadow.addEventListener('click', (e) => {
      const line = e.target.closest?.('.btn_histogramme')?.parentElement;
      if (line?.dataset.id) scoreboard(line.dataset.id, line.dataset.note);
    }, true);
  };
  new MutationObserver(watchHistograms).observe(document.body, { childList: true, subtree: true });
  watchHistograms();

  const call = async (q) => {
    const res = await fetch(location.origin + '/services/data.php?q=' + q, {
      method: 'POST',
      headers: { 'Content-type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      credentials: 'same-origin',
    });
    return res.json();
  };

  // Le bouton apparaît tout de suite : un échec de synchronisation reste visible.
  button.dataset.state = 'sync';
  document.body.append(button);

  try {
    const first = await call('dataPremi%C3%A8reConnexion');
    // Déconnecté, ou compte personnel (>= 20) : on ne touche à rien.
    if (first.redirect || first.erreur || !first.semestres || first.auth?.statut >= 20) return button.remove();

    let name = '';
    const releves = await Promise.all(first.semestres.map((s) =>
      call('relev%C3%A9Etudiant&semestre=' + encodeURIComponent(s.formsemestre_id))
        .then((d) => {
          // Prénom et nom : la seule donnée d'identité gardée, pour le classement de la classe.
          const who = d['relevé']?.etudiant;
          if (who?.nom) name = `${who.prenom} ${who.nom}`.trim();
          return RPNormalize.semester(s, d['relevé']);
        })));
    const semesters = releves.filter(Boolean);

    const { data: previous } = await api.storage.local.get('data');
    const known = new Set();
    for (const s of previous?.semesters ?? []) {
      for (const m of s.modules) for (const e of m.evals) if (e.note !== null) known.add(`${s.id}:${e.id}:${e.note}`);
    }
    const fresh = [];
    if (previous) {
      for (const s of semesters) {
        for (const m of s.modules) for (const e of m.evals) {
          if (e.note !== null && !known.has(`${s.id}:${e.id}:${e.note}`)) fresh.push(`${s.id}:${e.id}`);
        }
      }
    }
    const today = new Date().toLocaleDateString('sv-SE');
    const ranks = {};
    for (const s of semesters) ranks[s.id] = RPScores.track(previous?.ranks?.[s.id], today, s.official.rank, s.official.total);
    await api.storage.local.set({ data: { syncedAt: Date.now(), name, semesters, fresh, ranks } });
    api.runtime.sendMessage('synced').catch(() => {});
    button.dataset.state = fresh.length ? 'new' : 'ok';
    if (fresh.length) button.textContent = `Relevé+ · ${fresh.length} nouvelle${fresh.length > 1 ? 's' : ''}`;
  } catch (err) {
    console.warn('Relevé+ : synchronisation impossible', err);
    button.dataset.state = 'error';
    button.textContent = 'Relevé+ · synchronisation impossible';
    button.title = String(err?.message ?? err);
  }
})();

// Sur le site des notes : lit les relevés avec la session ouverte et les range en local.
(async () => {
  const api = globalThis.browser ?? globalThis.chrome;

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
    const { data } = await api.storage.local.get('data');
    if (data && RPOverlay.decorate(releve.shadowRoot, data.semesters)) releve.dataset.rp = '1';
  };
  new MutationObserver(() => {
    if (document.querySelector('releve-but:not([data-rp])')) overlay();
  }).observe(document.body, { childList: true, subtree: true });
  api.storage.onChanged.addListener((changes) => { if (changes.data) overlay(); });
  overlay();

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
    await api.storage.local.set({ data: { syncedAt: Date.now(), name, semesters, fresh } });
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

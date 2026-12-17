// Chrome lance un service worker, Firefox et Safari peuvent charger la liste « scripts » du manifeste.
if (typeof importScripts === 'function') importScripts('lib/calc.js', 'class.js');
const api = globalThis.browser ?? globalThis.chrome;

// Le bouton dans la page ouvre le popup de l'icône. Jamais d'onglet ni de fenêtre.
const open = () => api.action.openPopup().then(() => true, () => false);

// Envoi du semestre en cours après chaque synchronisation, si la classe est rejointe.
async function push() {
  const { data, settings } = await api.storage.local.get(['data', 'settings']);
  const c = settings?.class;
  const sem = data?.semesters?.at(-1);
  if (!c?.auto || !sem) return;
  const body = RPClass.payload(sem, c.ranked);
  if (body.general === null) return;
  let error = null;
  try {
    await RPClass.request(c.server, '/api/me/results', { method: 'PUT', token: c.token, body });
  } catch (e) {
    error = e.message;
  }
  await api.storage.local.set({ sent: { at: Date.now(), error } });
}

// Notes nominatives d'une évaluation, demandées par la page.
async function evals(id) {
  const { settings } = await api.storage.local.get(['settings']);
  const c = settings?.class;
  if (!c) return null;
  try {
    return await RPClass.request(c.server, '/api/evals?eval=' + encodeURIComponent(id), { token: c.token });
  } catch (e) {
    return { error: e.status ? e.message : 'Serveur de classe injoignable.' };
  }
}

api.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === 'evals') { evals(msg.id).then(reply); return true; }
  if (msg === 'open-popup') { open().then((ok) => reply(ok)); return true; }
  if (msg === 'synced') { push().finally(() => reply()); return true; }
});

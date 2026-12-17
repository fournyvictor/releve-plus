// Chrome lance un service worker, Firefox et Safari peuvent charger la liste « scripts » du manifeste.
if (typeof importScripts === 'function') importScripts('lib/calc.js', 'class.js');
const api = globalThis.browser ?? globalThis.chrome;

// Le bouton dans la page ouvre le popup de l'icône. Jamais d'onglet ni de fenêtre.
const open = () => api.action.openPopup().then(() => true, () => false);

// Envoi du semestre en cours après chaque synchronisation, une fois le classement activé.
async function push() {
  const { data, settings } = await api.storage.local.get(['data', 'settings']);
  const account = settings?.account;
  const sem = data?.semesters?.at(-1);
  if (account?.server !== RPClass.SERVER || !account.auto || !sem) return;
  const body = RPClass.payload(sem);
  if (body.general === null) return;
  let error = null;
  try {
    await RPClass.request(RPClass.SERVER, '/api/me/results', { method: 'PUT', token: account.token, body });
  } catch (e) {
    error = e.message;
  }
  await api.storage.local.set({ sent: { at: Date.now(), error } });
}

// Notes nominatives d'une évaluation, demandées par la page.
async function evals(id) {
  const { settings } = await api.storage.local.get(['settings']);
  const account = settings?.account;
  if (account?.server !== RPClass.SERVER) return null;
  try {
    return await RPClass.request(RPClass.SERVER, '/api/evals?eval=' + encodeURIComponent(id), { token: account.token });
  } catch (e) {
    return { error: e.status && e.status < 500 ? e.message : 'Serveur Relevé+ injoignable.' };
  }
}

api.runtime.onMessage.addListener((msg, sender, reply) => {
  // Icône dorée sur l'onglet du site des notes ; le navigateur revient à l'ivoire dès que l'onglet le quitte.
  if (msg === 'on-site' && sender.tab) {
    api.action.setIcon({ tabId: sender.tab.id, path: { 16: '/icons/16.png', 32: '/icons/32.png', 48: '/icons/48.png' } });
    return;
  }
  if (msg?.type === 'evals') { evals(msg.id).then(reply); return true; }
  if (msg === 'open-popup') { open().then((ok) => reply(ok)); return true; }
  if (msg === 'synced') { push().finally(() => reply()); return true; }
});

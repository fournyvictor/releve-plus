// Client du serveur Relevé+. Seuls le prénom, le nom, les notes, les moyennes et le rang sortent du navigateur.
(function (root) {
  // Adresse du serveur, intégrée à l'extension.
  const SERVER = 'https://releve.fourny.org';

  async function request(server, path, { method = 'GET', token, body } = {}) {
    const res = await fetch(server.replace(/\/+$/, '') + path, {
      signal: AbortSignal.timeout(8000), // un serveur muet ne doit pas figer l'affichage
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
    });
    const data = await res.json().catch(() => ({}));
    // Sans message du serveur, une erreur 5xx vient du proxy : le serveur est injoignable.
    if (!res.ok) throw Object.assign(new Error(data.error || (res.status >= 500 ? 'Serveur injoignable.' : 'Erreur ' + res.status)), { status: res.status });
    return data;
  }

  // Ce qui part vers le serveur, construit à part pour pouvoir être affiché tel quel.
  function payload(sem) {
    const round = (v) => Math.round(v * 100) / 100;
    const ues = {}, modules = {};
    for (const ue of sem.ues) {
      const v = RPCalc.ueAverage(sem, ue);
      if (v !== null) ues[ue.code] = round(v);
    }
    for (const m of sem.modules) {
      const v = RPCalc.moduleOverall(m);
      if (v !== null) modules[m.code] = round(v);
    }
    const g = sem.official.general ?? RPCalc.general(sem);
    const evals = {};
    for (const m of sem.modules) for (const e of m.evals) {
      if (e.status === 'graded' && /^\d+$/.test(e.id)) evals[e.id] = e.note;
    }
    const { rank: value, total } = sem.official;
    const rank = value && total ? { value, total } : null;
    return { sem: { id: sem.id, label: `S${sem.num} · ${sem.year}` }, general: g === null ? null : round(g), ues, modules, rank, evals };
  }

  root.RPClass = { SERVER, request, payload };
})(globalThis);

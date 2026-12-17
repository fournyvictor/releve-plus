// Client du serveur de classe. Seuls le prénom, le nom et des moyennes sortent du navigateur.
(function (root) {
  async function request(server, path, { method = 'GET', token, body } = {}) {
    const res = await fetch(server.replace(/\/+$/, '') + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'Erreur ' + res.status), { status: res.status });
    return data;
  }

  // Ce qui part vers le serveur, construit à part pour pouvoir être affiché tel quel.
  function payload(sem, ranked) {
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
    // Moyenne après chaque date d'épreuve : sert au serveur à retracer le classement.
    const line = RPCalc.timeline(sem).filter((p) => p.general !== null).slice(-100).map((p) => [p.date, round(p.general)]);
    return { sem: { id: sem.id, label: `S${sem.num} · ${sem.year}` }, general: g === null ? null : round(g), ues, modules, line, ranked };
  }

  root.RPClass = { request, payload };
})(globalThis);

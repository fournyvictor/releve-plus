// Réponse de ScoDoc -> modèle minimal. Ce modèle de semestre ne contient aucune donnée d'identité.
(function (root) {
  const num = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  };

  function evaluation(e) {
    const raw = String(e.note?.value ?? '~').trim();
    let note = num(raw);
    let status = note === null ? 'pending' : 'graded';
    if (raw === 'ABS') { note = 0; status = 'graded'; }
    if (raw === 'EXC') status = 'excused';
    return {
      id: String(e.id), label: e.description || 'Évaluation', coef: num(e.coef) ?? 0,
      note, status, poids: e.poids || {}, type: e.evaluation_type || 0, avg: num(e.note?.moy),
      date: String(e.date_debut || e.date || '').slice(0, 10) || null, // date de l’épreuve
    };
  }

  function semester(info, releve) {
    if (!releve || releve.type !== 'BUT' || releve.publie === false) return null;
    const ues = [];
    const modules = new Map();
    const addModule = (code, kind) => {
      if (!modules.has(code)) {
        const src = (kind === 'sae' ? releve.saes : releve.ressources)?.[code] || {};
        modules.set(code, {
          code, kind, title: src.titre || code, coefs: {}, official: {},
          evals: (src.evaluations || []).map(evaluation),
        });
      }
      return modules.get(code);
    };
    const capitalised = releve.ues_capitalisees || {};
    const all = { ...releve.ues, ...capitalised };

    for (const [code, ue] of Object.entries(all)) {
      if (ue.type === 1) continue; // UE bonus : déjà répercutée dans le bonus de chaque UE
      const fixed = code in capitalised || ue.date_capitalisation ? num(ue.moyenne?.value ?? ue.moyenne) : null;
      ues.push({
        code, title: ue.titre || '', order: ue.numero ?? 0,
        ects: num(ue.ECTS?.total) ?? 0, bonus: num(ue.bonus) ?? 0, malus: num(ue.malus) ?? 0,
        official: num(ue.moyenne?.value ?? ue.moyenne), fixed,
      });
      if (fixed !== null) continue;
      for (const [kind, list] of [['res', ue.ressources], ['sae', ue.saes]]) {
        for (const [m, v] of Object.entries(list || {})) {
          const mod = addModule(m, kind);
          mod.coefs[code] = num(v.coef) ?? 0;
          mod.official[code] = num(v.moyenne);
        }
      }
    }
    ues.sort((a, b) => a.order - b.order || a.code.localeCompare(b.code));
    return {
      id: String(info.formsemestre_id), num: info.semestre_id, year: info.annee_scolaire,
      ues, modules: [...modules.values()],
      official: {
        general: num(releve.semestre?.notes?.value),
        rank: num(releve.semestre?.rang?.value), // « 3 ex » donne 3
        total: num(releve.semestre?.rang?.total),
      },
    };
  }

  root.RPNormalize = { semester };
  if (typeof module !== 'undefined') module.exports = root.RPNormalize;
})(globalThis);

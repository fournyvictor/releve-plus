// Moteur de calcul. Toutes les moyennes sont affines en x (note mise aux évaluations
// encore inconnues) : la note à obtenir se résout exactement à partir de x=0 et x=20.
(function (root) {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Évaluations qui comptent pour ce module dans cette UE. Un module sans évaluation
  // publiée reçoit une évaluation fictive, pour pouvoir être simulé.
  function relevant(mod, ue) {
    const list = mod.evals.filter((e) => e.type === 0 && e.status !== 'excused' && e.coef > 0 && (e.poids[ue] ?? 0) > 0);
    if (list.length || mod.official[ue] != null) return list;
    return [{ id: 'virtual:' + mod.code, coef: 1, note: null, status: 'pending', poids: { [ue]: 1 }, virtual: true }];
  }

  // fill : null = seulement les notes réelles ; nombre = valeur des inconnues.
  function moduleAverage(mod, ue, fill, sim) {
    const list = relevant(mod, ue);
    const pending = list.some((e) => e.note === null);
    if (!pending && mod.official[ue] != null) return mod.official[ue]; // valeur ScoDoc (rattrapages compris)
    let sum = 0, weight = 0;
    for (const e of list) {
      let n = e.note;
      if (n === null && fill !== null) n = sim[e.id] ?? fill;
      if (n === null) continue;
      const w = e.coef * e.poids[ue];
      sum += n * w;
      weight += w;
    }
    return weight ? sum / weight : null;
  }

  function ueAverage(sem, ue, fill = null, sim = {}) {
    if (ue.fixed != null) return ue.fixed;
    let sum = 0, weight = 0;
    for (const m of sem.modules) {
      const coef = m.coefs[ue.code];
      if (!coef) continue;
      const avg = moduleAverage(m, ue.code, fill, sim);
      if (avg === null) continue;
      sum += avg * coef;
      weight += coef;
    }
    return weight ? clamp(sum / weight + ue.bonus - ue.malus, 0, 20) : null;
  }

  function general(sem, fill = null, sim = {}) {
    let sum = 0, weight = 0;
    for (const ue of sem.ues) {
      const avg = ueAverage(sem, ue, fill, sim);
      if (avg === null) continue;
      const w = ue.ects || 1;
      sum += avg * w;
      weight += w;
    }
    return weight ? sum / weight : null;
  }

  // Note uniforme nécessaire sur tout ce qui reste (hors valeurs simulées) pour atteindre target.
  function required(f, target) {
    const lo = f(0), hi = f(20);
    if (lo === null) return { state: 'none' };
    if (lo >= target - 1e-9) return { state: 'secured' };
    if (hi < target - 1e-9) return { state: 'out', best: hi };
    return { state: 'need', value: ((target - lo) / (hi - lo)) * 20 };
  }

  // Part de chaque module dans la moyenne générale (0..1), tous modules notés.
  function weights(sem) {
    const out = {};
    const live = sem.ues.filter((u) => u.fixed == null && sem.modules.some((m) => m.coefs[u.code]));
    const total = sem.ues.reduce((s, u) => s + (u.ects || 1), 0);
    for (const m of sem.modules) out[m.code] = 0;
    for (const u of live) {
      const coefs = sem.modules.reduce((s, m) => s + (m.coefs[u.code] || 0), 0);
      for (const m of sem.modules) {
        if (m.coefs[u.code]) out[m.code] += ((u.ects || 1) / total) * (m.coefs[u.code] / coefs);
      }
    }
    return out;
  }

  // Note d'un module « vue d'ensemble » : moyenne de ses notes par UE, pondérée par les coefficients.
  function moduleOverall(mod, fill = null, sim = {}) {
    let sum = 0, weight = 0;
    for (const [ue, coef] of Object.entries(mod.coefs)) {
      const avg = moduleAverage(mod, ue, fill, sim);
      if (avg === null || !coef) continue;
      sum += avg * coef;
      weight += coef;
    }
    return weight ? sum / weight : null;
  }

  // Évaluations encore inconnues d'un module (toutes UE confondues).
  function pendingEvals(mod) {
    const seen = new Map();
    for (const ue of Object.keys(mod.coefs)) {
      for (const e of relevant(mod, ue)) if (e.note === null) seen.set(e.id, e);
    }
    return [...seen.values()];
  }

  // Moyennes après chaque date d'épreuve du semestre. Les notes sans date comptent dès le départ.
  function timeline(sem) {
    const graded = sem.modules.flatMap((m) => m.evals).filter((e) => e.note !== null && e.status === 'graded' && e.coef > 0);
    const dates = [...new Set(graded.map((e) => e.date).filter(Boolean))].sort();
    return dates.map((date, i) => {
      // Le dernier point est le relevé complet : il coïncide avec les moyennes affichées.
      const then = i === dates.length - 1 ? sem : { ...sem, modules: sem.modules.map((m) => ({
        ...m, official: {},
        evals: m.evals.map((e) => (e.date && e.date > date ? { ...e, note: null, status: 'pending' } : e)),
      })) };
      return { date, general: general(then), min: general(then, 0), max: general(then, 20), ues: Object.fromEntries(sem.ues.map((u) => [u.code, ueAverage(then, u)])) };
    });
  }

  root.RPCalc = { timeline, moduleAverage, moduleOverall, ueAverage, general, required, weights, pendingEvals };
  if (typeof module !== 'undefined') module.exports = root.RPCalc;
})(globalThis);

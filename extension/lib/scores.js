// Classements : les positions viennent de ScoDoc, le serveur de classe n'apporte que les noms.
(function (root) {
  // Une évaluation : liste anonyme des notes (ScoDoc) et notes nominatives (classe).
  // Chaque inscrit prend une place de même valeur dans la liste ; le reste est inconnu.
  function merge(list, members) {
    const rest = list.map(Number).filter(Number.isFinite);
    for (const m of members) {
      const i = rest.findIndex((n) => Math.abs(n - m.note) < 0.006);
      if (i >= 0) rest.splice(i, 1);
    }
    const rows = [...members, ...rest.map((note) => ({ name: null, note }))].sort((a, b) => b.note - a.note);
    return rows.map((r) => ({ ...r, rank: 1 + rows.filter((o) => o.note > r.note + 0.006).length }));
  }

  // Rang ScoDoc relevé à chaque synchronisation : un point par changement, un seul par jour.
  function track(history, date, rank, total) {
    const out = [...(history ?? [])];
    const last = out.at(-1);
    if (!rank || !total || (last && last.value === rank && last.total === total)) return out;
    if (last?.date === date) out.pop();
    out.push({ date, value: rank, total });
    return out.slice(-100);
  }

  root.RPScores = { merge, track };
  if (typeof module !== 'undefined') module.exports = root.RPScores;
})(globalThis);

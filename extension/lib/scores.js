// Classements : les positions viennent de ScoDoc, le serveur de classe n'apporte que les noms.
(function (root) {
  // Classement général : un rang ScoDoc par inscrit ; les places restantes sont des inconnus.
  function fill(ranking, total) {
    const rows = [...ranking].sort((a, b) => a.rank - b.rank);
    const out = [];
    let next = 1;
    for (const row of rows) {
      while (next < row.rank) out.push({ rank: next++, name: null });
      out.push(row);
      next++;
    }
    while (next <= (total ?? 0)) out.push({ rank: next++, name: null });
    return out;
  }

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

  root.RPScores = { fill, merge, track };
  if (typeof module !== 'undefined') module.exports = root.RPScores;
})(globalThis);

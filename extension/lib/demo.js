// Jeu de données inventé, affiché tant qu'aucun relevé n'a été synchronisé.
(function (root) {
  root.RPDemo = function () {
    const sem = (id, num, year, shift, pendingFrom) => {
      const codes = [1, 2, 3].map((c) => `RT${c}.${num}`);
      const defs = [
        ['R01', 'Réseaux', 'res', [1.5, 0.8, 0.3], 13.5], ['R02', 'Télécommunications', 'res', [0.4, 1.4, 0.2], 11],
        ['R03', 'Programmation', 'res', [0.3, 0.5, 1.6], 15.5], ['R04', 'Anglais', 'res', [0.5, 0.4, 0.5], 14],
        ['SAE01', 'Projet intégratif', 'sae', [1.2, 1, 0.9], 12.5],
      ];
      const modules = defs.map(([c, title, kind, coefs, note], i) => {
        const n = i < pendingFrom ? Math.min(20, note + shift) : null;
        const code = `${c}-${num}`;
        return {
          code, title, kind,
          coefs: Object.fromEntries(codes.map((u, k) => [u, coefs[k]])),
          official: Object.fromEntries(codes.map((u) => [u, n])),
          evals: [{ id: `${id}${i}`, label: 'Examen', coef: 1, date: `${year.slice(0, 4)}-${String(9 + (i % 4)).padStart(2, '0')}-${10 + i * 3}`, note: n, status: n === null ? 'pending' : 'graded', type: 0, avg: null, poids: Object.fromEntries(codes.map((u) => [u, 1])) }],
        };
      });
      return {
        id, num, year, modules,
        ues: codes.map((code, i) => ({ code, title: '', order: i, ects: 10, bonus: 0, malus: 0, official: null, fixed: null })),
        official: { general: null, rank: null, total: null },
      };
    };
    return { syncedAt: Date.now(), name: 'Camille Exemple', fresh: [], semesters: [sem('d1', 1, '2025/2026', -0.6, 9), sem('d2', 2, '2025/2026', 0.4, 9), sem('d3', 3, '2026/2027', 0, 2)] };
  };
})(globalThis);

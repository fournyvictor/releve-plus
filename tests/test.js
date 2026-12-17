const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Calc = require('../extension/lib/calc.js');
const Normalize = require('../extension/lib/normalize.js');
const Scores = require('../extension/lib/scores.js');

const note = (value) => ({ value, moy: '10' });
const releve = {
  type: 'BUT',
  ressources: {
    A: { titre: 'A', evaluations: [{ id: 1, coef: '01.00', note: note('12.00'), poids: { U1: 1, U2: 1 } }, { id: 2, coef: '01.00', note: note('~'), poids: { U1: 1, U2: 0 } }] },
    B: { titre: 'B', evaluations: [] },
  },
  saes: {},
  ues: {
    U1: { ECTS: { total: 6 }, bonus: '00.00', malus: '00.00', moyenne: { value: '12.00' }, ressources: { A: { moyenne: '12.00', coef: 1 }, B: { moyenne: '~', coef: 1 } }, saes: {} },
    U2: { ECTS: { total: 6 }, bonus: '00.00', malus: '00.00', moyenne: { value: '12.00' }, ressources: { A: { moyenne: '12.00', coef: 3 }, B: { moyenne: '~', coef: 1 } }, saes: {} },
  },
  semestre: { notes: { value: '12.00' }, rang: { value: '1', total: 30 } },
};
const sem = Normalize.semester({ formsemestre_id: 1, semestre_id: 5, annee_scolaire: '2026/2027' }, releve);

test('moyennes actuelles : seules les notes réelles comptent', () => {
  assert.equal(Calc.ueAverage(sem, sem.ues[0]), 12);
  assert.equal(Calc.general(sem), 12);
});

test('poids dans la moyenne générale', () => {
  const w = Calc.weights(sem);
  assert.equal(w.A, 0.5 * 0.5 + 0.5 * 0.75);
  assert.ok(Math.abs(w.A + w.B - 1) < 1e-12);
});

test('note à obtenir : la réinjecter donne la cible', () => {
  const r = Calc.required((x) => Calc.general(sem, x), 13);
  assert.equal(r.state, 'need');
  assert.ok(Math.abs(Calc.general(sem, r.value) - 13) < 1e-9);
  assert.equal(Calc.required((x) => Calc.general(sem, x), 5).state, 'secured');
  assert.equal(Calc.required((x) => Calc.general(sem, x), 19).state, 'out');
});

test('une note simulée est prise en compte', () => {
  const withSim = Calc.required((x) => Calc.general(sem, x, { 'virtual:B': 16 }), 13);
  assert.ok(withSim.value < Calc.required((x) => Calc.general(sem, x), 13).value);
});

test('aucune identité dans le modèle', () => {
  const s = Normalize.semester({ formsemestre_id: 1 }, { ...releve, etudiant: { nom: 'SECRET', code_nip: '999' } });
  assert.ok(!JSON.stringify(s).includes('SECRET'));
});

test('arrière-plan : envoi après synchronisation seulement si activé', async () => {
  const vm = require('node:vm');
  const run = async (auto) => {
    const stored = { data: { semesters: [sem] }, settings: { account: { server: 'https://releve.fourny.org', token: 't', auto } } };
    const calls = [];
    let listener;
    const ctx = vm.createContext({
      AbortSignal,
      fetch: async (url, o) => { calls.push([url, JSON.parse(o.body)]); return { ok: true, json: async () => ({}) }; },
      chrome: {
        storage: { local: { get: async () => stored, set: async (v) => Object.assign(stored, v) } },
        runtime: { onMessage: { addListener: (f) => { listener = f; } } },
      },
    });
    for (const f of ['lib/calc.js', 'class.js', 'background.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../extension', f), 'utf8'), ctx);
    await new Promise((done) => listener('synced', {}, done));
    return calls;
  };
  assert.equal((await run(false)).length, 0);
  const calls = await run(true);
  assert.match(calls[0][0], /\/api\/me\/results$/);
  assert.equal(calls[0][1].general, 12);
});

test('évolution dans le semestre : un point par date, le dernier égal à la moyenne actuelle', () => {
  const dated = { ...sem, modules: sem.modules.map((m) => (m.code !== 'A' ? m : {
    ...m, official: { U1: 14, U2: 14 },
    evals: [{ id: 'x', coef: 1, note: 10, status: 'graded', type: 0, date: '2026-10-01', poids: { U1: 1, U2: 1 } },
      { id: 'y', coef: 1, note: 18, status: 'graded', type: 0, date: '2026-11-01', poids: { U1: 1, U2: 1 } }],
  })) };
  const line = Calc.timeline(dated);
  assert.deepEqual(line.map((p) => [p.date, p.general]), [['2026-10-01', 10], ['2026-11-01', 14]]);
});

test('classement : rangs ScoDoc, places vides en inconnus', () => {
  const rows = Scores.fill([{ rank: 3, name: 'b' }, { rank: 1, name: 'a' }, { rank: 3, name: 'c' }], 5);
  assert.deepEqual(rows.map((r) => [r.rank, r.name]), [[1, 'a'], [2, null], [3, 'b'], [3, 'c'], [5, null]]);
});

test('évaluation : les noms prennent leur place dans la liste anonyme', () => {
  const rows = Scores.merge([8, 15.5, 12, 15.5], [{ name: 'a', note: 15.5, me: true }, { name: 'b', note: 8 }]);
  assert.deepEqual(rows.map((r) => [r.rank, r.name, r.note]), [[1, 'a', 15.5], [1, null, 15.5], [3, null, 12], [4, 'b', 8]]);
});

test('historique du rang : un point par changement', () => {
  let h = Scores.track(undefined, '2026-10-01', 7, 30);
  h = Scores.track(h, '2026-10-05', 7, 30);
  h = Scores.track(h, '2026-10-09', 5, 30);
  h = Scores.track(h, '2026-10-09', 4, 30);
  assert.deepEqual(h.map((p) => [p.date, p.value]), [['2026-10-01', 7], ['2026-10-09', 4]]);
});

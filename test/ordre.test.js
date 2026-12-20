const test = require('node:test')
const assert = require('node:assert/strict')
const { placerSelonEcheance, reordonnerSousEnsemble, trierCommeAvant, trierParOrdre } = require('../src/main/ordre')

const t = (id, ordre, echeance = null, extra = {}) => ({ id, ordre, echeance, archive: false, ...extra })
const ids = (liste) => trierParOrdre(liste).map((x) => x.id)

test('une nouvelle tâche est insérée selon son échéance', () => {
  const taches = [t('a', 0, '2026-01-01T10:00:00Z'), t('b', 1, '2026-01-03T10:00:00Z'), t('c', 2)]
  assert.deepEqual(ids(placerSelonEcheance(taches, t('n', 99, '2026-01-02T10:00:00Z'))), ['a', 'n', 'b', 'c'])
})

test('une tâche sans échéance va en fin de liste', () => {
  const taches = [t('a', 0, '2026-01-01T10:00:00Z'), t('c', 1)]
  assert.deepEqual(ids(placerSelonEcheance(taches, t('n', 99))), ['a', 'c', 'n'])
})

test("l'ordre manuel est respecté pour placer une tâche", () => {
  // L'utilisateur a mis « c » (sans échéance) en tête : une échéance n'y passe pas devant
  const taches = [t('c', 0), t('a', 1, '2026-01-01T10:00:00Z')]
  assert.deepEqual(ids(placerSelonEcheance(taches, t('n', 99, '2026-01-05T10:00:00Z'))), ['c', 'a', 'n'])
})

test('changer une échéance déplace la tâche', () => {
  const taches = [t('a', 0, '2026-01-01T10:00:00Z'), t('b', 1, '2026-01-03T10:00:00Z')]
  const liste = placerSelonEcheance(taches, { ...taches[1], echeance: '2025-12-31T10:00:00Z' })
  assert.deepEqual(ids(liste), ['b', 'a'])
  assert.deepEqual(liste.map((x) => x.ordre), [0, 1])
})

test('réordonner un sous-ensemble ne touche pas aux autres tâches', () => {
  const taches = [t('a', 0), t('x', 1), t('b', 2), t('y', 3), t('c', 4)]
  // Vue « Aujourd'hui » : a, b, c → on met c en premier
  const liste = reordonnerSousEnsemble(taches, ['c', 'a', 'b'])
  assert.deepEqual(ids(liste), ['c', 'x', 'a', 'y', 'b'])
  assert.deepEqual(trierParOrdre(liste).map((x) => x.ordre), [0, 1, 2, 3, 4])
})

test('réordonner ignore les ids inconnus ou en double', () => {
  const taches = [t('a', 0), t('b', 1)]
  assert.deepEqual(ids(reordonnerSousEnsemble(taches, ['b', 'zzz', 'b', 'a'])), ['b', 'a'])
})

test("la migration reproduit l'ancien affichage", () => {
  const taches = [t('sans1', 0), t('tard', 1, '2026-01-05T10:00:00Z'), t('sans2', 2), t('tot', 3, '2026-01-01T10:00:00Z')]
  assert.deepEqual(trierCommeAvant(taches).map((x) => x.id), ['tot', 'tard', 'sans1', 'sans2'])
})

test('la tâche la plus proche se place avant la première tâche datée', () => {
  const taches = [t('c', 0), t('a', 1, '2026-01-01T10:00:00Z')]
  assert.deepEqual(ids(placerSelonEcheance(taches, t('n', 99, '2025-12-31T10:00:00Z'))), ['c', 'n', 'a'])
  assert.deepEqual(ids(placerSelonEcheance([t('c', 0)], t('n', 99, '2025-12-31T10:00:00Z'))), ['n', 'c'])
})

test('les tâches archivées sont ignorées pour le placement', () => {
  const taches = [t('vieille', 0, '2026-02-01T10:00:00Z', { archive: true }), t('a', 1, '2026-01-01T10:00:00Z')]
  assert.deepEqual(ids(placerSelonEcheance(taches, t('n', 99, '2026-01-02T10:00:00Z'))), ['vieille', 'a', 'n'])
})

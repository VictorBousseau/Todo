const test = require('node:test')
const assert = require('node:assert/strict')
const { planification, etatApresEnvoi, construireToastXml, analyserUrlProtocole } = require('../src/main/rappels')

const MIN = 60_000
const H = 60 * MIN
const maintenant = Date.parse('2026-06-01T12:00:00Z')
const iso = (ms) => new Date(ms).toISOString()
const tache = (extra) => ({ id: 'id1', termine: false, archive: false, notifEnvoyee: false, snoozeJusqua: null, rappelMinutes: null, echeance: null, ...extra })

test('rappel anticipé programmé à échéance - rappelMinutes', () => {
  const p = planification(tache({ echeance: iso(maintenant + 30 * MIN), rappelMinutes: 10 }), maintenant)
  assert.deepEqual(p, { type: 'plus-tard', delai: 20 * MIN })
})

test('au-delà de 24 h : rien pour l’instant (repris par la replanification horaire)', () => {
  assert.equal(planification(tache({ echeance: iso(maintenant + 25 * H) }), maintenant).type, 'rien')
})

test('rappel manqué de moins d’1 h : envoyé tout de suite, au-delà abandonné', () => {
  assert.equal(planification(tache({ echeance: iso(maintenant - 30 * MIN) }), maintenant).type, 'maintenant')
  assert.equal(planification(tache({ echeance: iso(maintenant - 2 * H) }), maintenant).type, 'rien')
})

test('tâche terminée, archivée ou déjà notifiée : rien', () => {
  const e = iso(maintenant + 10 * MIN)
  assert.equal(planification(tache({ echeance: e, termine: true }), maintenant).type, 'rien')
  assert.equal(planification(tache({ echeance: e, archive: true }), maintenant).type, 'rien')
  assert.equal(planification(tache({ echeance: e, notifEnvoyee: true }), maintenant).type, 'rien')
})

test('snooze : fonctionne même sans échéance et après une notification', () => {
  assert.deepEqual(planification(tache({ snoozeJusqua: iso(maintenant + 10 * MIN) }), maintenant), { type: 'plus-tard', delai: 10 * MIN })
  const notifiee = tache({ echeance: iso(maintenant - 5 * MIN), notifEnvoyee: true, snoozeJusqua: iso(maintenant + 10 * MIN) })
  assert.deepEqual(planification(notifiee, maintenant), { type: 'plus-tard', delai: 10 * MIN })
})

test('le plus proche des deux rappels gagne', () => {
  const t = tache({ echeance: iso(maintenant + 30 * MIN), rappelMinutes: 10, snoozeJusqua: iso(maintenant + H) })
  assert.deepEqual(planification(t, maintenant), { type: 'plus-tard', delai: 20 * MIN })
})

test('snoozer une tâche due demain ne supprime plus le rappel de demain', () => {
  const demain = maintenant + 24 * H
  const t = tache({ echeance: iso(demain), rappelMinutes: 10, snoozeJusqua: iso(maintenant) })
  const apres = etatApresEnvoi(t, maintenant)  // le snooze vient de sonner
  assert.deepEqual(apres, { notifEnvoyee: false, snoozeJusqua: null })
  assert.equal(planification({ ...t, ...apres }, maintenant + 5 * H).type, 'plus-tard')
})

test('après le rappel normal : marqué envoyé, un snooze futur est conservé', () => {
  const t = tache({ echeance: iso(maintenant), snoozeJusqua: iso(maintenant + H) })
  assert.deepEqual(etatApresEnvoi(t, maintenant), { notifEnvoyee: true, snoozeJusqua: iso(maintenant + H) })
})

test('toast XML : texte échappé et boutons de snooze', () => {
  const xml = construireToastXml({ id: 'abc-1', titre: 'Payer <EDF> & co', corps: 'Échéance : 14:30' })
  assert.match(xml, /Payer &lt;EDF&gt; &amp; co/)
  assert.match(xml, /arguments="todo-overlay:\/\/snooze\?id=abc-1&amp;minutes=10"/)
  assert.match(xml, /arguments="todo-overlay:\/\/snooze\?id=abc-1&amp;minutes=60"/)
  assert.doesNotMatch(xml, /<EDF>/)
})

test('liens todo-overlay:// : valides et invalides', () => {
  assert.deepEqual(analyserUrlProtocole('todo-overlay://snooze?id=abc&minutes=10'), { action: 'snooze', id: 'abc', minutes: 10 })
  assert.deepEqual(analyserUrlProtocole('todo-overlay://snooze/?id=abc&minutes=60'), { action: 'snooze', id: 'abc', minutes: 60 })
  assert.equal(analyserUrlProtocole('todo-overlay://snooze?id=abc&minutes=0'), null)
  assert.equal(analyserUrlProtocole('todo-overlay://snooze?minutes=10'), null)
  assert.equal(analyserUrlProtocole('todo-overlay://supprimer?id=abc'), null)
  assert.equal(analyserUrlProtocole('--no-sandbox'), null)
  assert.equal(analyserUrlProtocole(undefined), null)
})

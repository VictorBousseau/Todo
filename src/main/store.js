// Persistance locale via electron-store (fichier JSON dans AppData)
const Store = require('electron-store')
const { renumeroter, trierCommeAvant } = require('./ordre')
const { heureRappel } = require('./rappels')

const schema = {
  versionDonnees: { type: 'number', default: 1 },   // pour les migrations ci-dessous
  taches: {
    type: 'array',
    default: [],
    items: {
      type: 'object',
      properties: {
        id:             { type: 'string' },
        titre:          { type: 'string' },
        description:    { type: 'string' },
        echeance:       { type: ['string', 'null'] },   // ISO 8601 ou null
        rappelMinutes:  { type: ['number', 'null'] },   // minutes avant échéance
        termine:        { type: 'boolean' },
        termineA:       { type: ['string', 'null'] },   // ISO, date à laquelle la tâche a été cochée
        archive:        { type: 'boolean' },
        ordre:          { type: 'number' },             // position d'affichage (seul critère de tri)
        creeA:          { type: 'string' },
        notifEnvoyee:   { type: 'boolean' },            // rappel normal (échéance) déjà envoyé
        snoozeJusqua:   { type: ['string', 'null'] },   // ISO snooze ou null
      },
    },
  },
  parametres: {
    type: 'object',
    default: {
      opacite:              0.92,
      theme:                'sombre',
      modeCompact:          false,
      demarrerAvecWindows:  true,
      rappelDefautMinutes:  10,
      windowBounds: { x: null, y: null, width: 320, height: 520 },
    },
  },
}

const store = new Store({ schema, name: 'todo-overlay-data' })

// ── Migrations ────────────────────────────────────────────────────────────────

// v2 (appli 1.1) :
//  - l'affichage suit désormais `ordre` (avant : tri forcé par échéance) → on fige
//    l'ancien ordre d'affichage pour que rien ne bouge à la mise à jour ;
//  - snoozer ne remet plus `notifEnvoyee` à false → on le rétablit pour les snoozes en cours.
if (store.get('versionDonnees') < 2) {
  const maintenant = Date.now()
  const taches = renumeroter(trierCommeAvant(store.get('taches')))
  for (const t of taches) {
    const rappel = heureRappel(t)
    if (t.snoozeJusqua && rappel != null && rappel <= maintenant) t.notifEnvoyee = true
  }
  store.set('taches', taches)
  store.set('versionDonnees', 2)
}

module.exports = store

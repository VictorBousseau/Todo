// Planificateur de rappels — tourne entièrement dans le process main.
// Un setTimeout par tâche (rappels des 24 h à venir) + une replanification complète
// toutes les heures et au réveil du PC : l'appli peut rester ouverte des jours, et les
// timers dérivent pendant la veille. La logique de calcul est dans rappels.js.

const { app, Notification, BrowserWindow, powerMonitor } = require('electron')
const store = require('./store')
const { afficherFenetre } = require('./ecrans')
const { planification, etatApresEnvoi, construireToastXml } = require('./rappels')

const INTERVALLE_REPLANIFICATION = 60 * 60_000

const timers = new Map()          // id tâche → setTimeout
const notifications = new Map()   // id tâche → Notification (référence gardée, sinon le GC perd les clics)
let initialise = false

const fenetre = () => BrowserWindow.getAllWindows()[0]
const informerRenderer = (taches) => fenetre()?.webContents.send('taches:mises-a-jour', taches)

/** Annule le rappel programmé d'une tâche. */
function annulerTache(id) {
  clearTimeout(timers.get(id))
  timers.delete(id)
}

/** Planifie (ou replanifie) le prochain rappel d'une tâche. */
function planifierTache(tache, maintenant = Date.now()) {
  annulerTache(tache.id)
  const p = planification(tache, maintenant)
  if (p.type === 'maintenant') {
    envoyerNotification(tache.id)
  } else if (p.type === 'plus-tard') {
    timers.set(tache.id, setTimeout(() => {
      timers.delete(tache.id)
      envoyerNotification(tache.id)
    }, p.delai))
  }
}

/** Repart de zéro : replanifie toutes les tâches depuis le store. */
function replanifierTout() {
  for (const id of [...timers.keys()]) annulerTache(id)
  const maintenant = Date.now()
  for (const tache of store.get('taches')) planifierTache(tache, maintenant)
}

/** À appeler une fois au démarrage (après app.whenReady). */
function initialiserScheduler() {
  replanifierTout()
  if (initialise) return
  initialise = true
  setInterval(replanifierTout, INTERVALLE_REPLANIFICATION)
  powerMonitor.on('resume', replanifierTout)
}

function texteEcheance(iso) {
  if (!iso) return 'Rappel de tâche'
  const d = new Date(iso)
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === new Date().toDateString()) return `Échéance : ${heure}`
  return `Échéance : ${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} ${heure}`
}

/** Affiche la notification système d'une tâche. */
function afficherNotification(tache) {
  const titre = `⏰ ${tache.titre}`
  const corps = texteEcheance(tache.echeance)
  const simple = { title: titre, body: corps, timeoutType: 'never' }

  let options
  if (process.platform === 'win32') {
    // Boutons de snooze : uniquement dans l'appli installée, car ils passent par le
    // protocole todo-overlay:// qui n'est enregistré qu'en version packagée (cf. main.js)
    options = app.isPackaged ? { toastXml: construireToastXml({ id: tache.id, titre, corps }) } : simple
  } else {
    options = { ...simple, actions: [{ type: 'button', text: 'Snooze 10 min' }] }   // macOS
  }

  const notif = new Notification(options)
  notif.on('click', () => afficherFenetre(fenetre()))
  notif.on('action', (_, index) => { if (index === 0) snoozeTache(tache.id, 10) })
  notif.on('failed', (_, erreur) => {
    console.error('Notification refusée par Windows :', erreur)
    // Repli sur une notification simple plutôt que de perdre le rappel
    if (options.toastXml) new Notification(simple).show()
  })
  notifications.set(tache.id, notif)
  notif.show()
}

/** Envoie le rappel d'une tâche (relue depuis le store) et met à jour son état. */
function envoyerNotification(id) {
  const taches = store.get('taches')
  const tache = taches.find((t) => t.id === id)
  if (!tache || tache.termine || tache.archive) return

  const maintenant = Date.now()
  if (Notification.isSupported()) afficherNotification(tache)

  Object.assign(tache, etatApresEnvoi(tache, maintenant))
  store.set('taches', taches)
  informerRenderer(taches)
  planifierTache(tache, maintenant)   // un autre rappel peut rester dû (ex. rappel normal après un snooze)
}

/** Reporte le rappel d'une tâche de `minutes` minutes. */
function snoozeTache(id, minutes) {
  const taches = store.get('taches')
  const tache = taches.find((t) => t.id === id)
  if (!tache) return taches

  tache.snoozeJusqua = new Date(Date.now() + minutes * 60_000).toISOString()
  store.set('taches', taches)
  planifierTache(tache)
  informerRenderer(taches)
  return taches
}

module.exports = { initialiserScheduler, planifierTache, annulerTache, snoozeTache }

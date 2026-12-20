// Gestionnaires IPC — relient le renderer au process main via contextBridge
const { ipcMain, app } = require('electron')
const { v4: uuidv4 } = require('uuid')
const store = require('./store')
const { planifierTache, annulerTache, snoozeTache } = require('./scheduler')
const { trierParOrdre, renumeroter, placerSelonEcheance, reordonnerSousEnsemble } = require('./ordre')

const lire = () => store.get('taches')
const ecrire = (taches) => { store.set('taches', taches); return taches }

// Tâches supprimées pendant cette session, pour pouvoir annuler la suppression
const corbeille = new Map()

function enregistrerHandlers() {
  // ── Lecture ──────────────────────────────────────────────────────────────

  ipcMain.handle('taches:recuperer', () => lire())
  ipcMain.handle('parametres:recuperer', () => store.get('parametres'))

  // ── Écriture tâches ───────────────────────────────────────────────────────

  ipcMain.handle('taches:ajouter', (_, donnees = {}) => {
    const titre = String(donnees.titre ?? '').trim()
    if (!titre) return lire()

    const nouvelle = {
      id:            uuidv4(),
      titre,
      description:   String(donnees.description ?? ''),
      echeance:      donnees.echeance || null,
      // null = « Aucun » choisi explicitement ; absent = rappel par défaut des paramètres
      rappelMinutes: donnees.rappelMinutes !== undefined
        ? donnees.rappelMinutes
        : store.get('parametres.rappelDefautMinutes'),
      termine:       false,
      termineA:      null,
      archive:       false,
      ordre:         0,   // fixé par placerSelonEcheance
      creeA:         new Date().toISOString(),
      notifEnvoyee:  false,
      snoozeJusqua:  null,
    }
    const taches = ecrire(placerSelonEcheance(lire(), nouvelle))
    planifierTache(nouvelle)
    return taches
  })

  ipcMain.handle('taches:modifier', (_, id, modifications = {}) => {
    const taches = lire()
    const ancienne = taches.find((t) => t.id === id)
    if (!ancienne) return taches

    const modifs = { ...modifications }
    delete modifs.id
    if (typeof modifs.titre === 'string') {
      modifs.titre = modifs.titre.trim()
      if (!modifs.titre) delete modifs.titre
    }

    // Échéance ou délai de rappel changé → le rappel est à refaire
    const echeanceChangee = modifs.echeance !== undefined && modifs.echeance !== ancienne.echeance
    const rappelChange = modifs.rappelMinutes !== undefined && modifs.rappelMinutes !== ancienne.rappelMinutes
    if (echeanceChangee || rappelChange) {
      modifs.notifEnvoyee = false
      modifs.snoozeJusqua = null
    }

    const tache = { ...ancienne, ...modifs }
    const resultat = echeanceChangee
      ? placerSelonEcheance(taches, tache)                  // nouvelle échéance → nouvelle place
      : taches.map((t) => (t.id === id ? tache : t))
    ecrire(resultat)
    planifierTache(tache)
    return resultat
  })

  ipcMain.handle('taches:cocher', (_, id) => {
    const taches = lire()
    const tache = taches.find((t) => t.id === id)
    if (!tache) return taches

    tache.termine = !tache.termine
    tache.termineA = tache.termine ? new Date().toISOString() : null
    ecrire(taches)
    planifierTache(tache)   // cochée → plus de rappel ; décochée → rappel reprogrammé
    return taches
  })

  // Appelé par le renderer quelques secondes après qu'une tâche a été cochée
  ipcMain.handle('taches:archiver', (_, id) => {
    const taches = lire()
    const tache = taches.find((t) => t.id === id)
    // Si elle a été décochée entre-temps, on ne l'archive pas
    if (tache?.termine) {
      tache.archive = true
      ecrire(taches)
    }
    return taches
  })

  // Remet une tâche archivée dans la liste active
  ipcMain.handle('taches:desarchiver', (_, id) => {
    const taches = lire()
    const tache = taches.find((t) => t.id === id)
    if (!tache) return taches

    Object.assign(tache, { archive: false, termine: false, termineA: null })
    const resultat = ecrire(placerSelonEcheance(taches, tache))
    planifierTache(tache)
    return resultat
  })

  ipcMain.handle('taches:supprimer', (_, id) => {
    const taches = lire()
    const tache = taches.find((t) => t.id === id)
    if (!tache) return taches

    corbeille.set(id, tache)
    annulerTache(id)
    return ecrire(taches.filter((t) => t.id !== id))
  })

  // Annule une suppression : la tâche reprend sa place d'origine
  ipcMain.handle('taches:restaurer', (_, id) => {
    const taches = lire()
    const tache = corbeille.get(id)
    if (!tache || taches.some((t) => t.id === id)) return taches

    corbeille.delete(id)
    const resultat = ecrire(renumeroter(trierParOrdre([...taches, tache])))
    planifierTache(tache)
    return resultat
  })

  ipcMain.handle('taches:vider-archives', () => {
    return ecrire(renumeroter(trierParOrdre(lire().filter((t) => !t.archive))))
  })

  ipcMain.handle('taches:reordonner', (_, ids) => {
    if (!Array.isArray(ids)) return lire()
    return ecrire(reordonnerSousEnsemble(lire(), ids))
  })

  ipcMain.handle('taches:snooze', (_, id, minutes) => {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 24 * 60) return lire()
    return snoozeTache(id, minutes)
  })

  // ── Paramètres ────────────────────────────────────────────────────────────

  ipcMain.handle('parametres:modifier', (_, modifications = {}) => {
    const nouveaux = { ...store.get('parametres'), ...modifications }
    store.set('parametres', nouveaux)

    if ('demarrerAvecWindows' in modifications) {
      app.setLoginItemSettings({ openAtLogin: modifications.demarrerAvecWindows })
    }
    return nouveaux
  })

  // ── Fenêtre ───────────────────────────────────────────────────────────────

  ipcMain.on('fenetre:masquer', (event) => {
    event.sender.getOwnerBrowserWindow()?.hide()
  })

  // L'événement 'restore' (main.js) réapplique alwaysOnTop au retour
  ipcMain.on('fenetre:minimiser', (event) => {
    event.sender.getOwnerBrowserWindow()?.minimize()
  })

  ipcMain.on('app:quitter', () => app.quit())
}

module.exports = { enregistrerHandlers }

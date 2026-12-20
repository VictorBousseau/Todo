// Logique des rappels — pure (sans Electron), testée dans test/rappels.test.js
//
// Deux rappels indépendants par tâche :
//   - le rappel « normal » : à l'échéance, ou `rappelMinutes` avant. `notifEnvoyee` = déjà fait.
//   - le snooze : `snoozeJusqua`, rappel ponctuel demandé par l'utilisateur.
// Snoozer ne touche pas au rappel normal : snoozer aujourd'hui une tâche due demain
// n'empêche plus le rappel de demain.

const HORIZON    = 24 * 60 * 60_000  // au-delà, pas de setTimeout : la replanification horaire s'en charge
const RETARD_MAX = 60 * 60_000       // un rappel manqué de moins d'1 h est envoyé tout de suite
const TOLERANCE  = 1000              // un setTimeout peut se déclencher quelques ms en avance

const PROTOCOLE = 'todo-overlay'     // liens todo-overlay:// lancés par les boutons des notifications Windows

/** Heure (ms) du rappel normal, ou null si la tâche n'a pas d'échéance. */
function heureRappel(tache) {
  if (!tache.echeance) return null
  const echeance = new Date(tache.echeance).getTime()
  return tache.rappelMinutes ? echeance - tache.rappelMinutes * 60_000 : echeance
}

/** Heures (ms) des rappels encore à envoyer. */
function heuresEnAttente(tache) {
  if (tache.termine || tache.archive) return []
  const heures = []
  if (tache.snoozeJusqua) heures.push(new Date(tache.snoozeJusqua).getTime())
  const rappel = heureRappel(tache)
  if (rappel != null && !tache.notifEnvoyee) heures.push(rappel)
  return heures
}

/**
 * Que faire pour cette tâche à l'instant `maintenant` ?
 * → { type: 'rien' } | { type: 'maintenant' } | { type: 'plus-tard', delai }
 */
function planification(tache, maintenant) {
  // Les rappels manqués depuis plus d'1 h (appli fermée, PC éteint) sont abandonnés
  const heures = heuresEnAttente(tache).filter((h) => maintenant - h < RETARD_MAX)
  if (heures.length === 0) return { type: 'rien' }
  const delai = Math.min(...heures) - maintenant
  if (delai <= 0) return { type: 'maintenant' }
  if (delai > HORIZON) return { type: 'rien' }
  return { type: 'plus-tard', delai }
}

/** Champs à mettre à jour après l'envoi d'une notification. */
function etatApresEnvoi(tache, maintenant) {
  const rappel = heureRappel(tache)
  const snooze = tache.snoozeJusqua ? new Date(tache.snoozeJusqua).getTime() : null
  return {
    notifEnvoyee: Boolean(tache.notifEnvoyee) || rappel == null || rappel <= maintenant + TOLERANCE,
    snoozeJusqua: snooze != null && snooze > maintenant + TOLERANCE ? tache.snoozeJusqua : null,
  }
}

const echapperXml = (texte) => String(texte).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]
))

const urlSnooze = (id, minutes) =>
  `${PROTOCOLE}://snooze?id=${encodeURIComponent(id)}&minutes=${minutes}`

/**
 * Notification Windows avec boutons de snooze. Electron ne gère les `actions` que sur macOS :
 * sous Windows il faut un toast XML, dont les boutons ouvrent un lien todo-overlay://.
 * scenario="reminder" : la notification reste affichée jusqu'à ce qu'on la traite.
 */
function construireToastXml({ id, titre, corps }) {
  const bouton = (minutes, libelle) =>
    `<action content="${libelle}" activationType="protocol" arguments="${echapperXml(urlSnooze(id, minutes))}"/>`
  return '<toast scenario="reminder">' +
    '<visual><binding template="ToastGeneric">' +
      `<text>${echapperXml(titre)}</text><text>${echapperXml(corps)}</text>` +
    '</binding></visual>' +
    '<actions>' +
      bouton(10, 'Snooze 10 min') +
      bouton(60, 'Snooze 1 h') +
      '<action content="OK" activationType="system" arguments="dismiss"/>' +
    '</actions>' +
  '</toast>'
}

/** Décode un lien todo-overlay://snooze?id=…&minutes=… ; null si ce n'en est pas un valide. */
function analyserUrlProtocole(texte) {
  if (typeof texte !== 'string' || !texte.startsWith(`${PROTOCOLE}://`)) return null
  let url
  try { url = new URL(texte) } catch { return null }
  if (url.hostname !== 'snooze') return null
  const id = url.searchParams.get('id')
  const minutes = Number(url.searchParams.get('minutes'))
  if (!id || !Number.isInteger(minutes) || minutes < 1 || minutes > 24 * 60) return null
  return { action: 'snooze', id, minutes }
}

module.exports = {
  PROTOCOLE,
  heureRappel,
  planification,
  etatApresEnvoi,
  construireToastXml,
  analyserUrlProtocole,
}

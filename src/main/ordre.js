// Ordre d'affichage des tâches — logique pure (sans Electron), testée dans test/ordre.test.js
//
// L'affichage suit uniquement le champ `ordre`, pour que le glisser-déposer fonctionne
// sur toutes les tâches. Le tri par échéance se fait au moment où une tâche est ajoutée
// ou que son échéance change : elle est insérée à la bonne place.

const temps = (t) => new Date(t.echeance).getTime()

/** Copie de la liste triée par `ordre`. */
function trierParOrdre(taches) {
  return [...taches].sort((a, b) => a.ordre - b.ordre)
}

/** Réattribue des `ordre` consécutifs (0, 1, 2…) selon la position dans la liste. */
function renumeroter(liste) {
  liste.forEach((t, i) => { t.ordre = i })
  return liste
}

/**
 * Où insérer `tache` dans une liste triée par ordre, en respectant l'ordre manuel :
 *  - sans échéance → en fin de liste ;
 *  - sinon juste après la dernière tâche active dont l'échéance est antérieure ou égale ;
 *  - si c'est la plus proche de toutes → juste avant la première tâche datée (ou en tête).
 */
function indexInsertion(liste, tache) {
  if (!tache.echeance) return liste.length
  const datees = liste.flatMap((t, i) => (!t.archive && t.echeance ? [{ t, i }] : []))
  const anterieures = datees.filter(({ t }) => temps(t) <= temps(tache))
  if (anterieures.length) return anterieures[anterieures.length - 1].i + 1
  return datees.length ? datees[0].i : 0
}

/** Insère (ou déplace) une tâche selon son échéance ; renvoie la liste complète renumérotée. */
function placerSelonEcheance(taches, tache) {
  const liste = trierParOrdre(taches.filter((t) => t.id !== tache.id))
  liste.splice(indexInsertion(liste, tache), 0, tache)
  return renumeroter(liste)
}

/**
 * Applique un nouvel ordre à un sous-ensemble de tâches (ex. la vue « Aujourd'hui ») :
 * elles se répartissent dans les emplacements qu'elles occupaient déjà, les autres ne bougent pas.
 */
function reordonnerSousEnsemble(taches, ids) {
  const liste = trierParOrdre(taches)
  const parId = new Map(liste.map((t) => [t.id, t]))
  const nouvelOrdre = [...new Set(ids)].map((id) => parId.get(id)).filter(Boolean)
  const concernees = new Set(nouvelOrdre.map((t) => t.id))
  const emplacements = liste.flatMap((t, i) => (concernees.has(t.id) ? [i] : []))
  emplacements.forEach((emplacement, k) => { liste[emplacement] = nouvelOrdre[k] })
  return renumeroter(liste)
}

/** Ordre d'affichage d'avant la 1.1 (échéances d'abord, puis `ordre`) — sert à la migration. */
function trierCommeAvant(taches) {
  return [...taches].sort((a, b) => {
    if (a.echeance && b.echeance) return temps(a) - temps(b)
    if (a.echeance) return -1
    if (b.echeance) return 1
    return a.ordre - b.ordre
  })
}

module.exports = { trierParOrdre, renumeroter, placerSelonEcheance, reordonnerSousEnsemble, trierCommeAvant }

import { useState, useEffect, useCallback, useRef } from 'react'

const DELAI_ARCHIVAGE = 2000   // une tâche cochée quitte la liste après ce délai

const parOrdre = (a, b) => a.ordre - b.ordre
const estAujourdhui = (iso) => Boolean(iso) && new Date(iso).toDateString() === new Date().toDateString()

export function useTasks() {
  const [taches, setTaches] = useState([])
  const [chargement, setChargement] = useState(true)
  const timersArchivage = useRef(new Map())   // id → setTimeout d'archivage en attente

  // Chargement initial
  useEffect(() => {
    window.electronAPI.getTaches().then((t) => {
      setTaches(t)
      setChargement(false)
    })
  }, [])

  // Écoute les mises à jour poussées depuis main (notifs, snooze, scheduler…)
  useEffect(() => window.electronAPI.onTachesMisesAJour(setTaches), [])

  // Annule les archivages en attente au démontage
  useEffect(() => {
    const timers = timersArchivage.current
    return () => {
      timers.forEach(clearTimeout)
      timers.clear()
    }
  }, [])

  const annulerArchivage = useCallback((id) => {
    clearTimeout(timersArchivage.current.get(id))
    timersArchivage.current.delete(id)
  }, [])

  const ajouter = useCallback(async (donnees) => {
    setTaches(await window.electronAPI.ajouterTache(donnees))
  }, [])

  const modifier = useCallback(async (id, modifs) => {
    setTaches(await window.electronAPI.modifierTache(id, modifs))
  }, [])

  const cocher = useCallback(async (id) => {
    const t = await window.electronAPI.cocherTache(id)
    setTaches(t)
    annulerArchivage(id)
    // Cochée → archivée après un court délai ; décochée entre-temps → archivage annulé
    if (t.find((x) => x.id === id)?.termine) {
      timersArchivage.current.set(id, setTimeout(async () => {
        timersArchivage.current.delete(id)
        setTaches(await window.electronAPI.archiverTache(id))
      }, DELAI_ARCHIVAGE))
    }
  }, [annulerArchivage])

  const supprimer = useCallback(async (id) => {
    annulerArchivage(id)
    setTaches(await window.electronAPI.supprimerTache(id))
  }, [annulerArchivage])

  const restaurer = useCallback(async (id) => {
    setTaches(await window.electronAPI.restaurerTache(id))
  }, [])

  const desarchiver = useCallback(async (id) => {
    setTaches(await window.electronAPI.desarchiverTache(id))
  }, [])

  const viderArchives = useCallback(async () => {
    setTaches(await window.electronAPI.viderArchives())
  }, [])

  const reordonner = useCallback(async (ids) => {
    setTaches(await window.electronAPI.reordonnerTaches(ids))
  }, [])

  const snooze = useCallback(async (id, minutes) => {
    setTaches(await window.electronAPI.snoozeTache(id, minutes))
  }, [])

  // L'ordre d'affichage est celui choisi par l'utilisateur (les échéances sont
  // placées au bon endroit à l'ajout, côté main)
  const tachesVisibles = taches.filter((t) => !t.archive).sort(parOrdre)
  const tachesAujourdhui = tachesVisibles.filter((t) => estAujourdhui(t.echeance))
  // Terminées les plus récentes en premier
  const tachesArchivees = taches
    .filter((t) => t.archive)
    .sort((a, b) => (b.termineA ?? '').localeCompare(a.termineA ?? ''))

  return {
    taches,
    tachesVisibles,
    tachesAujourdhui,
    tachesArchivees,
    chargement,
    ajouter,
    modifier,
    cocher,
    supprimer,
    restaurer,
    desarchiver,
    viderArchives,
    reordonner,
    snooze,
  }
}

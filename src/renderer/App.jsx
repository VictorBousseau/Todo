import { useState, useEffect, useRef } from 'react'
import TitleBar from './components/TitleBar'
import TaskList from './components/TaskList'
import ArchiveList from './components/ArchiveList'
import AddTaskForm from './components/AddTaskForm'
import Settings from './components/Settings'
import { useTasks } from './hooks/useTasks'

const PARAMETRES_DEFAUT = { opacite: 0.92, theme: 'sombre', modeCompact: false, rappelDefautMinutes: 10 }
const DUREE_ANNULATION = 5000   // temps laissé pour annuler une suppression

export default function App() {
  const {
    taches, tachesVisibles, tachesAujourdhui, tachesArchivees, chargement,
    ajouter, modifier, cocher, supprimer, restaurer, desarchiver, viderArchives, reordonner, snooze,
  } = useTasks()
  const [afficherFormulaire, setAfficherFormulaire] = useState(false)
  const [afficherParametres, setAfficherParametres] = useState(false)
  const [parametres, setParametres]                 = useState(null)
  const [suppression, setSuppression]               = useState(null)   // dernière tâche supprimée
  const timerAnnulation = useRef(null)

  const p = parametres ?? PARAMETRES_DEFAUT

  // Charge les paramètres une fois ; ensuite ils ne changent que par modifierParametres
  useEffect(() => {
    window.electronAPI.getParametres().then(setParametres)
  }, [])

  // Applique l'opacité et le thème
  useEffect(() => {
    document.documentElement.style.setProperty('--app-opacite', p.opacite)
    document.documentElement.setAttribute('data-theme', p.theme)
  }, [p.opacite, p.theme])

  useEffect(() => () => clearTimeout(timerAnnulation.current), [])

  const modifierParametres = (modifs) => {
    setParametres((prec) => ({ ...(prec ?? PARAMETRES_DEFAUT), ...modifs }))
    return window.electronAPI.modifierParametres(modifs)
  }

  const handleAjouterTache = async (donnees) => {
    await ajouter(donnees)
    setAfficherFormulaire(false)
  }

  const handleSupprimer = async (id) => {
    const tache = taches.find((t) => t.id === id)
    await supprimer(id)
    if (!tache) return
    setSuppression(tache)
    clearTimeout(timerAnnulation.current)
    timerAnnulation.current = setTimeout(() => setSuppression(null), DUREE_ANNULATION)
  }

  const annulerSuppression = async () => {
    clearTimeout(timerAnnulation.current)
    const { id } = suppression
    setSuppression(null)
    await restaurer(id)
  }

  const tachesAffichees = p.modeCompact ? tachesAujourdhui : tachesVisibles

  return (
    <div className="app">
      <TitleBar
        modeCompact={p.modeCompact}
        onToggleCompact={() => modifierParametres({ modeCompact: !p.modeCompact })}
        onOpenSettings={() => setAfficherParametres(true)}
      />

      {afficherParametres ? (
        <Settings
          parametres={p}
          onModifier={modifierParametres}
          onFermer={() => setAfficherParametres(false)}
        />
      ) : (
        <>
          {p.modeCompact && (
            <div className="app__mode-badge">Aujourd'hui · {tachesAujourdhui.length}</div>
          )}

          <div className="app__scroll">
            {chargement ? (
              <div className="app__chargement">Chargement…</div>
            ) : (
              <>
                <TaskList
                  taches={tachesAffichees}
                  onCocher={cocher}
                  onSupprimer={handleSupprimer}
                  onModifier={modifier}
                  onSnooze={snooze}
                  onReordonner={reordonner}
                />
                {!p.modeCompact && (
                  <ArchiveList
                    taches={tachesArchivees}
                    onRestaurer={desarchiver}
                    onSupprimer={handleSupprimer}
                    onVider={viderArchives}
                  />
                )}
              </>
            )}
          </div>

          {suppression && (
            <div className="annulation">
              <span className="annulation__texte">« {suppression.titre} » supprimée</span>
              <button className="annulation__btn" onClick={annulerSuppression}>Annuler</button>
            </div>
          )}

          {afficherFormulaire ? (
            <AddTaskForm
              rappelDefaut={p.rappelDefautMinutes}
              onAjouter={handleAjouterTache}
              onAnnuler={() => setAfficherFormulaire(false)}
            />
          ) : (
            <button
              className="app__btn-ajouter"
              onClick={() => setAfficherFormulaire(true)}
            >
              + Nouvelle tâche
            </button>
          )}
        </>
      )}
    </div>
  )
}

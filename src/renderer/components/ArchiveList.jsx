import { useState, useEffect } from 'react'

// Tâches terminées (archivées) : consultables, restaurables, supprimables
export default function ArchiveList({ taches, onRestaurer, onSupprimer, onVider }) {
  const [ouvert, setOuvert] = useState(false)
  const [confirmer, setConfirmer] = useState(false)

  // « Vider » demande un second clic ; la demande expire au bout de 3 s
  useEffect(() => {
    if (!confirmer) return undefined
    const t = setTimeout(() => setConfirmer(false), 3000)
    return () => clearTimeout(t)
  }, [confirmer])

  if (taches.length === 0) return null

  const vider = () => {
    if (!confirmer) return setConfirmer(true)
    setConfirmer(false)
    onVider()
  }

  return (
    <div className="archives">
      <div className="archives__header">
        <button className="archives__toggle" onClick={() => setOuvert((v) => !v)}>
          {ouvert ? '▾' : '▸'} Terminées ({taches.length})
        </button>
        {ouvert && (
          <button
            className={`archives__vider ${confirmer ? 'archives__vider--confirmer' : ''}`}
            onClick={vider}
            title="Supprimer définitivement toutes les tâches terminées"
          >
            {confirmer ? 'Tout supprimer ?' : 'Vider'}
          </button>
        )}
      </div>

      {ouvert && taches.map((t) => (
        <div key={t.id} className="archives__item">
          <span className="archives__titre" title={t.titre}>{t.titre}</span>
          <button className="archives__btn" title="Remettre dans la liste" onClick={() => onRestaurer(t.id)}>↺</button>
          <button className="archives__btn archives__btn--danger" title="Supprimer" onClick={() => onSupprimer(t.id)}>×</button>
        </div>
      ))}
    </div>
  )
}

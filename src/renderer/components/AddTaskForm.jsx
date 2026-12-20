import { useState } from 'react'

const OPTIONS_RAPPEL = [
  { label: 'Aucun',   value: null },
  { label: '5 min',   value: 5 },
  { label: '10 min',  value: 10 },
  { label: '15 min',  value: 15 },
  { label: '30 min',  value: 30 },
  { label: '1h',      value: 60 },
]

// ISO (UTC) → valeur d'un <input type="datetime-local"> en heure locale.
// (toISOString().slice(0, 16) donnerait l'heure UTC : 1 à 2 h de décalage en France)
function versDatetimeLocal(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

// Formulaire d'ajout, ou d'édition complète si `tacheInitiale` est fourni
export default function AddTaskForm({ onAjouter, onAnnuler, tacheInitiale = null, rappelDefaut = 10 }) {
  const [titre, setTitre]         = useState(tacheInitiale?.titre ?? '')
  const [echeance, setEcheance]   = useState(versDatetimeLocal(tacheInitiale?.echeance))
  // « Aucun » (null) doit rester « Aucun » : pas de ?? ici
  const [rappel, setRappel]       = useState(tacheInitiale ? tacheInitiale.rappelMinutes : rappelDefaut)
  const [description, setDesc]    = useState(tacheInitiale?.description ?? '')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!titre.trim()) return
    onAjouter({
      titre,
      description,
      echeance: echeance ? new Date(echeance).toISOString() : null,
      rappelMinutes: rappel,
    })
    if (!tacheInitiale) {
      setTitre('')
      setEcheance('')
      setDesc('')
    }
  }

  return (
    <form
      className="add-form"
      onSubmit={handleSubmit}
      onKeyDown={(e) => { if (e.key === 'Escape' && onAnnuler) onAnnuler() }}
    >
      <input
        className="add-form__titre"
        type="text"
        placeholder="Nouvelle tâche…"
        value={titre}
        onChange={(e) => setTitre(e.target.value)}
        autoFocus
        maxLength={120}
      />

      <div className="add-form__row">
        <input
          className="add-form__datetime"
          type="datetime-local"
          value={echeance}
          onChange={(e) => setEcheance(e.target.value)}
          title="Échéance (optionnelle)"
        />

        <select
          className="add-form__rappel"
          value={rappel ?? ''}
          onChange={(e) => setRappel(e.target.value === '' ? null : Number(e.target.value))}
          title="Rappel avant l'échéance"
          disabled={!echeance}
        >
          {OPTIONS_RAPPEL.map((o) => (
            <option key={o.label} value={o.value ?? ''}>{o.label}</option>
          ))}
        </select>
      </div>

      <textarea
        className="add-form__desc"
        placeholder="Description (optionnel)…"
        value={description}
        onChange={(e) => setDesc(e.target.value)}
        rows={2}
        maxLength={500}
      />

      <div className="add-form__actions">
        {onAnnuler && (
          <button type="button" className="btn btn--ghost" onClick={onAnnuler}>Annuler</button>
        )}
        <button type="submit" className="btn btn--primary" disabled={!titre.trim()}>
          {tacheInitiale ? 'Enregistrer' : '+ Ajouter'}
        </button>
      </div>
    </form>
  )
}

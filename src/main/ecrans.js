// Gestion multi-écrans : garantit que l'overlay reste sur un écran réellement branché.
// Cas couvert : on débranche un écran (ex. passage de 3 écrans à 1) alors que la fenêtre
// était dessus → sans ça, elle reste « affichée » sur un écran fantôme, hors de vue.
const { screen } = require('electron')
const store = require('./store')

const HAUTEUR_TITRE = 32   // hauteur de la barre de titre (zone de drag), cf. index.css
const VISIBLE_MIN   = 80   // px de barre de titre qui doivent rester visibles pour pouvoir l'attraper
const MARGE         = 20   // marge avec le bord de l'écran pour la position par défaut
const LARGEUR_MIN   = 240  // = minWidth de la BrowserWindow
const HAUTEUR_MIN   = 200  // = minHeight de la BrowserWindow

/** La barre de titre est-elle assez visible sur au moins un écran branché ? */
function estVisibleSurUnEcran({ x, y, width }) {
  return screen.getAllDisplays().some(({ bounds: e }) => {
    const largeurVisible = Math.min(x + width, e.x + e.width) - Math.max(x, e.x)
    const hauteurVisible = Math.min(y + HAUTEUR_TITRE, e.y + e.height) - Math.max(y, e.y)
    return largeurVisible >= Math.min(VISIBLE_MIN, width) && hauteurVisible >= HAUTEUR_TITRE / 2
  })
}

/** Position par défaut : coin bas-droit de la zone utile (hors barre des tâches) de l'écran principal. */
function boundsParDefaut(width, height) {
  const z = screen.getPrimaryDisplay().workArea
  const w = Math.max(LARGEUR_MIN, Math.min(width,  z.width  - 2 * MARGE))
  const h = Math.max(HAUTEUR_MIN, Math.min(height, z.height - 2 * MARGE))
  return { x: z.x + z.width - w - MARGE, y: z.y + z.height - h - MARGE, width: w, height: h }
}

/** Bounds au lancement : ceux sauvegardés s'ils tombent encore sur un écran, sinon la position par défaut. */
function boundsInitiaux() {
  const { x, y, width, height } = store.get('parametres').windowBounds
  if (x != null && y != null && estVisibleSurUnEcran({ x, y, width })) {
    return { x, y, width, height }
  }
  return boundsParDefaut(width, height)
}

/** Mémorise la position et la taille de la fenêtre. */
function sauvegarderBounds(win) {
  // Une fenêtre réduite a des coordonnées bidon (-32000 sous Windows) : on ne les garde pas
  if (!win || win.isDestroyed() || win.isMinimized()) return
  const p = store.get('parametres')
  store.set('parametres', { ...p, windowBounds: win.getBounds() })
}

/**
 * Ramène la fenêtre sur l'écran principal si elle n'est plus visible
 * (écran débranché, résolution changée…). `forcer` la ramène dans tous les cas.
 * Retourne true si la fenêtre a été déplacée.
 */
function ramenerSurEcranVisible(win, forcer = false) {
  if (!win || win.isDestroyed()) return false
  // Fenêtre réduite : on vérifiera au moment du 'restore'
  if (win.isMinimized()) return false

  const b = win.getBounds()
  if (!forcer && estVisibleSurUnEcran(b)) return false

  const cible = boundsParDefaut(b.width, b.height)
  // Double appel volontaire : sous Windows, passer d'un écran à un autre avec un facteur
  // d'échelle (DPI) différent fausse la taille au premier setBounds
  win.setBounds(cible)
  win.setBounds(cible)
  sauvegarderBounds(win)
  return true
}

/** Affiche la fenêtre au premier plan, en s'assurant d'abord qu'elle est sur un écran visible. */
function afficherFenetre(win) {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  ramenerSurEcranVisible(win)
  win.setAlwaysOnTop(true, 'screen-saver')
  win.show()
  win.focus()
}

/** Affiche la fenêtre si elle est masquée ou réduite, la masque sinon. */
function basculerFenetre(win) {
  if (!win || win.isDestroyed()) return
  if (win.isVisible() && !win.isMinimized()) win.hide()
  else afficherFenetre(win)
}

/** Réagit aux branchements / débranchements d'écrans et aux changements de résolution. */
function surveillerEcrans(win) {
  let timer = null
  const verifier = () => {
    // Laisse Windows finir de réorganiser les écrans avant de vérifier
    clearTimeout(timer)
    timer = setTimeout(() => ramenerSurEcranVisible(win), 500)
  }

  screen.on('display-removed', verifier)
  screen.on('display-metrics-changed', verifier)

  win.on('closed', () => {
    clearTimeout(timer)
    screen.removeListener('display-removed', verifier)
    screen.removeListener('display-metrics-changed', verifier)
  })
}

module.exports = {
  boundsInitiaux,
  sauvegarderBounds,
  ramenerSurEcranVisible,
  afficherFenetre,
  basculerFenetre,
  surveillerEcrans,
}

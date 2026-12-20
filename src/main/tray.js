// Icône system tray avec menu contextuel
const { Tray, Menu, nativeImage, app } = require('electron')
const path = require('path')
const { afficherFenetre, basculerFenetre, ramenerSurEcranVisible } = require('./ecrans')

let tray = null

function creerTray(fenetre) {
  // Icône 512 px réduite à la taille du tray
  let icone = nativeImage.createFromPath(path.join(__dirname, '../../assets/icon.png'))
  if (!icone.isEmpty()) icone = icone.resize({ width: 16, height: 16, quality: 'best' })

  tray = new Tray(icone)
  tray.setToolTip('Todo Overlay')

  const menu = Menu.buildFromTemplate([
    {
      label: 'Afficher / Masquer',
      click: () => basculerFenetre(fenetre),
    },
    {
      // Secours si la fenêtre est introuvable (écran débranché, etc.)
      label: "Ramener sur l'écran principal",
      click: () => {
        ramenerSurEcranVisible(fenetre, true)
        afficherFenetre(fenetre)
      },
    },
    { type: 'separator' },
    {
      label: 'Quitter',
      click: () => app.quit(),
    },
  ])

  tray.setContextMenu(menu)

  // Double-clic sur l'icône tray → affiche la fenêtre
  tray.on('double-click', () => afficherFenetre(fenetre))

  return tray
}

module.exports = { creerTray }

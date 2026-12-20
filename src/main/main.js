// Process principal Electron — crée la fenêtre overlay et orchestre les modules
const { app, BrowserWindow, globalShortcut } = require('electron')
const path = require('path')
const store = require('./store')
const { creerTray } = require('./tray')
const { enregistrerHandlers } = require('./ipc-handlers')
const { initialiserScheduler, snoozeTache } = require('./scheduler')
const { PROTOCOLE, analyserUrlProtocole } = require('./rappels')
const {
  boundsInitiaux,
  sauvegarderBounds,
  ramenerSurEcranVisible,
  afficherFenetre,
  basculerFenetre,
  surveillerEcrans,
} = require('./ecrans')

const APP_ID = 'com.todooverlay.app'   // identique à build.appId dans package.json
const DEVTOOLS_URL = 'http://localhost:5173'
const isDev = !app.isPackaged

let mainWindow = null

function creerFenetre() {
  // Position sauvegardée si elle tombe encore sur un écran branché,
  // sinon coin bas-droit de l'écran principal
  const { x, y, width, height } = boundsInitiaux()

  mainWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    minWidth:       240,
    minHeight:      200,
    // Overlay : toujours au premier plan, même sur les apps plein-écran
    alwaysOnTop:    true,
    alwaysOnTopLevel: 'screen-saver',
    // Fenêtre sans cadre natif
    frame:          false,
    transparent:    true,
    resizable:      true,
    skipTaskbar:    false,
    hasShadow:      false,
    webPreferences: {
      preload:           path.join(__dirname, '../preload/preload.js'),
      contextIsolation:  true,   // sécurité : pas d'accès Node direct depuis le renderer
      nodeIntegration:   false,
      sandbox:           true,   // le preload n'utilise que contextBridge / ipcRenderer
    },
  })

  // Niveau alwaysOnTop le plus élevé disponible
  mainWindow.setAlwaysOnTop(true, 'screen-saver')
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  // Charge l'app
  if (isDev) {
    mainWindow.loadURL(DEVTOOLS_URL)
    // mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'))
  }

  // Mémorise la position et taille à chaque déplacement/redimensionnement
  mainWindow.on('moved',   () => sauvegarderBounds(mainWindow))
  mainWindow.on('resized', () => sauvegarderBounds(mainWindow))

  // Écran débranché / résolution changée → ramène la fenêtre sur un écran visible
  surveillerEcrans(mainWindow)

  // Alt+F4 / clic rouge → réduit dans le tray plutôt que quitter
  // Le vrai "Quitter" passe par before-quit (tray ou app:quitter)
  mainWindow.on('close', (e) => {
    if (!app.isQuiting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })

  // Restauration depuis la barre des tâches : Windows peut perdre alwaysOnTop après un minimize
  mainWindow.on('restore', () => {
    ramenerSurEcranVisible(mainWindow)
    mainWindow.setAlwaysOnTop(true, 'screen-saver')
    mainWindow.focus()
  })

  return mainWindow
}

/**
 * Exécute la commande todo-overlay:// présente dans les arguments de lancement
 * (bouton « Snooze » d'une notification Windows). Retourne true si une commande a été traitée.
 */
function traiterArguments(argv) {
  for (const arg of argv) {
    const commande = analyserUrlProtocole(arg)
    if (commande?.action === 'snooze') {
      snoozeTache(commande.id, commande.minutes)
      return true
    }
  }
  return false
}

// Une seule instance : relancer l'appli (démarrage auto + lancement manuel, bouton de
// notification…) réutilise l'overlay existant au lieu d'en ouvrir un second.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_, argv) => {
    // Bouton de notification → on exécute la commande ; sinon on montre l'overlay
    if (!traiterArguments(argv)) afficherFenetre(mainWindow)
  })

  app.whenReady().then(() => {
    if (app.isPackaged) {
      // Même identifiant que le raccourci créé par l'installeur : nom et icône corrects dans les notifications
      app.setAppUserModelId(APP_ID)
      // Les boutons des notifications ouvrent des liens todo-overlay:// → reviennent dans 'second-instance'
      app.setAsDefaultProtocolClient(PROTOCOLE)
    }

    enregistrerHandlers()
    creerFenetre()
    creerTray(mainWindow)
    initialiserScheduler()

    // Appli lancée par un bouton de notification alors qu'elle était fermée
    traiterArguments(process.argv)

    // Raccourci global Ctrl+Alt+T → afficher/masquer l'overlay
    globalShortcut.register('CommandOrControl+Alt+T', () => basculerFenetre(mainWindow))

    // Auto-launch : applique le paramètre sauvegardé
    const { demarrerAvecWindows } = store.get('parametres')
    app.setLoginItemSettings({ openAtLogin: demarrerAvecWindows })
  })
}

// Sur macOS, re-crée la fenêtre si on clique sur le dock
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) creerFenetre()
})

// before-quit est le seul chemin de sortie réel (tray "Quitter" ou IPC app:quitter)
app.on('before-quit', () => {
  app.isQuiting = true
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

// Empêche Electron de quitter quand toutes les fenêtres sont masquées
app.on('window-all-closed', (e) => {
  if (process.platform !== 'darwin') e.preventDefault()
})

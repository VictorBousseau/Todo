# Todo Overlay

Une todo list desktop toujours visible au premier plan, en semi-transparence, avec rappels système.

![Electron](https://img.shields.io/badge/Electron-29-47848F?logo=electron)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)

---

## Fonctionnalités

- **Overlay permanent** — fenêtre `alwaysOnTop` niveau `screen-saver`, reste au-dessus de tout (y compris les apps plein écran)
- **Semi-transparente** — opacité réglable de 30 % à 100 % via un slider dans les paramètres
- **Draggable & redimensionnable** — position et taille mémorisées entre les sessions
- **Multi-écrans** — si l'écran où se trouvait l'overlay est débranché, il revient sur l'écran principal (et le menu du tray propose « Ramener sur l'écran principal »)
- **Raccourci global `Ctrl+Alt+T`** — affiche/masque l'overlay depuis n'importe quelle app
- **Rappels système** — notification native à l'heure d'échéance (ou X min avant), avec boutons « Snooze 10 min / 1 h » directement dans la notification Windows
- **Rappels manqués** — si l'app était fermée ou le PC en veille, notifie dès que possible (jusqu'à 1h de retard)
- **Drag & drop** — réorganise librement les tâches ; une nouvelle tâche est insérée à sa place selon son échéance
- **Édition complète** — titre, échéance, rappel et description (menu ⋯ → Modifier ; double-clic sur le titre pour le renommer)
- **Suppression annulable** — bandeau « Annuler » pendant 5 s
- **Tâches terminées** — consultables en bas de la liste, restaurables, ou à vider
- **Mode compact** — n'affiche que les tâches du jour
- **Thème clair / sombre**
- **Démarrage automatique avec Windows**
- **System tray** — réduit dans la barre de notification, double-clic pour réafficher
- **Instance unique** — relancer l'appli réaffiche l'overlay existant au lieu d'en ouvrir un second

---

## Installation de Node.js et npm

Node.js inclut npm. Installe l'un des deux selon ton OS — **Node.js 18+ requis, 20 LTS recommandé**.

---

### Windows

**Option 1 — Installeur officiel (le plus simple)**
1. Va sur [nodejs.org](https://nodejs.org/) et télécharge la version **LTS**
2. Lance le `.msi` → suivre l'assistant (cocher *"Add to PATH"*)
3. Ouvrir un nouveau terminal PowerShell et vérifier :
   ```powershell
   node --version   # v20.x.x
   npm --version    # 10.x.x
   ```

**Option 2 — winget (Windows 11 natif)**
```powershell
winget install OpenJS.NodeJS.LTS
```

**Option 3 — nvm-windows (recommandé si plusieurs projets)**
```powershell
# Télécharge l'installeur depuis :
# https://github.com/coreybutler/nvm-windows/releases
# → nvm-setup.exe
nvm install 20
nvm use 20
```

**Option 4 — Chocolatey**
```powershell
choco install nodejs-lts
```

---

### macOS

**Option 1 — Homebrew (recommandé)**
```bash
# Installer Homebrew si pas déjà fait :
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

brew install node@20
echo 'export PATH="/opt/homebrew/opt/node@20/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

**Option 2 — nvm (recommandé si plusieurs projets)**
```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
# Ferme et rouvre le terminal, puis :
nvm install 20
nvm use 20
nvm alias default 20
```

**Option 3 — Installeur officiel**
Télécharger le `.pkg` LTS sur [nodejs.org](https://nodejs.org/)

---

### Linux

**Ubuntu / Debian**
```bash
# Via NodeSource (paquets officiels à jour)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Ou via snap
sudo snap install node --classic --channel=20
```

**Fedora / RHEL / CentOS**
```bash
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs
```

**Arch Linux**
```bash
sudo pacman -S nodejs npm
```

**nvm (toutes distributions — recommandé)**
```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
# Ajouter au ~/.bashrc ou ~/.zshrc si pas automatique :
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
# Nouveau terminal, puis :
nvm install 20
nvm use 20
nvm alias default 20
```

---

### Vérification

```bash
node --version   # doit afficher v20.x.x (ou 18+)
npm --version    # doit afficher 9.x.x ou 10.x.x
```

---

## Lancement du projet

```bash
# 1. Cloner / se placer dans le dossier
cd todo-overlay

# 2. Installer les dépendances (une seule fois)
npm install

# 3. Lancer en développement
npm run dev
# → Ouvre Vite sur localhost:5173 + fenêtre Electron
#   Sur Linux : utilise npm run dev (--no-sandbox déjà inclus)
```

### Tests

```bash
npm test   # tests unitaires (ordre des tâches, calcul des rappels) — node:test, sans dépendance
```

### Build & packaging

```bash
# Compiler le renderer uniquement
npm run build

# Générer l'installeur Windows (.exe)
npm run dist:win
# → release/Todo Overlay Setup <version>.exe
```

### Publier une version (GitHub Releases)

Les `.exe` ne sont jamais commités : ils sont publiés dans les [Releases](https://github.com/VictorBousseau/Todo/releases)
par le workflow [`.github/workflows/release.yml`](.github/workflows/release.yml).

```bash
npm version 1.2.0 --no-git-tag-version   # met à jour package.json et package-lock.json
git commit -am "Version 1.2.0"
git push
git tag v1.2.0
git push Todo v1.2.0                      # déclenche le build et la création de la release
```

Le workflow vérifie que le tag correspond à la version de `package.json`, lance les tests,
construit l'installeur sur un runner Windows et joint le `.exe` et le `.zip` à la release.

---

## Architecture

```
todo-overlay/
├── src/
│   ├── main/
│   │   ├── main.js          # BrowserWindow overlay, instance unique, raccourci global
│   │   ├── ecrans.js        # Multi-écrans : garde la fenêtre sur un écran branché
│   │   ├── scheduler.js     # Planificateur de rappels (setTimeout + replanification horaire)
│   │   ├── rappels.js       # Calcul des rappels, toast Windows, liens todo-overlay:// (pur, testé)
│   │   ├── ordre.js         # Ordre d'affichage des tâches (pur, testé)
│   │   ├── store.js         # Persistance JSON locale (electron-store) + migrations
│   │   ├── tray.js          # Icône system tray
│   │   └── ipc-handlers.js  # CRUD tâches et paramètres via ipcMain
│   ├── preload/
│   │   └── preload.js       # contextBridge — seul pont main ↔ renderer
│   └── renderer/
│       ├── App.jsx           # Composant racine, gestion thème/opacité
│       ├── components/
│       │   ├── TitleBar.jsx  # Barre draggable, boutons masquer/quitter
│       │   ├── TaskList.jsx  # Liste avec drag & drop (@dnd-kit)
│       │   ├── TaskItem.jsx  # Tâche : cocher, éditer, snooze, supprimer
│       │   ├── ArchiveList.jsx # Tâches terminées : restaurer, supprimer, vider
│       │   ├── AddTaskForm.jsx # Formulaire ajout avec date/heure + rappel
│       │   └── Settings.jsx  # Opacité, thème, rappel par défaut, auto-launch
│       ├── hooks/
│       │   └── useTasks.js   # État React + appels IPC
│       └── styles/
│           └── index.css     # Variables CSS par thème, classes utilitaires
├── test/                     # Tests unitaires (npm test)
├── .github/workflows/
│   └── release.yml           # Build + GitHub Release sur tag vX.Y.Z
├── assets/
│   └── icon.png              # Icône 512 px (appli, installeur, tray)
├── index.html
├── vite.config.js
└── package.json
```

### Sécurité Electron

- `contextIsolation: true` — le renderer n'a pas accès direct à Node.js
- `nodeIntegration: false` — aucune API Node exposée directement
- `sandbox: true` — le preload lui-même tourne sans accès à Node
- Tout passe par `contextBridge` dans `preload.js`

### Scheduler (process main)

Le scheduler tourne entièrement dans le process main pour fiabilité :

1. Au démarrage, recharge toutes les tâches depuis le store et pose des `setTimeout` pour les rappels des 24 h à venir
2. Replanifie tout **toutes les heures** et **au réveil du PC** (l'appli peut rester ouverte des jours, les timers dérivent pendant la veille)
3. Chaque tâche peut avoir un rappel anticipé (`rappelMinutes` avant l'échéance)
4. Un rappel manqué depuis < 1h est envoyé immédiatement
5. Snooze = rappel ponctuel supplémentaire (`snoozeJusqua`), indépendant du rappel d'échéance
6. Sous Windows, la notification est un toast XML : ses boutons « Snooze » ouvrent un lien `todo-overlay://snooze?…`,
   que l'instance déjà ouverte reçoit via `second-instance` (protocole enregistré par l'appli installée uniquement)

---

## Données

Les tâches et paramètres sont stockés localement dans :

| OS | Chemin |
|---|---|
| Windows | `%APPDATA%\Todo Overlay\todo-overlay-data.json` |
| macOS | `~/Library/Application Support/Todo Overlay/todo-overlay-data.json` |
| Linux | `~/.config/Todo Overlay/todo-overlay-data.json` |

En développement (`npm run dev`), le dossier s'appelle `todo-overlay` au lieu de `Todo Overlay`.

### Modèle de tâche

```json
{
  "id": "uuid-v4",
  "titre": "Appeler le médecin",
  "description": "",
  "echeance": "2024-12-25T09:00:00.000Z",
  "rappelMinutes": 10,
  "termine": false,
  "termineA": null,
  "archive": false,
  "ordre": 0,
  "creeA": "2024-12-24T18:00:00.000Z",
  "notifEnvoyee": false,
  "snoozeJusqua": null
}
```

`ordre` est le seul critère d'affichage. `notifEnvoyee` concerne le rappel d'échéance ; `snoozeJusqua` un rappel ponctuel en plus.

---

## Raccourcis

| Action | Raccourci |
|---|---|
| Afficher / masquer l'overlay | `Ctrl+Alt+T` (global) |
| Valider l'édition d'une tâche | `Entrée` |
| Annuler l'édition | `Échap` |
| Renommer une tâche | Double-clic sur le titre |
| Modifier une tâche (échéance, rappel, description) | Menu `⋯` → Modifier |
| Fermer le formulaire | `Échap` |

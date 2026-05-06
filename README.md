# ✦ PasteBin Pro

A full-featured, production-grade Pastebin clone with Appwrite as backend-as-a-service.

## Features

- **35+ Languages** — CodeMirror editor with full syntax highlighting
- **Prism.js viewer** — beautiful read-only code display with line-by-line rendering
- **Client-side Encryption** — AES-256-GCM via Web Crypto API
- **Burn After Read** — self-destructing pastes
- **Password Protection** — gate access to sensitive pastes
- **Expiration** — 10min to 1 year or never
- **Forking** — fork any public paste
- **Realtime** — live view counts and comment updates via Appwrite Realtime
- **Comments** — comment thread on each paste
- **Code Analysis** — line stats, word frequency chart, composition donut chart
- **Minimap** — canvas-rendered code minimap
- **Auto-save Draft** — editor saves to localStorage every 2 seconds
- **Share Modal** — Twitter, Reddit, HN, Email, embed code
- **Tags + Tag Cloud** — tagging and explore by tag
- **User Profiles** — activity heatmap, paste table, settings
- **Admin Dashboard** — built into Appwrite Console (no custom admin needed)
- **Visibility** — public / unlisted / private
- **Code Formatter** — js-beautify integration
- **SPA Router** — hash-based client-side routing

## File Structure

```
pastebin/
├── index.html          ← App shell, CDN imports, router boot
├── css/
│   └── main.css        ← Full stylesheet (dark industrial theme)
└── js/
    ├── appwrite.js     ← Appwrite SDK wrapper + config
    ├── core.js         ← Auth, Toast, Modal, Router, Crypto, Format utils
    ├── editor.js       ← PasteEditor + PasteViewer classes
    └── pages.js        ← HomePage, ExplorePage, ProfilePage, SetupPage
```

## Appwrite Setup

### 1. Create Project
- Go to https://cloud.appwrite.io
- Create a new project
- Copy the **Project ID**

### 2. Update Config
Edit `js/appwrite.js`:
```js
const APPWRITE_CONFIG = {
  endpoint: 'https://cloud.appwrite.io/v1',
  projectId: 'YOUR_PROJECT_ID',   // ← paste your project ID here
  databaseId: 'pastebin_db',
  ...
};
```

### 3. Add Web Platform
- Appwrite Console → Settings → Platforms → Add Platform → Web
- Hostname: `localhost` (dev) or your domain (prod)

### 4. Enable Email Auth
- Appwrite Console → Auth → Settings → Enable **Email/Password**

### 5. Create Database
- Databases → Create Database → ID: `pastebin_db`

### 6. Create Collections

#### `pastes` collection
| Attribute       | Type     | Size   | Required | Notes              |
|-----------------|----------|--------|----------|--------------------|
| short_id        | String   | 8      | ✓        | indexed            |
| title           | String   | 200    | ✓        |                    |
| content         | String   | 500000 | ✓        |                    |
| language        | String   | 50     | ✓        |                    |
| visibility      | String   | 20     | ✓        | indexed            |
| expiry          | DateTime |        |          |                    |
| password        | String   | 100    |          |                    |
| tags            | String[] | 50     |          |                    |
| author_id       | String   | 50     |          | indexed            |
| author_name     | String   | 100    | ✓        |                    |
| views           | Integer  |        | ✓        | default: 0         |
| likes           | Integer  |        | ✓        | default: 0         |
| fork_count      | Integer  |        | ✓        | default: 0         |
| parent_id       | String   | 50     |          |                    |
| encrypted       | Boolean  |        | ✓        | default: false     |
| burn_after_read | Boolean  |        | ✓        | default: false     |
| allow_comments  | Boolean  |        | ✓        | default: true      |
| size_bytes      | Integer  |        | ✓        | default: 0         |
| line_count      | Integer  |        | ✓        | default: 0         |
| created_at      | DateTime |        | ✓        | indexed            |
| updated_at      | DateTime |        | ✓        |                    |

Permissions: **Any** → Read (for public visibility)

#### `paste_comments` collection
| Attribute   | Type     | Size  | Notes   |
|-------------|----------|-------|---------|
| paste_id    | String   | 50    | indexed |
| text        | String   | 5000  |         |
| author_id   | String   | 50    |         |
| author_name | String   | 100   |         |
| created_at  | DateTime |       |         |

Permissions: **Any** → Read, Create

#### `paste_reports` collection
| Attribute      | Type     | Size |
|----------------|----------|------|
| paste_id       | String   | 50   |
| reason         | String   | 50   |
| reporter_email | String   | 100  |
| created_at     | DateTime |      |

Permissions: **Any** → Create

### 7. Deploy

**Local dev (no build step needed):**
```bash
# Any static file server works:
npx serve .
# or
python3 -m http.server 8080
# or use VS Code Live Server
```

**Production:**
- Deploy to Netlify, Vercel, Cloudflare Pages, or any static host
- Just serve the `pastebin/` folder

## CDN Libraries Used

| Library         | Purpose                              |
|-----------------|--------------------------------------|
| Appwrite JS SDK | Backend-as-a-Service                 |
| CodeMirror 5    | Feature-rich code editor             |
| Prism.js        | Syntax highlighting in viewer        |
| js-beautify     | Code formatting                      |
| Day.js          | Date formatting                      |

## Admin Dashboard

No custom admin needed — Appwrite Console provides:
- Full database browser (view/edit/delete pastes)
- User management
- Real-time metrics
- Storage browser
- Reports collection viewer
- Auth settings

Access at: https://cloud.appwrite.io/console

## Keyboard Shortcuts (Editor)

| Shortcut        | Action             |
|-----------------|--------------------|
| `Ctrl+Enter`    | Submit paste       |
| `Ctrl+S`        | Save draft         |
| `Ctrl+/`        | Toggle comment     |
| `Alt+F`         | Format code        |
| `Ctrl+F`        | Search in editor   |
| `Ctrl+H`        | Find & replace     |

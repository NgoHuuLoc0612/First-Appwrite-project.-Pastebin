// ============================================================
// PAGE RENDERERS & ROUTER HANDLERS
// ============================================================

class HomePage {
  static async render() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="home-page">
        <section class="hero">
          <div class="hero-bg"></div>
          <div class="hero-content">
            <div class="hero-eyebrow">✦ Open Source Pastebin</div>
            <h1 class="hero-title">Share Code<br><span class="hero-accent">Instantly.</span></h1>
            <p class="hero-subtitle">Syntax-highlighted, encrypted, expirable code snippets — powered by Appwrite.</p>
          </div>
        </section>
        <div class="main-layout" id="main-layout">
          <div class="editor-column" id="editor-column">
            <div id="editor-root"></div>
          </div>
          <div class="resize-handle" id="resize-handle" title="Drag to resize"></div>
          <aside class="sidebar" id="main-sidebar">
            <div class="sidebar-section" id="trending-pastes-section">
              <h3 class="sidebar-title">🔥 Trending</h3>
              <div id="trending-list"><div class="loading-mini">Loading…</div></div>
            </div>
            <div class="sidebar-section">
              <h3 class="sidebar-title">📊 Live Stats</h3>
              <div id="live-stats" class="live-stats">
                <div class="stat-item"><span class="stat-num" id="stat-total">—</span><span>Pastes</span></div>
                <div class="stat-item"><span class="stat-num" id="stat-today">—</span><span>Today</span></div>
                <div class="stat-item"><span class="stat-num" id="stat-langs">—</span><span>Languages</span></div>
              </div>
            </div>
            <div class="sidebar-section">
              <h3 class="sidebar-title">🏷 Popular Tags</h3>
              <div id="popular-tags" class="tags-cloud"></div>
            </div>
            <div class="sidebar-section">
              <h3 class="sidebar-title">🌐 Language Mix</h3>
              <canvas id="lang-chart" height="160"></canvas>
            </div>
          </aside>
        </div>
      </div>`;

    window.editor = new PasteEditor('editor-root');
    HomePage._initResize();
    await Promise.all([
      HomePage._loadTrending(),
      HomePage._loadStats(),
    ]);
  }

  static _initResize() {
    const layout   = document.getElementById('main-layout');
    const editorCol = document.getElementById('editor-column');
    const handle   = document.getElementById('resize-handle');
    const sidebar  = document.getElementById('main-sidebar');
    if (!layout || !editorCol || !handle || !sidebar) return;

    // Restore saved width
    const saved = localStorage.getItem('editor-col-width');
    if (saved) {
      layout.style.gridTemplateColumns = `${saved}px 6px 1fr`;
    }

    let dragging = false, startX = 0, startW = 0;

    handle.addEventListener('mousedown', e => {
      dragging = true;
      startX = e.clientX;
      startW = editorCol.getBoundingClientRect().width;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      handle.classList.add('dragging');
      e.preventDefault();
    });

    document.addEventListener('mousemove', e => {
      if (!dragging) return;
      const delta = e.clientX - startX;
      const layoutW = layout.getBoundingClientRect().width;
      const minEditor = 320, minSidebar = 200;
      let newW = Math.max(minEditor, Math.min(startW + delta, layoutW - minSidebar - 6));
      layout.style.gridTemplateColumns = `${newW}px 6px 1fr`;
    });

    document.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      handle.classList.remove('dragging');
      // Save width
      const w = editorCol.getBoundingClientRect().width;
      localStorage.setItem('editor-col-width', Math.round(w));
    });

    // Touch support
    handle.addEventListener('touchstart', e => {
      dragging = true;
      startX = e.touches[0].clientX;
      startW = editorCol.getBoundingClientRect().width;
      handle.classList.add('dragging');
    }, { passive: true });

    document.addEventListener('touchmove', e => {
      if (!dragging) return;
      const delta = e.touches[0].clientX - startX;
      const layoutW = layout.getBoundingClientRect().width;
      const minEditor = 320, minSidebar = 200;
      let newW = Math.max(minEditor, Math.min(startW + delta, layoutW - minSidebar - 6));
      layout.style.gridTemplateColumns = `${newW}px 6px 1fr`;
    }, { passive: true });

    document.addEventListener('touchend', () => {
      if (!dragging) return;
      dragging = false;
      handle.classList.remove('dragging');
      const w = editorCol.getBoundingClientRect().width;
      localStorage.setItem('editor-col-width', Math.round(w));
    });
  }

  static async _loadTrending() {
    try {
      const result = await window.appwrite.getTrendingPastes(8);
      const el = document.getElementById('trending-list');
      if (!result.documents.length) { el.innerHTML = '<p class="no-content">No pastes yet. Create the first!</p>'; return; }
      el.innerHTML = result.documents.map(p => `
        <a class="trending-item" href="#/paste/${p.short_id}">
          <div class="trending-item-header">
            <span class="lang-dot lang-${p.language}"></span>
            <span class="trending-title">${_esc(p.title)}</span>
          </div>
          <div class="trending-meta">
            <span>${Format.timeAgo(p.created_at)}</span>
            <span>👁 ${Format.number(p.views)}</span>
            <span class="lang-badge-xs">${p.language}</span>
          </div>
        </a>`).join('');
    } catch (e) { console.warn('Trending load failed:', e.message); }
  }

  static async _loadStats() {
    try {
      const result = await window.appwrite.listPublicPastes({ limit: 100 });
      const docs = result.documents;
      document.getElementById('stat-total').textContent = Format.number(result.total);

      const today = docs.filter(d => new Date(d.created_at).toDateString() === new Date().toDateString()).length;
      document.getElementById('stat-today').textContent = today;

      const langs = new Set(docs.map(d => d.language));
      document.getElementById('stat-langs').textContent = langs.size;

      // Tags cloud
      const tagFreq = {};
      docs.forEach(d => (d.tags || []).forEach(t => { tagFreq[t] = (tagFreq[t] || 0) + 1; }));
      const topTags = Object.entries(tagFreq).sort((a, b) => b[1] - a[1]).slice(0, 15);
      const tagsEl = document.getElementById('popular-tags');
      if (tagsEl) {
        tagsEl.innerHTML = topTags.length
          ? topTags.map(([t, c]) => `<a href="#/explore?tag=${t}" class="tag-cloud-item" style="font-size:${Math.max(11, Math.min(18, 11 + c * 2))}px">#${t}</a>`).join('')
          : '<p class="no-content">No tags yet</p>';
      }

      // Language chart
      const langFreq = {};
      docs.forEach(d => { langFreq[d.language] = (langFreq[d.language] || 0) + 1; });
      const topLangs = Object.entries(langFreq).sort((a, b) => b[1] - a[1]).slice(0, 8);
      HomePage._renderLangChart(topLangs);

    } catch (e) { console.warn('Stats load failed:', e.message); }
  }

  static _renderLangChart(langs) {
    const canvas = document.getElementById('lang-chart');
    if (!canvas || !langs.length) return;
    const ctx = canvas.getContext('2d');
    const COLORS = ['#7c3aed','#2563eb','#059669','#d97706','#dc2626','#0891b2','#7c2d12','#4c1d95'];
    const total = langs.reduce((a, [, c]) => a + c, 0);
    let startAngle = -Math.PI / 2;
    const cx = canvas.width / 2, cy = canvas.height / 2 - 10, r = Math.min(cx, cy) - 20;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    langs.forEach(([lang, count], i) => {
      const angle = (count / total) * 2 * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, startAngle, startAngle + angle);
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.strokeStyle = '#1e1e2e';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label
      const midAngle = startAngle + angle / 2;
      if (angle > 0.3) {
        ctx.fillStyle = '#fff';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(lang.slice(0, 6), cx + (r * 0.65) * Math.cos(midAngle), cy + (r * 0.65) * Math.sin(midAngle) + 4);
      }
      startAngle += angle;
    });
  }
}

// ============================================================
class ExplorePage {
  static async render({ query = {} } = {}) {
    const { tag = '', language = 'all', search = '', sort = 'created_at', page = '1' } = query;
    const pageNum = parseInt(page) || 1;
    const limit = 15;
    const offset = (pageNum - 1) * limit;

    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="explore-page">
        <div class="explore-header">
          <h1>✦ Explore Pastes</h1>
          <div class="explore-controls">
            <div class="search-wrap">
              <input type="text" id="explore-search" class="input search-input" placeholder="Search pastes…" value="${_esc(search)}">
              <button class="btn btn-primary btn-sm" id="btn-search-go">Search</button>
            </div>
            <select id="explore-lang" class="select select-sm">
              <option value="all">All Languages</option>
              ${LANGUAGES.map(l => `<option value="${l.id}" ${language === l.id ? 'selected' : ''}>${l.label}</option>`).join('')}
            </select>
            <select id="explore-sort" class="select select-sm">
              <option value="created_at" ${sort === 'created_at' ? 'selected' : ''}>Newest</option>
              <option value="views" ${sort === 'views' ? 'selected' : ''}>Most Viewed</option>
              <option value="likes" ${sort === 'likes' ? 'selected' : ''}>Most Liked</option>
            </select>
          </div>
          ${tag ? `<div class="active-filter">Filtered by tag: <strong>#${_esc(tag)}</strong> <a href="#/explore" class="clear-filter">✕</a></div>` : ''}
        </div>
        <div id="explore-grid" class="pastes-grid">
          <div class="loading-state"><div class="spinner"></div></div>
        </div>
        <div id="explore-pagination" class="pagination"></div>
      </div>`;

    ExplorePage._bindControls(query);
    await ExplorePage._loadPastes({ language, tags: tag ? [tag] : [], search, orderBy: sort, limit, offset, pageNum });
  }

  static _bindControls(query) {
    const navigate = () => {
      const s = document.getElementById('explore-search').value.trim();
      const l = document.getElementById('explore-lang').value;
      const sort = document.getElementById('explore-sort').value;
      const params = new URLSearchParams({ ...(s && { search: s }), ...(l !== 'all' && { language: l }), sort });
      window.router.navigate(`/explore?${params}`);
    };
    document.getElementById('btn-search-go')?.addEventListener('click', navigate);
    document.getElementById('explore-search')?.addEventListener('keydown', e => { if (e.key === 'Enter') navigate(); });
    document.getElementById('explore-lang')?.addEventListener('change', navigate);
    document.getElementById('explore-sort')?.addEventListener('change', navigate);
  }

  static async _loadPastes({ language, tags, search, orderBy, limit, offset, pageNum }) {
    const grid = document.getElementById('explore-grid');
    try {
      const result = await window.appwrite.listPublicPastes({ limit, offset, language, tags, search, orderBy });
      const docs = result.documents;

      if (!docs.length) {
        grid.innerHTML = '<div class="empty-state"><div class="empty-icon">📭</div><h3>No pastes found</h3><p>Try different filters or <a href="#/">create one!</a></p></div>';
        return;
      }

      grid.innerHTML = docs.map(p => PasteCard.render(p)).join('');

      // Pagination
      const total = result.total;
      const totalPages = Math.ceil(total / limit);
      const pagEl = document.getElementById('explore-pagination');
      if (pagEl && totalPages > 1) {
        pagEl.innerHTML = Array.from({ length: Math.min(totalPages, 10) }, (_, i) => i + 1)
          .map(pg => `<button class="page-btn ${pg === pageNum ? 'active' : ''}" onclick="window.router.navigate('/explore?page=${pg}')">${pg}</button>`)
          .join('');
      }
    } catch (e) {
      grid.innerHTML = `<div class="error-state"><p>Failed to load: ${e.message}</p></div>`;
    }
  }
}

// ============================================================
class PasteCard {
  static render(p) {
    const lang = LANGUAGES.find(l => l.id === p.language) || LANGUAGES[0];
    const preview = p.content?.split('\n').slice(0, 4).join('\n') || '';
    const highlighted = preview
      ? Prism.highlight(preview, Prism.languages[lang.prism] || Prism.languages.plain, lang.prism || 'plaintext')
      : '';
    return `
      <article class="paste-card" onclick="window.router.navigate('/paste/${p.short_id}')">
        <div class="card-header">
          <div class="card-header-left">
            <span class="lang-badge">${lang.label}</span>
            ${p.visibility !== 'public' ? `<span class="vis-badge vis-${p.visibility}">${p.visibility}</span>` : ''}
            ${p.encrypted ? '<span class="enc-badge">🔐</span>' : ''}
          </div>
          <span class="card-time">${Format.timeAgo(p.created_at)}</span>
        </div>
        <h3 class="card-title">${_esc(p.title)}</h3>
        <div class="card-author">
          <span class="avatar-mini-xs" style="background:${_colorFromString(p.author_name)}">${p.author_name?.charAt(0).toUpperCase()}</span>
          ${_esc(p.author_name)}
        </div>
        ${highlighted ? `<pre class="card-preview language-${p.language}"><code>${highlighted}</code></pre>` : ''}
        <div class="card-footer">
          <div class="card-tags">${(p.tags || []).slice(0, 3).map(t => `<span class="tag-chip-xs">#${t}</span>`).join('')}</div>
          <div class="card-stats">
            <span>👁 ${Format.number(p.views)}</span>
            <span>♡ ${Format.number(p.likes)}</span>
            <span>🍴 ${p.fork_count}</span>
          </div>
        </div>
      </article>`;
  }
}

// ============================================================
class ProfilePage {
  static async render({ params = {} } = {}) {
    const user = window.auth?.getUser();
    const app = document.getElementById('app');

    if (!user) {
      app.innerHTML = `<div class="auth-gate"><h2>🔒 Sign in to view your profile</h2><button class="btn btn-primary" onclick="AuthUI.showLogin()">Login</button></div>`;
      return;
    }

    app.innerHTML = `
      <div class="profile-page">
        <div class="profile-header">
          <div class="profile-avatar" style="background:${_colorFromString(user.email)}">${(user.name || user.email).charAt(0).toUpperCase()}</div>
          <div class="profile-info">
            <h1 class="profile-name">${_esc(user.name || 'Anonymous')}</h1>
            <p class="profile-email">${_esc(user.email)}</p>
            <p class="profile-joined">Joined ${Format.timeAgo(user.$createdAt)}</p>
          </div>
          <div class="profile-actions">
            <button class="btn btn-ghost" id="btn-edit-profile">✎ Edit Profile</button>
            <button class="btn btn-danger-ghost" onclick="window.auth.logout()">Logout</button>
          </div>
        </div>

        <div class="profile-tabs">
          <button class="tab-btn active" data-tab="pastes">My Pastes</button>
          <button class="tab-btn" data-tab="activity">Activity</button>
          <button class="tab-btn" data-tab="settings">Settings</button>
        </div>

        <div id="tab-pastes" class="tab-panel">
          <div class="tab-header">
            <h3>My Pastes</h3>
            <a href="#/" class="btn btn-primary btn-sm">+ New Paste</a>
          </div>
          <div id="my-pastes-list"><div class="loading-state"><div class="spinner"></div></div></div>
        </div>

        <div id="tab-activity" class="tab-panel hidden">
          <div id="activity-chart-wrap">
            <h3>Paste Activity (last 90 days)</h3>
            <canvas id="activity-chart" height="100"></canvas>
          </div>
        </div>

        <div id="tab-settings" class="tab-panel hidden">
          <div class="settings-form">
            <div class="form-group">
              <label>Display Name</label>
              <input type="text" id="setting-name" class="input" value="${_esc(user.name || '')}">
            </div>
            <div class="form-group">
              <label>Email</label>
              <input type="email" class="input" value="${_esc(user.email)}" disabled>
            </div>
            <div class="form-group">
              <label>Change Password</label>
              <input type="password" id="setting-oldpwd" class="input" placeholder="Current password">
              <input type="password" id="setting-newpwd" class="input mt-1" placeholder="New password">
            </div>
            <button class="btn btn-primary" id="btn-save-settings">Save Changes</button>
          </div>
        </div>
      </div>`;

    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`)?.classList.remove('hidden');
        if (btn.dataset.tab === 'activity') ProfilePage._renderActivity(user.$id);
      });
    });

    document.getElementById('btn-save-settings')?.addEventListener('click', async () => {
      try {
        const name = document.getElementById('setting-name').value.trim();
        if (name) await window.appwrite.updateProfile(name);
        const oldPwd = document.getElementById('setting-oldpwd').value;
        const newPwd = document.getElementById('setting-newpwd').value;
        if (oldPwd && newPwd) await window.appwrite.updatePassword(oldPwd, newPwd);
        Toast.success('Settings saved!');
        await window.auth.init();
      } catch (e) { Toast.error(e.message); }
    });

    await ProfilePage._loadMyPastes(user.$id);
  }

  static async _loadMyPastes(userId) {
    const el = document.getElementById('my-pastes-list');
    try {
      const result = await window.appwrite.getUserPastes(userId, { limit: 50 });
      if (!result.documents.length) {
        el.innerHTML = '<div class="empty-state"><p>No pastes yet. <a href="#/">Create your first!</a></p></div>';
        return;
      }
      el.innerHTML = `
        <table class="pastes-table">
          <thead><tr><th>Title</th><th>Language</th><th>Views</th><th>Created</th><th>Visibility</th><th>Actions</th></tr></thead>
          <tbody>${result.documents.map(p => `
            <tr>
              <td><a href="#/paste/${p.short_id}" class="paste-link">${_esc(p.title)}</a></td>
              <td><span class="lang-badge-xs">${p.language}</span></td>
              <td>${Format.number(p.views)}</td>
              <td>${Format.timeAgo(p.created_at)}</td>
              <td><span class="vis-badge vis-${p.visibility}">${p.visibility}</span></td>
              <td class="actions-cell">
                <button class="btn-icon-sm" onclick="Clipboard.copy('${window.location.origin}${window.location.pathname}#/paste/${p.short_id}')" title="Copy link">⎘</button>
                <button class="btn-icon-sm" onclick="window.router.navigate('/edit/${p.short_id}')" title="Edit">✎</button>
                <button class="btn-icon-sm btn-danger-icon" onclick="ProfilePage._deletePaste('${p.$id}')" title="Delete">✕</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>`;
    } catch (e) { el.innerHTML = `<p class="error-text">${e.message}</p>`; }
  }

  static async _deletePaste(docId) {
    if (!confirm('Delete this paste?')) return;
    await window.appwrite.deletePaste(docId);
    Toast.success('Deleted');
    const user = window.auth?.getUser();
    if (user) await ProfilePage._loadMyPastes(user.$id);
  }

  static async _renderActivity(userId) {
    try {
      const result = await window.appwrite.getUserPastes(userId, { limit: 100 });
      const docs = result.documents;
      const canvas = document.getElementById('activity-chart');
      if (!canvas || !docs.length) return;

      // Build 90-day grid
      const days = 90;
      const freq = {};
      docs.forEach(d => {
        const day = d.created_at.slice(0, 10);
        freq[day] = (freq[day] || 0) + 1;
      });

      const ctx = canvas.getContext('2d');
      const cellSize = 12, gap = 2, cols = Math.ceil(days / 7);
      canvas.width = cols * (cellSize + gap);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < days; i++) {
        const date = new Date(Date.now() - (days - i - 1) * 86400000);
        const key = date.toISOString().slice(0, 10);
        const count = freq[key] || 0;
        const col = Math.floor(i / 7), row = i % 7;
        ctx.fillStyle = count === 0 ? '#2d2d3f' : count === 1 ? '#4c1d95' : count < 4 ? '#7c3aed' : '#a855f7';
        ctx.fillRect(col * (cellSize + gap), row * (cellSize + gap), cellSize, cellSize);
      }
    } catch {}
  }
}

// ============================================================
class AuthUI {
  static showLogin() {
    Modal.create({
      title: '✦ Sign In',
      size: 'sm',
      content: `
        <div class="auth-form">
          <div class="form-group"><label>Email</label><input type="email" id="auth-email" class="input" placeholder="you@example.com" autofocus></div>
          <div class="form-group"><label>Password</label><input type="password" id="auth-password" class="input" placeholder="••••••••"></div>
          <p class="auth-switch">No account? <a href="#" onclick="Modal.activeModals.at(-1)?.close(); AuthUI.showRegister()">Sign up</a></p>
        </div>`,
      actions: [
        { id: 'login', label: 'Sign In', class: 'btn-primary', handler: async (close) => {
          try {
            await window.auth.login(
              document.getElementById('auth-email').value,
              document.getElementById('auth-password').value
            );
            close();
          } catch (e) { Toast.error(e.message); }
        }},
        { id: 'cancel', label: 'Cancel', class: 'btn-ghost', handler: close => close() }
      ]
    });
  }

  static showRegister() {
    Modal.create({
      title: '✦ Create Account',
      size: 'sm',
      content: `
        <div class="auth-form">
          <div class="form-group"><label>Name</label><input type="text" id="reg-name" class="input" placeholder="Your name" autofocus></div>
          <div class="form-group"><label>Email</label><input type="email" id="reg-email" class="input" placeholder="you@example.com"></div>
          <div class="form-group"><label>Password</label><input type="password" id="reg-password" class="input" placeholder="Min 8 characters"></div>
          <p class="auth-switch">Have an account? <a href="#" onclick="Modal.activeModals.at(-1)?.close(); AuthUI.showLogin()">Sign in</a></p>
        </div>`,
      actions: [
        { id: 'register', label: 'Create Account', class: 'btn-primary', handler: async (close) => {
          const name = document.getElementById('reg-name').value.trim();
          const email = document.getElementById('reg-email').value.trim();
          const password = document.getElementById('reg-password').value;
          if (!name || !email || !password) { Toast.warning('All fields required'); return; }
          if (password.length < 8) { Toast.warning('Password must be 8+ characters'); return; }
          try { await window.auth.register(email, password, name); close(); }
          catch (e) { Toast.error(e.message); }
        }},
        { id: 'cancel', label: 'Cancel', class: 'btn-ghost', handler: close => close() }
      ]
    });
  }
}

// ============================================================
class SetupPage {
  static render() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="setup-page">
        <div class="setup-card">
          <div class="setup-icon">⚙️</div>
          <h1>Appwrite Setup Guide</h1>
          <p>Configure your Appwrite backend to use PasteBin Pro.</p>

          <div class="setup-steps">
            <div class="setup-step">
              <div class="step-num">1</div>
              <div class="step-body">
                <h3>Create Appwrite Project</h3>
                <p>Go to <a href="https://cloud.appwrite.io" target="_blank">cloud.appwrite.io</a> → New Project. Copy your <strong>Project ID</strong>.</p>
              </div>
            </div>
            <div class="setup-step">
              <div class="step-num">2</div>
              <div class="step-body">
                <h3>Update Config</h3>
                <p>In <code>js/appwrite.js</code>, set <code>projectId</code> to your Project ID.</p>
                <pre class="setup-code">const APPWRITE_CONFIG = {
  endpoint: 'https://cloud.appwrite.io/v1',
  projectId: 'YOUR_PROJECT_ID', // ← change this
  databaseId: 'pastebin_db',
  ...
};</pre>
              </div>
            </div>
            <div class="setup-step">
              <div class="step-num">3</div>
              <div class="step-body">
                <h3>Create Database & Collections</h3>
                <p>In Appwrite Console → Databases → Create database with ID <code>pastebin_db</code>.<br>Then create these collections:</p>
                <div class="collections-list">
                  ${SetupPage._collectionSchema()}
                </div>
              </div>
            </div>
            <div class="setup-step">
              <div class="step-num">4</div>
              <div class="step-body">
                <h3>Add Web Platform</h3>
                <p>In Appwrite Console → Settings → Platforms → Add Platform → Web → enter your hostname (e.g. <code>localhost</code> for local dev).</p>
              </div>
            </div>
            <div class="setup-step">
              <div class="step-num">5</div>
              <div class="step-body">
                <h3>Enable Auth</h3>
                <p>Appwrite Console → Auth → Settings → Enable Email/Password sign-in.</p>
              </div>
            </div>
          </div>

          <div class="setup-complete">
            <a href="#/" class="btn btn-primary btn-lg">✦ I'm set up, take me to the app →</a>
          </div>
        </div>
      </div>`;
  }

  static _collectionSchema() {
    const collections = [
      {
        id: 'pastes',
        label: 'pastes',
        attrs: [
          'short_id (String, 8, required, indexed)',
          'title (String, 200, required)',
          'content (String, 500000, required)',
          'language (String, 50, required)',
          'visibility (String, 20, required, indexed)',
          'expiry (DateTime, optional)',
          'password (String, 100, optional)',
          'tags (String[], optional)',
          'author_id (String, 50, optional, indexed)',
          'author_name (String, 100, required)',
          'views (Integer, default:0)',
          'likes (Integer, default:0)',
          'fork_count (Integer, default:0)',
          'parent_id (String, 50, optional)',
          'encrypted (Boolean, default:false)',
          'burn_after_read (Boolean, default:false)',
          'allow_comments (Boolean, default:true)',
          'size_bytes (Integer, default:0)',
          'line_count (Integer, default:0)',
          'created_at (DateTime, required, indexed)',
          'updated_at (DateTime, required)',
        ]
      },
      {
        id: 'paste_comments',
        label: 'paste_comments',
        attrs: ['paste_id (String, 50, required, indexed)', 'text (String, 5000, required)', 'author_id (String, 50, optional)', 'author_name (String, 100)', 'created_at (DateTime, required)']
      },
      {
        id: 'paste_reports',
        label: 'paste_reports',
        attrs: ['paste_id (String, 50, required)', 'reason (String, 50, required)', 'reporter_email (String, 100)', 'created_at (DateTime)']
      },
    ];

    return collections.map(c => `
      <div class="collection-block">
        <div class="collection-name">📁 ${c.label}</div>
        <ul class="attr-list">${c.attrs.map(a => `<li>${a}</li>`).join('')}</ul>
      </div>`).join('');
  }
}

// ============================================================
// GLOBAL HELPERS
// ============================================================
function _esc(str) {
  if (!str) return '';
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function _colorFromString(str) {
  if (!str) return '#888';
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  const colors = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#1abc9c','#3498db','#9b59b6','#e91e63'];
  return colors[Math.abs(hash) % colors.length];
}

window.HomePage = HomePage;
window.ExplorePage = ExplorePage;
window.PasteCard = PasteCard;
window.ProfilePage = ProfilePage;
window.AuthUI = AuthUI;
window.SetupPage = SetupPage;

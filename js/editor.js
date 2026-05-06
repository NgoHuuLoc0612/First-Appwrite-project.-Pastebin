// ============================================================
// PASTE EDITOR MODULE
// Full-featured paste creation and editing
// ============================================================

const LANGUAGES = [
  { id: 'plaintext', label: 'Plain Text', cm: 'text/plain', prism: 'none' },
  { id: 'javascript', label: 'JavaScript', cm: 'javascript', prism: 'javascript' },
  { id: 'typescript', label: 'TypeScript', cm: 'text/typescript', prism: 'typescript' },
  { id: 'python', label: 'Python', cm: 'python', prism: 'python' },
  { id: 'java', label: 'Java', cm: 'text/x-java', prism: 'java' },
  { id: 'cpp', label: 'C++', cm: 'text/x-c++src', prism: 'cpp' },
  { id: 'c', label: 'C', cm: 'text/x-csrc', prism: 'c' },
  { id: 'csharp', label: 'C#', cm: 'text/x-csharp', prism: 'csharp' },
  { id: 'php', label: 'PHP', cm: 'application/x-httpd-php', prism: 'php' },
  { id: 'ruby', label: 'Ruby', cm: 'text/x-ruby', prism: 'ruby' },
  { id: 'go', label: 'Go', cm: 'text/x-go', prism: 'go' },
  { id: 'rust', label: 'Rust', cm: 'text/x-rustsrc', prism: 'rust' },
  { id: 'swift', label: 'Swift', cm: 'text/x-swift', prism: 'swift' },
  { id: 'kotlin', label: 'Kotlin', cm: 'text/x-kotlin', prism: 'kotlin' },
  { id: 'html', label: 'HTML', cm: 'htmlmixed', prism: 'html' },
  { id: 'css', label: 'CSS', cm: 'css', prism: 'css' },
  { id: 'scss', label: 'SCSS', cm: 'text/x-scss', prism: 'scss' },
  { id: 'sql', label: 'SQL', cm: 'text/x-sql', prism: 'sql' },
  { id: 'bash', label: 'Bash', cm: 'shell', prism: 'bash' },
  { id: 'json', label: 'JSON', cm: 'application/json', prism: 'json' },
  { id: 'yaml', label: 'YAML', cm: 'text/x-yaml', prism: 'yaml' },
  { id: 'xml', label: 'XML', cm: 'application/xml', prism: 'xml' },
  { id: 'markdown', label: 'Markdown', cm: 'text/x-markdown', prism: 'markdown' },
  { id: 'dockerfile', label: 'Dockerfile', cm: 'text/x-dockerfile', prism: 'docker' },
  { id: 'graphql', label: 'GraphQL', cm: 'graphql', prism: 'graphql' },
  { id: 'lua', label: 'Lua', cm: 'text/x-lua', prism: 'lua' },
  { id: 'r', label: 'R', cm: 'text/x-rsrc', prism: 'r' },
  { id: 'scala', label: 'Scala', cm: 'text/x-scala', prism: 'scala' },
  { id: 'perl', label: 'Perl', cm: 'text/x-perl', prism: 'perl' },
  { id: 'haskell', label: 'Haskell', cm: 'text/x-haskell', prism: 'haskell' },
  { id: 'elixir', label: 'Elixir', cm: 'text/x-elixir', prism: 'elixir' },
  { id: 'clojure', label: 'Clojure', cm: 'text/x-clojure', prism: 'clojure' },
  { id: 'dart', label: 'Dart', cm: 'application/dart', prism: 'dart' },
  { id: 'nginx', label: 'Nginx', cm: 'text/x-nginx-conf', prism: 'nginx' },
  { id: 'diff', label: 'Diff', cm: 'text/x-diff', prism: 'diff' },
  { id: 'ini', label: 'INI/Config', cm: 'text/x-ini', prism: 'ini' },
];

const EXPIRY_OPTIONS = [
  { value: '', label: 'Never Expire' },
  { value: '10m', label: '10 Minutes' },
  { value: '1h', label: '1 Hour' },
  { value: '6h', label: '6 Hours' },
  { value: '1d', label: '1 Day' },
  { value: '7d', label: '7 Days' },
  { value: '30d', label: '30 Days' },
  { value: '1y', label: '1 Year' },
];

function computeExpiry(val) {
  if (!val) return null;
  const units = { m: 60000, h: 3600000, d: 86400000, y: 31536000000 };
  const match = val.match(/^(\d+)([mhdy])$/);
  if (!match) return null;
  return new Date(Date.now() + parseInt(match[1]) * units[match[2]]).toISOString();
}

class PasteEditor {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = options;
    this.editor = null;
    this.currentLanguage = 'plaintext';
    this.charCount = 0;
    this.lineCount = 0;
    this.autoSaveTimer = null;
    this.draft = null;
    this._render();
    this._initEditor();
    this._bindEvents();
    this._loadDraft();
  }

  _render() {
    this.container.innerHTML = `
      <div class="editor-wrap">
        <div class="editor-toolbar">
          <div class="editor-toolbar-left">
            <div class="input-group">
              <input type="text" id="paste-title" class="input input-title" placeholder="Untitled paste..." maxlength="200" autocomplete="off">
            </div>
            <div class="select-wrap lang-select-wrap">
              <select id="paste-language" class="select select-sm">
                <optgroup label="Common">
                  ${LANGUAGES.slice(0,5).map(l => `<option value="${l.id}">${l.label}</option>`).join('')}
                </optgroup>
                <optgroup label="Web">
                  ${LANGUAGES.slice(14,18).map(l => `<option value="${l.id}">${l.label}</option>`).join('')}
                </optgroup>
                <optgroup label="Systems">
                  ${LANGUAGES.slice(4,10).map(l => `<option value="${l.id}">${l.label}</option>`).join('')}
                </optgroup>
                <optgroup label="Data & Config">
                  ${LANGUAGES.slice(18,25).map(l => `<option value="${l.id}">${l.label}</option>`).join('')}
                </optgroup>
                <optgroup label="Other">
                  ${LANGUAGES.slice(25).map(l => `<option value="${l.id}">${l.label}</option>`).join('')}
                </optgroup>
              </select>
            </div>
          </div>
          <div class="editor-toolbar-right">
            <button class="btn-icon" id="btn-theme-toggle" title="Toggle theme">◑</button>
            <button class="btn-icon" id="btn-fullscreen" title="Fullscreen">⛶</button>
            <button class="btn-icon" id="btn-format" title="Format code">⌥</button>
            <button class="btn-icon" id="btn-clear-editor" title="Clear">⌦</button>
          </div>
        </div>

        <div class="editor-container" id="cm-editor-container">
          <div id="cm-editor"></div>
        </div>

        <div class="editor-statusbar">
          <span id="editor-chars">0 chars</span>
          <span id="editor-lines">1 line</span>
          <span id="editor-size">0 B</span>
          <span id="editor-cursor">Ln 1, Col 1</span>
          <span id="autosave-status" class="autosave-status"></span>
        </div>

        <div class="editor-options-panel">
          <div class="options-grid">
            <div class="option-group">
              <label class="option-label">Visibility</label>
              <div class="radio-group">
                <label class="radio-label"><input type="radio" name="visibility" value="public" checked> <span>🌍 Public</span></label>
                <label class="radio-label"><input type="radio" name="visibility" value="unlisted"> <span>🔗 Unlisted</span></label>
                <label class="radio-label"><input type="radio" name="visibility" value="private"> <span>🔒 Private</span></label>
              </div>
            </div>
            <div class="option-group">
              <label class="option-label">Expiration</label>
              <select id="paste-expiry" class="select select-sm">
                ${EXPIRY_OPTIONS.map(o => `<option value="${o.value}">${o.label}</option>`).join('')}
              </select>
            </div>
            <div class="option-group">
              <label class="option-label">Tags <small>(comma-separated)</small></label>
              <div class="tags-input-wrap">
                <div class="tags-display" id="tags-display"></div>
                <input type="text" id="paste-tags-input" class="input input-sm" placeholder="Add tag + Enter">
              </div>
            </div>
            <div class="option-group">
              <label class="option-label">Password Protection</label>
              <input type="password" id="paste-password" class="input input-sm" placeholder="Leave blank for no password">
            </div>
          </div>

          <div class="options-toggles">
            <label class="toggle-label">
              <input type="checkbox" id="opt-encrypt" class="toggle-check">
              <span class="toggle-ui"></span>
              <span>🔐 Client-side Encryption</span>
            </label>
            <label class="toggle-label">
              <input type="checkbox" id="opt-burn" class="toggle-check">
              <span class="toggle-ui"></span>
              <span>🔥 Burn After Read</span>
            </label>
            <label class="toggle-label">
              <input type="checkbox" id="opt-comments" class="toggle-check" checked>
              <span class="toggle-ui"></span>
              <span>💬 Allow Comments</span>
            </label>
            <label class="toggle-label">
              <input type="checkbox" id="opt-line-numbers" class="toggle-check" checked>
              <span class="toggle-ui"></span>
              <span>🔢 Line Numbers</span>
            </label>
          </div>

          <div class="editor-actions">
            <button class="btn btn-secondary" id="btn-preview-paste">👁 Preview</button>
            <button class="btn btn-ghost" id="btn-clear-draft">Clear Draft</button>
            <button class="btn btn-primary btn-submit" id="btn-submit-paste">
              <span class="btn-text">✦ Create Paste</span>
              <span class="btn-loader hidden">⟳</span>
            </button>
          </div>
        </div>
      </div>`;
  }

  _initEditor() {
    this.editor = CodeMirror(document.getElementById('cm-editor'), {
      mode: 'text/plain',
      theme: 'dracula',
      lineNumbers: true,
      lineWrapping: true,
      autoCloseBrackets: true,
      matchBrackets: true,
      autoCloseTags: true,
      foldGutter: true,
      gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
      extraKeys: {
        'Ctrl-/': 'toggleComment',
        'Cmd-/': 'toggleComment',
        'Alt-F': cm => this._formatCode(cm),
        'Ctrl-Enter': () => this._submit(),
        'Ctrl-S': () => this._saveDraft(),
      },
      indentUnit: 2,
      tabSize: 2,
      smartIndent: true,
      electricChars: true,
      styleActiveLine: true,
      highlightSelectionMatches: { showToken: /\w/, annotateScrollbar: true },
    });

    this.editor.on('change', () => this._onEditorChange());
    this.editor.on('cursorActivity', () => this._updateCursorInfo());
  }

  _bindEvents() {
    document.getElementById('paste-language').addEventListener('change', e => {
      this.setLanguage(e.target.value);
    });

    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      const theme = this.editor.getOption('theme') === 'dracula' ? 'material-darker' : 'dracula';
      this.editor.setOption('theme', theme);
    });

    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      this.container.classList.toggle('editor-fullscreen');
      this.editor.refresh();
    });

    document.getElementById('btn-format').addEventListener('click', () => this._formatCode());

    document.getElementById('btn-clear-editor').addEventListener('click', () => {
      if (this.editor.getValue() && confirm('Clear all content?')) {
        this.editor.setValue('');
      }
    });

    document.getElementById('btn-submit-paste').addEventListener('click', () => this._submit());
    document.getElementById('btn-preview-paste').addEventListener('click', () => this._preview());
    document.getElementById('btn-clear-draft').addEventListener('click', () => this._clearDraft());

    document.getElementById('opt-line-numbers').addEventListener('change', e => {
      this.editor.setOption('lineNumbers', e.target.checked);
    });

    // Tags input
    const tagsInput = document.getElementById('paste-tags-input');
    tagsInput.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        this._addTag(tagsInput.value.trim().replace(',', ''));
        tagsInput.value = '';
      }
    });

    document.getElementById('opt-encrypt').addEventListener('change', e => {
      const pwdEl = document.getElementById('paste-password');
      if (e.target.checked) {
        pwdEl.placeholder = 'Encryption password (required)';
        pwdEl.required = true;
      } else {
        pwdEl.placeholder = 'Leave blank for no password';
        pwdEl.required = false;
      }
    });
  }

  _tags = [];
  _addTag(tag) {
    if (!tag || this._tags.includes(tag) || this._tags.length >= 10) return;
    this._tags.push(tag);
    this._renderTags();
  }
  _removeTag(tag) {
    this._tags = this._tags.filter(t => t !== tag);
    this._renderTags();
  }
  _renderTags() {
    const el = document.getElementById('tags-display');
    el.innerHTML = this._tags.map(t =>
      `<span class="tag-chip">${t}<button onclick="editor._removeTag('${t}')">✕</button></span>`
    ).join('');
  }

  setLanguage(langId) {
    this.currentLanguage = langId;
    const lang = LANGUAGES.find(l => l.id === langId);
    if (!lang) return;
    this.editor.setOption('mode', lang.cm);
  }

  _onEditorChange() {
    const val = this.editor.getValue();
    this.charCount = val.length;
    this.lineCount = val.split('\n').length;
    document.getElementById('editor-chars').textContent = `${this.charCount.toLocaleString()} chars`;
    document.getElementById('editor-lines').textContent = `${this.lineCount.toLocaleString()} lines`;
    document.getElementById('editor-size').textContent = Format.bytes(new TextEncoder().encode(val).length);

    clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => this._saveDraft(), 2000);
  }

  _updateCursorInfo() {
    const cursor = this.editor.getCursor();
    document.getElementById('editor-cursor').textContent = `Ln ${cursor.line + 1}, Col ${cursor.ch + 1}`;
  }

  _saveDraft() {
    const data = this._collectData();
    if (!data.content) return;
    localStorage.setItem('pastebin_draft', JSON.stringify(data));
    const el = document.getElementById('autosave-status');
    el.textContent = `Draft saved ${new Date().toLocaleTimeString()}`;
    setTimeout(() => { el.textContent = ''; }, 3000);
  }

  _loadDraft() {
    try {
      const raw = localStorage.getItem('pastebin_draft');
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft.content) return;
      if (!confirm('Resume from saved draft?')) { this._clearDraft(); return; }
      this.editor.setValue(draft.content || '');
      if (draft.title) document.getElementById('paste-title').value = draft.title;
      if (draft.language) {
        document.getElementById('paste-language').value = draft.language;
        this.setLanguage(draft.language);
      }
      if (draft.tags) { this._tags = draft.tags; this._renderTags(); }
    } catch {}
  }

  _clearDraft() {
    localStorage.removeItem('pastebin_draft');
    document.getElementById('autosave-status').textContent = 'Draft cleared';
    setTimeout(() => { document.getElementById('autosave-status').textContent = ''; }, 2000);
  }

  _formatCode() {
    const val = this.editor.getValue();
    try {
      if (['json'].includes(this.currentLanguage)) {
        this.editor.setValue(JSON.stringify(JSON.parse(val), null, 2));
      } else if (typeof js_beautify !== 'undefined') {
        if (['javascript','typescript'].includes(this.currentLanguage)) {
          this.editor.setValue(js_beautify(val, { indent_size: 2 }));
        } else if (['html'].includes(this.currentLanguage)) {
          this.editor.setValue(html_beautify(val, { indent_size: 2 }));
        } else if (['css','scss'].includes(this.currentLanguage)) {
          this.editor.setValue(css_beautify(val, { indent_size: 2 }));
        }
      }
      Toast.success('Code formatted!');
    } catch (e) {
      Toast.error(`Format failed: ${e.message}`);
    }
  }

  _preview() {
    const data = this._collectData();
    if (!data.content) { Toast.warning('Nothing to preview'); return; }
    const lang = LANGUAGES.find(l => l.id === data.language);
    const highlighted = Prism.highlight(
      data.content,
      Prism.languages[lang?.prism] || Prism.languages.plain,
      lang?.prism || 'plaintext'
    );
    Modal.create({
      title: `Preview: ${data.title || 'Untitled'}`,
      size: 'xl',
      content: `
        <div class="preview-header">
          <span class="lang-badge">${lang?.label || 'Plain Text'}</span>
          <span>${data.content.split('\n').length} lines</span>
        </div>
        <pre class="preview-code language-${data.language}"><code class="language-${data.language}">${highlighted}</code></pre>`,
    });
  }

  _collectData() {
    return {
      title: document.getElementById('paste-title').value.trim(),
      content: this.editor.getValue(),
      language: document.getElementById('paste-language').value,
      visibility: document.querySelector('input[name="visibility"]:checked')?.value || 'public',
      expiry: computeExpiry(document.getElementById('paste-expiry').value),
      password: document.getElementById('paste-password').value || null,
      tags: [...this._tags],
      encrypted: document.getElementById('opt-encrypt').checked,
      burnAfterRead: document.getElementById('opt-burn').checked,
      allowComments: document.getElementById('opt-comments').checked,
    };
  }

  async _submit() {
    const data = this._collectData();
    if (!data.content.trim()) { Toast.warning('Paste content cannot be empty'); return; }
    if (data.encrypted && !data.password) { Toast.warning('Encryption requires a password'); return; }

    const btn = document.getElementById('btn-submit-paste');
    btn.querySelector('.btn-text').classList.add('hidden');
    btn.querySelector('.btn-loader').classList.remove('hidden');
    btn.disabled = true;

    try {
      const user = window.auth?.getUser();
      let content = data.content;

      if (data.encrypted && data.password) {
        content = await CryptoUtil.encrypt(data.content, data.password);
        Toast.info('Content encrypted client-side');
      }

      const doc = await window.appwrite.createPaste({
        ...data,
        content,
        authorId: user?.$id || null,
        authorName: user?.name || 'Anonymous',
      });

      this._clearDraft();
      localStorage.removeItem('pastebin_draft');
      Toast.success('Paste created!');

      // Show success + URL
      const url = `${window.location.origin}${window.location.pathname}#/paste/${doc.short_id}`;
      Modal.create({
        title: '✦ Paste Created!',
        size: 'sm',
        content: `
          <div class="success-modal">
            <div class="success-url-wrap">
              <input type="text" class="input" id="paste-url-copy" value="${url}" readonly>
              <button class="btn btn-primary" onclick="Clipboard.copy('${url}')">Copy URL</button>
            </div>
            <div class="success-actions">
              <button class="btn btn-ghost" onclick="window.router.navigate('/paste/${doc.short_id}')">View Paste →</button>
              <button class="btn btn-ghost" onclick="window.location.reload()">New Paste</button>
            </div>
          </div>`,
      });

    } catch (err) {
      console.error(err);
      Toast.error(`Failed: ${err.message}`);
    } finally {
      btn.querySelector('.btn-text').classList.remove('hidden');
      btn.querySelector('.btn-loader').classList.add('hidden');
      btn.disabled = false;
    }
  }

  getValue() { return this.editor.getValue(); }
  setValue(v) { this.editor.setValue(v); }
  focus() { this.editor.focus(); }
}

// ============================================================
// PASTE VIEWER MODULE
// ============================================================
class PasteViewer {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.paste = null;
    this.commentsUnsubscribe = null;
  }

  async load(shortId) {
    this.container.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading paste…</p></div>';

    try {
      this.paste = await window.appwrite.getPaste(shortId);

      // Check expiry
      if (this.paste.expiry && new Date(this.paste.expiry) < new Date()) {
        this.container.innerHTML = '<div class="error-state"><h2>⏰ Paste Expired</h2><p>This paste has expired and is no longer available.</p></div>';
        return;
      }

      // Password protection
      if (this.paste.password) {
        this._showPasswordPrompt();
        return;
      }

      // Burn after read
      if (this.paste.burn_after_read) {
        if (!confirm('⚠️ This is a burn-after-read paste. It will be deleted once you view it. Continue?')) {
          window.location.hash = '/';
          return;
        }
      }

      await this._render();
      await window.appwrite.incrementViews(this.paste.$id);

      if (this.paste.burn_after_read) {
        await window.appwrite.deletePaste(this.paste.$id);
        Toast.warning('This paste has been burned and can no longer be accessed');
      }

    } catch (err) {
      this.container.innerHTML = `<div class="error-state"><h2>404</h2><p>Paste not found or unavailable.</p><a href="#/" class="btn btn-ghost">← Back Home</a></div>`;
    }
  }

  _showPasswordPrompt() {
    this.container.innerHTML = `
      <div class="password-gate">
        <div class="gate-icon">🔒</div>
        <h2>Password Protected</h2>
        <p>This paste requires a password to view.</p>
        <div class="gate-form">
          <input type="password" id="gate-password" class="input" placeholder="Enter password" autofocus>
          <button class="btn btn-primary" id="gate-submit">Unlock</button>
        </div>
      </div>`;

    const submit = async () => {
      const pwd = document.getElementById('gate-password').value;
      if (pwd === this.paste.password) {
        await this._render();
      } else {
        Toast.error('Incorrect password');
      }
    };
    document.getElementById('gate-submit').addEventListener('click', submit);
    document.getElementById('gate-password').addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  }

  async _render() {
    const p = this.paste;
    const lang = LANGUAGES.find(l => l.id === p.language) || LANGUAGES[0];
    let content = p.content;

    if (p.encrypted) {
      const decPwd = await this._promptDecryptPassword();
      if (!decPwd) return;
      try {
        content = await CryptoUtil.decrypt(p.content, decPwd);
        Toast.success('Decrypted successfully');
      } catch {
        Toast.error('Decryption failed — wrong password?');
        return;
      }
    }

    const highlighted = Prism.highlight(
      content,
      Prism.languages[lang.prism] || Prism.languages.plain,
      lang.prism || 'plaintext'
    );

    const expiryEl = p.expiry
      ? `<span class="meta-badge meta-expiry">⏱ ${Format.expiryLabel(p.expiry)}</span>`
      : '';
    const burnEl = p.burn_after_read ? `<span class="meta-badge meta-burn">🔥 Burned</span>` : '';
    const encEl = p.encrypted ? `<span class="meta-badge meta-enc">🔐 Encrypted</span>` : '';

    const user = window.auth?.getUser();
    const isOwner = user && user.$id === p.author_id;

    this.container.innerHTML = `
      <div class="paste-view">
        <div class="paste-header">
          <div class="paste-header-main">
            <h1 class="paste-title">${this._escape(p.title)}</h1>
            <div class="paste-meta">
              <span class="meta-author">
                <span class="avatar-mini" style="background:${this._colorFromString(p.author_name)}">${p.author_name.charAt(0).toUpperCase()}</span>
                ${this._escape(p.author_name)}
              </span>
              <span class="meta-sep">·</span>
              <span class="meta-time" title="${new Date(p.created_at).toLocaleString()}">${Format.timeAgo(p.created_at)}</span>
              <span class="meta-sep">·</span>
              <span class="meta-views">👁 ${Format.number(p.views + 1)}</span>
              <span class="meta-sep">·</span>
              <span class="meta-lang lang-badge">${lang.label}</span>
              ${expiryEl}${burnEl}${encEl}
            </div>
            ${p.tags?.length ? `<div class="paste-tags">${p.tags.map(t => `<span class="tag-chip-sm">#${t}</span>`).join('')}</div>` : ''}
          </div>
          <div class="paste-actions">
            ${p.parent_id ? `<span class="forked-badge">🍴 Forked</span>` : ''}
            <button class="btn btn-ghost btn-sm" id="btn-raw">Raw</button>
            <button class="btn btn-ghost btn-sm" id="btn-download">↓ Download</button>
            <button class="btn btn-ghost btn-sm" id="btn-copy-paste">⎘ Copy</button>
            <button class="btn btn-ghost btn-sm" id="btn-fork">🍴 Fork</button>
            <button class="btn btn-ghost btn-sm" id="btn-share">⇧ Share</button>
            <button class="btn btn-ghost btn-sm" id="btn-like">♡ ${Format.number(p.likes)}</button>
            ${isOwner ? `
              <button class="btn btn-ghost btn-sm" id="btn-edit-paste">✎ Edit</button>
              <button class="btn btn-danger btn-sm" id="btn-delete-paste">✕ Delete</button>
            ` : `<button class="btn btn-ghost btn-sm" id="btn-report">⚑ Report</button>`}
          </div>
        </div>

        <div class="paste-stats-bar">
          <span>📏 ${Format.bytes(p.size_bytes)}</span>
          <span>📄 ${p.line_count.toLocaleString()} lines</span>
          <span>🍴 ${p.fork_count} forks</span>
          <span>🕒 Updated ${Format.timeAgo(p.updated_at)}</span>
        </div>

        <div class="code-container">
          <div class="code-toolbar">
            <span class="code-lang-label">${lang.label}</span>
            <div class="code-toolbar-right">
              <button class="btn-icon btn-sm" id="btn-wrap-toggle" title="Toggle word wrap">↩</button>
              <button class="btn-icon btn-sm" id="btn-minimap" title="Show minimap">▤</button>
            </div>
          </div>
          <div class="code-scroller" id="code-scroller">
            <table class="code-table">
              <tbody id="code-lines-body"></tbody>
            </table>
          </div>
        </div>

        ${p.allow_comments ? `
          <div class="comments-section" id="comments-section">
            <h3 class="section-title">💬 Comments</h3>
            <div id="comments-list" class="comments-list">
              <div class="loading-mini">Loading…</div>
            </div>
            <div class="comment-form">
              <div class="avatar-mini" id="comment-avatar" style="background:#888">?</div>
              <textarea id="comment-text" class="input comment-input" placeholder="Add a comment…" rows="2"></textarea>
              <button class="btn btn-primary btn-sm" id="btn-post-comment">Post</button>
            </div>
          </div>
        ` : ''}

        <div class="diff-section hidden" id="diff-section">
          <h3 class="section-title">📊 Code Analysis</h3>
          <div id="code-analysis-content"></div>
        </div>
      </div>`;

    // Render line-by-line with numbers
    this._renderCodeLines(content, highlighted);

    // Bind actions
    document.getElementById('btn-raw')?.addEventListener('click', () => {
      const win = window.open();
      win.document.write(`<pre style="white-space:pre-wrap;font-family:monospace;padding:1rem">${this._escape(content)}</pre>`);
    });

    document.getElementById('btn-download')?.addEventListener('click', () => {
      const extMap = { javascript: 'js', typescript: 'ts', python: 'py', ruby: 'rb', css: 'css', html: 'html', json: 'json', bash: 'sh', go: 'go', rust: 'rs' };
      const ext = extMap[p.language] || 'txt';
      const blob = new Blob([content], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${p.title || 'paste'}.${ext}`;
      a.click();
    });

    document.getElementById('btn-copy-paste')?.addEventListener('click', () => Clipboard.copy(content));

    document.getElementById('btn-fork')?.addEventListener('click', async () => {
      const user = window.auth?.getUser();
      if (!user) { Toast.warning('Login to fork pastes'); return; }
      try {
        const forked = await window.appwrite.forkPaste(p.$id, user.$id, user.name);
        Toast.success('Forked!');
        window.router.navigate(`/paste/${forked.short_id}`);
      } catch (e) { Toast.error(e.message); }
    });

    document.getElementById('btn-share')?.addEventListener('click', () => {
      const url = `${window.location.origin}${window.location.pathname}#/paste/${p.short_id}`;
      this._showShareModal(url, p.title);
    });

    document.getElementById('btn-like')?.addEventListener('click', async () => {
      try {
        const updated = await window.appwrite.likePaste(p.$id);
        document.getElementById('btn-like').textContent = `♥ ${Format.number(updated.likes)}`;
        Toast.success('Liked!');
      } catch {}
    });

    document.getElementById('btn-edit-paste')?.addEventListener('click', () => {
      window.router.navigate(`/edit/${p.short_id}`);
    });

    document.getElementById('btn-delete-paste')?.addEventListener('click', async () => {
      if (!confirm('Delete this paste permanently?')) return;
      await window.appwrite.deletePaste(p.$id);
      Toast.success('Paste deleted');
      window.router.navigate('/');
    });

    document.getElementById('btn-report')?.addEventListener('click', () => this._showReportModal());

    document.getElementById('btn-wrap-toggle')?.addEventListener('click', () => {
      document.getElementById('code-scroller')?.classList.toggle('code-wrap');
    });

    document.getElementById('btn-minimap')?.addEventListener('click', () => this._showMinimap(content));

    // Comments
    if (p.allow_comments) {
      await this._loadComments();
      this._bindCommentForm();

      const user = window.auth?.getUser();
      const avatarEl = document.getElementById('comment-avatar');
      if (user && avatarEl) {
        avatarEl.textContent = (user.name || user.email).charAt(0).toUpperCase();
        avatarEl.style.background = this._colorFromString(user.email);
      }

      this.commentsUnsubscribe = window.appwrite.subscribeToComments(p.$id, () => this._loadComments());
    }

    // Code analysis
    this._renderCodeAnalysis(content, p.language);
    document.getElementById('diff-section')?.classList.remove('hidden');
  }

  _renderCodeLines(raw, highlighted) {
    const tbody = document.getElementById('code-lines-body');
    if (!tbody) return;
    const lines = highlighted.split('\n');
    tbody.innerHTML = lines.map((line, i) =>
      `<tr class="code-line" id="L${i+1}">
        <td class="line-num" onclick="window.location.hash=window.location.hash.split('#')[0]+'#L${i+1}'">${i+1}</td>
        <td class="line-code"><code>${line || ' '}</code></td>
      </tr>`
    ).join('');

    // Highlight linked line
    const hash = window.location.hash.split('#L')[1];
    if (hash) {
      const lineEl = document.getElementById(`L${hash}`);
      lineEl?.classList.add('line-highlighted');
      lineEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  _renderCodeAnalysis(content, language) {
    const lines = content.split('\n');
    const nonEmpty = lines.filter(l => l.trim()).length;
    const comments = lines.filter(l => l.trim().startsWith('//') || l.trim().startsWith('#') || l.trim().startsWith('*')).length;
    const longest = lines.reduce((a, l) => Math.max(a, l.length), 0);
    const avgLen = Math.round(lines.reduce((a, l) => a + l.length, 0) / lines.length);

    // Word frequency
    const words = content.match(/\b\w{3,}\b/g) || [];
    const freq = {};
    words.forEach(w => { const k = w.toLowerCase(); freq[k] = (freq[k] || 0) + 1; });
    const topWords = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 10);

    const el = document.getElementById('code-analysis-content');
    if (!el) return;
    el.innerHTML = `
      <div class="analysis-grid">
        <div class="analysis-card">
          <h4>Line Statistics</h4>
          <div class="stat-row"><span>Total lines</span><strong>${lines.length}</strong></div>
          <div class="stat-row"><span>Non-empty</span><strong>${nonEmpty}</strong></div>
          <div class="stat-row"><span>Comment lines</span><strong>${comments}</strong></div>
          <div class="stat-row"><span>Longest line</span><strong>${longest} chars</strong></div>
          <div class="stat-row"><span>Avg line length</span><strong>${avgLen} chars</strong></div>
        </div>
        <div class="analysis-card">
          <h4>Top Identifiers</h4>
          <div class="word-freq-bars">
            ${topWords.map(([w, c]) =>
              `<div class="freq-row"><span class="freq-word">${w}</span><div class="freq-bar-wrap"><div class="freq-bar" style="width:${Math.round((c/topWords[0][1])*100)}%"></div></div><span class="freq-count">${c}</span></div>`
            ).join('')}
          </div>
        </div>
        <div class="analysis-card">
          <h4>Composition</h4>
          <div class="donut-wrap">
            <svg class="donut-chart" viewBox="0 0 120 120">
              ${this._donutSegments([
                { label: 'Code', value: nonEmpty - comments, color: 'var(--accent)' },
                { label: 'Comments', value: comments, color: 'var(--accent2)' },
                { label: 'Blank', value: lines.length - nonEmpty, color: 'var(--surface2)' },
              ])}
              <text x="60" y="65" text-anchor="middle" fill="var(--text)" font-size="12">${lines.length}</text>
              <text x="60" y="78" text-anchor="middle" fill="var(--text-muted)" font-size="8">lines</text>
            </svg>
            <div class="donut-legend">
              <span><i style="background:var(--accent)"></i> Code</span>
              <span><i style="background:var(--accent2)"></i> Comments</span>
              <span><i style="background:var(--surface2)"></i> Blank</span>
            </div>
          </div>
        </div>
      </div>`;
  }

  _donutSegments(data) {
    const total = data.reduce((a, d) => a + d.value, 0);
    if (!total) return '';
    const r = 45; const cx = 60; const cy = 60;
    let offset = 0;
    const circumference = 2 * Math.PI * r;
    return data.map(d => {
      const frac = d.value / total;
      const dash = frac * circumference;
      const dashOffset = circumference - offset * circumference;
      offset += frac;
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.color}" stroke-width="18" stroke-dasharray="${dash} ${circumference - dash}" stroke-dashoffset="${dashOffset}" transform="rotate(-90 ${cx} ${cy})"/>`;
    }).join('');
  }

  async _loadComments() {
    const el = document.getElementById('comments-list');
    if (!el) return;
    try {
      const result = await window.appwrite.getComments(this.paste.$id);
      if (result.documents.length === 0) {
        el.innerHTML = '<p class="no-comments">No comments yet. Be the first!</p>';
        return;
      }
      el.innerHTML = result.documents.map(c => `
        <div class="comment">
          <div class="comment-avatar" style="background:${this._colorFromString(c.author_name)}">${c.author_name.charAt(0).toUpperCase()}</div>
          <div class="comment-body">
            <div class="comment-meta"><strong>${this._escape(c.author_name)}</strong> <span>${Format.timeAgo(c.created_at)}</span></div>
            <p class="comment-text">${this._escape(c.text)}</p>
          </div>
        </div>`).join('');
    } catch {}
  }

  _bindCommentForm() {
    document.getElementById('btn-post-comment')?.addEventListener('click', async () => {
      const text = document.getElementById('comment-text')?.value?.trim();
      if (!text) { Toast.warning('Comment cannot be empty'); return; }
      const user = window.auth?.getUser();
      try {
        await window.appwrite.addComment(this.paste.$id, text, user?.$id, user?.name || 'Anonymous');
        document.getElementById('comment-text').value = '';
        await this._loadComments();
        Toast.success('Comment posted!');
      } catch (e) { Toast.error(e.message); }
    });
  }

  _showShareModal(url, title) {
    const encoded = encodeURIComponent(url);
    const text = encodeURIComponent(title || 'Check out this paste');
    Modal.create({
      title: '⇧ Share Paste',
      size: 'sm',
      content: `
        <div class="share-modal">
          <div class="share-url">
            <input class="input" value="${url}" readonly id="share-url-input">
            <button class="btn btn-primary" onclick="Clipboard.copy('${url}')">Copy</button>
          </div>
          <div class="share-platforms">
            <a href="https://twitter.com/intent/tweet?url=${encoded}&text=${text}" target="_blank" class="share-btn share-twitter">𝕏 Twitter</a>
            <a href="https://www.reddit.com/submit?url=${encoded}&title=${text}" target="_blank" class="share-btn share-reddit">Reddit</a>
            <a href="https://news.ycombinator.com/submitlink?u=${encoded}&t=${text}" target="_blank" class="share-btn share-hn">HN</a>
            <a href="mailto:?subject=${text}&body=${encoded}" class="share-btn share-email">✉ Email</a>
          </div>
          <div class="share-embed">
            <label>Embed Code</label>
            <input class="input input-sm" value='<iframe src="${url}" width="100%" height="400" frameborder="0"></iframe>' readonly>
          </div>
        </div>`
    });
  }

  _showReportModal() {
    Modal.create({
      title: '⚑ Report Paste',
      size: 'sm',
      content: `
        <div class="report-form">
          <select id="report-reason" class="select">
            <option value="spam">Spam or misleading</option>
            <option value="malware">Malware or dangerous code</option>
            <option value="harassment">Harassment or abuse</option>
            <option value="copyright">Copyright violation</option>
            <option value="illegal">Illegal content</option>
            <option value="other">Other</option>
          </select>
          <input type="email" id="report-email" class="input" placeholder="Your email (optional)">
        </div>`,
      actions: [
        { id: 'submit', label: 'Submit Report', class: 'btn-danger', handler: async (close) => {
          const reason = document.getElementById('report-reason').value;
          const email = document.getElementById('report-email').value;
          await window.appwrite.reportPaste(this.paste.$id, reason, email);
          Toast.success('Report submitted');
          close();
        }},
        { id: 'cancel', label: 'Cancel', class: 'btn-ghost', handler: (close) => close() },
      ]
    });
  }

  async _promptDecryptPassword() {
    return new Promise(resolve => {
      Modal.create({
        title: '🔐 Decrypt Paste',
        size: 'sm',
        content: `<div><p>This paste is encrypted. Enter the decryption password:</p><input type="password" id="decrypt-pwd" class="input" placeholder="Decryption password" autofocus></div>`,
        onClose: () => resolve(null),
        actions: [
          { id: 'decrypt', label: 'Decrypt', class: 'btn-primary', handler: (close) => {
            const pwd = document.getElementById('decrypt-pwd').value;
            close();
            resolve(pwd);
          }},
          { id: 'cancel', label: 'Cancel', class: 'btn-ghost', handler: (close) => { close(); resolve(null); } }
        ]
      });
    });
  }

  _escape(str) {
    if (!str) return '';
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  _colorFromString(str) {
    if (!str) return '#888';
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    const colors = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#1abc9c','#3498db','#9b59b6','#e91e63'];
    return colors[Math.abs(hash) % colors.length];
  }

  _showMinimap(content) {
    // Simple text minimap
    const lines = content.split('\n');
    const canvas = document.createElement('canvas');
    canvas.width = 200; canvas.height = Math.min(lines.length * 2, 400);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e1e2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    lines.slice(0, 200).forEach((line, i) => {
      const indent = line.match(/^(\s*)/)[1].length;
      ctx.fillStyle = `hsl(${(indent * 20) % 360}, 60%, 60%)`;
      ctx.fillRect(indent, i * 2, Math.min(line.trim().length, canvas.width - indent), 1);
    });
    Modal.create({
      title: 'Code Minimap',
      size: 'sm',
      content: `<div style="text-align:center"><canvas id="minimap-canvas"></canvas></div>`
    });
    setTimeout(() => {
      const mc = document.getElementById('minimap-canvas');
      if (mc) { mc.width = 200; mc.height = canvas.height; mc.getContext('2d').drawImage(canvas, 0, 0); }
    }, 100);
  }

  destroy() {
    this.commentsUnsubscribe?.();
  }
}

window.PasteEditor = PasteEditor;
window.PasteViewer = PasteViewer;
window.LANGUAGES = LANGUAGES;

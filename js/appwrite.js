// ============================================================
// APPWRITE CONFIGURATION
// Update these values with your Appwrite project details
// ============================================================
const APPWRITE_CONFIG = {
  endpoint: 'https://sgp.cloud.appwrite.io/v1',  // change if using self-hosted Appwrite
  projectId: 'your_project_id_here',  // replace with your Appwrite project ID
  databaseId: 'pastes_db',  // replace with your database ID
  collections: {
    pastes: 'pastes',
    views: 'paste_views',
    comments: 'paste_comments',
    reports: 'paste_reports',
  },
  buckets: {
    files: 'paste_files',
  },
};

// ============================================================
// APPWRITE SDK WRAPPER
// Compatible with Appwrite Web SDK v15+
// ============================================================

// SDK v15 may export differently — normalize it
const _AW = (typeof Appwrite !== 'undefined') ? Appwrite
  : (typeof window.Appwrite !== 'undefined') ? window.Appwrite
  : {};

class AppwriteService {
  constructor() {
    const Client = _AW.Client;
    if (!Client) {
      console.error('Appwrite SDK not loaded. Check CDN script tag.');
      return;
    }

    this.client = new Client();
    this.client.setEndpoint(APPWRITE_CONFIG.endpoint).setProject(APPWRITE_CONFIG.projectId);

    this.account   = new _AW.Account(this.client);
    this.databases = new _AW.Databases(this.client);
    this.storage   = new _AW.Storage(this.client);
    this.functions = new _AW.Functions(this.client);
    // Realtime handled via client.subscribe() in SDK v13+
    this.realtime  = null;

    this.ID         = _AW.ID;
    this.Query      = _AW.Query;
    this.Permission = _AW.Permission;
    this.Role       = _AW.Role;
  }

  // ── AUTH ──────────────────────────────────────────────────
  async register(email, password, name) {
    return this.account.create(this.ID.unique(), email, password, name);
  }

  async login(email, password) {
    return this.account.createEmailSession(email, password);
  }

  async logout() {
    return this.account.deleteSession('current');
  }

  async getCurrentUser() {
    try {
      return await this.account.get();
    } catch {
      return null;
    }
  }

  async updateProfile(name) {
    return this.account.updateName(name);
  }

  async updatePassword(oldPwd, newPwd) {
    return this.account.updatePassword(newPwd, oldPwd);
  }

  // ── PASTES ────────────────────────────────────────────────
  async createPaste(data) {
    const docId = this.ID.unique();
    const shortId = this._generateShortId();
    const doc = {
      short_id: shortId,
      title: data.title || 'Untitled Paste',
      content: data.content,
      language: data.language || 'plaintext',
      visibility: data.visibility || 'public',
      expiry: data.expiry || null,
      password: data.password || null,
      tags: JSON.stringify(data.tags || []),
      author_id: data.authorId || null,
      author_name: data.authorName || 'Anonymous',
      views: 0,
      likes: 0,
      fork_count: 0,
      parent_id: data.parentId || null,
      encrypted: data.encrypted || false,
      burn_after_read: data.burnAfterRead || false,
      allow_comments: data.allowComments !== false,
      size_bytes: new TextEncoder().encode(data.content).length,
      line_count: data.content.split('\n').length,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const permissions = [];
    if (data.authorId) {
      permissions.push(this.Permission.read(this.Role.user(data.authorId)));
      permissions.push(this.Permission.update(this.Role.user(data.authorId)));
      permissions.push(this.Permission.delete(this.Role.user(data.authorId)));
    } else {
      // anonymous paste: allow read/update/delete by any (no owner lock-in)
      permissions.push(this.Permission.update(this.Role.any()));
      permissions.push(this.Permission.delete(this.Role.any()));
    }
    if (data.visibility !== 'private') {
      permissions.push(this.Permission.read(this.Role.any()));
    }

    return this.databases.createDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      docId,
      doc,
      permissions
    );
  }

  async getPaste(shortId) {
    const result = await this.databases.listDocuments(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      [this.Query.equal('short_id', shortId), this.Query.limit(1)]
    );
    if (result.documents.length === 0) throw new Error('Paste not found');
    return this._normDoc(result.documents[0]);
  }

  async getPasteById(docId) {
    return this.databases.getDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      docId
    ).then(d => this._normDoc(d));
  }

  async incrementViews(docId) {
    const doc = await this.getPasteById(docId);
    return this.databases.updateDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      docId,
      { views: doc.views + 1 }
    );
  }

  async updatePaste(docId, data) {
    return this.databases.updateDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      docId,
      { ...data, updated_at: new Date().toISOString() }
    );
  }

  async deletePaste(docId) {
    return this.databases.deleteDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      docId
    );
  }

  async listPublicPastes({ limit = 20, offset = 0, language = null, tags = [], search = '', orderBy = 'created_at' } = {}) {
    const queries = [
      this.Query.equal('visibility', 'public'),
      this.Query.orderDesc(orderBy),
      this.Query.limit(limit),
      this.Query.offset(offset),
    ];
    if (language && language !== 'all') queries.push(this.Query.equal('language', language));
    if (tags.length) queries.push(this.Query.contains('tags', tags));
    if (search) queries.push(this.Query.search('title', search));

    return this.databases.listDocuments(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      queries
    ).then(r => this._normDocs(r));
  }

  async getUserPastes(userId, { limit = 20, offset = 0 } = {}) {
    return this.databases.listDocuments(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      [
        this.Query.equal('author_id', userId),
        this.Query.orderDesc('created_at'),
        this.Query.limit(limit),
        this.Query.offset(offset),
      ]
    ).then(r => this._normDocs(r));
  }

  async getTrendingPastes(limit = 10) {
    return this.databases.listDocuments(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      [
        this.Query.equal('visibility', 'public'),
        this.Query.orderDesc('views'),
        this.Query.limit(limit),
        this.Query.greaterThan('created_at', new Date(Date.now() - 7 * 86400000).toISOString()),
      ]
    ).then(r => this._normDocs(r));
  }

  async forkPaste(originalDocId, authorId, authorName) {
    const original = await this.getPasteById(originalDocId);
    const forked = await this.createPaste({
      ...original,
      title: `Fork of: ${original.title}`,
      authorId,
      authorName,
      parentId: originalDocId,
    });
    // increment fork count
    await this.databases.updateDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      originalDocId,
      { fork_count: original.fork_count + 1 }
    );
    return forked;
  }

  async likePaste(docId) {
    const doc = await this.getPasteById(docId);
    return this.databases.updateDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.pastes,
      docId,
      { likes: doc.likes + 1 }
    );
  }

  // ── COMMENTS ──────────────────────────────────────────────
  async addComment(pasteId, text, authorId, authorName) {
    return this.databases.createDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.comments,
      this.ID.unique(),
      {
        paste_id: pasteId,
        text,
        author_id: authorId || null,
        author_name: authorName || 'Anonymous',
        created_at: new Date().toISOString(),
      },
      [
        this.Permission.read(this.Role.any()),
        this.Permission.update(this.Role.any()),
        this.Permission.delete(this.Role.any()),
      ]
    );
  }

  async getComments(pasteId) {
    return this.databases.listDocuments(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.comments,
      [
        this.Query.equal('paste_id', pasteId),
        this.Query.orderAsc('created_at'),
        this.Query.limit(100),
      ]
    );
  }

  // ── REPORTS ───────────────────────────────────────────────
  async reportPaste(pasteId, reason, reporterEmail) {
    return this.databases.createDocument(
      APPWRITE_CONFIG.databaseId,
      APPWRITE_CONFIG.collections.reports,
      this.ID.unique(),
      { paste_id: pasteId, reason, reporter_email: reporterEmail || '', created_at: new Date().toISOString() },
      [
        this.Permission.read(this.Role.any()),
        this.Permission.update(this.Role.any()),
        this.Permission.delete(this.Role.any()),
      ]
    );
  }

  // ── REALTIME ──────────────────────────────────────────────
  subscribeToViews(docId, callback) {
    return this.client.subscribe(
      `databases.${APPWRITE_CONFIG.databaseId}.collections.${APPWRITE_CONFIG.collections.pastes}.documents.${docId}`,
      callback
    );
  }

  subscribeToComments(pasteId, callback) {
    return this.client.subscribe(
      `databases.${APPWRITE_CONFIG.databaseId}.collections.${APPWRITE_CONFIG.collections.comments}.documents`,
      (event) => { if (event.payload?.paste_id === pasteId) callback(event); }
    );
  }

  // ── HELPERS ───────────────────────────────────────────────
  // Normalize a document coming from Appwrite — parse tags back to array
  _normDoc(doc) {
    if (!doc) return doc;
    try {
      if (typeof doc.tags === 'string') doc.tags = JSON.parse(doc.tags);
    } catch { doc.tags = []; }
    if (!Array.isArray(doc.tags)) doc.tags = [];
    return doc;
  }

  _normDocs(result) {
    if (result?.documents) result.documents = result.documents.map(d => this._normDoc(d));
    return result;
  }

  _generateShortId() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    return Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  }

  getFilePreviewUrl(fileId) {
    return `${APPWRITE_CONFIG.endpoint}/storage/buckets/${APPWRITE_CONFIG.buckets.files}/files/${fileId}/view?project=${APPWRITE_CONFIG.projectId}`;
  }
}

// Export singleton
window.AppwriteService = AppwriteService;
window.appwrite = new AppwriteService();
window.APPWRITE_CONFIG = APPWRITE_CONFIG;
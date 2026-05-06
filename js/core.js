// ============================================================
// AUTH & GLOBAL STATE MANAGEMENT
// ============================================================
class AuthManager {
  constructor() {
    this.currentUser = null;
    this.listeners = [];
    this.init();
  }

  async init() {
    try {
      this.currentUser = await window.appwrite.getCurrentUser();
    } catch(e) {
      this.currentUser = null;
    }
    this._notify();
    this._updateUI();
  }

  onAuthChange(cb) {
    this.listeners.push(cb);
    cb(this.currentUser); // immediate call
    return () => { this.listeners = this.listeners.filter(l => l !== cb); };
  }

  _notify() {
    this.listeners.forEach(cb => cb(this.currentUser));
  }

  _updateUI() {
    const u = this.currentUser;
    const navUser = document.getElementById('nav-user');
    const navLogin = document.getElementById('nav-login');
    const navRegister = document.getElementById('nav-register');
    const navLogout = document.getElementById('nav-logout');
    const navUsername = document.getElementById('nav-username');
    const navAvatar = document.getElementById('nav-avatar');

    if (u) {
      navUser?.classList.remove('hidden');
      navLogin?.classList.add('hidden');
      navRegister?.classList.add('hidden');
      navLogout?.classList.remove('hidden');
      if (navUsername) navUsername.textContent = u.name || u.email;
      if (navAvatar) {
        navAvatar.textContent = (u.name || u.email).charAt(0).toUpperCase();
        navAvatar.style.background = this._colorFromString(u.email);
      }
    } else {
      navUser?.classList.add('hidden');
      navLogin?.classList.remove('hidden');
      navRegister?.classList.remove('hidden');
      navLogout?.classList.add('hidden');
    }
  }

  _colorFromString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    const colors = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#1abc9c','#3498db','#9b59b6','#e91e63'];
    return colors[Math.abs(hash) % colors.length];
  }

  async login(email, password) {
    await window.appwrite.login(email, password);
    this.currentUser = await window.appwrite.getCurrentUser();
    this._notify();
    this._updateUI();
    Toast.success('Welcome back!');
  }

  async register(email, password, name) {
    await window.appwrite.register(email, password, name);
    await this.login(email, password);
    Toast.success(`Welcome, ${name}!`);
  }

  async logout() {
    await window.appwrite.logout();
    this.currentUser = null;
    this._notify();
    this._updateUI();
    Toast.info('Logged out successfully');
    if (window.location.pathname !== '/') window.location.href = '/';
  }

  isLoggedIn() { return !!this.currentUser; }
  getUser() { return this.currentUser; }
}

// ============================================================
// TOAST NOTIFICATION SYSTEM
// ============================================================
class Toast {
  static container = null;

  static _getContainer() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'toast-container';
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    }
    return this.container;
  }

  static show(message, type = 'info', duration = 3500) {
    const container = this._getContainer();
    const toast = document.createElement('div');
    const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span><span class="toast-msg">${message}</span><button class="toast-close">✕</button>`;
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('toast-visible'));

    const dismiss = () => {
      toast.classList.remove('toast-visible');
      setTimeout(() => toast.remove(), 400);
    };
    toast.querySelector('.toast-close').addEventListener('click', dismiss);
    setTimeout(dismiss, duration);
    return toast;
  }

  static success(msg, dur) { return this.show(msg, 'success', dur); }
  static error(msg, dur) { return this.show(msg, 'error', dur || 5000); }
  static warning(msg, dur) { return this.show(msg, 'warning', dur); }
  static info(msg, dur) { return this.show(msg, 'info', dur); }
}

// ============================================================
// MODAL SYSTEM
// ============================================================
class Modal {
  static activeModals = [];

  static create(options = {}) {
    const { title, content, actions = [], size = 'md', onClose } = options;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    const sizeMap = { sm: '400px', md: '560px', lg: '760px', xl: '960px' };
    overlay.innerHTML = `
      <div class="modal" style="max-width:${sizeMap[size] || sizeMap.md}" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 class="modal-title">${title || ''}</h3>
          <button class="modal-close" aria-label="Close">✕</button>
        </div>
        <div class="modal-body">${content || ''}</div>
        ${actions.length ? `<div class="modal-footer">${actions.map(a =>
          `<button class="btn ${a.class || 'btn-ghost'}" data-action="${a.id || ''}">${a.label}</button>`
        ).join('')}</div>` : ''}
      </div>`;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('modal-active'));

    const modalObj = { el: overlay, close: null };

    const close = () => {
      overlay.classList.remove('modal-active');
      setTimeout(() => { overlay.remove(); onClose?.(); }, 300);
      this.activeModals = this.activeModals.filter(m => m !== modalObj);
    };

    modalObj.close = close;

    overlay.querySelector('.modal-close').addEventListener('click', close);
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.activeModals.at(-1) === modalObj) close(); }, { once: false });

    actions.forEach(action => {
      overlay.querySelector(`[data-action="${action.id}"]`)?.addEventListener('click', () => action.handler?.(close));
    });

    this.activeModals.push(modalObj);
    return modalObj;
  }
}

// ============================================================
// CLIPBOARD UTILITY
// ============================================================
const Clipboard = {
  async copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      Toast.success('Copied to clipboard!');
      return true;
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) Toast.success('Copied!');
      return ok;
    }
  }
};

// ============================================================
// ENCRYPTION UTILITY (Web Crypto API)
// ============================================================
const CryptoUtil = {
  async encrypt(text, password) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial, { name: 'AES-GCM', length: 256 }, false, ['encrypt']
    );
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text));
    const combined = new Uint8Array(salt.length + iv.length + encrypted.byteLength);
    combined.set(salt); combined.set(iv, 16); combined.set(new Uint8Array(encrypted), 28);
    return btoa(String.fromCharCode(...combined));
  },

  async decrypt(base64, password) {
    const combined = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const salt = combined.slice(0, 16);
    const iv = combined.slice(16, 28);
    const data = combined.slice(28);
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
    );
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return new TextDecoder().decode(decrypted);
  }
};

// ============================================================
// FORMAT UTILITIES
// ============================================================
const Format = {
  timeAgo(dateStr) {
    const seconds = Math.floor((Date.now() - new Date(dateStr)) / 1000);
    const intervals = [
      [31536000, 'year'], [2592000, 'month'], [604800, 'week'],
      [86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']
    ];
    for (const [div, label] of intervals) {
      const n = Math.floor(seconds / div);
      if (n >= 1) return `${n} ${label}${n !== 1 ? 's' : ''} ago`;
    }
    return 'just now';
  },

  bytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1048576).toFixed(2)} MB`;
  },

  number(n) {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  },

  expiryLabel(expiry) {
    if (!expiry) return 'Never';
    const diff = new Date(expiry) - Date.now();
    if (diff <= 0) return 'Expired';
    const h = Math.floor(diff / 3600000);
    if (h < 24) return `${h}h`;
    return `${Math.floor(h / 24)}d`;
  }
};

// ============================================================
// ROUTER (hash-based SPA routing)
// ============================================================
class Router {
  constructor(routes) {
    this.routes = routes;
    window.addEventListener('hashchange', () => this.route());
    window.addEventListener('load', () => this.route());
  }

  navigate(path) {
    window.location.hash = path;
  }

  route() {
    const hash = window.location.hash.slice(1) || '/';
    const [path, ...rest] = hash.split('?');
    const params = Object.fromEntries(new URLSearchParams(rest.join('?')));

    for (const [pattern, handler] of Object.entries(this.routes)) {
      const keys = [];
      const regexStr = pattern.replace(/:([^/]+)/g, (_, key) => { keys.push(key); return '([^/]+)'; });
      const match = path.match(new RegExp(`^${regexStr}$`));
      if (match) {
        const routeParams = Object.fromEntries(keys.map((k, i) => [k, match[i + 1]]));
        handler({ params: routeParams, query: params });
        return;
      }
    }

    this.routes['*']?.({ params: {}, query: params });
  }
}

// Initialize globals on DOMContentLoaded
window.Toast = Toast;
window.Modal = Modal;
window.Clipboard = Clipboard;
window.CryptoUtil = CryptoUtil;
window.Format = Format;
window.Router = Router;
window.AuthManager = AuthManager;
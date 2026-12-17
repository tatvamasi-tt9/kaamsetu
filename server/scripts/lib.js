// Tiny helpers shared by the seed / simulator / e2e scripts (cookie-aware fetch + sockets).
const { io } = require('socket.io-client');

const API = process.env.API_URL || 'http://localhost:8080';

class Client {
  constructor(label) { this.label = label; this.cookie = ''; this.socket = null; }

  async http(method, path, body) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.getSetCookie?.() || [];
    const token = setCookie.map((c) => c.split(';')[0]).find((c) => c.startsWith('token='));
    if (token) this.cookie = token;
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  }

  async login(mobileNo, role) {
    const r = await this.http('POST', '/auth/login', { mobileNo, role });
    if (!r.ok) throw new Error(`${this.label} login failed: ${r.data.message}`);
    return r.data.user;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.socket = io(API, { extraHeaders: { Cookie: this.cookie }, transports: ['websocket'] });
      this.last = {};
      this.socket.onAny((event, payload) => { this.last[event] = payload; });
      this.socket.once('connect', () => resolve(this.socket));
      this.socket.once('connect_error', reject);
    });
  }

  // Resolves with the first event payload matching the predicate.
  waitFor(event, predicate = () => true, timeoutMs = 8000) {
    // `ready` style events may already have arrived before we start listening.
    if (event === 'worker:ready' && this.last?.[event]) return Promise.resolve(this.last[event]);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.socket.off(event, handler); reject(new Error(`${this.label}: timed out waiting for ${event}`)); }, timeoutMs);
      const handler = (payload) => {
        if (!predicate(payload)) return;
        clearTimeout(timer);
        this.socket.off(event, handler);
        resolve(payload);
      };
      this.socket.on(event, handler);
    });
  }

  emit(event, payload) {
    return new Promise((resolve) => this.socket.emit(event, payload, resolve));
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { API, Client, sleep };

// The only file that talks to YouTube. Inside YouTube Playables everything goes through `ytgame`;
// anywhere else js/web.js stands in for it (that file is left out of the upload).
const yt = globalThis.ytgame;
export const inside = !!(yt && yt.IN_PLAYABLES_ENV);
let web = null;

/** YouTube normally answers at once. Never let a missing answer keep the player waiting. */
const within = (ms, promise) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('no answer')), ms); Promise.resolve(promise).then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }); });
const quietly = (fn) => { try { const r = fn(); r?.catch?.(() => {}); } catch { /* the game goes on */ } };

export const platform = {
  inside,
  async start() {
    if (!inside) { try { web = (await import('./web.js')).web; } catch { web = null; } }
  },
  firstFrame() { if (inside) quietly(() => yt.game.firstFrameReady()); },
  ready() { if (inside) quietly(() => yt.game.gameReady()); },
  /** The saved text, '' when there is none, or null when it could not be read (then nothing may be overwritten). */
  async load(ms = 6000) {
    try { return (inside ? await within(ms, yt.game.loadData()) : web?.load()) || ''; } catch { this.warn(); return null; }
  },
  async save(text) {
    try { if (inside) await yt.game.saveData(text); else web?.save(text); } catch { this.warn(); }
  },
  async language() {
    try { return (inside ? await within(3000, yt.system.getLanguage()) : web?.language()) || 'en'; } catch { return 'en'; }
  },
  score(value) { if (inside) quietly(() => yt.engagement.sendScore({ value })); },
  audioOn() { try { return inside ? yt.system.isAudioEnabled() !== false : true; } catch { return true; } },
  onAudio(fn) { if (inside) quietly(() => yt.system.onAudioEnabledChange(fn)); },
  onPause(fn) { if (inside) quietly(() => yt.system.onPause(fn)); else web?.onPause(fn); },
  onResume(fn) { if (inside) quietly(() => yt.system.onResume(fn)); else web?.onResume(fn); },
  warn() { if (inside) quietly(() => yt.health.logWarning()); },
  error() { if (inside) quietly(() => yt.health.logError()); },
};

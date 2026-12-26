// The only file that talks to YouTube. Inside YouTube Playables everything goes through `ytgame`;
// anywhere else js/web.js stands in for it (that file is left out of the upload).
const yt = globalThis.ytgame;
export const inside = !!(yt && yt.IN_PLAYABLES_ENV);
let web = null;

const quietly = (fn) => { try { const r = fn(); r?.catch?.(() => {}); } catch { /* the game goes on */ } };

export const platform = {
  inside,
  async start() {
    if (!inside) { try { web = (await import('./web.js')).web; } catch { web = null; } }
  },
  firstFrame() { if (inside) quietly(() => yt.game.firstFrameReady()); },
  ready() { if (inside) quietly(() => yt.game.gameReady()); },
  async load() {
    try { return (inside ? await yt.game.loadData() : web?.load()) || ''; } catch { this.warn(); return null; }
  },
  async save(text) {
    try { if (inside) await yt.game.saveData(text); else web?.save(text); } catch { this.warn(); }
  },
  async language() {
    try { return (inside ? await yt.system.getLanguage() : web?.language()) || 'en'; } catch { return 'en'; }
  },
  score(value) { if (inside) quietly(() => yt.engagement.sendScore({ value })); },
  audioOn() { try { return inside ? yt.system.isAudioEnabled() !== false : true; } catch { return true; } },
  onAudio(fn) { if (inside) quietly(() => yt.system.onAudioEnabledChange(fn)); },
  onPause(fn) { if (inside) quietly(() => yt.system.onPause(fn)); else web?.onPause(fn); },
  onResume(fn) { if (inside) quietly(() => yt.system.onResume(fn)); else web?.onResume(fn); },
  warn() { if (inside) quietly(() => yt.health.logWarning()); },
  error() { if (inside) quietly(() => yt.health.logError()); },
};

// Stand-in for YouTube when the game runs on an ordinary web page. Never part of the YouTube upload (tools/pack.mjs leaves it out).
const KEY = 'too-much-stuff.save.v1';
export const web = {
  load() { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } },
  save(text) { try { localStorage.setItem(KEY, text); } catch { /* private window */ } },
  language: () => new URLSearchParams(location.search).get('lang') || navigator.language,
  onPause(fn) { document.addEventListener('visibilitychange', () => document.hidden && fn()); },
  onResume(fn) { document.addEventListener('visibilitychange', () => document.hidden || fn()); },
};

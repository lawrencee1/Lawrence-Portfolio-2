// What got loose in the room. Flat ink with two red slits, never the same twice. Drawn for the bedroom stage (480 x 270).
// It stands between the bed and the watch. Beaten, it folds up into the floor. Not beaten, it fills the room.
const INK = '#0d1138', RED = '#e8472b', MOON = '#fbf1cf';
const eyes = (x, y, w, g, tilt = 0) => `<g class="fe" transform="translate(${x} ${y}) rotate(${tilt})"><path fill="${RED}" d="M${-g - w} 0Q${-g - w / 2} ${-w * 0.55} ${-g} ${w * 0.2}Q${-g - w / 2} ${w * 0.45} ${-g - w} 0ZM${g} ${w * 0.2}Q${g + w / 2} ${-w * 0.55} ${g + w} 0Q${g + w / 2} ${w * 0.45} ${g} ${w * 0.2}Z"/></g>`;
const KINDS = [
  // too tall for the ceiling, folded at the neck
  `<path d="M206 258C214 190 212 130 220 74C224 40 246 20 278 22C306 24 318 42 314 62C310 78 292 82 282 74C290 70 294 62 288 56C278 48 262 56 260 78C258 140 268 200 276 258Z"/><path d="M222 104C196 118 178 150 170 196L160 190L164 202L152 200L164 210C184 176 200 150 226 138ZM262 110C284 130 296 160 298 204L310 198L304 211L316 212L300 219C288 186 278 160 258 144Z"/>${eyes(290, 46, 13, 3, 12)}`,
  // a coat with nobody in it
  `<path d="M184 260C178 196 186 132 206 92C216 74 228 70 240 70C254 70 266 76 274 92C296 134 302 196 298 260L280 250L266 262L250 250L236 263L220 250L204 261Z"/><path d="M206 98C176 116 158 158 154 214L166 220C176 180 190 150 210 134ZM274 98C304 118 322 160 326 214L314 220C304 182 290 152 270 134Z"/><path fill="${MOON}" opacity=".9" d="M238 120h5v5h-5Zm0 30h5v5h-5Zm0 30h5v5h-5Z"/>${eyes(240, 84, 12, 4)}`,
  // low, wide, with more legs than it needs
  `<path d="M150 214C156 166 196 142 244 144C292 146 328 172 330 216C316 232 292 238 240 238C188 238 164 232 150 214Z"/><path d="M166 206L128 150L118 158L152 222ZM182 222L142 188L132 246L146 246L152 210L178 236ZM206 232L186 262L198 262L220 236ZM262 236L276 262L288 262L278 230ZM300 222L334 190L346 246L332 246L324 212L304 236ZM316 206L354 152L364 160L328 222Z"/>${eyes(240, 182, 18, 7)}`,
  // a doorway that was not there before, and somebody in it
  `<path d="M176 262L182 38L300 34L306 262Z"/><path fill="#1b2880" d="M196 262L200 58L284 55L286 262Z"/><path d="M218 262C214 200 218 150 226 126C218 118 218 98 240 98C262 98 264 118 256 126C266 150 270 200 268 262Z"/>${eyes(241, 112, 8, 3)}`,
  // the thing that was the washing, or the curtain, or the dark: no edges
  `<path d="M160 262C140 220 168 200 158 164C150 132 176 120 180 92C186 56 214 64 224 44C236 24 262 30 268 52C274 74 304 74 306 104C308 130 334 138 326 172C318 200 340 226 322 262Z"/><path fill="${MOON}" d="M206 170L216 190L224 172L234 194L244 172L254 194L262 172L272 188L278 168C262 158 224 158 206 170Z"/>${eyes(242, 122, 20, 8)}`,
];
let n = 0;
export function createFear(seed = '', { reduced = false } = {}) {
  let h = 7; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'), id = `fear${++n}`;
  el.setAttribute('id', id); el.setAttribute('fill', INK);
  el.innerHTML = `<style>#${id} .fb{transform-origin:240px 262px;transition:transform .7s cubic-bezier(.4,0,.2,1)}#${id}[data-s=there] .fb{transform:none}#${id}[data-s=back] .fb{transform:scale(.8,.72)}
#${id}[data-s=gone] .fb{transform:scale(1.25,0);transition-duration:.5s;transition-timing-function:cubic-bezier(.6,-.3,.8,.4)}#${id}[data-s=stays] .fb{transform:scale(2.1,1.35)}
${reduced ? '' : `#${id} .fw{animation:${id}w 2.3s steps(7) infinite alternate;transform-origin:240px 262px}#${id} .fe{animation:${id}b 3.7s steps(1) infinite}@keyframes ${id}w{from{transform:skewX(-2.500deg) scaleY(.985)}to{transform:skewX(2.500deg) scaleY(1.015)}}@keyframes ${id}b{0%,100%{opacity:1}94%{opacity:0}97%{opacity:1}}`}</style><g class="fb"><g class="fw">${KINDS[h % KINDS.length]}</g></g>`.replace(/2\.500/g, '2.5');
  el.dataset.s = 'there';
  return { el, state(s) { el.dataset.s = s; } };
}

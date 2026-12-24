// Shop signs: which look each name gets, and where each sign sits on its tile's sign sheet. Shared by the worker (geometry) and the page (painting).
// Every near tile has its own sheet, so only the names around the rider are ever drawn.
import { rng } from '../world.js';
// [look, background, letters, second colour]. Looks: wood, paint, box (lit from inside), dark, banner, carved, tile
const LOOKS = {
  cafe: [['dark', 0x23211f, 0xf2ead8, 0xc9a36a], ['wood', 0x5a3b24, 0xf6ead0, 0xe0b060], ['paint', 0xf1e9d8, 0x3a2c22, 0xb4573a], ['paint', 0x2f5a50, 0xf4ecd8, 0xe8c36a], ['paint', 0xc4684a, 0xfff3df, 0x3a2620], ['box', 0xf6efe0, 0x2a2624, 0xb0502f]],
  food: [['banner', 0xf2c21c, 0xc0221b, 0x1d5a2c], ['paint', 0xf4efe2, 0xb3261e, 0x1f6a3a], ['wood', 0x6b4426, 0xffe9bd, 0xf0c040], ['box', 0xfff6df, 0xc0281e, 0x2a6a34], ['paint', 0x1f5a37, 0xfff2cf, 0xf0c040], ['banner', 0xc2261d, 0xffee9e, 0xffffff], ['dark', 0x2a1d17, 0xf3c76a, 0xd8d0c0], ['carved', 0x4a2e1b, 0xe0ad48, 0x7d5230]],
  spa: [['wood', 0x4b3122, 0xf3e4c4, 0xc9a24a], ['paint', 0xeee7d6, 0x47603f, 0xb98b4a], ['paint', 0x5e7a66, 0xfaf3e2, 0xead9a8], ['carved', 0x53351f, 0xd9a93f, 0x86603a], ['paint', 0xd9b9a4, 0x5a3228, 0x7d4a3a], ['box', 0xf8f0ea, 0x7a4a6a, 0xc09a4a]],
  stay: [['wood', 0x5c3c25, 0xfbeed2, 0xe2b75c], ['carved', 0x3f2919, 0xe2b04a, 0x7a522f], ['paint', 0xf0eadb, 0x24463a, 0xa6572f], ['paint', 0x1f3d4d, 0xf5eddc, 0xd9b25a], ['tile', 0x8f8a7e, 0x2a2826, 0xd9cfb8], ['paint', 0x8c3b2a, 0xffefd2, 0xf0c060], ['wood', 0x74502f, 0xfff6e0, 0x2c1b10]],
  craft: [['carved', 0x4a2d1a, 0xe6b24a, 0x80552f], ['wood', 0x6d482b, 0xfff0cf, 0xe7bd62], ['paint', 0xf3ecdb, 0x5a2c1e, 0xc9982f], ['paint', 0x24425a, 0xf6ecd3, 0xe2b85a], ['tile', 0x9a9384, 0x33251d, 0xe9dcc0]],
  shop: [['paint', 0xf7f3ea, 0x26302f, 0xd0604a], ['paint', 0x2a8a8a, 0xffffff, 0xffe08a], ['paint', 0xe8b9a8, 0x4a2a28, 0x9a3a4a], ['dark', 0x262626, 0xffffff, 0xd9a85a], ['box', 0xffffff, 0x1f3f77, 0xd23b2f], ['wood', 0x82593a, 0xfff6e2, 0x3a2415], ['paint', 0xe2a838, 0x3a2416, 0x9b2f22], ['box', 0xfdf6d8, 0xb3303a, 0x2f6a6a]],
  grocery: [['box', 0xffffff, 0x1d5b34, 0x2f8a4a], ['banner', 0x1d5fa8, 0xffffff, 0xffe24a], ['box', 0xfdf3c8, 0x8a2a20, 0x2a5a34], ['paint', 0xf5f1e4, 0x23486e, 0xc04a30]],
  rental: [['banner', 0x145a9c, 0xffffff, 0xffd93b], ['box', 0xffe45a, 0x1c1c1c, 0xb3261e], ['banner', 0xf4f1e8, 0x9b1f1a, 0x14508a], ['paint', 0x1f2f3a, 0xffe07a, 0xffffff], ['paint', 0xf1ead8, 0x1d4a6a, 0xc4502a]],
  bank: [['box', 0xf2f5f8, 0x1d3f6e, 0x7f93a8], ['box', 0x21406a, 0xf6f8fb, 0xb9c6d6]],
  market: [['carved', 0x4a2d1a, 0xe6b24a, 0x80552f], ['paint', 0xf0e4c4, 0x7a2a1c, 0xc9982f]],
};
const CHAIN = /starbucks|circle k|indomaret|alfamart|mcdonald|burger king|pizza hut|kfc|domino|polo|adidas|nike|bank|bca|bni|bri|mandiri|danamon|cimb|permata|maybank|gelato secrets|periplus|sensatia/i;
/** The look of a sign: {look, bg, fg, ac, font, glow, plain}. Big chains get plain letters on a neutral board, never their own colours. */
export function signLook(kind, seed, name = '') { const r = rng(seed + 11), a = LOOKS[kind] || LOOKS.shop, plain = CHAIN.test(name), [look, bg, fg, ac] = plain ? [['box', 0xf4f1ea, 0x2b2b2b, 0xb8b2a4], ['dark', 0x2a2927, 0xf3efe6, 0x8d8779]][r() < .5 ? 0 : 1] : a[Math.floor(r() * a.length)]; return { look, bg, fg, ac, font: Math.floor(r() * 9), glow: look === 'box' ? 255 : look === 'dark' ? 150 : r() < .45 ? 95 : 25, plain, caps: r() < .42 }; }
/** Words from the map's own category, used as the small second line. */
/** Second line of a sign. These stand under real names from the map, so they only say what kind of place it is and claim nothing else. */
export const SUB = { cafe: ['cafe', 'coffee'], food: ['restaurant', 'eat · drink', 'food & drinks'], spa: ['spa', 'spa & massage'], stay: ['stay', 'rooms'], craft: ['art & craft', 'art shop'], shop: ['shop', 'toko'], grocery: ['mini market', 'toko'], rental: ['tour & rental', 'transport'], bank: ['bank'], market: ['pasar'] };
/** Everyday words for small shops the map has no name for. [name, kind] */
export const PLAIN = [['Warung', 'food'], ['Laundry', 'rental'], ['Toko', 'grocery'], ['Art Shop', 'craft'], ['Batik', 'shop'], ['Silver', 'craft'], ['Wood Carving', 'craft'], ['Salon', 'spa'], ['Tailor', 'shop'], ['Fresh Juice', 'cafe'], ['Pulsa & Data', 'rental'], ['Tambal Ban', 'rental'], ['Fotocopy', 'shop'], ['Warung Nasi', 'food'], ['Bakso', 'food'], ['Sate Ayam', 'food'], ['Money Changer', 'bank'], ['Motorbike Rental', 'rental'], ['Tour & Transport', 'rental'], ['Painting', 'craft'], ['Sarong & Dress', 'shop'], ['Nasi Campur', 'food'], ['Apotek', 'grocery'], ['Bengkel Motor', 'rental'], ['Toko Bunga', 'shop'], ['Kopi Bali', 'cafe'], ['Leather', 'shop'], ['Kebaya', 'shop']];
/** Chalk board lines in front of a real, named place: nothing about what it sells. */
export const HELLO = ['WELCOME', 'selamat datang', 'please come in', 'silakan masuk', 'terima kasih', 'thank you', 'have a nice day', 'selamat pagi', 'hello', 'halo'];
/** Chalk board lines by kind: everyday items, no prices. */
export const MENU = { cafe: ['COFFEE', 'cold brew', 'smoothie bowl', 'fresh juice', 'cake', 'banana bread', 'matcha', 'jamu', 'iced latte', 'avo toast'], food: ['NASI CAMPUR', 'nasi goreng', 'mie goreng', 'sate ayam', 'gado gado', 'ayam betutu', 'es kelapa', 'es jeruk', 'soto ayam', 'pisang goreng', 'lawar'], spa: ['MASSAGE', 'balinese massage', 'foot massage', 'flower bath', 'body scrub', 'hot stone', 'manicure'], rental: ['FOR RENT', 'scooter', 'bicycle', 'car + driver', 'airport', 'Tegalalang', 'Kintamani', 'snorkelling'], shop: ['OPEN', 'dresses', 'sarong', 'batik', 'hats', 'come in'], craft: ['OPEN', 'carving class', 'painting class', 'silver class', 'handmade'], stay: ['ROOMS', 'garden view', 'hot water', 'wifi', 'breakfast'], grocery: ['BUKA', 'air minum', 'es batu', 'pulsa', 'gas'], bank: ['MONEY', 'exchange', 'tukar uang'] };
/** Collects the signs of one tile and gives each a place on the sheet. */
export class SignSheet {
  constructor(mesh) { this.m = mesh; this.items = []; this.quads = []; }
  /** Ask for a sign w x h metres. it = {t: text, s: second line, k: 'board'|'hang'|'chalk'|'street'|'menu', kind, seed}. density = pixels per metre. */
  add(it, w, h, density = 118, max = 448) { const W = Math.min(max, Math.max(40, Math.round(w * density))); it.w = W; it.h = Math.max(20, Math.round(W * h / w)); this.items.push(it); return it; }
  /** Put a sign's picture on a quad a b c d (bottom left, bottom right, top right, top left), in the mesh's current frame. */
  quad(it, a, b, c, d, glow = 0) { const { m } = this; m.setAux(glow, 0, 0, 0); m.quad(a, b, c, d, 0xffffff, [[0, 0], [0, 0], [0, 0], [0, 0]]); this.quads.push([it, m.n - 4]); }
  /** Pack everything, write the final UVs, and return what the page needs to paint the sheet. */
  done() {
    if (!this.items.length) return null; const W = 1024; let H = 0;
    for (let tries = 0; tries < 6; tries++) { let x = 0, y = 0, h = 0; for (const i of [...this.items].sort((a, b) => b.h - a.h || b.w - a.w)) { if (x + i.w + 2 > W) { x = 0; y += h + 2; h = 0; } i.x = x; i.y = y; x += i.w + 2; h = Math.max(h, i.h); } H = Math.ceil((y + h) / 4) * 4; if (H <= 4096) break; for (const i of this.items) { i.w = Math.floor(i.w * .8); i.h = Math.floor(i.h * .8); } }
    for (const [i, v] of this.quads) { const u0 = (i.x + 1) / W, u1 = (i.x + i.w - 1) / W, v0 = 1 - (i.y + i.h - 1) / H, v1 = 1 - (i.y + 1) / H; this.m.uv.set([u0, v0, u1, v0, u1, v1, u0, v1], v * 2); }
    return { data: new Uint8Array(4), w: W, h: H, items: this.items };
  }
}

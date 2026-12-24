// Where each picture sits on the shared "goods" sheet (clothes, bags, paintings, plants, fruit, road signs...). The worker needs only the places; street_draw.js paints them on the page.
export const SHEET = 2048, SHEET_H = 1344;
const LIST = { // name: [count, width, height] in pixels
  cloth: [12, 128, 256], plant: [6, 256, 256], sampian: [1, 128, 256], lamak: [2, 64, 256], dream: [2, 192, 256], fridge: [2, 160, 256], atm: [1, 128, 256],
  paint: [8, 256, 192], shelf: [2, 256, 192], flyers: [2, 192, 192],
  bag: [4, 128, 160], carve: [3, 256, 160], canang: [2, 128, 128], fruit: [6, 128, 128], road: [5, 128, 128], glasscase: [1, 256, 128], silver: [1, 256, 128], hat: [2, 128, 96], petrol: [1, 128, 96], cart: [2, 256, 96], fringe: [2, 256, 64], fold: [2, 256, 96],
};
export const RECT = {}; { let x = 0, y = 0, h = 0; for (const [k, [n, w, q]] of Object.entries(LIST)) for (let i = 0; i < n; i++) { if (x + w > SHEET) { x = 0; y += h; h = 0; } RECT[k + i] = [x, y, w, q]; x += w; h = Math.max(h, q); } if (y + h > SHEET_H) throw new Error('goods sheet is full'); }
/** [u0, v0, u1, v1] with v up, half a pixel inside the picture. */
export function uv(name) { const r = RECT[name]; return [(r[0] + .5) / SHEET, 1 - (r[1] + r[3] - .5) / SHEET_H, (r[0] + r[2] - .5) / SHEET, 1 - (r[1] + .5) / SHEET_H]; }

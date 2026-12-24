// Where each printed picture of the central landmarks sits in one shared 2048 x 1024 sheet: signs, posters, cloth patterns, paintings.
// Read by the tile worker (for UVs) and by mats/landmarks.js (which draws the sheet). No DOM here.
export const AW = 2048, AH = 1024, R = {};
['palace', 'saraswati', 'puradesa', 'market', 'lukisan', 'info', 'police', 'wantilan', 'cafe', 'tickets', 'parking', 'gallery'].forEach((n, i) => { R[n] = [(i % 2) * 512, (i >> 1) * 128, 512, 128]; });
['legong', 'dress', 'museum', 'notice'].forEach((n, i) => { R[n] = [i * 256, 768, 256, 256]; });
for (let i = 0; i < 16; i++) R[`cloth${i}`] = [1024 + (i % 8) * 128, (i >> 3) * 256, 128, 256];
for (let i = 0; i < 4; i++) R[`paint${i}`] = [1024 + i * 256, 512, 256, 256];
['bag', 'hat', 'rug', 'mask'].forEach((n, i) => { R[n] = [1024 + i * 256, 768, 256, 256]; });
/** UV corners [u0, v0, u1, v1] (v up) of a picture, pulled in a little so neighbours never bleed. */
export const uvOf = (n, pad = 2) => { const [x, y, w, h] = R[n]; return [(x + pad) / AW, 1 - (y + h - pad) / AH, (x + w - pad) / AW, 1 - (y + pad) / AH]; };

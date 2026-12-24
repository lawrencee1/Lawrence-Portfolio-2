// Neighbourhood names, as rough centre points: the closest one (after its reach is taken off) is where you are. Not official borders.
// A banjar is a neighbourhood community. Names follow the thirteen banjar of Ubud town and the villages around it.
export const AREAS = [
  ['Ubud Kaja', 20, -190, 60], ['Ubud Tengah', -30, -20, 60], ['Ubud Kelod', -110, 380, 90], ['Sambahan', 190, -560, 150], ['Taman Kaja', 330, -230, 100], ['Taman Kelod', 330, 60, 60],
  ['Padangtegal Kaja', 230, 330, 60], ['Padangtegal Tengah', 180, 620, 60], ['Padangtegal Kelod', 170, 960, 90], ['Padangtegal Mekar Sari', -230, 960, 90], ['Monkey Forest', -350, 1310, 150],
  ['Bisma', -470, 420, 160], ['Campuhan', -840, -230, 130], ['Campuhan ridge', -800, -800, 130], ['Bangkiang Sidem', -560, -1600, 140], ['Sanggingan', -1010, -900, 130], ['Lungsiakan', -980, -1650, 160],
  ['Kedewatan', -1830, -1600, 200], ['Sayan', -1950, -620, 200], ['Penestanan', -1420, -120, 230], ['Penestanan Kaja', -1330, -560, 160], ['Katik Lantang', -1450, 850, 260], ['Singakerta', -1400, 2150, 260], ['Nyuh Kuning', -560, 1820, 230],
  ['Pengosekan', 110, 1700, 220], ['Peliatan', 720, 1500, 260], ['Tebesaya', 610, 800, 180], ['Teges', 950, 1980, 160], ['Ambengan', 990, 300, 120], ['Kutuh', 760, -330, 200], ['Tegallantang', 780, -1300, 220], ['Andong', 1120, -700, 200], ['Petulu', 1220, -1900, 200],
  ['Bentuyung', 400, -1500, 170], ['Sok Wayah rice fields', -330, -950, 200], ['Juwuk Manis rice fields', -80, -1250, 160], ['Sawah Indah', 1270, 1100, 260],
];
export function areaAt(x, z) { let b = '', d = 1e9; for (const [n, ax, az, r] of AREAS) { const q = Math.hypot(x - ax, z - az) - r; if (q < d) { d = q; b = n; } } return b; }

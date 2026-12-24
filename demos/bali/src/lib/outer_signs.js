// Lettered panels for the outer landmarks. Shared by the tile layer (which part of the picture to use) and by the material (which draws it).
// x,y,w,h = pixels in a 1024 x 1024 sheet. lines = [text, size, colour?, font?]. style: wood | green | stone | paper | dark
export const SIGNS = {};
const add = (id, x, y, w, h, style, ...lines) => { SIGNS[id] = { x, y, w, h, style, lines }; };
add('monkey', 0, 0, 640, 200, 'stone', ['SACRED MONKEY FOREST', 50], ['SANCTUARY', 50], ['Mandala Suci Wenara Wana', 34, 0, 'it']);
add('ticket', 640, 0, 384, 100, 'wood', ['LOKET · TICKETS', 42]);
add('welcome', 640, 100, 384, 100, 'wood', ['OM SWASTIASTU', 34], ['Welcome · Selamat datang', 26, 0, 'it']);
add('rules', 0, 200, 300, 400, 'green', ['MONKEY FOREST', 30], ['', 8], ['Please do not feed,', 23], ['touch or grab the monkeys', 23], ['', 8], ['Keep food, glasses and', 23], ['bags out of sight', 23], ['', 8], ['Do not run or shout', 23], ['', 8], ['Jangan memberi makan', 23, 0, 'it'], ['kera', 23, 0, 'it']);
add('spring', 300, 200, 340, 200, 'wood', ['PURA BEJI', 44], ['Holy spring temple', 28, 0, 'it'], ['Place of prayer. Sarong and', 21], ['sash required beyond this gate', 21]);
add('dalemagung', 640, 200, 384, 200, 'stone', ['PURA DALEM AGUNG', 38], ['PADANGTEGAL', 38], ['For worshippers only', 24, 0, 'it']);
add('arrow1', 300, 400, 340, 100, 'wood', ['Dragon Bridge', 32], ['Holy Spring Temple', 24]);
add('arrow2', 300, 500, 340, 100, 'wood', ['Main Temple', 32], ['Pura Dalem Agung', 24]);
add('dalemubud', 640, 400, 384, 130, 'stone', ['PURA DALEM UBUD', 40], ['Desa Adat Ubud', 26, 0, 'it']);
add('dance', 640, 530, 384, 170, 'dark', ['KECAK FIRE DANCE', 38, '#ffcf6a'], ['Tonight 7.30 pm', 30], ['Tari Kecak dan Api', 24, 0, 'it']);
add('lebah', 0, 600, 384, 150, 'stone', ['PURA GUNUNG LEBAH', 36], ['Campuhan Ubud', 27, 0, 'it']);
add('ridge', 384, 700, 640, 180, 'wood', ['CAMPUHAN RIDGE WALK', 48], ['Bukit Campuhan', 30, 0, 'it'], ['Best before 9 am or after 4 pm', 24]);
add('blanco', 0, 750, 384, 130, 'stone', ['THE BLANCO', 34], ['RENAISSANCE MUSEUM', 32]);
add('neka', 0, 880, 384, 144, 'stone', ['NEKA ART MUSEUM', 38], ['Museum Seni Neka', 26, 0, 'it']);
add('kelapa', 384, 880, 214, 144, 'paper', ['KELAPA MUDA', 28, '#2f6a34'], ['young coconut', 20], ['Rp 20.000', 26, '#a2332a']);
add('kopi', 598, 880, 213, 144, 'paper', ['KOPI BALI', 34, '#5b2f16'], ['es teh · jus · mie', 21], ['WARUNG', 26, '#a2332a']);
add('view', 811, 880, 213, 144, 'wood', ['VIEWPOINT', 30], ['Gunung Agung', 21, 0, 'it']);
add('arjuna', 384, 600, 256, 100, 'stone', ['PATUNG ARJUNA', 27], ['Peliatan', 21, 0, 'it']);

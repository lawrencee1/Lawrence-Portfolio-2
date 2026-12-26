// Every word on the screen. Keep them short.
const W = {
  en: { drag: 'Drag to steer', things: 'things', people: 'people', phew: 'Phew!', oops: 'Oops!', home: 'Your first village!', again: 'Ride again', nth: 'Village number', record: 'Your tallest ever!', top: 'Your tallest:', caught: 'Monkey got it!', flap: 'Hens to the rescue!', wind: 'Hold on, wind!', lifted: 'Lifted!', honk: 'Honk!', float: 'Floating!', sail: 'It floats!', guest: 'Someone climbed up', side: 'Low cable! Keep to a side', left: 'Low branch! Go left', right: 'Low branch! Go right',
    house: 'Taller than a house!', palm: 'Taller than the palms!', tower: 'Tallest thing in town!', birds: 'Birds live here now!',
    hens: ['Hens', 'Flap you upright'], bath: ['Bathtub', 'Water calms the sway'], granny: ['Granny', 'Holds everything tight'], balloons: ['Balloons', 'Float over holes'], pole: ['Boy with a pole', 'Lifts the cables'], horn: ['Loudspeaker', 'Clears the road'], monkey: ['Monkey', 'Catches what falls'], stall: ['Food stall', 'People climb aboard'], hut: ['House', 'A family moves in'], boat: ['Boat', 'Rides on water'], lamp: ['Lighthouse', 'Lights up the night'] },
  id: { drag: 'Geser untuk menyetir', things: 'barang', people: 'orang', phew: 'Fiuh!', oops: 'Aduh!', home: 'Kampung pertamamu!', again: 'Jalan lagi', nth: 'Kampung nomor', record: 'Paling tinggi!', top: 'Paling tinggi:', caught: 'Ditangkap monyet!', flap: 'Diselamatkan ayam!', wind: 'Pegangan, angin!', lifted: 'Terangkat!', honk: 'Tin tin!', float: 'Melayang!', sail: 'Mengapung!', guest: 'Ada yang naik', side: 'Kabel rendah! Ke pinggir', left: 'Dahan rendah! Ke kiri', right: 'Dahan rendah! Ke kanan',
    house: 'Lebih tinggi dari rumah!', palm: 'Lebih tinggi dari kelapa!', tower: 'Paling tinggi di kota!', birds: 'Burung pun mampir!',
    hens: ['Ayam', 'Menegakkan tumpukan'], bath: ['Bak mandi', 'Air meredam goyangan'], granny: ['Nenek', 'Memegang semuanya'], balloons: ['Balon', 'Melayang di atas lubang'], pole: ['Anak bergalah', 'Mengangkat kabel'], horn: ['Pengeras suara', 'Membuka jalan'], monkey: ['Monyet', 'Menangkap yang jatuh'], stall: ['Warung', 'Orang ikut naik'], hut: ['Rumah', 'Satu keluarga pindah'], boat: ['Perahu', 'Bisa lewat air'], lamp: ['Mercusuar', 'Menerangi malam'] },
};
let t = W.en;
export function speak(tag) { const l = String(tag || 'en').toLowerCase().split(/[-_]/)[0]; const k = l === 'in' ? 'id' : l; t = W[k] || W.en; return W[k] ? k : 'en'; }
export const say = (k) => t[k] ?? W.en[k] ?? k;
export const allWords = W;

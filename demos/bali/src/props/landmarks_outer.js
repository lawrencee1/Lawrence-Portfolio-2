// Small carved things that repeat along the Monkey Forest paths. Re-exported by landmarks.js.
import { Mesh } from '../mesh.js';
import { getMaterial, toGeometry } from '../registry.js';
import * as S from '../lib/outer_sculpt.js';
const prop = f => ctx => { const o = { m: new Mesh(), mesh() { return this.m; }, light() {} }; f(o.m, o); return { parts: [{ geometry: toGeometry(o.m), material: getMaterial('oStone', ctx) }] }; };
const seat = m => { S.surf(m.at(), S.KIND.stone, .55); m.box(0, .06, 0, .84, .4, .84, S.C.grey).box(0, .31, 0, .72, .12, .72, S.C.pale).box(0, .41, 0, .8, .1, .8, S.C.grey); };
const monkey = (pose, h, cloth) => prop(m => { seat(m); S.monkey(m, 0, .46, 0, 0, { h, pose, cloth, moss: .5 }); });
export const props = {
  oMonkeySit: monkey('sit', .95, true), oMonkeyBaby: monkey('baby', 1), oMonkeyFruit: monkey('fruit', .9), oMonkeyPray: monkey('pray', .95, true),
  oLantern: prop((m, o) => S.lantern(o, 0, 0, 0, 0)), oBin: prop(m => S.bin(m, 0, 0, 0, 0)),
};

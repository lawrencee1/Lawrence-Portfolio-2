import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../tools/pack.mjs';
test('nothing in the upload breaks the YouTube rules we can check here', () => assert.deepEqual(check().bad, []));

import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('YouTube: the SDK is the very first script, loaded plainly', () => assert.match(read('index.html').match(/<script[^>]*>/)[0], /^<script src="https:\/\/www\.youtube\.com\/game_api\/v1">$/));
test('YouTube: Esc is never swallowed', () => assert.match(read('js/main.js'), /if \(!\['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'\]\.includes\(e\.code\)[^;]*return;/));
test('YouTube: only relative paths', () => { for (const f of ['index.html', 'style.css']) assert.doesNotMatch(read(f), /(?:src|href)="\/|url\(["']?\//); });
test('no comment hides working code behind it on the same line', () => { for (const f of ['js/main.js', 'js/card.js', 'js/garage.js', 'js/rules.js', 'js/save.js', 'js/view/show.js', 'js/view/world.js']) for (const [i, l] of read(f).split('\n').entries()) { const m = l.match(/[^:'"`]\/\/ (.*)$/); if (m) assert.doesNotMatch(m[1], /;\s*(?:const|let|this\.|if \(|for \(|\$\()|=>/, `${f}:${i + 1}`); } });
test('the garage does not slide: an animated sheet makes some browsers stop drawing the game behind it', () => assert.doesNotMatch(read('style.css').match(/#garage \{[^}]*\}/)[0], /animation|transform|transition/));

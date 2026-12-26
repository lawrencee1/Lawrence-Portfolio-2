import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../tools/pack.mjs';
test('nothing in the upload breaks the YouTube rules we can check here', () => assert.deepEqual(check().bad, []));

import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('YouTube: the SDK is the very first script, loaded plainly', () => assert.match(read('index.html').match(/<script[^>]*>/)[0], /^<script src="https:\/\/www\.youtube\.com\/game_api\/v1">$/));
test('YouTube: Esc is never swallowed', () => assert.match(read('js/main.js'), /if \(!\['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'\]\.includes\(e\.code\)[^;]*return;/));
test('YouTube: only relative paths', () => { for (const f of ['index.html', 'style.css']) assert.doesNotMatch(read(f), /(?:src|href)="\/|url\(["']?\//); });

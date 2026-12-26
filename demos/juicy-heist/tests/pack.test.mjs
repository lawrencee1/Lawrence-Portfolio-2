import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../tools/pack.mjs';
test('nothing in the upload breaks the YouTube rules we can check here', () => assert.deepEqual(check().bad, []));

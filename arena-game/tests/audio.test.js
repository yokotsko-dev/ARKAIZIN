import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanAudio, audioMapUrls } from '../server/audio.js';

test('finds per-character enter, attack, and defend voice files with flat or folder names', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'aud-'));
  const game = join(dir, 'arena-game');
  const myAudio = join(dir, 'My Audio', 'characters');
  mkdirSync(join(game, 'assets', 'audio'), { recursive: true });
  mkdirSync(join(myAudio, 'reze'), { recursive: true });

  writeFileSync(join(myAudio, 'yuji_attack.mp3'), 'x');
  writeFileSync(join(myAudio, 'Satoru Gojo - enter.wav'), 'x');
  writeFileSync(join(myAudio, 'reze', 'defend.ogg'), 'x');
  writeFileSync(join(myAudio, 'random_noise.mp3'), 'x');

  const res = await scanAudio(game);
  assert.ok(res.voices.yuji?.attack);
  assert.ok(res.voices.gojo?.enter);
  assert.ok(res.voices.reze?.defend);
  assert.equal(res.unmatched.length, 1);

  const urls = audioMapUrls(res);
  assert.equal(urls.yuji.attack, '/assets/audio/characters/yuji/attack.mp3');
  assert.equal(urls.gojo.enter, '/assets/audio/characters/gojo/enter.wav');
  assert.equal(urls.reze.defend, '/assets/audio/characters/reze/defend.ogg');
});

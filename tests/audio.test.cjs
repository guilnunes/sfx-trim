const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const audio = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../dist/audio.js'), 'utf8'), audio);
const {cut, wav, demoSound} = audio;

for (const sr of [8000, 22050, 44100, 48000, 96000]) {
  for (const count of [1, 2]) {
    const channels = Array.from({length: count}, (_, i) =>
      new Float32Array(2 * sr).fill(i ? -0.25 : 0.5));
    for (const ms of [1, 10, 250, 500, 1000]) {
      for (const f of [0, 5, 500]) {
        test([sr + ' Hz', count + ' ch', ms + ' ms', f + ' ms fades'].join(', '), () => {
          const frames = Math.round(ms * sr / 1000);
          const a = 75;
          const tracks = cut({channels, sr}, {a, b: a + frames, fadeIn: f, fadeOut: f});
          const bytes = Buffer.from(wav(tracks, sr));
          assert.equal(bytes.length, 44 + frames * count * 2);
          assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
          assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
          assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
          assert.equal(bytes.readUInt16LE(20), 1);
          assert.equal(bytes.readUInt16LE(22), count);
          assert.equal(bytes.readUInt32LE(24), sr);
          assert.equal(bytes.readUInt16LE(34), 16);
          assert.equal(bytes.readUInt32LE(40), frames * count * 2);
          assert.equal(bytes.readInt16LE(44), f ? 0 : 16384);
          if (count === 2) assert.equal(bytes.readInt16LE(46), f ? 0 : -8192);
          assert.equal(bytes.readInt16LE(bytes.length - 2), f ? 0 : count === 1 ? 16384 : -8192);
          assert.equal(channels[0][a], 0.5);
        });
      }
    }
  }
}

test('Demo selection uses an exclusive end frame and an independent copy', () => {
  const s = demoSound();
  const a = Math.round(0.36 * s.sr), b = a + s.sr / 2;
  const clip = cut(s, {a, b, fadeIn: 0, fadeOut: 0});
  for (let i = 0; i < clip.length; i++) {
    assert.deepEqual(clip[i], s.channels[i].slice(a, b));
    assert.notEqual(clip[i].buffer, s.channels[i].buffer);
  }
});

// 把曲库导出为 JSON（供指法标注脚本使用）
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const file = path.join(__dirname, '..', 'docs', 'piano', 'piano-songs.js');
const code = fs.readFileSync(file, 'utf8');
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(code, ctx);
const S = ctx.window.PianoSongs;
const out = S.songs.map(s => ({
  id: s.id, name: s.name, cat: s.cat, bpm: s.bpm, beatsPerBar: s.beatsPerBar,
  beats: s.beats, bars: s.bars, key: s.key,
  rh: s.rhNotes.map(n => ({ beat: n.beat, dur: n.dur, midi: n.midi }))
}));
fs.writeFileSync(path.join(__dirname, 'songs_dump.json'), JSON.stringify(out, null, 1), 'utf8');
console.log('导出 %d 首曲目', out.length);
out.forEach(s => console.log('  %-14s %-12s %-16s bars=%d notes=%d', s.id, s.name, s.cat, s.bars, s.rh.length));

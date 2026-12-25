// 打印各曲目的推荐指法，供人工核对
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = path.join(__dirname, '..', 'docs', 'piano', 'piano-songs.js');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
const S = ctx.window.PianoSongs;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nm = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const only = process.argv[2];
S.songs.forEach(s => {
  if (only && s.id !== only) return;
  console.log('== ' + s.id + ' ' + s.name + ' [' + s.cat + '] key=' + s.key);
  const parts = [];
  s.rhNotes.forEach(n => parts.push(nm(n.midi) + ':' + n.finger));
  console.log('   ' + parts.join(' '));
});

// Writes the whole day's script from the first bell: crowd.json (simulated readers and bands) and
// board-day.txt (what is typed into the two real boards, and when).
//
//   node make-day.js <readers.json> <T0 HH:MM> <out folder>
//   NO_STRAP=1 node make-day.js …     when the strap board doesn't work: the simulator plays Layla's
//                                     band at the same times, and the reader is still the real board
//
// readers.json: { "LIVE-GATE-A": "<secret>", "LIVE-GATE-B": …, "LIVE-R204": …, … } (8 readers)
// Times below are minutes from T0. The plan's "Day script" section explains every line.
const fs = require('fs');
const path = require('path');
const [, , readersFile, t0, out] = process.argv;
if (!out) { console.error('Usage: node make-day.js <readers.json> <T0 HH:MM> <out folder>'); process.exit(1); }
const secrets = JSON.parse(fs.readFileSync(readersFile, 'utf8'));
const SERIALS = ['LIVE-GATE-A', 'LIVE-GATE-B', 'LIVE-R204', 'LIVE-R205', 'LIVE-R301', 'LIVE-R302', 'LIVE-R401', 'LIVE-R402'];
const missing = SERIALS.filter((s) => !secrets[s]);
if (missing.length) { console.error('No secret for', missing.join(', ')); process.exit(1); }

const base = Number(t0.slice(0, 2)) * 60 + Number(t0.slice(3));
const at = (min) => {
  const s = Math.round((base + min) * 60);
  return [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
};
const range = (from, to) => [at(from), at(to)];
const DAY_START = -base; // 00:00:00
const DAY_END = 24 * 60 - base - 1 / 60; // 23:59:59

const PERIODS = [[0, 25], [25, 50], [60, 85], [85, 110], [120, 145], [145, 170]];
const CLASSES = {
  '4/1': { room: 'LIVE-R204', lab: 3, students: ['0001', '0003', '0008', 'imp01', 'imp02', 'imp03', 'imp04'] },
  '4/2': { room: 'LIVE-R205', lab: 4, students: ['0005', 'imp05', 'imp06', 'imp07', 'imp08', 'imp09', 'imp10'] },
  '5/1': { room: 'LIVE-R301', lab: 5, students: ['0006', 'imp11', 'imp12', 'imp13', 'imp14', 'imp15'] },
  '5/2': { room: 'LIVE-R302', lab: 6, students: ['0002', 'imp16', 'imp17', 'imp18', 'imp19', 'imp20'] },
  'Prep 1/1': { room: 'LIVE-R401', lab: 1, students: ['0004', 'imp21', 'imp22', 'imp23', 'imp24', 'imp25'] },
  'Prep 1/2': { room: 'LIVE-R402', lab: 2, students: ['0007', 'imp26', 'imp27', 'imp28', 'imp29', 'imp30'] },
};
const mac = (id) => (id.startsWith('imp') ? `DC:0D:30:00:02:${id.slice(3)}` : `DC:0D:30:00:01:${id.slice(2)}`);

const HOME = new Set(['0002', '0006', 'imp05']); // Omar, Adam, imp05: not heard all day
const NO_BAND = new Set(['imp17']);
const REAL = '0001'; // Layla wears the real board
const GATE_AT = { '0007': 5, '0003': 56, '0005': 57 }; // Nour late; Youssef and Ziad come during the break

const bands = {};
let n = 0;
for (const { room, lab, students } of Object.values(CLASSES)) {
  for (const id of students) {
    if (id === REAL || HOME.has(id) || NO_BAND.has(id)) continue;
    const battery = id === 'imp16' ? 15 : 60 + (n % 40);
    const steps = [];
    const put = (min, heard) => steps.push({ min, heard });
    const gate = GATE_AT[id] ?? -20 + (n++ % 16) / 2; // arrivals spread over 8 minutes
    put(gate, { 'LIVE-GATE-B': -55 });
    put(gate + 1.5, {});
    const inRoom = { [room]: -60 };
    if (GATE_AT[id] === undefined) put(-5, inRoom);
    PERIODS.forEach(([from], i) => { if (from > gate) put(from, i + 1 === lab ? {} : inRoom); });
    put(50.5, {}); put(110.5, {}); // breaks in the yard, where there is no reader
    put(171 + (n % 4) / 2, { 'LIVE-GATE-B': -55 });
    put(174, {});
    const drop = (from, to) => { for (let i = steps.length - 1; i >= 0; i--) if (steps[i].min >= from && steps[i].min < to) steps.splice(i, 1); };

    if (id === '0007') put(12, inRoom); // first in the room 12 minutes in: late
    if (id === 'imp06') put(12, {}); // leaves the room after 12 of 25 minutes
    if (id === 'imp11') drop(-5, 25); // through the gate, then not in period 1
    if (id === 'imp13') { drop(25, 26); put(25, { [room]: -60, 'LIVE-R302': -75 }); } // heard through the wall
    if (id === 'imp14') { drop(25, 26); put(25, { 'LIVE-R302': -58, [room]: -78 }); } // in the wrong room
    if (id === '0004') { drop(85, 86); put(85, {}); } // Mariam's band isn't heard in period 4
    if (students === CLASSES['Prep 1/2'].students) { drop(120, 170); put(120, {}); } // exam elsewhere in 5 and 6

    steps.sort((a, b) => a.min - b.min);
    bands[mac(id)] = steps.map((s) => ({ at: at(s.min), heard: s.heard, battery }));
  }
}
bands['DC:0D:30:00:09:99'] = [{ at: at(-10), heard: { 'LIVE-GATE-B': -50 }, battery: 90 }, { at: at(-5), heard: {}, battery: 90 }]; // not registered

const readers = Object.fromEntries(SERIALS.map((s) => [s, { secret: secrets[s] }]));
// The real reader board: the gate until T0-8, Room 204 until T0+140, then the gate again.
readers['LIVE-GATE-A'].off = [range(DAY_START, -8), range(140, DAY_END)];
readers['LIVE-R204'].shadow = [range(-8, 140)];
readers['LIVE-R301'].off = [range(70, 86)]; // dies 10 minutes into period 3, back 1 minute after it ends
readers['LIVE-R302'].off = [range(65, 118)]; // dies in period 3, stays dead through period 4

if (process.env.NO_STRAP === '1') {
  const step = (min, heard, battery = 85) => ({ at: at(min), heard, battery });
  const gate = { 'LIVE-GATE-A': -55 };
  const room = { 'LIVE-R204': -60 };
  bands[mac(REAL)] = [
    step(-15, gate), step(-12, {}), step(-4, room), step(25, {}), step(37, room), step(50.5, {}),
    step(78, room, 18), step(81, {}), // A-BATT-1: 18 % for three minutes; 85 % again from period 4
    step(84, room), step(110.5, {}), step(119, room), step(140, {}), step(140.5, gate), step(143, {}),
  ];
  // Her readings go out under the gate's name too, but still no heartbeat: that stays the board's job.
  readers['LIVE-GATE-A'].shadow = readers['LIVE-GATE-A'].off;
  delete readers['LIVE-GATE-A'].off;
}

fs.writeFileSync(path.join(out, 'crowd.json'), JSON.stringify({ broker: 'mqtt://localhost:1883', everyMs: 5000, readers, bands }, null, 1));

const board = [];
const noStrap = process.env.NO_STRAP === '1';
const type = (min, name, ...cmds) => (noStrap && name === 'strap' ? [] : cmds).forEach((c, i) => board.push(`${at(min + i / 60)} ${name} ${c}`));
const become = (min, serial) => type(min, 'gateway', `set serial ${serial}`, `set secret ${secrets[serial]}`, 'save', 'reboot');
board.push('# the strap (Layla) comes in at the gate');
type(-15, 'strap', 'on');
type(-12, 'strap', 'off');
board.push('# the reader moves from the gate to Room 204');
become(-8, 'LIVE-R204');
type(-4, 'strap', 'on');
board.push('# period 2: 12 minutes late');
type(25, 'strap', 'off');
type(37, 'strap', 'on');
board.push('# period 3 is in the lab: power tests by hand, see the plan');
type(50.5, 'strap', 'off');
board.push('# period 4');
type(84, 'strap', 'on');
type(110.5, 'strap', 'off');
board.push('# period 5, then out through the gate');
type(119, 'strap', 'on');
become(140, 'LIVE-GATE-A');
type(143, 'strap', 'off');
fs.writeFileSync(path.join(out, 'board-day.txt'), board.join('\n') + '\n');
console.log(`T0 ${t0}: ${Object.keys(bands).length} simulated bands, ${board.filter((l) => !l.startsWith('#')).length} board commands; last bell ${at(170)}`);

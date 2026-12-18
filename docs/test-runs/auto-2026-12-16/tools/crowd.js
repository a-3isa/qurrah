// Plays every reader and band that isn't one of the two real ESP32 boards.
//
//   node crowd.js <crowd.json>        (run in the background)
//
// Each reader in the file logs in to the broker with its own serial and secret and publishes
// gw/<serial>/sightings every `everyMs`, exactly as the firmware does, including the empty
// heartbeat. The file is read again whenever it changes, so the day can be corrected live.
//
// crowd.json:
// {
//   "broker": "mqtt://localhost:1883", "everyMs": 5000,
//   "readers": { "LIVE-R204": { "secret": "...", "off": [["10:50","11:20"]] } },
//   "bands":   { "DC:0D:30:00:01:01": [
//       { "at": "09:20", "heard": { "LIVE-GATE-A": -55 }, "battery": 80 },
//       { "at": "09:22", "heard": {} } ] }
// }
// Times are Cairo HH:MM or HH:MM:SS. A band is where its latest step (at <= now) puts it; before
// its first step it isn't heard. `heard` may name several readers (heard through a wall).
// `off` is when a reader is silent: no readings and no heartbeat.
// `shadow` is when the real board is playing this serial: only the simulated children it would
// also hear are sent, and never a heartbeat, so a dead board still shows as dead when the room is empty.
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const repo = process.env.REPO || 'D:/school-system/school-system-auto';
const { connect } = createRequire(path.join(repo, 'apps/api/package.json'))('mqtt');

const file = process.argv[2];
if (!file) {
  console.error('Usage: node crowd.js <crowd.json>');
  process.exit(1);
}

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const now = () => clock.format(new Date());
const full = (t) => (t.length === 5 ? `${t}:00` : t);
const log = (...a) => console.log(now(), ...a);

let conf;
let stamp = 0;
function load() {
  const m = fs.statSync(file).mtimeMs;
  if (m === stamp) return;
  try {
    conf = JSON.parse(fs.readFileSync(file, 'utf8'));
    stamp = m;
    log(`loaded: ${Object.keys(conf.readers).length} readers, ${Object.keys(conf.bands).length} bands`);
  } catch (e) {
    if (!conf) throw e;
    log('crowd.json is not valid, keeping the last one:', e.message);
  }
}

const clients = new Map(); // serial -> { client, secret }
function clientFor(serial, secret) {
  const have = clients.get(serial);
  if (have && have.secret === secret) return have.client;
  if (have) have.client.end(true);
  const client = connect(conf.broker, { username: serial, password: secret, clientId: `crowd-${serial}`, reconnectPeriod: 5000, reconnectOnConnackError: true, queueQoSZero: false });
  client.on('connect', () => log(serial, 'connected'));
  client.on('error', (e) => log(serial, 'error:', e.message));
  clients.set(serial, { client, secret });
  return client;
}

const within = (ranges, t) => (ranges || []).some(([from, to]) => full(from) <= t && t < full(to));

const last = new Map(); // serial -> what was last logged, so the log shows changes only
function send() {
  load();
  const t = now();
  const heardBy = new Map(Object.keys(conf.readers).map((s) => [s, []]));
  for (const [mac, steps] of Object.entries(conf.bands)) {
    let step;
    for (const s of steps) if (full(s.at) <= t && (!step || full(s.at) >= full(step.at))) step = s;
    if (!step) continue;
    for (const [serial, rssi] of Object.entries(step.heard)) {
      if (!heardBy.has(serial)) continue;
      heardBy.get(serial).push({ mac, rssi: rssi + Math.round(Math.random() * 4 - 2), at: Date.now(), battery: step.battery ?? 85 });
    }
  }
  for (const [serial, reader] of Object.entries(conf.readers)) {
    const off = within(reader.off, t);
    const shadow = within(reader.shadow, t);
    const client = clientFor(serial, reader.secret);
    const sightings = heardBy.get(serial);
    const state = off ? 'OFF' : `${sightings.length} bands${shadow ? ' (beside the real board)' : ''}`;
    if (last.get(serial) !== state) log(serial, state);
    last.set(serial, state);
    if (off || !client.connected || (shadow && !sightings.length)) continue;
    client.publish(`gw/${serial}/sightings`, JSON.stringify({ firmware: 'crowd', sightings }), { qos: 1 });
  }
}

load();
send();
setInterval(send, conf.everyMs || 5000);

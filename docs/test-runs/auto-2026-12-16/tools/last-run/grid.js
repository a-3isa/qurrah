// Finds a clash-free Tuesday grid keeping each class's planned subjects (multiset) and the ruled teacher map.
const plan = {
  '4/1': ['Math', 'English', 'Science', 'Arabic', 'Math', 'Arabic'],
  '4/2': ['English', 'Math', 'Arabic', 'Science', 'Arabic', 'Math'],
  '5/1': ['Arabic', 'Math', 'English', 'Math', 'Science', 'English'],
  '5/2': ['Math', 'Arabic', 'Math', 'English', 'English', 'Science'],
  'Prep 1/1': ['Science', 'Arabic', 'Math', 'English', 'Math', 'Arabic'],
  'Prep 1/2': ['Math', 'Science', 'English', 'Arabic', 'Arabic', 'English'],
};
const T = {
  '4/1': { Math: 'hana', English: 'karim', Arabic: 'mona', Science: 'hana' },
  '4/2': { Math: 'hana', English: 'karim', Arabic: 'mona', Science: 'hana' },
  '5/1': { Math: 'sherif', English: 'karim', Arabic: 'mona', Science: 'tarek' },
  '5/2': { Math: 'sherif', English: 'karim', Arabic: 'mona', Science: null },
  'Prep 1/1': { Math: 'sherif', English: 'tarek', Arabic: 'rasha', Science: 'tarek' },
  'Prep 1/2': { Math: 'rasha', English: 'tarek', Arabic: 'rasha', Science: 'tarek' },
};
const classes = Object.keys(plan);
const left = Object.fromEntries(classes.map((c) => [c, [...plan[c]]]));
const grid = Object.fromEntries(classes.map((c) => [c, []]));
function solve(p, ci, used, labs) {
  if (p === 6) return true;
  if (ci === classes.length) return solve(p + 1, 0, new Set(), 0);
  const c = classes[ci];
  // prefer the planned subject for this period first
  const opts = [...new Set([plan[c][p], ...left[c]])].filter((s) => left[c].includes(s));
  for (const s of opts) {
    const t = T[c][s];
    if (t && used.has(t)) continue;
    if (s === 'Science' && labs >= 2) continue;
    left[c].splice(left[c].indexOf(s), 1);
    grid[c][p] = s;
    if (t) used.add(t);
    if (solve(p, ci + 1, used, labs + (s === 'Science' ? 1 : 0))) return true;
    if (t) used.delete(t);
    left[c].push(s);
  }
  return false;
}
console.log(solve(0, 0, new Set(), 0) ? 'solved' : 'NO SOLUTION');
for (const c of classes) console.log(c.padEnd(9), grid[c].map((s) => `${s}(${T[c][s] ?? '-'})`).join(' | '));
require('fs').writeFileSync(__dirname + '/grid.json', JSON.stringify({ grid, T }, null, 1));

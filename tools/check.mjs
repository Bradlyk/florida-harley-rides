// Safety check for the Florida Harley Rides guide. Run before every publish:
//   node tools/check.mjs
// Exits 0 when the page script runs and the data is well formed, 1 otherwise.
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const m = html.match(/<script>([\s\S]*)<\/script>/);
const errs = [];
if (!m) { console.error('FAIL: no inline script found'); process.exit(1); }
// A stand-in for the browser that accepts anything, so the whole script can run.
const blob = () => new Proxy(function () {}, {
  get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === 'then' ? undefined : blob(),
  apply: () => blob(), construct: () => blob(), set: () => true,
});
const ctx = { console: { log() {}, warn() {}, error() {} }, Date, Math, JSON, Promise, URL, URLSearchParams, Intl,
  setTimeout() {}, clearTimeout() {}, setInterval() {}, requestAnimationFrame() {}, encodeURIComponent, decodeURIComponent,
  document: blob(), navigator: blob(), localStorage: blob(), fetch: () => new Promise(() => {}),
  location: { hash: '', href: 'http://x/', search: '', origin: 'http://x' }, history: blob(), parent: blob(), top: blob(),
  addEventListener() {}, removeEventListener() {}, scrollTo() {}, matchMedia: () => blob(), ResizeObserver: blob(),
  IntersectionObserver: blob(), Blob: blob(), innerWidth: 390, innerHeight: 800 };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
let d;
try {
  vm.runInNewContext(m[1] + '\n;globalThis.__d={EVENTS,RALLIES,STOPS,RIDES,REGIONS};', ctx, { timeout: 10000 });
  d = ctx.__d;
} catch (e) { console.error('FAIL: page script does not run: ' + e.message); process.exit(1); }
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(new Date(s + 'T12:00:00'));
const isTime = s => s === undefined || /^\d\d:\d\d$/.test(s);
const isUrl = s => typeof s === 'string' && /^https:\/\/[^\s'"<>]+$/.test(s);
const text = s => typeof s === 'string' && s.trim().length > 0 && !/[<>]/.test(s);
const stopIds = new Set(d.STOPS.map(s => s.id)), rideIds = new Set(d.RIDES.map(r => r.id));
d.EVENTS.forEach((e, i) => {
  const at = `EVENTS[${i}] ${e.n || ''}: `;
  if (!isDate(e.d)) errs.push(at + 'bad d');
  if (e.e !== undefined && (!isDate(e.e) || e.e < e.d)) errs.push(at + 'bad e');
  if (!isTime(e.st) || !isTime(e.en)) errs.push(at + 'bad st/en');
  for (const k of ['n', 'where', 'q', 'note']) if (!text(e[k])) errs.push(at + 'bad ' + k);
  if (!['Bike', 'Music'].includes(e.type)) errs.push(at + 'bad type');
  if (!['Confirmed', 'Per Artist', 'Expected', 'Unverified'].includes(e.status)) errs.push(at + 'bad status');
  if (!isUrl(e.src)) errs.push(at + 'bad src');
  if (e.add !== undefined && !isDate(e.add)) errs.push(at + 'bad add');
  if (e.stop && !stopIds.has(e.stop)) errs.push(at + 'unknown stop ' + e.stop);
  if (e.ride && !rideIds.has(e.ride)) errs.push(at + 'unknown ride ' + e.ride);
});
const seen = new Set();
d.RALLIES.forEach((r, i) => {
  const at = `RALLIES[${i}] ${r.id || ''}: `;
  if (!/^[a-z0-9-]+$/.test(r.id || '') || seen.has(r.id)) errs.push(at + 'bad or duplicate id'); seen.add(r.id);
  if (!isDate(r.s) || !isDate(r.e) || r.e < r.s) errs.push(at + 'bad s/e');
  for (const k of ['dates', 'n', 'where', 'q', 'frm', 'status']) if (!text(r[k])) errs.push(at + 'bad ' + k);
  if (!isUrl(r.url)) errs.push(at + 'bad url');
  if (!Array.isArray(r.w)) errs.push(at + 'w must be a list');
  if (r.wx !== undefined && !(Array.isArray(r.wx) && r.wx.length === 5)) errs.push(at + 'bad wx');
  if (r.add !== undefined && !isDate(r.add)) errs.push(at + 'bad add');
});
d.STOPS.forEach(s => { if (!d.REGIONS.includes(s.region)) errs.push('STOPS ' + s.id + ': bad region'); if (s.add !== undefined && !isDate(s.add)) errs.push('STOPS ' + s.id + ': bad add'); });
d.RIDES.forEach(r => (r.e || []).forEach(id => { if (!stopIds.has(id)) errs.push('RIDES ' + r.id + ': unknown stop ' + id); }));
if (d.RIDES.length < 34) errs.push('rides went missing: ' + d.RIDES.length);
if (d.STOPS.length < 96) errs.push('places went missing: ' + d.STOPS.length);
if (d.RALLIES.length < 27) errs.push('rallies went missing: ' + d.RALLIES.length);
if (errs.length) { console.error('FAIL\n' + errs.join('\n')); process.exit(1); }
console.log(`OK: ${d.RIDES.length} rides, ${d.STOPS.length} places, ${d.EVENTS.length} events, ${d.RALLIES.length} rallies`);

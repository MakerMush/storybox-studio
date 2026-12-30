// node test/flats.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const read = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace(/<\/?script>/g, '');
const win = {};
const G = (() => {
  const src = read('Clipper.html') + '\n;var ClipperLib = window.ClipperLib || (typeof ClipperLib !== "undefined" ? ClipperLib : null);\n' + read('FlatsGeo.html') + '\nreturn FlatsGeo;';
  return new Function('window', 'document', 'module', src)(win, {}, undefined);
})();

const cfg = G.config({ ply_thickness_in: '0.18', floor_slot_positions: '1/6, 1/2, 5/6' });
const part = (id, t, x, y, w, h, extra) => Object.assign({ id, t, x, y, w, h }, extra);
const flat = (parts, cov = [true, true, true]) => ({ cov, parts });
const level = (r, label) => r.checks.find((c) => c.label === label).level;
const near = (a, b) => assert(Math.abs(a - b) < 0.001, a + ' != ' + b);

// A full-width flat with a hill and a window: one piece, three fingers, true size.
let r = G.build(flat([part(1, 'building', 4, 0, 6, 8), part(2, 'window', 6, 3, 2, 2)]), cfg);
assert(r.ok, JSON.stringify(r.checks));
assert.strictEqual(r.pieces.length, 1);
assert.strictEqual(r.pieces[0].fingers, 3);
assert.strictEqual(r.pieces[0].holes.length, 1);
let b = G.bounds(r.pieces);
near(b.x0, 0); near(b.x1, 18); near(b.y0, -0.2); near(b.y1, 10);
const svg = G.toSVG(r.pieces);
assert(svg.includes('width="18in" height="10.2in" viewBox="0 0 18 10.2"'), svg);
assert(svg.includes('stroke="#FF0000" stroke-width="0.001"'));
assert.strictEqual((svg.match(/<path /g) || []).length, 1);
const xs = r.pieces[0].outer.filter((q) => q.Y === -2000).map((q) => q.X / 10000).sort((a, c) => a - c);
assert.deepStrictEqual(xs, [2.5, 3.5, 8.5, 9.5, 14.5, 15.5]);

// Left + right only: two pieces, one finger each, wobble warning.
r = G.build(flat([part(1, 'hill', 0, 0, 5, 4), part(2, 'hill', 13, 0, 5, 4)], [true, false, true]), cfg);
assert(r.ok, JSON.stringify(r.checks));
assert.strictEqual(r.pieces.length, 2);
assert.strictEqual(level(r, 'Joined to floor or wall'), 'warn');

// Tall part on the left wall gets a tab, 15 to 15.75 in up, one ply deep.
r = G.build(flat([part(1, 'building', 0, 0, 2, 15)]), cfg);
assert(r.ok, JSON.stringify(r.checks));
assert.strictEqual(r.pieces[0].tabs, 1);
near(G.bounds(r.pieces).x0, -0.2);

// The notch height comes from Settings.
const low = G.config({ wall_tab_height_in: '10' });
assert.strictEqual(G.build(flat([part(1, 'building', 0, 0, 2, 9)]), low).pieces[0].tabs, 1);

// Problems block export.
r = G.build(flat([part(1, 'circle', 7, 8, 3, 3)]), cfg);
assert.strictEqual(level(r, 'Joined to floor or wall'), 'error');
r = G.build(flat([part(1, 'building', 4, 0, 6, 8), part(2, 'window', 3, 3, 2, 2)]), cfg);
assert.strictEqual(level(r, 'Cutouts'), 'error');
r = G.build(flat([part(1, 'building', 4, 0, 6, 8), part(2, 'window', 4.1, 3, 2, 2)]), cfg);
assert.strictEqual(level(r, 'Thin parts'), 'error');
r = G.build(flat([part(1, 'building', 4, 0, 0.2, 8)]), cfg);
assert.strictEqual(level(r, 'Thin parts'), 'error');
// Two shapes meeting at a sliver make a neck.
r = G.build(flat([part(1, 'building', 4, 0, 4, 4), part(2, 'building', 7.9, 3.9, 4, 4)]), cfg);
assert.strictEqual(level(r, 'Thin parts'), 'error', JSON.stringify(r.checks));

// Sharp tips (spire, tree, triangle) are not "thin parts".
r = G.build(flat([part(1, 'spire', 4, 0, 1, 11.5), part(2, 'tree', 8, 0, 2, 9), part(3, 'tri', 12, 0, 4, 3.5)]), cfg);
assert(r.ok, JSON.stringify(r.checks));

// Shapes snapped edge to edge fuse into one outline.
r = G.build(flat([part(1, 'building', 2, 0, 3, 5), part(2, 'building', 5, 0, 3, 7), part(3, 'bar', 2, 5, 3, 1)]), cfg);
assert(r.ok, JSON.stringify(r.checks));
assert.strictEqual(r.pieces.length, 1);
assert.strictEqual(r.pieces[0].holes.length, 0);

// No thirds, or no shapes, never exports.
assert(!G.build(flat([], [false, false, false]), cfg).ok);
assert(!G.build(flat([]), cfg).ok);
console.log('flats geometry: all tests passed');
if (process.argv[2]) fs.writeFileSync(process.argv[2], svg);

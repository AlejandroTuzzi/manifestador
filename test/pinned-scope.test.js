import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// Runs the scope helpers from workspace-pin.js against a stubbed pin.
function scopeHelpers(pinned) {
  const source = read('public/workspace-pin.js');
  const start = source.indexOf('function pinnedHasMember(');
  const end = source.indexOf('// Imports skip the editor');
  const factory = new Function('pinnedWorkspace', 'MEMBERSHIP_ENTITIES', 'tr',
    `${source.slice(start, source.indexOf('\n}\n', start) + 3)}${source.slice(source.indexOf('// While something is pinned'), end)}return { inPinnedScope, pinnedScope, pinnedEmptyText };`);
  return factory(() => pinned, { character: { field: 'characterIds' }, element: { field: 'elementIds' } }, (key, params) => `${key}:${params?.name}`);
}

test('a pinned series or project limits character and location choosers to its members', () => {
  const characters = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const pinned = { kind: 'series', label: 'Kiss', item: { id: 's1', characterIds: ['a'], elementIds: ['e1'] } };
  const scoped = scopeHelpers(pinned);
  assert.deepEqual(scoped.pinnedScope('character', characters).map((c) => c.id), ['a']);
  // A field that already points to an outside character keeps it.
  assert.deepEqual(scoped.pinnedScope('character', characters, 'c').map((c) => c.id), ['a', 'c']);
  assert.deepEqual(scoped.pinnedScope('element', [{ id: 'e1' }, { id: 'e2' }]).map((e) => e.id), ['e1']);
  assert.equal(scoped.pinnedEmptyText('character', 'none'), 'pin.noCharacters:Kiss');
  const free = scopeHelpers(null);
  assert.equal(free.pinnedScope('character', characters).length, 3);
  assert.equal(free.pinnedEmptyText('element', 'none'), 'none');
});

test('every chooser uses the pinned scope and imports join the pinned item', () => {
  const app = read('public/app.js');
  assert.match(app, /items: \(\) => pinnedScope\('character', state\.characters\)/);
  assert.match(app, /items: \(\) => pinnedScope\('element', state\.elements\)/);
  assert.match(app, /const characters = pinnedScope\('character', state\.characters\);\n  charSel\.innerHTML/);
  assert.match(app, /pinnedScope\('element', state\.elements, ownerId\) : pinnedScope\('character', state\.characters, ownerId\)/);
  assert.match(app, /pinnedScope\('character', state\.characters, ch\.characterId\)/);
  assert.match(app, /const pinned = await joinPinnedAfterCreate\('character', created\.id\);/);
  assert.match(read('public/distinctive-elements.js'), /return pinnedScope\('character', state\.characters\)\.flatMap/);
  assert.match(read('public/workspace-pin.js'), /renderProjects\(\);\n  renderAssetFilterOptions\(\);/);
  for (const locale of ['es', 'en']) {
    const text = read(`public/locales/${locale}.js`);
    for (const key of ['pin.noCharacters', 'pin.noElements', 'pin.noOwners']) assert.equal(text.split(`"${key}"`).length - 1, 1, `${locale}: ${key}`);
  }
});

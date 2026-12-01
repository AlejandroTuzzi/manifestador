import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { applyCharacterMemberships } from '../lib/character-memberships.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('locations and objects join series and projects through elementIds', () => {
  const items = [{ id: 's1', elementIds: [] }, { id: 's2', elementIds: ['e1'], characterIds: ['e1'] }, { id: 'done', archived: true, elementIds: [] }];
  const { items: next, changed } = applyCharacterMemberships(items, 'e1', { s1: true, s2: false, done: true }, { field: 'elementIds' });
  assert.deepEqual(next.map((item) => item.elementIds), [['e1'], [], []]);
  assert.deepEqual(next[1].characterIds, ['e1']);
  assert.deepEqual(changed.map((item) => item.id), ['s1', 's2']);
  const server = read('server.js');
  assert.match(server, /const field = MEMBERSHIP_FIELDS\[base\];/);
  assert.match(server, /elementIds: \(project\.elementIds \|\| \[\]\)\.filter\(\(elementId\) => elementId !== id\)/);
  assert.match(server, /'workspaceProjectElementMissing'/);
});

function pinContext({ pin = null, storage = {} } = {}) {
  const elements = new Map();
  const element = (selector) => {
    if (!elements.has(selector)) elements.set(selector, { innerHTML: '', value: '', textContent: '', hidden: false, addEventListener() {}, querySelector: () => ({ addEventListener() {} }) });
    return elements.get(selector);
  };
  const requests = [], toasts = [], renders = [];
  const state = {
    series: [{ id: 's1', title: 'Serie A', characterIds: ['c1'], elementIds: [], assetKeys: [] }, { id: 's2', title: 'Serie B', characterIds: [], elementIds: [], assetKeys: [] },
      { id: 'sx', title: 'Cerrada', archived: true, characterIds: [], elementIds: [], assetKeys: [] }],
    workspaceProjects: [{ id: 'p1', name: 'Proyecto', characterIds: [], elementIds: [], assetKeys: [] }],
    characters: [{ id: 'c1', name: 'Observador' }, { id: 'c2', name: 'Lauti' }],
    elements: [{ id: 'e1', name: 'Bar' }],
    characterFilterSeriesId: 'old', characterFilterProjectId: '', elementFilterSeriesId: '', elementFilterProjectId: '',
    workspacePin: pin
  };
  const replaceWorkspaceProject = async (updated) => { state.workspaceProjects = state.workspaceProjects.map((item) => item.id === updated.id ? updated : item); };
  const context = vm.createContext({
    state, $: element, $$: () => [], document: { querySelector: () => null },
    tr: (key, vars = {}) => [key, ...Object.values(vars)].join('|'), trn: (key, count, vars = {}) => [key, count, ...Object.values(vars)].join('|'),
    esc: (value) => String(value), IC: (name) => `<i:${name}>`, contentIsVisible: (item) => !item.nsfw,
    toast: (message, kind) => toasts.push([message, kind]),
    localStorage: { setItem: (key, value) => { storage[key] = value; }, removeItem: (key) => { delete storage[key]; } },
    api: async (url, options) => {
      requests.push({ url, body: JSON.parse(JSON.stringify(options.body)) });
      if (url.includes('/memberships')) {
        const [, base, ownerId] = /^\/api\/(characters|elements|prompts)\/([a-z0-9]+)\/memberships$/.exec(url);
        const field = { characters: 'characterIds', elements: 'elementIds', prompts: 'promptIds' }[base];
        const apply = (item, on) => ({ ...item, [field]: on ? [...new Set([...(item[field] || []), ownerId])] : (item[field] || []).filter((id) => id !== ownerId) });
        const series = Object.entries(options.body.series || {}).map(([id, on]) => apply(state.series.find((item) => item.id === id), on));
        const projects = Object.entries(options.body.projects || {}).map(([id, on]) => apply(state.workspaceProjects.find((item) => item.id === id), on));
        return { series, projects };
      }
      const [, kind, id] = /^\/api\/(series|projects)\/([a-z0-9]+)\/assets$/.exec(url);
      const list = kind === 'series' ? state.series : state.workspaceProjects;
      return { ...list.find((item) => item.id === id), assetKeys: options.body.keys };
    },
    renderSeries: () => renders.push('series'), renderProjects: () => renders.push('projects'), renderCharacters: () => renders.push('characters'),
    renderElements: () => renders.push('elements'), renderAssetsGrid: () => renders.push('assets'), renderAssetFilterOptions: () => renders.push('assetFilters'), renderPromptsPanel: () => renders.push('prompts'),
    updateAssetSelection: () => {}, replaceWorkspaceProject
  });
  vm.runInContext(read('public/character-memberships.js'), context);
  vm.runInContext(read('public/workspace-pin.js'), context);
  return { context, state, requests, toasts, renders, storage, element };
}

test('with a series pinned, editors offer only it and new owners start in it', () => {
  const { context, state } = pinContext({ pin: { kind: 'series', id: 's2' } });
  assert.equal(context.pinnedWorkspace().label, 'Serie B');
  state.characterMembershipDraft = context.characterMembershipDraft('');
  assert.deepEqual([...state.characterMembershipDraft], ['series:s2']);
  const html = context.characterMembershipEditorHtml('');
  assert.match(html, /data-membership="series:s2" checked/);
  assert.doesNotMatch(html, /Serie A|Proyecto/);
  assert.match(html, /pin\.editorHint/);
  // An existing member of Serie A keeps it: only the pinned series is ever sent.
  state.characterMembershipDraft = context.characterMembershipDraft('c1');
  state.characterMembershipDraft.add('series:s2');
  assert.deepEqual(JSON.parse(JSON.stringify(context.characterMembershipChanges('c1'))), { series: { s2: true }, projects: {} });
  state.elementMembershipDraft = context.elementMembershipDraft('');
  assert.deepEqual([...state.elementMembershipDraft], ['series:s2']);
  // A completed or missing pin counts as nothing pinned.
  state.workspacePin = { kind: 'series', id: 'sx' };
  assert.equal(context.pinnedWorkspace(), null);
  state.workspacePin = { kind: 'project', id: 'gone' };
  assert.equal(context.pinnedWorkspace(), null);
});

test('pinning filters characters and locations by default and unpinning clears those filters', () => {
  const { context, state, storage, renders } = pinContext();
  context.setWorkspacePin('project', 'p1');
  assert.deepEqual(JSON.parse(storage.manifestadorWorkspacePin), { kind: 'project', id: 'p1' });
  assert.deepEqual([state.characterFilterSeriesId, state.characterFilterProjectId, state.elementFilterSeriesId, state.elementFilterProjectId], ['', 'p1', '', 'p1']);
  assert.ok(['characters', 'elements', 'series', 'projects', 'assets'].every((name) => renders.includes(name)));
  state.elementFilterProjectId = '';
  state.characterFilterSeriesId = 's1';
  context.setWorkspacePin(null, '');
  assert.equal(storage.manifestadorWorkspacePin, undefined);
  assert.deepEqual([state.characterFilterSeriesId, state.characterFilterProjectId], ['s1', '']);
  context.clearWorkspacePin();
  assert.equal(state.workspacePin, null);
});

test('assets go straight to the pinned item and projects skip files they cannot hold', async () => {
  const { context, state, requests, toasts } = pinContext({ pin: { kind: 'project', id: 'p1' } });
  assert.equal(await context.assignAssetsToPinned(['generated/a.png', 'characters/c1/x.png', 'generated/a.png']), true);
  assert.deepEqual(requests[0], { url: '/api/projects/p1/assets', body: { keys: ['generated/a.png'] } });
  assert.deepEqual(JSON.parse(JSON.stringify(state.workspaceProjects[0].assetKeys)), ['generated/a.png']);
  assert.equal(context.pinnedHasAsset('generated/a.png'), true);
  assert.equal(await context.assignAssetsToPinned(['characters/c1/x.png']), false);
  assert.equal(requests.length, 1);
  assert.equal(toasts.at(-1)[1], 'err');
  state.workspacePin = { kind: 'series', id: 's1' };
  assert.equal(context.pinnedAcceptsAsset('characters/c1/x.png'), true);
  await context.assignAssetsToPinned(['characters/c1/x.png']);
  assert.deepEqual(requests[1], { url: '/api/series/s1/assets', body: { keys: ['characters/c1/x.png'] } });
});

test('characters and locations are assigned to the pinned item with one click', async () => {
  const { context, state, requests, renders } = pinContext({ pin: { kind: 'series', id: 's2' } });
  assert.match(context.pinnedOwnerButtonHtml('character', 'c2', 'data-act'), /data-act="pinned" title="pin\.assignTitle\|pin\.assignSeries\|Serie B"/);
  assert.equal(await context.assignOwnerToPinned('character', 'c2'), true);
  assert.deepEqual(requests[0], { url: '/api/characters/c2/memberships', body: { series: { s2: true }, projects: {} } });
  assert.deepEqual(state.series[1].characterIds, ['c2']);
  assert.match(context.pinnedOwnerButtonHtml('character', 'c2', 'data-act'), /disabled>.*pin\.alreadyIn/);
  state.workspacePin = { kind: 'project', id: 'p1' };
  await context.assignOwnerToPinned('element', 'e1');
  assert.deepEqual(requests[1], { url: '/api/elements/e1/memberships', body: { series: {}, projects: { p1: true } } });
  assert.deepEqual(state.workspaceProjects[0].elementIds, ['e1']);
  assert.ok(renders.includes('elements'));
  assert.equal(context.workspacePinButtonHtml('series', state.series[2]), '');
  assert.match(context.workspacePinButtonHtml('project', state.workspaceProjects[0]), /aria-pressed="true">.*pin\.unpin/);
});

test('saving a prompt can assign it to the pinned project or series', async () => {
  const { context, state, requests, toasts, element } = pinContext({ pin: { kind: 'project', id: 'p1' } });
  context.renderPromptEditorPin('');
  assert.equal(element('#promptEditorPinRow').hidden, false);
  assert.equal(element('#promptEditorPinned').checked, true);
  assert.equal(element('#promptEditorPinLabel').textContent, 'pin.promptProject|Proyecto');
  await context.savePromptPinMembership('pr1');
  assert.deepEqual(requests[0], { url: '/api/prompts/pr1/memberships', body: { series: {}, projects: { p1: true } } });
  assert.deepEqual(JSON.parse(JSON.stringify(state.workspaceProjects[0].promptIds)), ['pr1']);
  assert.equal(toasts.at(-1)[0], 'pin.promptAssigned|Proyecto');
  // Editing it again shows it checked; unchecking removes it; an unchanged box sends nothing.
  context.renderPromptEditorPin('pr1');
  assert.equal(element('#promptEditorPinned').checked, true);
  await context.savePromptPinMembership('pr1');
  assert.equal(requests.length, 1);
  element('#promptEditorPinned').checked = false;
  await context.savePromptPinMembership('pr1');
  assert.deepEqual(requests[1].body, { series: {}, projects: { p1: false } });
  assert.deepEqual(JSON.parse(JSON.stringify(state.workspaceProjects[0].promptIds)), []);
  // The quick panel filter keeps only prompts of the pinned item when switched on.
  state.workspaceProjects[0].promptIds = ['pr2'];
  assert.equal(context.promptInPinnedFilter({ id: 'pr1' }), true);
  state.promptQuickPinnedOnly = true;
  assert.equal(context.promptInPinnedFilter({ id: 'pr1' }), false);
  assert.equal(context.promptInPinnedFilter({ id: 'pr2' }), true);
  // Nothing pinned: no checkbox and no request.
  state.workspacePin = null;
  context.renderPromptEditorPin('');
  assert.equal(element('#promptEditorPinRow').hidden, true);
  await context.savePromptPinMembership('pr1');
  assert.equal(requests.length, 2);
  assert.equal(context.promptInPinnedFilter({ id: 'pr1' }), true);
});

test('the server stores prompt memberships and cleans them up', () => {
  const server = read('server.js');
  assert.match(server, /\/api\\\/\(characters\|elements\|prompts\)\\\/\(\[a-z0-9\]\+\)\\\/memberships/);
  assert.match(server, /p\.startsWith\('\/api\/prompts\/'\) && !p\.endsWith\('\/memberships'\) && req\.method === 'PUT'/);
  assert.match(server, /promptIds: \(project\.promptIds \|\| \[\]\)\.filter\(\(promptId\) => promptId !== id\)/);
  assert.match(read('lib/character-memberships.js'), /prompts: 'promptIds'/);
  assert.match(read('lib/closed-associations.js'), /'promptIds'/);
  const app = read('public/app.js'), html = read('public/index.html');
  assert.match(app, /renderPromptEditorPin\(prompt\?\.id \|\| ''\);/);
  assert.match(app, /try \{ await savePromptPinMembership\(savedId\); \} catch/);
  assert.match(app, /&& promptInPinnedFilter\(pr\)/);
  assert.match(html, /id="promptEditorPinRow" hidden/);
  for (const locale of ['es', 'en']) assert.ok(read(`public/locales/${locale}.js`).includes('"errors.workspacePromptMissing"'), locale);
});

test('the pinned character is gone and the pinned series or project is wired everywhere', () => {
  const app = read('public/app.js'), core = read('public/app-core.js'), html = read('public/index.html');
  for (const source of [app, core, read('public/distinctive-elements.js')]) {
    assert.doesNotMatch(source, /pinnedChar\(|state\.pinnedId|applyPinnedCharacterPhotos|state\.characterVariantId|setPinned\(/);
  }
  assert.doesNotMatch(html, /pinnedHint|characterVariantRow|create\.character\.pinnedTitle/);
  assert.ok(html.indexOf('src="character-memberships.js"') < html.indexOf('src="workspace-pin.js"'));
  assert.ok(html.indexOf('src="workspace-pin.js"') < html.indexOf('src="app.js"'));
  for (const id of ['btnPinnedSelected', 'pinnedSelectedLabel', 'elementFilterSeries', 'elementFilterProject', 'pinnedLabel']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(app, /pinnedWorkspace\(\) \? pinnedOwnerButtonHtml\('character', c\.id, 'data-act'\)/);
  assert.match(app, /pinnedOwnerButtonHtml\('element', el\.id, 'data-eact'\)/);
  assert.match(app, /if \(act === 'pinned'\) assignOwnerToPinned\('character', c\.id\);/);
  assert.match(app, /if \(act === 'pinned'\) assignOwnerToPinned\('element', el\.id\);/);
  assert.match(app, /\$\{assetAssociationButtonsHtml\(a\.key\)\}/);
  assert.match(app, /\$\{lightboxAssociationButtonsHtml\(key\)\}/);
  assert.match(app, /assignAssetsToPinned\(\[\.\.\.state\.selectedAssets\]\)/);
  assert.match(app, /\$\{workspacePinButtonHtml\('series', s\)\}/);
  assert.match(app, /\$\{workspacePinButtonHtml\('project', project\)\}/);
  assert.match(app, /\$\{elementMembershipEditorHtml\(id \|\| ''\)\}/);
  assert.match(app, /await saveElementMemberships\(created\.id\)/);
  assert.match(app, /&& elementInGroupFilters\(el\)\)/);
  assert.match(app, /if \(state\.workspacePin && !pinnedWorkspace\(\)\) clearWorkspacePin\(\);\s*applyPinFilters\(\);/);
});

test('pin texts exist in both languages and the pinned-character texts are gone', () => {
  const pin = read('public/workspace-pin.js'), memberships = read('public/character-memberships.js');
  const used = new Set([...`${pin}\n${memberships}`.matchAll(/'(pin\.[a-zA-Z]+)'/g)].map((match) => match[1]));
  assert.ok(used.size >= 12);
  for (const locale of ['es', 'en']) {
    const text = read(`public/locales/${locale}.js`);
    for (const key of [...used].filter((key) => key !== 'pin.assetsAssigned')) assert.ok(text.includes(`"${key}"`), `${locale}: ${key}`);
    for (const key of ['pin.assetsAssigned.one', 'pin.assetsAssigned.other', 'errors.workspaceProjectElementMissing']) assert.ok(text.includes(`"${key}"`), `${locale}: ${key}`);
    assert.doesNotMatch(text, /'create\.character\.(?:pinned|unpin|pinnedTitle|imageRefs)'|'characters\.pin'|'create\.voice\.pinned'/);
  }
});

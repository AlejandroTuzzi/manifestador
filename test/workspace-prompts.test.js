import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

function promptsContext() {
  const elements = new Map(), listeners = {};
  const element = (selector) => {
    if (!elements.has(selector)) elements.set(selector, { innerHTML: '', value: '', textContent: '', hidden: true, open: false,
      addEventListener(type, fn) { listeners[`${selector}:${type}`] = fn; } });
    return elements.get(selector);
  };
  const requests = [], used = [], toasts = [];
  const state = {
    series: [{ id: 's1', title: 'Serie A', promptIds: ['p1', 'gone', 'hidden'] }, { id: 's2', title: 'Cerrada', archived: true, promptIds: ['p1'] }],
    workspaceProjects: [{ id: 'w1', name: 'Proyecto', promptIds: [] }],
    prompts: [{ id: 'p1', title: 'Retrato', text: 'Plano medio', category: 'General', mode: 'image' },
      { id: 'p2', title: 'Bar', text: 'Terraza al atardecer', category: 'Locaciones', mode: 'video' },
      { id: 'hidden', title: 'Oculto', text: 'x', nsfw: true }]
  };
  const context = vm.createContext({
    state, $: element, $$: () => [],
    tr: (key, vars = {}) => [key, ...Object.values(vars)].join('|'), trn: (key, count) => `${key}|${count}`,
    esc: (value) => String(value), IC: (name) => `<i:${name}>`, contentIsVisible: (item) => !item.nsfw, nsfwBadgeHtml: () => '',
    isLoraPrompt: (prompt) => prompt.kind === 'lora', normalizedAssetFilterText: (value) => String(value || '').toLowerCase(),
    usePrompt: (prompt) => used.push(prompt.id), toast: (message, kind) => toasts.push([message, kind]),
    renderPromptsPanel: () => {}, renderSeries: () => {}, renderCharacters: () => {}, renderElements: () => {},
    replaceWorkspaceProject: async (updated) => { state.workspaceProjects = state.workspaceProjects.map((item) => item.id === updated.id ? updated : item); },
    api: async (url, options) => {
      requests.push({ url, body: JSON.parse(JSON.stringify(options.body)) });
      const promptId = /^\/api\/prompts\/([a-z0-9]+)\/memberships$/.exec(url)[1];
      const apply = (item, on) => ({ ...item, promptIds: on ? [...item.promptIds, promptId] : item.promptIds.filter((id) => id !== promptId) });
      return {
        series: Object.entries(options.body.series).map(([id, on]) => apply(state.series.find((item) => item.id === id), on)),
        projects: Object.entries(options.body.projects).map(([id, on]) => apply(state.workspaceProjects.find((item) => item.id === id), on))
      };
    }
  });
  vm.runInContext(read('public/character-memberships.js'), context);
  vm.runInContext(read('public/workspace-prompts.js'), context);
  const click = (attribute, value) => listeners['#workspacePromptsModal:click']({ target: { id: '', closest: (selector) => selector === `[${attribute}]` ? { dataset: { [attribute.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())]: value } } : null } });
  return { context, state, element, requests, used, toasts, click };
}

test('cards count only visible prompts that still exist', () => {
  const { context, state } = promptsContext();
  assert.match(context.workspacePromptsButtonHtml(state.series[0], 'data-act'), /data-act="prompts"><i:book> workspacePrompts\.button \(1\)/);
  assert.doesNotMatch(context.workspacePromptsButtonHtml(state.workspaceProjects[0], 'data-project-action'), /\(/);
});

test('the prompts window lists, filters, adds, removes and uses prompts', async () => {
  const { context, state, element, requests, used, click } = promptsContext();
  context.openWorkspacePrompts('series', 's1');
  assert.equal(element('#workspacePromptsModal').hidden, false);
  assert.equal(element('#workspacePromptsTitle').textContent, 'workspacePrompts.title|Serie A');
  assert.match(element('#workspacePromptsList').innerHTML, /data-wp-use="p1"[\s\S]*data-wp-remove="p1"/);
  assert.doesNotMatch(element('#workspacePromptsList').innerHTML, /Oculto/);
  assert.match(element('#workspacePromptsCandidates').innerHTML, /data-wp-add="p2"/);
  element('#workspacePromptsSearch').value = 'retrato';
  context.renderWorkspacePrompts();
  assert.match(element('#workspacePromptsCandidates').innerHTML, /workspacePrompts\.noCandidates/);
  element('#workspacePromptsSearch').value = '';

  click('data-wp-add', 'p2');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(requests[0], { url: '/api/prompts/p2/memberships', body: { series: { s1: true }, projects: {} } });
  assert.ok(state.series[0].promptIds.includes('p2'));
  click('data-wp-remove', 'p1');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(requests[1].body, { series: { s1: false }, projects: {} });

  context.openWorkspacePrompts('project', 'w1');
  assert.match(element('#workspacePromptsList').innerHTML, /workspacePrompts\.empty/);
  click('data-wp-add', 'p1');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(requests[2], { url: '/api/prompts/p1/memberships', body: { series: {}, projects: { w1: true } } });
  click('data-wp-use', 'p1');
  assert.deepEqual(used, ['p1']);
  assert.equal(element('#workspacePromptsModal').hidden, true);
});

test('finished series show their prompts read-only', () => {
  const { context, element } = promptsContext();
  context.openWorkspacePrompts('series', 's2');
  assert.equal(element('#workspacePromptsReadOnly').hidden, false);
  assert.equal(element('#workspacePromptsAdd').hidden, true);
  assert.match(element('#workspacePromptsList').innerHTML, /data-wp-use="p1"/);
  assert.doesNotMatch(element('#workspacePromptsList').innerHTML, /data-wp-remove/);
});

test('character sections fold in both editors and cards open the prompts window', () => {
  const app = read('public/app.js'), html = read('public/index.html');
  assert.match(html, /<details id="projectCharactersSection" class="project-assets-block collapsible-section">/);
  assert.match(html, /<details id="seriesCharactersSection" class="collapsible-section series-characters-section">/);
  assert.ok(html.indexOf('src="workspace-pin.js"') < html.indexOf('src="workspace-prompts.js"'));
  assert.ok(html.indexOf('src="workspace-prompts.js"') < html.indexOf('src="app.js"'));
  assert.match(app, /\$\('#projectCharactersSection'\)\.open = false;/);
  assert.match(app, /\$\('#seriesCharactersSection'\)\.open = false;/);
  assert.match(app, /renderCharacterSectionCount\('#projectCharactersCount'/);
  assert.match(app, /renderCharacterSectionCount\('#seriesCharactersCount', state\.seriesDraftCharacterIds\)/);
  assert.match(app, /\$\{workspacePromptsButtonHtml\(s, 'data-act'\)\}/);
  assert.match(app, /if \(act === 'prompts'\) return openWorkspacePrompts\('series', s\.id\);/);
  assert.match(app, /openWorkspacePrompts\('project', project\.id\)/);
  const css = read('public/style.css');
  assert.match(css, /\.collapsible-section > summary::-webkit-details-marker \{ display: none; \}/);
  assert.match(css, /details\.project-assets-block \{ display: block; \}/);
});

test('prompt window and folding texts exist in both languages', () => {
  const sources = `${read('public/workspace-prompts.js')}\n${read('public/index.html')}`;
  const keys = new Set([...sources.matchAll(/(workspacePrompts\.[a-zA-Z]+)/g)].map((match) => match[1]));
  assert.ok(keys.size >= 10);
  for (const locale of ['es', 'en']) {
    const text = read(`public/locales/${locale}.js`);
    for (const key of [...keys, 'projects.charactersSelected.one', 'projects.charactersSelected.other']) assert.ok(text.includes(`"${key}"`), `${locale}: ${key}`);
  }
});

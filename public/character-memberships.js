/* Series and project membership of characters and locations/objects: the pinned
   series or project, the editor checklist and the section filters. */
const CHARACTER_MEMBERSHIP_GROUPS = [
  { kind: 'series', bodyKey: 'series', titleKey: 'series.title', list: () => state.series || [], label: (item) => item.title, closedKey: 'series.finished' },
  { kind: 'project', bodyKey: 'projects', titleKey: 'projects.title', list: () => state.workspaceProjects || [], label: (item) => item.name, closedKey: 'projects.archived' }
];

const MEMBERSHIP_ENTITIES = {
  character: { field: 'characterIds', endpoint: 'characters', draft: 'characterMembershipDraft', root: '#charModalBody',
    filters: { series: 'characterFilterSeriesId', project: 'characterFilterProjectId' }, selects: { series: '#characterFilterSeries', project: '#characterFilterProject' },
    render: () => renderCharacters() },
  element: { field: 'elementIds', endpoint: 'elements', draft: 'elementMembershipDraft', root: '#elementModalBody',
    filters: { series: 'elementFilterSeriesId', project: 'elementFilterProjectId' }, selects: { series: '#elementFilterSeries', project: '#elementFilterProject' },
    render: () => renderElements() },
  // Prompts are only assigned from the prompt editor; they have no section filters of their own.
  prompt: { field: 'promptIds', endpoint: 'prompts', render: () => renderPromptsPanel() }
};

const isMember = (item, field, ownerId) => Boolean(ownerId) && (item[field] || []).includes(ownerId);

// The pinned series or project, only while it exists, is visible and is still open.
function pinnedWorkspace() {
  const pin = state.workspacePin;
  const group = CHARACTER_MEMBERSHIP_GROUPS.find((candidate) => candidate.kind === pin?.kind);
  const item = group?.list().find((candidate) => candidate.id === pin.id);
  if (!item || item.archived || !contentIsVisible(item)) return null;
  return { kind: group.kind, group, item, label: group.label(item) };
}

// Items the editor offers: only the pinned one while something is pinned; otherwise every
// visible item, with completed ones only when the owner already belongs to them.
function membershipCandidates(entity, ownerId) {
  const { field } = MEMBERSHIP_ENTITIES[entity];
  const pinned = pinnedWorkspace();
  return CHARACTER_MEMBERSHIP_GROUPS.map((group) => ({
    group,
    items: pinned
      ? (pinned.kind === group.kind ? [pinned.item] : [])
      : group.list().filter((item) => contentIsVisible(item) && (!item.archived || isMember(item, field, ownerId)))
  }));
}

// A new owner starts in the pinned item, or else in the series or project its section is filtered by.
function membershipDraft(entity, ownerId) {
  const { field, filters } = MEMBERSHIP_ENTITIES[entity];
  const draft = new Set();
  const pinned = pinnedWorkspace();
  if (!ownerId && pinned) return new Set([`${pinned.kind}:${pinned.item.id}`]);
  for (const group of CHARACTER_MEMBERSHIP_GROUPS) {
    for (const item of group.list()) {
      const member = ownerId ? isMember(item, field, ownerId) : !item.archived && item.id === state[filters[group.kind]];
      if (member) draft.add(`${group.kind}:${item.id}`);
    }
  }
  return draft;
}

function membershipEditorHtml(entity, ownerId) {
  const draft = state[MEMBERSHIP_ENTITIES[entity].draft] || new Set();
  const groups = membershipCandidates(entity, ownerId).map(({ group, items }) => {
    if (!items.length) return '';
    const rows = items.map((item) => {
      const value = `${group.kind}:${item.id}`;
      const closed = item.archived ? ` · ${tr(group.closedKey)}` : '';
      return `<label class="check-row"><input type="checkbox" data-membership="${esc(value)}"${draft.has(value) ? ' checked' : ''}${item.archived ? ' disabled' : ''}> ${esc(group.label(item) + closed)}</label>`;
    }).join('');
    return `<div class="character-membership-group"><span class="character-membership-title">${esc(tr(group.titleKey))}</span><div class="character-membership-list">${rows}</div></div>`;
  }).join('');
  const hint = pinnedWorkspace() ? 'pin.editorHint' : 'characters.editor.membershipsHint';
  return `<div class="character-memberships"><label>${esc(tr('characters.editor.memberships'))}</label>${groups
    ? `<div class="character-membership-groups">${groups}</div><div class="hint">${esc(tr(hint))}</div>`
    : `<div class="hint">${esc(tr('characters.editor.membershipsEmpty'))}</div>`}</div>`;
}

function bindMembershipEditor(entity) {
  const config = MEMBERSHIP_ENTITIES[entity];
  $$(`${config.root} [data-membership]`).forEach((input) => input.addEventListener('change', () => {
    const draft = state[config.draft] || (state[config.draft] = new Set());
    if (input.checked) draft.add(input.dataset.membership);
    else draft.delete(input.dataset.membership);
  }));
}

// Only items the editor showed are sent, so hidden, completed or unpinned ones keep their members.
function membershipChanges(entity, ownerId) {
  const config = MEMBERSHIP_ENTITIES[entity];
  const draft = state[config.draft] || new Set();
  const changes = { series: {}, projects: {} };
  let count = 0;
  for (const { group, items } of membershipCandidates(entity, ownerId)) {
    for (const item of items) {
      if (item.archived) continue;
      const wanted = draft.has(`${group.kind}:${item.id}`);
      if (wanted === isMember(item, config.field, ownerId)) continue;
      changes[group.bodyKey][item.id] = wanted;
      count++;
    }
  }
  return count ? changes : null;
}

async function applyMembershipResult(result) {
  for (const item of result.series || []) {
    const index = state.series.findIndex((series) => series.id === item.id);
    if (index >= 0) state.series[index] = item;
  }
  if ((result.series || []).length) renderSeries();
  for (const item of result.projects || []) await replaceWorkspaceProject(item);
}

async function sendMemberships(entity, ownerId, changes) {
  const result = await api(`/api/${MEMBERSHIP_ENTITIES[entity].endpoint}/${ownerId}/memberships`, { method: 'PUT', body: changes });
  await applyMembershipResult(result);
  return result;
}

async function saveMemberships(entity, ownerId) {
  const changes = membershipChanges(entity, ownerId);
  if (changes) await sendMemberships(entity, ownerId, changes);
}

// The Active tab only lists open series and projects; a completed selection resets to "All".
function renderGroupFilters(entity, { openOnly = false } = {}) {
  const config = MEMBERSHIP_ENTITIES[entity];
  for (const group of CHARACTER_MEMBERSHIP_GROUPS) {
    const select = $(config.selects[group.kind]);
    const field = config.filters[group.kind];
    const items = group.list().filter((item) => contentIsVisible(item) && !(openOnly && item.archived));
    const all = tr(group.kind === 'series' ? 'common.allFeminine' : 'common.allMasculine');
    select.innerHTML = `<option value="">${esc(all)}</option>` + items.map((item) =>
      `<option value="${esc(item.id)}">${esc(group.label(item) + (item.archived ? ` · ${tr(group.closedKey)}` : ''))}</option>`).join('');
    if (!items.some((item) => item.id === state[field])) state[field] = '';
    select.value = state[field];
  }
}

function inGroupFilters(entity, owner) {
  const config = MEMBERSHIP_ENTITIES[entity];
  return CHARACTER_MEMBERSHIP_GROUPS.every((group) => {
    const id = state[config.filters[group.kind]];
    return !id || isMember(group.list().find((item) => item.id === id) || {}, config.field, owner.id);
  });
}

// Pinning filters Characters and Locations by default; unpinning drops filters that pointed at it.
function applyPinFilters(previous = null) {
  const pinned = pinnedWorkspace();
  for (const config of Object.values(MEMBERSHIP_ENTITIES)) {
    if (!config.filters) continue;
    for (const kind of ['series', 'project']) {
      const field = config.filters[kind];
      if (pinned) state[field] = pinned.kind === kind ? pinned.item.id : '';
      else if (previous?.kind === kind && state[field] === previous.id) state[field] = '';
    }
  }
}

function characterMembershipDraft(id) { return membershipDraft('character', id); }
function characterMembershipEditorHtml(id) { return membershipEditorHtml('character', id); }
function bindCharacterMembershipEditor() { bindMembershipEditor('character'); }
function characterMembershipChanges(id) { return membershipChanges('character', id); }
function saveCharacterMemberships(id) { return saveMemberships('character', id); }
function renderCharacterGroupFilters(options) { renderGroupFilters('character', options); }
function characterInGroupFilters(character) { return inGroupFilters('character', character); }
function elementMembershipDraft(id) { return membershipDraft('element', id); }
function elementMembershipEditorHtml(id) { return membershipEditorHtml('element', id); }
function bindElementMembershipEditor() { bindMembershipEditor('element'); }
function saveElementMemberships(id) { return saveMemberships('element', id); }
function renderElementGroupFilters(options) { renderGroupFilters('element', options); }
function elementInGroupFilters(element) { return inGroupFilters('element', element); }

for (const config of Object.values(MEMBERSHIP_ENTITIES)) {
  if (!config.selects) continue;
  for (const kind of ['series', 'project']) {
    $(config.selects[kind]).addEventListener('change', (event) => { state[config.filters[kind]] = event.target.value; config.render(); });
  }
}

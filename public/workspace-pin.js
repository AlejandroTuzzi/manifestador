/* Pinned series or project: sidebar card, pin buttons and one-click assignment.
   While something is pinned, every "associate to series/project" action assigns to it directly. */
const WORKSPACE_PIN_STORAGE = 'manifestadorWorkspacePin';
const PINNED_SERIES_KEYS = /^(generated|uploads|characters|elements|video|audio)\//;
const PINNED_PROJECT_KEYS = /^(generated|uploads|audio|video)\//;
let workspacePinBusy = false;

function storeWorkspacePin(pin) {
  try {
    if (pin) localStorage.setItem(WORKSPACE_PIN_STORAGE, JSON.stringify(pin));
    else localStorage.removeItem(WORKSPACE_PIN_STORAGE);
  } catch {}
}

// A pin that no longer exists, was completed or is hidden is forgotten without touching the views.
function clearWorkspacePin() {
  state.workspacePin = null;
  storeWorkspacePin(null);
}

function setWorkspacePin(kind, id) {
  const previous = state.workspacePin;
  state.workspacePin = id ? { kind, id } : null;
  storeWorkspacePin(state.workspacePin);
  applyPinFilters(previous);
  const pinned = pinnedWorkspace();
  if (pinned) toast(tr(pinned.kind === 'series' ? 'pin.seriesPinned' : 'pin.projectPinned', { name: pinned.label }));
  else if (previous) toast(tr('pin.unpinned'));
  refreshWorkspacePinViews();
}

function refreshWorkspacePinViews() {
  renderWorkspacePinCard();
  renderCharacters();
  renderElements();
  renderSeries();
  renderProjects();
  renderAssetFilterOptions();
  renderAssetsGrid();
  updateAssetSelection();
  if (!$('#promptsPanel').hidden) renderPromptsPanel();
}

function renderWorkspacePinCard() {
  const pinned = pinnedWorkspace();
  const card = $('#pinnedCard');
  card.hidden = !pinned;
  if (!pinned) return;
  $('#pinnedLabel').textContent = tr(pinned.kind === 'series' ? 'pin.seriesLabel' : 'pin.projectLabel');
  $('#pinnedInfo').innerHTML = `<span class="pinned-icon">${IC(pinned.kind === 'series' ? 'layers' : 'folder')}</span>
    <button type="button" class="pinned-open" title="${esc(tr('pin.open'))}"><span class="pi-name">${esc(pinned.label)}</span></button>`;
  $('#pinnedInfo .pinned-open').addEventListener('click', () => {
    document.querySelector(`.nav-btn[data-view="${pinned.kind === 'series' ? 'series' : 'projects'}"]`)?.click();
  });
}

function isWorkspacePinned(kind, id) {
  return state.workspacePin?.kind === kind && state.workspacePin.id === id;
}

// Pin buttons for open series and project cards.
function workspacePinButtonHtml(kind, item) {
  if (item.archived) return '';
  const active = isWorkspacePinned(kind, item.id);
  return `<button type="button" class="mini-btn${active ? ' accent' : ''}" data-workspace-pin="${kind}:${esc(item.id)}" aria-pressed="${active}">${IC('pin')} ${esc(tr(active ? 'pin.unpin' : 'pin.pin'))}</button>`;
}

function bindWorkspacePinButtons(root) {
  root.querySelectorAll('[data-workspace-pin]').forEach((button) => button.addEventListener('click', () => {
    const [kind, id] = button.dataset.workspacePin.split(':');
    setWorkspacePin(kind, isWorkspacePinned(kind, id) ? '' : id);
  }));
}

function pinnedAssignLabel(pinned = pinnedWorkspace()) {
  return tr(pinned.kind === 'series' ? 'pin.assignSeries' : 'pin.assignProject');
}

// Tooltip naming the pinned item, for buttons whose label only says "pinned series/project".
function pinnedAssignTitle(done, pinned = pinnedWorkspace()) {
  return done ? tr('pin.alreadyInTitle', { name: pinned.label }) : tr('pin.assignTitle', { action: pinnedAssignLabel(pinned), name: pinned.label });
}

function pinnedAcceptsAsset(key, pinned = pinnedWorkspace()) {
  return Boolean(pinned) && (pinned.kind === 'series' ? PINNED_SERIES_KEYS : PINNED_PROJECT_KEYS).test(String(key));
}

function pinnedHasAsset(key, pinned = pinnedWorkspace()) {
  return Boolean(pinned) && (pinned.item.assetKeys || []).includes(key);
}

function pinnedHasMember(entity, id, pinned = pinnedWorkspace()) {
  return Boolean(pinned) && (pinned.item[MEMBERSHIP_ENTITIES[entity].field] || []).includes(id);
}

// While something is pinned, character and location/object choosers only offer its members.
// keepId keeps the owner a field already points to, so an existing choice is never dropped silently.
function inPinnedScope(entity, owner, keepId = '') {
  const pinned = pinnedWorkspace();
  return !pinned || (Boolean(keepId) && owner?.id === keepId) || pinnedHasMember(entity, owner?.id, pinned);
}

function pinnedScope(entity, list, keepId = '') {
  return (list || []).filter((owner) => inPinnedScope(entity, owner, keepId));
}

// Empty text for a chooser: names the pinned item when the pin is what left it empty.
function pinnedEmptyText(entity, fallback) {
  const pinned = pinnedWorkspace();
  return pinned ? tr(entity === 'character' ? 'pin.noCharacters' : 'pin.noElements', { name: pinned.label }) : fallback;
}

// Imports skip the editor, so they join the pinned item here.
async function joinPinnedAfterCreate(entity, id) {
  const pinned = pinnedWorkspace();
  if (!pinned || !id) return null;
  const target = { [pinned.item.id]: true };
  await sendMemberships(entity, id, pinned.kind === 'series' ? { series: target, projects: {} } : { series: {}, projects: target });
  return pinned;
}

// Button that replaces "associate to series" and "associate to project" for a character or location.
function pinnedOwnerButtonHtml(entity, id, actionAttribute) {
  const pinned = pinnedWorkspace();
  if (!pinned) return '';
  const done = pinnedHasMember(entity, id, pinned);
  return `<button class="mini-btn${done ? '' : ' accent'}" ${actionAttribute}="pinned" title="${esc(pinnedAssignTitle(done, pinned))}"${done ? ' disabled' : ''}>${IC(done ? 'check' : pinned.kind === 'series' ? 'layers' : 'folder')} ${esc(done ? tr('pin.alreadyIn') : pinnedAssignLabel(pinned))}</button>`;
}

async function assignAssetsToPinned(keys) {
  const pinned = pinnedWorkspace();
  if (!pinned || workspacePinBusy) return false;
  const accepted = [...new Set(keys)].filter((key) => pinnedAcceptsAsset(key, pinned));
  if (!accepted.length) { toast(tr('pin.assetsNotAccepted', { name: pinned.label }), 'err'); return false; }
  workspacePinBusy = true;
  try {
    if (pinned.kind === 'series') {
      const updated = await api(`/api/series/${pinned.item.id}/assets`, { method: 'POST', body: { keys: accepted } });
      state.series[state.series.findIndex((item) => item.id === updated.id)] = updated;
      renderSeries();
    } else {
      await replaceWorkspaceProject(await api(`/api/projects/${pinned.item.id}/assets`, { method: 'POST', body: { keys: accepted } }));
    }
    toast(trn('pin.assetsAssigned', accepted.length, { name: pinned.label }));
    renderAssetsGrid();
    updateAssetSelection();
    return true;
  } catch (error) {
    toast(error.message, 'err');
    return false;
  } finally { workspacePinBusy = false; }
}

async function assignOwnerToPinned(entity, id) {
  const pinned = pinnedWorkspace();
  if (!pinned || workspacePinBusy) return false;
  const owner = (entity === 'character' ? state.characters : state.elements).find((item) => item.id === id);
  workspacePinBusy = true;
  try {
    const target = { [pinned.item.id]: true };
    await sendMemberships(entity, id, pinned.kind === 'series' ? { series: target, projects: {} } : { series: {}, projects: target });
    toast(tr('pin.ownerAssigned', { owner: owner?.name || '', name: pinned.label }));
    MEMBERSHIP_ENTITIES[entity].render();
    if (entity === 'character') renderAssetFilterOptions();
    return true;
  } catch (error) {
    toast(error.message, 'err');
    return false;
  } finally { workspacePinBusy = false; }
}

// Prompt editor: a checkbox assigns the prompt being saved to the pinned series or project.
// New prompts start checked; an existing one shows whether it already belongs.
function renderPromptEditorPin(promptId) {
  const pinned = pinnedWorkspace();
  const row = $('#promptEditorPinRow');
  row.hidden = !pinned;
  if (!pinned) return;
  $('#promptEditorPinLabel').textContent = tr(pinned.kind === 'series' ? 'pin.promptSeries' : 'pin.promptProject', { name: pinned.label });
  $('#promptEditorPinned').checked = promptId ? pinnedHasMember('prompt', promptId, pinned) : true;
}

async function savePromptPinMembership(promptId) {
  const pinned = pinnedWorkspace();
  if (!pinned || $('#promptEditorPinRow').hidden) return;
  const wanted = $('#promptEditorPinned').checked;
  if (wanted === pinnedHasMember('prompt', promptId, pinned)) return;
  const target = { [pinned.item.id]: wanted };
  await sendMemberships('prompt', promptId, pinned.kind === 'series' ? { series: target, projects: {} } : { series: {}, projects: target });
  toast(tr(wanted ? 'pin.promptAssigned' : 'pin.promptRemoved', { name: pinned.label }));
}

function promptInPinnedFilter(prompt) {
  const pinned = pinnedWorkspace();
  return !state.promptQuickPinnedOnly || !pinned || pinnedHasMember('prompt', prompt.id, pinned);
}

$('#unpinBtn').addEventListener('click', () => setWorkspacePin(null, ''));

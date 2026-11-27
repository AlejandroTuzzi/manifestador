// Adds or removes a character (characterIds) or a location/object (elementIds)
// from series or projects. Only the ids listed in `changes` ({ id: true|false })
// are touched, and completed (archived) items keep their closed associations.
export const MEMBERSHIP_FIELDS = { characters: 'characterIds', elements: 'elementIds', prompts: 'promptIds' };

export function applyCharacterMemberships(items, ownerId, changes, { touchedAt = null, field = 'characterIds' } = {}) {
  const wanted = changes && typeof changes === 'object' && !Array.isArray(changes) ? changes : {};
  const changed = [];
  const next = (Array.isArray(items) ? items : []).map((item) => {
    if (item.archived || !Object.prototype.hasOwnProperty.call(wanted, item.id)) return item;
    const ids = Array.isArray(item[field]) ? item[field] : [];
    const include = wanted[item.id] === true;
    if (ids.includes(ownerId) === include) return item;
    const updated = {
      ...item,
      [field]: include ? [...ids, ownerId] : ids.filter((id) => id !== ownerId),
      ...(touchedAt ? { updatedAt: touchedAt } : {})
    };
    changed.push(updated);
    return updated;
  });
  return { items: next, changed };
}

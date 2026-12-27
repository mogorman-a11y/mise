'use strict';

// Phase 1 offline spike only. Never import into app.html or use as an
// authorization boundary. The server must establish membership, permitted
// venue/site, job access and row visibility; this is a defensive read model
// consuming the already authorized day rows. No storage, network or writes.
const clone = value => JSON.parse(JSON.stringify(value));
const validId = v => typeof v === 'string' && v.trim().length > 0;
function validDate(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const parsed = new Date(v + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === v;
}

// Existing rows have one author/account and date, and may have null kitchen_id.
// Do not copy aggregated rows into the legacy editable account/day cache.
// Distinct genuine checks may look identical; never deduplicate on content.
function projectWorkspaceDay({ venueId, kitchenId, date, rows }) {
  if (![venueId, kitchenId].every(validId) || !validDate(date) || !Array.isArray(rows)) {
    throw new TypeError('An explicit workspace, site, calendar date and authorized rows are required');
  }
  const records = [];
  const unresolvedSiteRows = [];
  const seen = new Set();
  for (const row of rows) {
    if (!row || row.venue_id !== venueId || row.date !== date) continue;
    if (row.kitchen_id !== kitchenId && row.kitchen_id !== null) continue;
    if (!validId(row.id) || !validId(row.user_id) || !Array.isArray(row.records)) {
      throw new Error('Malformed authorized day row; review required');
    }
    if (seen.has(row.id)) throw new Error('Duplicate source day row; review required');
    seen.add(row.id);
    if (row.kitchen_id === null) {
      // Return counts only, not contents; no unverified site assignment.
      unresolvedSiteRows.push({ sourceRowId: row.id, count: row.records.length });
      continue;
    }
    row.records.forEach((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        throw new Error('Malformed embedded record; review required');
      }
      // Row+ordinal is a projection key, NOT a stable mutation identifier.
      // syncId is preserved when present; legacy entries may lack it.
      records.push({
        projectionKey: JSON.stringify([row.id, index]),
        sourceRowId: row.id,
        sourceOrdinal: index,
        sourceAccountId: row.user_id,
        sourceCreatedBy: validId(row.created_by) ? row.created_by : null,
        record: clone(record)
      });
    });
  }
  return { records, unresolvedSiteRows };
}

// Offline envelope identity must remain pinned to the actor/workspace/site
// captured at enqueue time. No inference from the currently selected UI.
function mayReplayPending(envelope, scope) {
  if (!envelope || !scope || !validDate(envelope.date)) return false;
  return ['actorId', 'venueId', 'kitchenId'].every(key =>
    validId(envelope[key]) && validId(scope[key]) && envelope[key] === scope[key]);
}

module.exports = { projectWorkspaceDay, mayReplayPending };

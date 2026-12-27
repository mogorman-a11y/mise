'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { projectWorkspaceDay, mayReplayPending } = require('./support/workspace-haccp-prototype.cjs');
const date = '2026-12-27';
const scope = { venueId: 'venue-alpha', kitchenId: 'site-one', date };
const row = (id, user, records, overrides = {}) => ({
  id, user_id: user, created_by: user, venue_id: scope.venueId,
  kitchen_id: scope.kitchenId, date, records, ...overrides
});
const project = rows => projectWorkspaceDay({ ...scope, rows });
const check = { type: 'fridge', time: '09:00', status: 'ok' };
test('shared read model includes two actors without discarding identical legitimate checks', () => {
  const result = project([row('day-owner', 'owner', [check]), row('day-staff', 'staff', [check, check])]);
  assert.equal(result.records.length, 3);
  assert.deepEqual(result.records.map(r => r.sourceAccountId), ['owner', 'staff', 'staff']);
  assert.equal(new Set(result.records.map(r => r.projectionKey)).size, 3);
});
test('unrelated venue, site and day are excluded; missing site is review only', () => {
  const result = project([
    row('own', 'owner', [check]),
    row('other-venue', 'other', [check], { venue_id: 'venue-beta' }),
    row('other-site', 'owner', [check], { kitchen_id: 'site-two' }),
    row('other-day', 'owner', [check], { date: '2026-12-26' }),
    row('unmapped', 'staff', [check, check], { kitchen_id: null })
  ]);
  assert.equal(result.records.length, 1);
  assert.deepEqual(result.unresolvedSiteRows, [{ sourceRowId: 'unmapped', count: 2 }]);
  assert.equal('record' in result.unresolvedSiteRows[0], false);
});
test('historical account attribution and syncId stay separate from free-text logger', () => {
  const original = { ...check, by: 'Entered name', syncId: 'legacy-rec' };
  const { records } = project([row('historic', 'owner', [original], { created_by: null })]);
  assert.equal(records[0].sourceAccountId, 'owner');
  assert.equal(records[0].sourceCreatedBy, null);
  assert.equal(records[0].record.syncId, 'legacy-rec');
  records[0].record.by = 'Changed';
  assert.equal(original.by, 'Entered name');
});
test('source-qualified projection does not collapse same syncId across source rows', () => {
  const rec = { ...check, syncId: 'collision' };
  assert.equal(project([row('a', 'owner', [rec]), row('b', 'staff', [rec])]).records.length, 2);
});
test('malformed or duplicate authorized source rows fail rather than lose evidence', () => {
  assert.throws(() => project([row('a', 'owner', {} )]), /Malformed/);
  assert.throws(() => project([row('a', 'owner', [null])]), /Malformed/);
  assert.throws(() => project([row('a', 'owner', [check]), row('a', 'owner', [check])]), /Duplicate/);
});
test('projection requires real calendar date and explicit venue/site', () => {
  for (const extra of [{ date: '2026-02-30' }, { date: 'today' }, { kitchenId: null }, { venueId: '' }]) {
    assert.throws(() => projectWorkspaceDay({ ...scope, rows: [], ...extra }), /explicit/);
  }
});
test('pending replay allows original scope even after midnight, never another user, venue or site', () => {
  const active = { actorId: 'owner', venueId: 'venue-alpha', kitchenId: 'site-one', date: '2026-12-28' };
  const envelope = { ...active, date };
  assert.equal(mayReplayPending(envelope, active), true);
  for (const key of ['actorId', 'venueId', 'kitchenId']) {
    assert.equal(mayReplayPending(envelope, { ...active, [key]: 'other' }), false);
    assert.equal(mayReplayPending({ ...envelope, [key]: null }, active), false);
  }
  assert.equal(mayReplayPending({ ...envelope, date: '2026-02-30' }, active), false);
});

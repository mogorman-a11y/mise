'use strict';

// Guard for a future isolated integration harness, not an isolation proof.
// A responsible operator must independently verify project ownership,
// credentials, external integrations and restore target before writes.
const productionRef = 'yixrwyfodipfcbhjcszp';
function assertIsolatedTarget({ url, expectedRef, approvedRef }) {
  if (typeof expectedRef !== 'string' || !/^[a-z0-9]{20}$/.test(expectedRef) ||
      expectedRef === productionRef || approvedRef !== expectedRef) {
    throw new Error('An independently approved non-production project is required');
  }
  if (typeof url !== 'string') throw new Error('Explicit test URL required');
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('Invalid test URL'); }
  if (parsed.protocol !== 'https:' ||
      parsed.hostname !== expectedRef + '.supabase.co' ||
      parsed.port || parsed.username || parsed.password || parsed.search || parsed.hash ||
      parsed.pathname !== '/') {
    throw new Error('Test URL does not match the approved isolated project');
  }
  return parsed.origin;
}
module.exports = { assertIsolatedTarget };

import test from 'node:test';
import assert from 'node:assert/strict';
import '../dist/query.js';

const current = Object.freeze({ minAge: 18, maxAge: 80, minEgfr: 45, days: 90 });

test('clinical request creates a complete draft without editing current rules', () => {
  const input = 'Find women with T2DM aged 30 to 65, eGFR at least 50 within 60 days, negative pregnancy test';
  assert.deepEqual(globalThis.parseQuery(input, current), {
    rules: { minAge: 30, maxAge: 65, minEgfr: 50, days: 60 },
    site: 'all',
    filter: 'Match'
  });
});

test('partial updates preserve scope and other protocol values', () => {
  assert.equal(globalThis.parseQuery('eGFR >= 50.5', current).rules.minEgfr, 50.5);
  assert.equal(globalThis.parseQuery('eGFR >= 0', current).rules.minEgfr, 0);
  assert.deepEqual(globalThis.parseQuery('Find eGFR >= 55 in Site B', current), {
    rules: { ...current, minEgfr: 55 }, site: 'B', filter: 'Match'
  });
  assert.deepEqual(globalThis.parseQuery('Age 35–50 and eGFR ≥ 55 at Chennai', current), {
    rules: { minAge: 35, maxAge: 50, minEgfr: 55, days: 90 }, site: 'A', filter: 'Match'
  });
});

test('site and status queries preserve the protocol and separate screen failures from rule failures', () => {
  for (const [input, site, filter] of [
    ['Show verification at Chennai', 'A', 'Verify'],
    ['Show backlog at Bengaluru', 'B', 'backlog'],
    ['Show screen failures at Hyderabad', 'C', 'Screen failed'],
    ['Show rule failures at site C', 'C', 'Failed'],
    ['Show enrolled at all sites', 'all', 'Enrolled'],
    ['Show matches at Chennai', 'A', 'Match'],
    ['Show all candidates', 'all', 'all']
  ]) {
    assert.deepEqual(globalThis.parseQuery(input, current), { rules: current, site, filter });
  }
});

test('ambiguous, malformed or unsupported clauses never broaden the cohort', () => {
  for (const input of [
    '', 'Find men with T2DM', 'Find women with T2DM or hypertension',
    'Find women with T2DM,', 'Find women with T2DM and', 'eGFR >= 200.1',
    'Find eGFR > 45', 'Find women with T2DM, renal output 50',
    'Find women with T2DM, no pregnancy record', 'Find eGFR >= 50, eGFR >= 30',
    'Aged 65 to 30', 'Age 0 to 90', 'eGFR at least 45 within 0 days',
    'Find eGFR >= 50 within 999 days', 'Show matches at Mumbai',
    'Show backlog at Chennai and Hyderabad', 'Show all except enrolled'
  ]) {
    assert.throws(() => globalThis.parseQuery(input, current), Error, input);
  }
});

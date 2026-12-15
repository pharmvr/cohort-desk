import assert from 'node:assert/strict';
import test from 'node:test';
import '../dist/engine.js';

const trial = globalThis.Trial;
const person = (state, id) => state.people.find(candidate => candidate.id === id);

test('fresh demo data is isolated, and all records are accounted for exactly once', () => {
  const first = trial.seed();
  const second = trial.seed();
  assert.deepEqual(first, second);
  assert.notEqual(first.people[0], second.people[0]);
  assert.equal(new Set(first.people.map(row => row.id)).size, first.people.length);
  for (const [id, total, enrolled] of [['A', 32, 3], ['B', 42, 4], ['C', 36, 5]]) {
    const site = trial.summary(first, id);
    assert.equal(site.total, total);
    assert.equal(site.matched + site.verify + site.failed, total);
    assert.equal(site.enrolled, enrolled);
    assert.ok(site.screened >= site.enrolled + site.screenFailed);
  }
  assert.equal(trial.summary(first, 'C').screenFailed, 8);
});

test('mapping approval changes only the eleven previewed candidates and retains recruitment history', () => {
  const state = trial.seed();
  const before = structuredClone(state);
  const ids = Array.from({ length: 11 }, (_, i) => 'A-' + String(i + 1).padStart(3, '0'));
  assert.equal(trial.summary(state, 'A').matched, 8);
  assert.deepEqual(trial.preview(state).sort(), ids);
  const after = trial.approveMapping(state);
  assert.deepEqual(state, before);
  assert.deepEqual(after.people, before.people);
  assert.deepEqual(after.rules, before.rules);
  assert.equal(trial.summary(after, 'A').matched, 19);
  assert.equal(trial.summary(after, 'A').enrolled, 3);
  assert.equal(trial.preview(after).length, 0);
  assert.ok(after.audit.length > before.audit.length);
  for (const row of before.people) {
    const initial = trial.evaluate(before, row).status;
    const current = trial.evaluate(after, row).status;
    if (ids.includes(row.id)) {
      assert.equal(initial, 'Verify');
      assert.equal(current, 'Match');
    } else {
      assert.equal(current, initial, row.id);
    }
  }
});

test('site A mapping cannot silently validate an unknown code at a different hospital', () => {
  const state = trial.approveMapping(trial.seed());
  const local = { ...person(state, 'B-001'), code: 'RENAL_24' };
  assert.equal(trial.evaluate(state, local).status, 'Verify');
});

test('inclusive range limits and evidence recency use the fixed study date', () => {
  const state = trial.seed();
  const valid = { ...person(state, 'B-001'), age: 18, egfr: 45, date: '2026-09-16' };
  const result = change => trial.evaluate(state, { ...valid, ...change }).status;
  assert.equal(result({}), 'Match');
  assert.equal(result({ age: 75 }), 'Match');
  assert.equal(result({ age: 17 }), 'Failed');
  assert.equal(result({ age: 76 }), 'Failed');
  assert.equal(result({ egfr: 44.9 }), 'Failed');
  assert.equal(result({ date: '2026-09-15' }), 'Verify');
  assert.equal(result({ pregnancy: 'Unknown' }), 'Verify');
  assert.equal(result({ pregnancy: 'Positive' }), 'Failed');
  assert.equal(result({ age: 76, pregnancy: 'Unknown' }), 'Failed');
});

test('rules are versioned and reversed age limits are rejected', () => {
  const state = trial.seed();
  const candidate = { ...person(state, 'B-001'), egfr: 55 };
  const after = trial.approveRules(state, { ...state.rules, minEgfr: 60 });
  assert.equal(after.version, state.version + 1);
  assert.equal(trial.evaluate(state, candidate).status, 'Match');
  assert.equal(trial.evaluate(after, candidate).status, 'Failed');
  assert.deepEqual(state.people, after.people);
  assert.throws(() => trial.approveRules(state, { ...state.rules, minAge: 70, maxAge: 50 }));
});

test('assigning a chart removes one backlog item without advancing enrollment', () => {
  const state = trial.seed();
  const before = trial.summary(state, 'B');
  const after = trial.assign(state, 'B-001', 'Priya');
  assert.equal(person(after, 'B-001').owner, 'Priya');
  assert.equal(trial.summary(after, 'B').backlog, before.backlog - 1);
  assert.equal(trial.summary(after, 'B').enrolled, before.enrolled);
});

test('site review cannot jump to enrollment and final enrollment is counted once', () => {
  let state = trial.approveMapping(trial.seed());
  const id = 'A-001';
  assert.throws(() => trial.advance(state, id, 'Enrolled'));
  for (const stage of ['Reviewed', 'Contacted', 'Consented', 'Screening', 'Eligible', 'Enrolled']) {
    assert.ok(trial.next(state, id).includes(stage), stage);
    state = trial.advance(state, id, stage);
    assert.equal(person(state, id).stage, stage);
  }
  assert.deepEqual(trial.next(state, id), []);
  assert.throws(() => trial.advance(state, id, 'Enrolled'));
  assert.equal(trial.summary(state, 'A').enrolled, 4);
});

test('every bundled source export is idempotent and preserves the previous snapshot', () => {
  for (const source of ['EHR', 'CTMS', 'EDC', 'IRT']) {
    const initial = trial.seed();
    const csv = trial.samples[source];
    const imported = trial.importCSV(initial, csv);
    assert.deepEqual(initial, trial.seed(), source);
    assert.notDeepEqual(imported, initial, source);
    assert.deepEqual(trial.importCSV(imported, csv), imported, source);
  }
});

test('EDC enrollment and IRT randomization have separate effects', () => {
  const initial = trial.seed();
  const enrolled = trial.importCSV(initial, trial.samples.EDC);
  assert.equal(person(enrolled, 'A-016').stage, 'Enrolled');
  assert.equal(trial.summary(enrolled, 'A').enrolled, 4);
  const randomized = trial.importCSV(enrolled, trial.samples.IRT);
  assert.equal(person(randomized, 'A-017').randomized, true);
  assert.equal(trial.summary(randomized, 'A').enrolled, 4);
});

test('a bad second event leaves the entire batch unapplied and safe to retry', () => {
  const state = trial.seed();
  const invalid = trial.samples.EDC.trim() + '\nbad-event,ZZZ,Enrolled,';
  assert.throws(() => trial.importCSV(state, invalid));
  assert.deepEqual(state, trial.seed());
  assert.equal(trial.summary(trial.importCSV(state, trial.samples.EDC), 'A').enrolled, 4);
});

test('bad lab units and malformed files cannot change the cohort', () => {
  const state = trial.seed();
  assert.throws(() => trial.importCSV(state, 'event,id,code,egfr,unit,date\nwrong,B-001,EGFR,50,mg/dL,2026-12-14'));
  assert.throws(() => trial.importCSV(state, 'event,id,code,egfr,unit,date\nother,B-001,CREAT,1.2,mg/dL,2026-12-14'));
  assert.throws(() => trial.importCSV(state, 'unrelated,column\nnot,a-lab'));
  assert.deepEqual(state, trial.seed());
});

test('future lab dates cannot establish a match at the study snapshot', () => {
  const state = trial.seed();
  const csv = 'event,id,code,egfr,unit,date\nfuture,B-001,EGFR,50,mL/min/1.73m2,2026-12-16';
  assert.throws(() => trial.importCSV(state, csv));
  assert.deepEqual(state, trial.seed());
});

test('approved lab mappings cannot resolve outstanding pregnancy evidence', () => {
  const state = trial.approveMapping(trial.seed());
  const missing = { ...person(state, 'A-001'), pregnancy: 'Unknown' };
  assert.equal(trial.evaluate(state, missing).status, 'Verify');
});

test('screen failure retains the reason and remains terminal across rule updates', () => {
  let state = trial.seed();
  for (const stage of ['Reviewed', 'Contacted', 'Consented', 'Screening']) {
    state = trial.advance(state, 'B-001', stage);
  }
  const reason = 'Screening eGFR below threshold';
  const failed = trial.advance(state, 'B-001', 'Screen failed', reason);
  const updated = trial.approveRules(failed, { ...failed.rules, days: 60 });
  assert.equal(person(updated, 'B-001').reason, reason);
  assert.equal(person(updated, 'B-001').stage, 'Screen failed');
  assert.deepEqual(trial.next(updated, 'B-001'), []);
  assert.equal(trial.summary(updated, 'B').enrolled, 4);
});

test('a decline after a passed screen preserves the cumulative screening count', () => {
  const state = trial.seed();
  const after = trial.advance(state, 'A-016', 'Declined');
  assert.equal(trial.summary(after, 'A').screened, trial.summary(state, 'A').screened);
  assert.equal(trial.summary(after, 'A').enrolled, 3);
});

test('duplicate event IDs with different payloads fail, including within one batch', () => {
  const state = trial.seed();
  const csv = trial.samples.CTMS;
  const changed = csv.replace(',12,', ',15,');
  const first = trial.importCSV(state, csv);
  assert.throws(() => trial.importCSV(first, changed), /conflict/i);
  assert.throws(() => trial.importCSV(state, csv + '\n' + changed.split('\n')[1]), /conflict/i);
  assert.equal(first.sites.find(row => row.id === 'B').target, 12);
  assert.equal(state.sites.find(row => row.id === 'B').target, 10);
});

test('a later protocol change retains enrollment and keeps enrolled people out of outreach', () => {
  const state = trial.seed();
  const after = trial.approveRules(state, { ...state.rules, minEgfr: 200 });
  assert.equal(trial.summary(after, 'A').matched, 0);
  assert.equal(trial.summary(after, 'A').enrolled, 3);
  assert.deepEqual(trial.next(after, 'A-017'), []);
  assert.deepEqual(trial.next(after, 'B-001'), []);
});

test('every permitted transition preserves cohort evidence and changes only its own milestone', () => {
  const initial = trial.seed();
  for (const state of [initial, trial.approveMapping(initial)]) {
    for (const row of state.people) {
      const before = trial.summary(state, row.site);
      for (const stage of trial.next(state, row.id)) {
        const after = trial.advance(state, row.id, stage, 'Synthetic review');
        const counts = trial.summary(after, row.site);
        assert.equal(counts.total, before.total);
        assert.equal(counts.matched, before.matched);
        assert.equal(counts.screened - before.screened, Number(stage === 'Screening'));
        assert.equal(counts.enrolled - before.enrolled, Number(stage === 'Enrolled'));
      }
    }
  }
});

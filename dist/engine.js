// Synthetic trial only. The clock is fixed so a saved review and a replay agree.
(() => {
  'use strict';
  const today = '2026-12-15';
  const unit = 'mL/min/1.73m2';
  const siteNames = ['Chennai Central', 'Bengaluru East', 'Hyderabad South'];
  const path = {
    Identified: ['Reviewed'],
    Reviewed: ['Contacted', 'Unreachable'],
    Contacted: ['Consented', 'Declined', 'Unreachable'],
    Consented: ['Screening', 'Declined'],
    Screening: ['Eligible', 'Screen failed'],
    Eligible: ['Enrolled', 'Declined'],
    Unreachable: ['Contacted'],
    Declined: [],
    'Screen failed': [],
    Enrolled: []
  };
  const screenedStages = ['Screening', 'Eligible', 'Screen failed', 'Enrolled'];

  function validate(condition, message) {
    if (!condition) throw new Error(message);
  }

  function validDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
      && new Date(value).toISOString().slice(0, 10) === value;
  }

  function seed() {
    const sites = siteNames.map((name, index) => ({
      id: 'ABC'[index], name, target: 10, deadline: '2026-12-31'
    }));
    const people = [];
    const state = {
      sites, people, mapping: false, rules: { minAge: 18, maxAge: 75, minEgfr: 45, days: 90 },
      version: 1, audit: [], events: []
    };
    for (const site of sites) {
      const stages = [];
      const add = (stage, count) => {
        for (let i = 0; i < count; i++) stages.push(stage);
      };
      if (site.id === 'A') {
        add('Identified', 12);
        add('Reviewed', 1);
        add('Contacted', 1);
        add('Screening', 1);
        add('Eligible', 1);
        add('Enrolled', 3);
      } else if (site.id === 'B') {
        add('Identified', 16);
        add('Reviewed', 3);
        add('Consented', 3);
        add('Screening', 2);
        add('Eligible', 1);
        add('Enrolled', 4);
      } else {
        add('Identified', 3);
        add('Reviewed', 2);
        add('Contacted', 2);
        add('Screening', 3);
        add('Screen failed', 8);
        add('Enrolled', 5);
      }
      const extraStart = stages.length;
      add('Identified', 13);
      stages.forEach((stage, index) => {
        const id = site.id + '-' + String(index + 1).padStart(3, '0');
        const sample = index * 17 + site.id.charCodeAt(0);
        const person = {
          id, site: site.id, age: 35 + sample % 39, sex: 'Female', diagnosis: 'E11.9',
          pregnancy: 'Negative', egfr: 50 + sample % 54, unit, date: '2026-11-' + String(10 + sample % 18),
          code: site.id === 'A' && index < 11 ? 'RENAL_24' : 'EGFR',
          stage, everScreened: screenedStages.includes(stage),
          reason: '', owner: stage === 'Identified' ? '' : 'Site team',
          updated: '2026-12-' + String(1 + sample % 14).padStart(2, '0'), randomized: false
        };
        if (stage === 'Screen failed') {
          person.reason = index < 16 ? 'Screening eGFR below threshold' : 'Investigator assessment';
        }
        const extra = index - extraStart;
        if (extra >= 0 && extra < 3) person.pregnancy = 'Unknown';
        if (extra === 3 || extra === 4) person.date = '2026-07-10';
        if (extra === 5) person.egfr = null;
        if (extra === 6 || extra === 7) person.egfr = 32;
        if (extra === 8) person.pregnancy = 'Positive';
        if (extra === 9) person.age = 80;
        if (extra === 10) person.sex = 'Male';
        if (extra >= 11) person.diagnosis = 'E10.9';
        people.push(person);
        if (stage !== 'Identified') log(state, site.id, stage, id + (person.reason ? ' · ' + person.reason : ''), person.updated);
      });
    }
    state.audit.sort((a, b) => b.date.localeCompare(a.date));
    log(state, 'All', 'Cohort loaded', '110 synthetic records · protocol v1');
    return state;
  }

  function log(state, site, action, detail, date = today) {
    state.audit.unshift({ date, site, action, detail, version: state.version, mapping: state.mapping });
  }

  function mapped(state, person) {
    return person.code === 'EGFR' ||
      (person.site === 'A' && person.code === 'RENAL_24' && state.mapping);
  }

  function evaluate(state, person) {
    const { minAge, maxAge, minEgfr, days } = state.rules;
    const checks = [];
    function check(label, known, met, detail) {
      checks.push({ label, status: !known ? 'Verify' : met ? 'Match' : 'Failed', detail });
    }
    const diagnosis = person.diagnosis || '';
    check('Type 2 diabetes', /^E1[01](\.\d+)?$/.test(diagnosis), diagnosis.startsWith('E11'),
      diagnosis || 'Diagnosis missing');
    check('Age', Number.isInteger(person.age), person.age >= minAge && person.age <= maxAge,
      (person.age ?? 'Unknown') + ' · range ' + minAge + '–' + maxAge);
    check('Sex', ['Female', 'Male'].includes(person.sex), person.sex === 'Female', person.sex || 'Unknown');
    check('Pregnancy evidence', ['Negative', 'Positive'].includes(person.pregnancy),
      person.pregnancy === 'Negative', person.pregnancy || 'Needs verification');
    const ageDays = (Date.parse(today) - Date.parse(person.date)) / 86400000;
    let issue = '';
    if (!mapped(state, person)) issue = 'Unmapped code ' + person.code;
    else if (person.unit !== unit) issue = 'Unverified unit';
    else if (!Number.isFinite(person.egfr) || person.egfr < 0) issue = 'Missing or invalid value';
    else if (!validDate(person.date) || ageDays < 0) issue = 'Invalid date';
    else if (ageDays > days) issue = 'Stale result';
    const result = [issue, person.code, (person.egfr ?? '—') + ' ' + person.unit, person.date,
      '≥ ' + minEgfr + ' within ' + days + ' days'].filter(Boolean).join(' · ');
    check('eGFR', !issue, person.egfr >= minEgfr, result);
    const status = ['Failed', 'Verify', 'Match'].find(value => checks.some(c => c.status === value));
    return { status, checks };
  }

  function summary(state, siteId) {
    const total = { total: 0, matched: 0, verify: 0, failed: 0, enrolled: 0, screened: 0,
      screenFailed: 0, backlog: 0, unmapped: 0 };
    for (const p of state.people) {
      if (siteId && siteId !== 'All' && p.site !== siteId) continue;
      const { status } = evaluate(state, p);
      total.total++;
      if (status === 'Match') total.matched++;
      if (status === 'Verify') total.verify++;
      if (status === 'Failed') total.failed++;
      if (!mapped(state, p)) total.unmapped++;
      if (p.stage === 'Enrolled') total.enrolled++;
      if (p.everScreened || screenedStages.includes(p.stage)) total.screened++;
      if (p.stage === 'Screen failed') total.screenFailed++;
      if (status === 'Match' && p.stage === 'Identified' && !p.owner) total.backlog++;
    }
    return total;
  }

  function preview(state) {
    const after = { ...state, mapping: true };
    return state.people.filter(p => !mapped(state, p) && evaluate(after, p).status === 'Match').map(p => p.id);
  }

  function approveMapping(state) {
    if (state.mapping) return state;
    const result = structuredClone(state);
    result.mapping = true;
    log(result, 'A', 'Mapping approved', 'RENAL_24 → EGFR · ' + preview(state).length + ' new matches');
    return result;
  }

  function approveRules(state, rules) {
    const { minAge, maxAge, minEgfr, days } = rules;
    validate(Number.isInteger(minAge) && Number.isInteger(maxAge) && minAge >= 18 &&
      minAge <= maxAge && maxAge <= 120, 'Enter an adult age range from 18 to 120.');
    validate(Number.isFinite(minEgfr) && minEgfr >= 0 && minEgfr <= 200, 'Check the eGFR threshold (0–200).');
    validate(Number.isInteger(days) && days >= 1 && days <= 365, 'Use a lookback of 1–365 days.');
    const result = structuredClone(state);
    result.rules = { minAge, maxAge, minEgfr, days };
    result.version++;
    log(result, 'All', 'Protocol v' + result.version + ' approved', JSON.stringify(result.rules));
    return result;
  }

  function lookup(state, id) {
    const person = state.people.find(p => p.id === id);
    validate(person, 'Unknown synthetic ID ' + id);
    return person;
  }

  function next(state, id) {
    const p = lookup(state, id);
    const options = path[p.stage];
    if (evaluate(state, p).status === 'Match') return [...options];
    return options.filter(stage => ['Declined', 'Screen failed', 'Unreachable'].includes(stage));
  }

  function advance(state, id, stage, reason = '') {
    validate(next(state, id).includes(stage), 'Cannot move ' + id + ' to ' + stage + '. Review evidence and stage first.');
    validate(stage !== 'Screen failed' || reason.trim(), 'Enter the screen failure reason.');
    const result = structuredClone(state);
    const p = lookup(result, id);
    p.everScreened = p.everScreened || screenedStages.includes(p.stage) || screenedStages.includes(stage);
    Object.assign(p, { stage, reason: reason.trim(), updated: today });
    log(result, p.site, stage, id + (p.reason ? ' · ' + p.reason : ''));
    return result;
  }

  function assign(state, id, owner) {
    validate(typeof owner === 'string' && owner.trim(), 'Choose an owner.');
    const result = structuredClone(state);
    const p = lookup(result, id);
    p.owner = owner.trim();
    p.updated = today;
    log(result, p.site, 'Assigned', id + ' · ' + p.owner);
    return result;
  }

  const samples = {
    EHR: 'event,id,code,egfr,unit,date\nlab01,A-023,EGFR,69,mL/min/1.73m2,2026-12-12',
    CTMS: 'event,site,target,deadline\nplan01,B,12,2026-12-31',
    EDC: 'event,id,stage,reason\nscreen01,A-016,Enrolled,',
    IRT: 'event,id,randomized\nrand01,A-017,true'
  };

  // Restricted, unquoted CSV for the four synthetic connectors. Commit a whole batch or none.
  function importCSV(state, text) {
    const [header, ...rows] = text.trim().split(/\r?\n/);
    const source = Object.keys(samples).find(key => samples[key].split('\n')[0] === header);
    validate(source && rows.length, 'Use a sample header and at least one event.');
    let result = structuredClone(state);
    for (const row of rows) {
      const values = row.split(',').map(value => value.trim());
      validate(values.length === header.split(',').length && !row.includes('"'), 'Invalid CSV row. Use unquoted values.');
      const [event, id, value, extra, units, date] = values;
      validate(/^[A-Za-z0-9_-]{1,80}$/.test(event), 'Invalid event ID.');
      const previous = result.events.find(e => e.source === source && e.event === event);
      if (previous) {
        validate(previous.row === row, 'Conflicting replay of ' + event);
        continue;
      }
      let site;
      if (source === 'CTMS') {
        const plan = result.sites.find(s => s.id === id);
        validate(plan && /^\d+$/.test(value) && Number.isSafeInteger(+value) && +value > 0 &&
          validDate(extra), 'Check site, target and deadline.');
        Object.assign(plan, { target: +value, deadline: extra });
        site = id;
      } else {
        const p = lookup(result, id);
        site = p.site;
        if (source === 'EDC') {
          validate(screenedStages.includes(value), 'Unsupported EDC stage.');
          result = advance(result, id, value, extra);
        } else if (source === 'IRT') {
          validate(value === 'true' && p.stage === 'Enrolled' && !p.randomized, 'Expected a new randomization for an enrolled participant.');
          p.randomized = true;
          p.updated = today;
        } else {
          validate(value === 'EGFR' || (p.site === 'A' && value === 'RENAL_24'), 'Unknown eGFR code for site ' + site);
          validate(units === unit, 'Expected an eGFR unit of ' + unit + '.');
          validate(validDate(date) && date <= today && date > p.date && value &&
            /^\d+(\.\d+)?$/.test(extra) && Number.isFinite(+extra), 'Expected a newer dated lab with a code, value and unit.');
          p.previousLabs ??= [];
          p.previousLabs.push({ code: p.code, egfr: p.egfr, unit: p.unit, date: p.date });
          Object.assign(p, { code: value, egfr: +extra, unit: units, date });
        }
      }
      result.events.push({ source, event, row });
      log(result, site, source + ' import', event + ' · ' + id + ' · ' + values.slice(2).join(' '));
    }
    return result;
  }

  globalThis.Trial = { seed, evaluate, summary, preview, approveMapping, approveRules, next, advance, assign, importCSV, samples };
})();

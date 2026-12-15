(() => {
  'use strict';
  const evidence = { Match: 'Potential match', Verify: 'Needs verification', Failed: 'Rule failed' };
  const stages = ['Identified', 'Reviewed', 'Contacted', 'Consented', 'Screening',
    'Eligible', 'Enrolled', 'Unreachable', 'Declined', 'Screen failed'];

  function option(value, label, selected) {
    return `<option value="${esc(value)}"${selected === value ? ' selected' : ''}>${esc(label)}</option>`;
  }

  function queueRows(site, status, stage, search) {
    const rows = [];
    for (const person of state.people) {
      if (site !== 'all' && person.site !== site) continue;
      if (!person.id.toLowerCase().includes(search.trim().toLowerCase())) continue;
      const result = Trial.evaluate(state, person);
      if (status !== 'all' && status !== result.status) continue;
      const backlog = person.stage === 'Identified' && !person.owner && result.status === 'Match';
      if (stage === 'backlog' ? !backlog : stage !== 'all' && stage !== person.stage) continue;
      const issues = result.checks.filter(check => check.status !== 'Match').map(check => check.label);
      rows.push(`<tr>
        <td><button class="link" onclick="showPerson('${person.id}')">${person.id}</button></td>
        <td>${esc(siteName(person.site))}</td>
        <td>${pill(result.status)}<small>${esc(issues.join(', '))}</small></td>
        <td>${esc(person.stage)}${person.randomized ? '<small>Randomized</small>' : ''}</td>
        <td>${esc(person.owner || 'Unassigned')}</td>
        <td>${esc(person.updated)}</td>
      </tr>`);
    }
    return {
      count: rows.length,
      html: rows.join('') || '<tr><td colspan="6">No candidates found. Try clearing a filter.</td></tr>'
    };
  }

  function refreshQueue() {
    const form = document.getElementById('queue-filters');
    const { site, status, stage, search } = Object.fromEntries(new FormData(form));
    const rows = queueRows(site, status, stage, search);
    document.getElementById('queue-body').innerHTML = rows.html;
    document.getElementById('queue-count').textContent = rows.count;
  }

  function queueHTML(site = 'all', filter = 'all') {
    const status = Object.hasOwn(evidence, filter) ? filter : 'all';
    const stage = stages.includes(filter) || filter === 'backlog' ? filter : 'all';
    const rows = queueRows(site, status, stage, '');
    return `<h1>Coordinator queue</h1>
      <p class="sub">Open a candidate ID to review evidence, assign the record or update its stage.</p>
      <div class="card">
        <form class="tools pad" id="queue-filters" onsubmit="return false" oninput="refreshQueue()">
          <label>Hospital<select name="site">
            ${option('all', 'All sites', site)}
            ${state.sites.map(s => option(s.id, s.name, site)).join('')}
          </select></label>
          <label>Evidence<select name="status">
            ${option('all', 'All evidence', status)}
            ${Object.entries(evidence).map(([key, label]) => option(key, label, status)).join('')}
          </select></label>
          <label>Stage<select name="stage">
            ${option('all', 'All stages', stage)}
            ${option('backlog', 'Unassigned matches', stage)}
            ${stages.map(value => option(value, value, stage)).join('')}
          </select></label>
          <label>Candidate ID<input name="search" type="search" placeholder="e.g. A-001" autocomplete="off"></label>
          <button type="button" class="link" onclick="goQueue('all','all')">Clear filters</button>
          <small role="status"><b id="queue-count">${rows.count}</b> records</small>
        </form>
        <div class="scroll"><table aria-label="Candidate queue">
          <thead><tr><th>Candidate ID</th><th>Hospital</th><th>Evidence</th><th>Stage</th><th>Owner</th><th>Updated</th></tr></thead>
          <tbody id="queue-body">${rows.html}</tbody>
        </table></div>
      </div>`;
  }

  function showPerson(id) {
    const person = state.people.find(p => p.id === id);
    if (!person) return modal('Candidate unavailable', '<p role="alert">Unknown candidate ID.</p>');
    const result = Trial.evaluate(state, person);
    const next = Trial.next(state, id);
    const history = state.audit.filter(entry => {
      if (entry.site !== person.site) return false;
      const parts = entry.detail.split(' · ');
      return entry.action.endsWith(' import') ? parts[1] === id : parts[0] === id;
    });
    const owners = ['Site team', 'Coordinator 1', 'Coordinator 2', 'Data steward'];
    const title = `${id} · ${siteName(person.site)}`;
    modal(title, `<div class="tools">${pill(result.status)} <strong>${esc(person.stage)}</strong>
        ${person.randomized ? '<span class="pill good">Randomized</span>' : ''}
      </div>
      ${person.reason ? `<p style="overflow-wrap:anywhere">${esc(person.reason)}</p>` : ''}
      <form id="queue-assign" class="tools">
        <label>Owner<select name="owner" required>
          ${option('', 'Unassigned', person.owner)}
          ${owners.map(owner => option(owner, owner, person.owner)).join('')}
        </select></label>
        <button type="submit">Assign</button>
      </form>
      ${next.length ? `<form id="queue-advance">
        <label>Next stage<select name="stage">${next.map(stage => option(stage, stage)).join('')}</select></label>
        <label>Reason (required for screen failure)<input name="reason" maxlength="200" autocomplete="off" placeholder="Synthetic details only"></label>
        <button type="submit" class="primary">Update stage</button>
      </form>` : ''}
      <p id="queue-error" role="alert"></p>
      ${result.status !== 'Match' && !['Screen failed', 'Declined', 'Enrolled'].includes(person.stage)
        ? '<p class="sub">Progression is on hold. Check the evidence below.</p>' : ''}
      <h3>Evidence · protocol v${state.version}</h3>
      ${result.checks.map(check => `<div class="entry">
        <div class="row"><strong>${esc(check.label)}</strong>${pill(check.status)}</div>
        <small style="overflow-wrap:anywhere">${esc(check.detail)}</small>
      </div>`).join('')}
      <h3>Candidate history</h3>
      ${history.map(entry => `<div class="entry">
        <strong>${esc(entry.action)}</strong> <small>${esc(entry.date)} · v${entry.version}</small>
        <div style="overflow-wrap:anywhere">${esc(entry.detail)}</div>
      </div>`).join('') || '<p class="sub">No recorded actions yet.</p>'}`);

    function onSubmit(formId, update, message) {
      const form = document.getElementById(formId);
      if (!form) return;
      form.addEventListener('submit', event => {
        event.preventDefault();
        try {
          const data = Object.fromEntries(new FormData(form));
          const filters = document.getElementById('queue-filters');
          const previous = filters && new FormData(filters);
          save(update(data), message);
          const current = document.getElementById('queue-filters');
          if (current && previous) {
            for (const [field, value] of previous) current.elements.namedItem(field).value = value;
            refreshQueue();
          }
        } catch (error) {
          document.getElementById('queue-error').textContent = error.message;
        }
      });
    }
    onSubmit('queue-assign', data => Trial.assign(state, id, data.owner), id + ' assigned');
    onSubmit('queue-advance', data => Trial.advance(state, id, data.stage, data.reason), id + ' updated');
  }

  Object.assign(globalThis, { queueHTML, refreshQueue, showPerson });
})();

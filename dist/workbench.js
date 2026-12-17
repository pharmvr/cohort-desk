'use strict';
const key = 'cohort-desk-v1';
const app = document.getElementById('app');
const panel = document.getElementById('panel');
const nav = document.getElementById('nav');
const guide = document.getElementById('demo-guide');
const revealObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('slide-into-view');
    revealObserver.unobserve(entry.target);
  }
}, { threshold: .12 });
const pages = [
  ['Overview', 'overview'],
  ['Candidates', 'candidates'],
  ['Protocol', 'protocol'],
  ['Data feeds', 'feeds'],
  ['Activity', 'activity']
];
let state = Trial.seed();
let page = 0, site = 'all', filter = 'all', timer;
let draft;
let demoStep = -1;
const demoSteps = [
  ['Compare the counts', 'Drag the glove or select Preview fix. Striped tiles show the records that would become potential matches.', 'Review evidence'],
  ['Check the source', 'See why the two lab codes refer to the same kidney test and which records would change.', 'Open candidate queue'],
  ['Inspect a candidate', 'Choose a candidate ID to see the study rules beside the recorded evidence and the current screening stage.', 'See enrollment'],
  ['Check study progress', 'Compare the number enrolled with the target. The match preview is an earlier step in recruitment.', 'Finish demo']
];
try {
  const stored = localStorage.getItem(key);
  if (stored) state = JSON.parse(stored);
} catch { notify('Session only · browser storage unavailable'); }

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
}
function siteName(id) {
  return state.sites.find(s => s.id === id)?.name || 'All sites';
}
function pill(status) {
  const tone = ['Match','Enrolled','Approved','Eligible'].includes(status) ? 'good'
    : ['Failed','Screen failed'].includes(status) ? 'bad' : status === 'Verify' ? 'warn' : '';
  return `<span class="pill ${tone}">${esc(status)}</span>`;
}
function notify(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => toast.textContent = '', 3800);
}
function modal(title,body) {
  panel.innerHTML = `<div class="row"><h2 id="dialogTitle">${esc(title)}</h2><button aria-label="Close" class="close" onclick="panel.close()">×</button></div>${body}`;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function save(next,message) {
  state = next;
  try { localStorage.setItem(key,JSON.stringify(next)); }
  catch { message += ' · session only, storage unavailable'; }
  panel.close();
  render();
  notify(message);
}
function navigate(index) {
  page = index;
  if (page === 1) {site = 'all'; filter = 'all';}
  render();
  app.focus({ preventScroll: true });
  window.scrollTo(0,0);
}
function goQueue(id = 'all',status = 'all') {
  site = id;
  filter = status;
  page = 1;
  panel.close();
  render();
  app.focus({ preventScroll: true });
  window.scrollTo(0,0);
}
function scrollToDemo(id, focusId = id) {
  const target = document.getElementById(id);
  document.getElementById(focusId)?.focus({ preventScroll: true });
  target?.scrollIntoView({
    block: 'center',
    behavior: document.body.dataset.motion === 'paused' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  });
}
function toggleMotion() {
  const paused = document.body.dataset.motion !== 'paused';
  document.body.dataset.motion = paused ? 'paused' : 'running';
  document.getElementById('motion-toggle').textContent = paused ? 'Resume motion' : 'Pause motion';
}
function openDemo() {
  goToDemoStep(state.mapping ? 1 : 0);
}
function quickGuide() {
  modal('What do you want to do?',`<p class="sub">Cohort Desk helps a trial team find possible participants and see where recruitment is getting stuck. Pick a task to open the relevant tool.</p>
  <div class="quick-guide">
    <button onclick="openDemo()"><strong>Learn with a worked example</strong><span>See how one lab code changes Chennai’s candidate list.</span></button>
    <button onclick="ask()"><strong>Find potential participants</strong><span>Ask a question in plain language to filter hospital records or preview a rule change.</span></button>
    <button onclick="goQueue()"><strong>Review candidate records</strong><span>See which rules each record meets, what needs checking, and where the candidate is in screening.</span></button>
    <button onclick="panel.close();navigate(0);scrollToDemo('study-metrics-title')"><strong>Check recruiting progress</strong><span>Compare confirmed enrollments with the target and see where each hospital needs attention.</span></button>
  </div>`);
}
function goToDemoStep(step) {
  panel.close();
  demoStep = step;
  if (step === 2) {
    goQueue('A', state.mapping ? 'Match' : 'Verify');
    return;
  }
  navigate(0);
  if (step === 0) scrollToDemo('mapping-preview', 'mapping-slider');
  if (step === 1) mapping();
  if (step === 3) scrollToDemo('study-metrics-title');
}
function nextDemoStep() {
  if (demoStep < demoSteps.length - 1) {
    goToDemoStep(demoStep + 1);
    return;
  }
  exitDemo();
  navigate(0);
  notify('Guided demo complete');
}
function exitDemo() {
  demoStep = -1;
  renderGuide();
}
function openDemoCandidate() {
  const status = state.mapping ? 'Match' : 'Verify';
  const candidate = state.people.find(person => person.site === 'A' && Trial.evaluate(state, person).status === status);
  if (candidate) showPerson(candidate.id);
}
function renderGuide() {
  guide.hidden = demoStep < 0;
  if (guide.hidden) {
    guide.replaceChildren();
    return;
  }
  const [title, instruction, next] = demoSteps[demoStep];
  const canInspect = demoStep === 2 && state.people.some(person =>
    person.site === 'A' && Trial.evaluate(state, person).status === (state.mapping ? 'Match' : 'Verify'));
  guide.innerHTML = `<div class="guide-content">
    <div class="guide-copy" aria-live="polite"><small>GUIDED DEMO · ${demoStep + 1} OF ${demoSteps.length}</small>
      <strong>${title}</strong><span>${instruction}</span></div>
    <div class="guide-actions">
      ${demoStep > 0 && !(demoStep === 1 && state.mapping) ? '<button class="text-action" onclick="goToDemoStep(demoStep-1)">Back</button>' : ''}
      <button class="text-action" onclick="exitDemo()">Exit</button>
      ${canInspect ? '<button onclick="openDemoCandidate()">Open example record</button>' : ''}
      <button class="primary" onclick="nextDemoStep()">${next}</button>
    </div>
  </div>`;
}
function heading(title,subtitle,buttons='') {
  return `<div class="row"><div><h1>${title}</h1><p class="sub">${subtitle}</p></div><div class="tools">${buttons}</div></div>`;
}
function overview() {
  const totals = Trial.summary(state);
  const goal = state.sites.reduce((n,s)=>n+s.target,0);
  const pct = Math.round(totals.enrolled/goal*100);
  const [a,b,c] = state.sites.map(s=>Trial.summary(state,s.id));
  const reasons = new Map();
  for (const p of state.people.filter(p=>p.site==='C' && p.stage==='Screen failed')) {
    reasons.set(p.reason,(reasons.get(p.reason)||0)+1);
  }
  const [reason,count] = [...reasons].sort((x,y)=>y[1]-x[1])[0];
  const moving = new Set(Trial.preview(state));
  const additional = moving.size;
  const chennaiRecords = state.people
    .filter(person => person.site === 'A')
    .map(person => ({
      status: Trial.evaluate(state, person).status,
      moves: moving.has(person.id)
    }));
  const order = { Match: 0, Verify: 2, Failed: 3 };
  const rank = record => record.moves ? 1 : order[record.status];
  chennaiRecords.sort((first, second) => rank(first) - rank(second));
  const columns = [['Match','Potential matches','matched'],['Verify','Needs verification','verify'],['Failed','Rule failed','failed']];
  const siteTotals = [a,b,c];
  const largestSite = Math.max(...siteTotals.map(site => site.total));
  const projection = a.matched + additional;
  return `<section class="overview-heading">
    <div class="study-id">CLINICAL TRIAL RECRUITMENT</div>
    <h1>Find potential<br> trial participants.</h1>
    <p class="sub">See who may qualify, what’s holding up screening, and how enrollment is progressing across hospitals.</p>
    <div class="tools intro-actions">
      <button class="primary" onclick="openDemo()">Start guided demo</button>
      <button class="text-action" onclick="quickGuide()">Quick guide</button>
      <button class="text-action" onclick="ask()">Search records</button>
    </div>
  </section>
  <section class="case-study" data-reveal aria-labelledby="case-title">
    <div class="case-copy">
      <div class="study-id">LIVE EXAMPLE · CHENNAI CENTRAL</div>
      <h2 id="case-title" tabindex="-1">${state.mapping ? 'Chennai’s matches are ready to review.' : 'Same test. Different code.'}</h2>
      <p>${state.mapping ? 'The study recognizes Chennai’s kidney test. Coordinators can now review the matching records.' : 'The hospital and trial use different codes for the same kidney test. Drag the handle to see who could pass the initial checks if those codes were linked.'}</p>
      <div class="tools">
        <button class="case-button" onclick="mapping()">${state.mapping ? 'View lab evidence' : 'Review the evidence'}</button>
        ${state.mapping ? `<button class="case-secondary" onclick="goQueue('A','Match')">Open matching records</button>` : ''}
      </div>
    </div>
    <div class="case-chart" id="mapping-preview" data-state="current">
      <div class="row case-chart-heading">
        <h3>Candidate preview</h3>
        <small>${a.total} patient records</small>
      </div>
      <div class="case-value" aria-live="polite">
        <strong id="case-count">${a.matched}</strong>
        <div><b>Potential matches</b><span id="case-caption">${state.mapping ? 'With the approved mapping' : 'Using the original lab codes'}</span></div>
      </div>
      <div class="record-comparison" aria-hidden="true">
        <div class="record-grid">
          ${chennaiRecords.map(record => `<span class="record-tile ${record.status.toLowerCase()}${record.moves ? ' can-match' : ''}"></span>`).join('')}
        </div>
        ${state.mapping ? '' : `<div class="record-grid record-projection">
          ${chennaiRecords.map(record => `<span class="record-tile ${record.moves ? 'match projected-tile' : record.status.toLowerCase()}"></span>`).join('')}
        </div>`}
      </div>
      <div class="record-legend">
        <span class="match">Potential match</span><span class="verify">Needs a check</span><span class="failed">Doesn’t match</span>
      </div>
      ${state.mapping ? '' : `<div class="comparison">
        <label for="mapping-slider">Drag to compare</label>
        <input id="mapping-slider" type="range" min="0" max="100" step="1" value="0"
          aria-valuetext="Original codes, ${a.matched} potential matches"
          oninput="compareMapping(Number(this.value),${a.matched},${projection})">
        <div class="comparison-labels">
          <button id="case-current" aria-pressed="true" onclick="compareMapping(0,${a.matched},${projection})">Original codes</button>
          <button id="case-proposed" aria-pressed="false" onclick="compareMapping(100,${a.matched},${projection})">Preview fix</button>
        </div>
      </div>`}
      <p class="case-note">${state.mapping ? `${a.enrolled} enrolled at this hospital` : 'The preview shows possible matches. Enrollment is confirmed separately.'}</p>
    </div>
  </section>
  <section class="study-metrics" data-reveal aria-labelledby="study-metrics-title">
    <div class="row metrics-heading"><h2 id="study-metrics-title" tabindex="-1">Study progress</h2><small>T2DM-01 · Type 2 diabetes</small></div>
  <div class="ribbon">
    <div><small>Participants enrolled</small><b>${totals.enrolled}<span> / ${goal}</span></b><div class="meter" aria-hidden="true"><i style="width:${Math.min(pct,100)}%"></i></div></div>
    <div><small>Participants screened</small><b>${totals.screened}</b></div>
    <div><small>Patient records assessed</small><b>${totals.total}</b></div>
    <div><small>Hospital sites</small><b>${state.sites.length}</b></div>
  </div>
  </section>
  <div class="overview-board">
    <section class="site-chart" data-reveal>
      <div class="row"><div><h2>Pre-screening by hospital</h2><p class="sub">${totals.total} fictional records · Select any segment to see candidates.</p></div></div>
      <div class="chart-legend">${columns.map(([status,label])=>`<span class="${status.toLowerCase()}">${label}</span>`).join('')}</div>
      ${state.sites.map((hospital,index)=>{
        const tally = siteTotals[index];
        return `<div class="chart-site"><div class="row"><h3>${esc(hospital.name)}</h3><small>${tally.total} records</small></div>
        <div class="chart-track">${columns.filter(([, , key])=>tally[key]>0).map(([status,label,key])=>`<button class="${status.toLowerCase()}" style="width:${100*tally[key]/largestSite}%" onclick="goQueue('${hospital.id}','${status}')" aria-label="${esc(hospital.name)}, ${tally[key]} ${label.toLowerCase()}">${tally[key]}</button>`).join('')}</div></div>`;
      }).join('')}
    </section>
    <section class="review-list" data-reveal aria-labelledby="review-title">
      <h2 id="review-title">Other items to review</h2>
      <article>
        <div class="study-id">BENGALURU EAST</div><h3>${b.backlog} records awaiting assignment</h3>
        <p>Assign a coordinator to check records that meet the initial study criteria.</p>
        <button class="link" onclick="goQueue('B','backlog')">Open review queue</button>
      </article>
      <article>
        <div class="study-id">HYDERABAD SOUTH</div><h3>${c.screenFailed} candidates failed screening</h3>
        <p>${count} of ${c.screenFailed} have the same recorded reason, “${esc(reason)}”.</p>
        <button class="link" onclick="goQueue('C','Screen failed')">Inspect screen failures</button>
      </article>
    </section>
  </div>
  <div class="card"><div class="pad row"><h2>Site performance</h2><div class="tools"><button onclick="exportSummary()">Export summary</button><button class="link" onclick="navigate(2)">Protocol v${state.version}</button></div></div>
    <div class="scroll"><table><thead><tr><th>Hospital</th><th>Enrollment</th><th>Matches</th><th>To verify</th><th>Screened</th><th>Screen failures</th><th>Deadline</th></tr></thead>
    <tbody>${state.sites.map(s=>{
      const n=Trial.summary(state,s.id);
      return `<tr><td><button class="link" onclick="goQueue('${s.id}')">${s.name}</button></td>
      <td><span class="track"><i style="width:${Math.min(100,100*n.enrolled/s.target)}%"></i></span>${n.enrolled} / ${s.target}</td>
      <td>${n.matched}</td><td>${n.verify}</td><td>${n.screened}</td><td>${n.screenFailed}</td><td>${s.deadline}</td></tr>`;
    }).join('')}</tbody></table></div>
  </div>`;
}
function compareMapping(position, current, proposal) {
  const view = position === 0 ? 'current' : position === 100 ? 'proposed' : 'compare';
  const range = document.getElementById('mapping-slider');
  const preview = document.getElementById('mapping-preview');
  range.value = position;
  preview.style.setProperty('--reveal', position + '%');
  range.setAttribute('aria-valuetext', view === 'compare' ? position + '% of the proposed view revealed' :
    (view === 'proposed' ? 'Preview fix, ' + proposal : 'Original codes, ' + current) + ' potential matches');
  if (preview.dataset.state === view) return;
  preview.dataset.state = view;
  document.getElementById('case-current').setAttribute('aria-pressed', String(view === 'current'));
  document.getElementById('case-proposed').setAttribute('aria-pressed', String(view === 'proposed'));
  document.getElementById('case-count').textContent = view === 'compare' ? current + ' → ' + proposal :
    view === 'proposed' ? proposal : current;
  document.getElementById('case-caption').textContent = view === 'compare' ? 'Original and projected totals' :
    view === 'proposed' ? 'If this fix is approved' : 'Using the original lab codes';
}
function mapping() {
  const ids = Trial.preview(state);
  const site = Trial.summary(state,'A');
  modal('Chennai Central lab evidence',`${demoStep === 1 ? '<div class="dialog-tour"><small>GUIDED DEMO · 2 OF 4</small><p>Compare the hospital code with the trial’s test below. You can continue the demo with the current records.</p></div>' : ''}<p>Chennai’s lab dictionary confirms that <strong>RENAL_24</strong> measures estimated kidney function. The study uses <strong>eGFR</strong> for that same test.</p>
  <div class="evidence-pair"><div><small>Hospital code</small><strong>RENAL_24</strong></div><div><small>Study test</small><strong>eGFR</strong></div></div>
  ${state.mapping ? pill('Approved') : `<h3>${site.matched} current matches → ${site.matched+ids.length} projected matches</h3>
  <p>Approval counts compatible results as evidence under the current study criteria. Site staff still confirm each candidate’s eligibility.</p>
  ${ids.length ? `<details><summary>${ids.length} records that would become potential matches</summary><p>${ids.join(', ')}</p></details>` : ''}
  <div class="mapping-actions"><button class="${demoStep === 1 ? '' : 'primary'}" onclick="save(Trial.approveMapping(state),'Chennai mapping approved')">Approve this mapping</button></div>`}
  ${demoStep === 1 ? '<div class="mapping-actions"><button class="primary" onclick="nextDemoStep()">Open candidate queue</button></div>' : ''}`);
}
function rulesText(r) {
  return `Female · T2DM · age ${r.minAge}–${r.maxAge} · negative pregnancy evidence · eGFR ≥ ${r.minEgfr} mL/min/1.73m² within ${r.days} days`;
}
function protocol() {
  return heading('Study protocol','T2DM-01 · Version '+state.version,`<button class="primary" onclick="ask()">Review a query</button>`)+
  `<article class="card"><h2>Approved pre-screening criteria</h2><p>${rulesText(state.rules)}</p>
  <p>All criteria must be met. Incomplete evidence requires verification. The investigator confirms eligibility during screening.</p>
  <h2>Study vocabulary</h2><p>E11 codes represent type 2 diabetes. E10 codes fail this study’s diagnosis rule. The EGFR measurement uses a dated result and the study unit. Missing pregnancy evidence requires review.</p>
  <p>The demo uses a small, ontology-inspired vocabulary. It links a hospital’s local code to a shared concept and checks the dated result against the trial rule.</p>
  <div class="vocabulary-map" aria-label="Chennai lab code mapping">
    <div><small>Local lab code</small><strong>RENAL_24</strong></div>
    <span aria-hidden="true">→</span>
    <div><small>Shared demo concept</small><strong>eGFR</strong></div>
    <span aria-hidden="true">→</span>
    <div><small>Study rule</small><strong>≥ ${state.rules.minEgfr} within ${state.rules.days} days</strong></div>
  </div>
  <div class="tools"><button onclick="mapping()">Chennai mapping · ${state.mapping?'approved':'pending'}</button>
  <a class="link" href="https://ohdsi.github.io/CommonDataModel/vocabulary" target="_blank" rel="noopener noreferrer">OHDSI vocabulary reference</a></div></article>`;
}
const examples = ['Find women with T2DM aged 30 to 65, eGFR at least 50 within 60 days, negative pregnancy test','Show verification at Chennai','Show backlog at Bengaluru','Show screen failures at Hyderabad'];
function ask() {
  modal('Find a cohort',`<p class="sub">Use a supported phrase below. Omitted values keep the approved settings.</p>
  <label>Study question<textarea id="question">${examples[0]}</textarea></label>
  <div class="tools">${examples.map((x,i)=>`<button onclick="document.getElementById('question').value=examples[${i}]">${i?x:'Clinical criteria'}</button>`).join('')}</div>
  <p role="alert" id="error"></p><button class="primary" onclick="previewQuery()">Preview results</button>`);
}
function previewQuery() {
  try {
    draft = parseQuery(document.getElementById('question').value,state.rules);
    const changed = Object.keys(state.rules).some(k=>draft.rules[k]!==state.rules[k]);
    if (!changed) return goQueue(draft.site,draft.filter);
    const next = Trial.approveRules(state,draft.rules);
    modal('Review protocol change',`<small>Current · v${state.version}</small><p>${rulesText(state.rules)}</p>
    <small>Proposed · v${next.version} · all sites</small><p>${rulesText(next.rules)}</p>
    ${state.sites.map(s=>`<div class="entry row">${s.name}<b>${Trial.summary(state,s.id).matched} → ${Trial.summary(next,s.id).matched} matches</b></div>`).join('')}
    <p>This updates pre-screening rules across the study. Recorded enrollment history is preserved.</p>
    <div class="tools"><button onclick="ask()">Edit query</button><button class="primary" onclick="applyDraft()">Approve and view matches</button></div>`);
  } catch(e) {document.getElementById('error').textContent=e.message;}
}
function applyDraft() {
  save(Trial.approveRules(state,draft.rules),'Protocol approved');
  goQueue(draft.site,draft.filter);
}
function feeds() {
  const names = ['Renal lab results','Site recruitment plans','Screening and enrollment','Randomization status'];
  return heading('Data feeds','Simulated connectors · synthetic events only')+`<div class="card pad">
    ${Object.keys(Trial.samples).map((k,i)=>`<div class="row entry"><div><h3>${k} · ${names[i]}</h3><small>${state.events.filter(e=>e.source===k).length} events imported</small></div>
    <button onclick="importDialog('${k}')">Import ${k}</button></div>`).join('')}</div>`;
}
function importDialog(k) {
  modal(k+' import',`<p>Use the sample or load an unquoted synthetic CSV with the same header. Only known study IDs are supported.</p>
  <input type="file" accept=".csv" aria-label="Choose synthetic CSV" id="file">
  <label>Event CSV<textarea id="csv">${esc(Trial.samples[k])}</textarea></label><p role="alert" id="error"></p>
  <button class="primary" id="import">Import events</button>`);
  const csv = document.getElementById('csv');
  document.getElementById('file').onchange=async e=>{
    if (e.target.files.length) csv.value=await e.target.files[0].text();
  };
  document.getElementById('import').onclick=()=>{
    try {
      if (csv.value.trim().split(/\r?\n/)[0]!==Trial.samples[k].split('\n')[0]) throw Error('Check the '+k+' header.');
      const next=Trial.importCSV(state,csv.value);
      const n=next.events.length-state.events.length;
      save(next,n ? k+' · imported '+n : 'Already imported · no changes');
    } catch(e) {document.getElementById('error').textContent=e.message;}
  };
}
function activity() {
  return heading('Activity','Latest changes first · fixed demo clock')+`<div class="card pad">${state.audit.map(e=>`<div class="entry"><div class="row"><h3>${esc(e.action)}</h3><small>${siteName(e.site)} · ${e.date} · v${e.version}</small></div><p class="sub">${esc(e.detail)}</p></div>`).join('')}</div>`;
}
function exportSummary() {
  const rows = state.sites.map(s=>{
    const n=Trial.summary(state,s.id);
    return [s.name,s.target,s.deadline,n.enrolled,n.matched,n.verify,n.failed,n.screened,n.screenFailed,state.version];
  });
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['site,target,deadline,enrolled,matches,verify,failed,screened,screen_failures,version\n'+rows.join('\n')],{type:'text/csv'}));
  link.download='T2DM-01-sites.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
function resetDemo() {
  modal('Reset synthetic study?',`<p>Replace all local edits and imported events with the original demo records.</p><button class="primary" onclick="exitDemo();page=0;save(Trial.seed(),'Study reset')">Reset study</button>`);
}
function render() {
  revealObserver.disconnect();
  renderGuide();
  nav.innerHTML=pages.map(([name, icon],i)=>`<button ${i===page?'class="active" aria-current="page"':''} onclick="navigate(${i})"><span class="dock-icon icon-${icon}" aria-hidden="true"></span><span>${name}</span></button>`).join('');
  app.innerHTML='<div class="view-surface">'+[overview,()=>queueHTML(site,filter),protocol,feeds,activity][page]()+'</div>'+
   `<footer class="site-footer">
     <div class="footer-credit"><a class="codex-credit" href="https://openai.com/codex/"><span class="codex-symbol" aria-hidden="true"></span><span>Built with Codex</span></a>
     <span>Fictional data · browser-local demo</span></div>
     <div class="tools"><button id="motion-toggle" class="link motion-toggle" type="button" onclick="toggleMotion()">${document.body?.dataset.motion === 'paused' ? 'Resume motion' : 'Pause motion'}</button>
     <button class="link" onclick="resetDemo()">Reset demo</button></div>
   </footer>`;
  for (const section of app.querySelectorAll('[data-reveal]')) revealObserver.observe(section);
}
render();

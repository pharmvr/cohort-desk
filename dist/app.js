'use strict';
const key = 'cohort-desk-v1';
const app = document.getElementById('app');
const panel = document.getElementById('panel');
const nav = document.getElementById('nav');
const pages = ['Overview','Site queue','Protocol','Data feeds','Activity'];
let state = Trial.seed();
let page = 0, site = 'all', filter = 'all', timer;
let draft;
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
  window.scrollTo(0,0);
}
function goQueue(id = 'all',status = 'all') {
  site = id;
  filter = status;
  page = 1;
  panel.close();
  render();
  window.scrollTo(0,0);
}
function heading(title,subtitle,buttons='') {
  return `<div class="row"><div><h1>${title}</h1><p class="sub">${subtitle}</p></div><div class="tools">${buttons}</div></div>`;
}
function overview() {
  const totals = Trial.summary(state);
  const goal = state.sites.reduce((n,s)=>n+s.target,0);
  const pct = Math.round(totals.enrolled/goal*100);
  const groups = [['Potential matches',totals.matched,'#168d79'],['Needs verification',totals.verify,'#eab354'],['Rule failed',totals.failed,'#a2b1c3']];
  const [a,b,c] = state.sites.map(s=>Trial.summary(state,s.id));
  const reasons = new Map();
  for (const p of state.people.filter(p=>p.site==='C' && p.stage==='Screen failed')) {
    reasons.set(p.reason,(reasons.get(p.reason)||0)+1);
  }
  const [reason,count] = [...reasons].sort((x,y)=>y[1]-x[1])[0];
  return heading('Recruitment overview','T2DM-01 &nbsp; / &nbsp; Type 2 diabetes &nbsp; · &nbsp; 15 Dec 2026',
    `<button onclick="exportSummary()">Export CSV</button><button class="primary" onclick="ask()">Find a cohort</button>`) +
  `<section class="stats">
    <article class="hero"><div>Study enrollment<div class="big">${totals.enrolled} <span>/ ${goal}</span></div><small>${totals.screened} screened across 3 sites</small></div>
      <div class="ring" style="--p:${Math.min(pct,100)}%"><strong>${pct}%</strong></div>
    </article>
    <article><div class="row"><h2>Pre-screening evidence</h2><small>${totals.total} records · all stages</small></div>
      <div class="split">${groups.map(([,n,t])=>`<div style="--tone:${t};flex:${n}"></div>`).join('')}</div>
      <div class="legend">${groups.map(([label,n,t])=>`<span style="--tone:${t}">${label}<b>${n}</b></span>`).join('')}</div>
    </article>
  </section>
  <div class="card"><div class="pad row"><h2>Site performance</h2><button class="link" onclick="navigate(2)">Protocol v${state.version}</button></div>
    <div class="scroll"><table><thead><tr><th>Hospital</th><th>Enrollment</th><th>Matches</th><th>To verify</th><th>Screened</th><th>Screen failures</th><th>Deadline</th></tr></thead>
    <tbody>${state.sites.map(s=>{
      const n=Trial.summary(state,s.id);
      return `<tr><td><button class="link" onclick="goQueue('${s.id}')">${s.name}</button></td>
      <td><span class="track"><i style="width:${Math.min(100,100*n.enrolled/s.target)}%"></i></span>${n.enrolled} / ${s.target}</td>
      <td>${n.matched}</td><td>${n.verify}</td><td>${n.screened}</td><td>${n.screenFailed}</td><td>${s.deadline}</td></tr>`;
    }).join('')}</tbody></table></div>
  </div>
  <section><h2>Weekly review</h2><div class="grid">
    <article><span class="pill ${a.unmapped?'warn':'good'}">Chennai · Data quality</span>
    <h3>${a.unmapped ? a.unmapped+' unmapped lab results':'Lab mapping approved'}</h3>
    <p>${a.unmapped?'Review the local renal code before counting potential matches.':'The site’s RENAL_24 results now contribute to eGFR checks.'}</p>
    <button class="link" onclick="mapping()">${a.unmapped?'Review mapping':'View mapping'}</button></article>
    <article><span class="pill">Bengaluru · Capacity</span><h3>${b.backlog} unassigned reviews</h3>
    <p>${b.backlog?'Assign a coordinator to check records that meet the pre-screening rules.':'All current chart reviews have an owner.'}</p>
    <button class="link" onclick="goQueue('B','backlog')">Open backlog</button></article>
    <article><span class="pill bad">Hyderabad · Screening</span><h3>${c.screenFailed} screen failures</h3>
    <p>${count} of ${c.screenFailed} share the leading reason “${esc(reason)}”.</p>
    <button class="link" onclick="goQueue('C','Screen failed')">Inspect failures</button></article>
  </div></section>`;
}
function mapping() {
  const ids = Trial.preview(state);
  const before = Trial.summary(state,'A').matched;
  modal('Chennai Central · Lab mapping',`<p>Local lab code <b>RENAL_24</b> maps to <b>EGFR</b> in the study vocabulary. The fictional lab dictionary confirms an estimated filtration rate in mL/min/1.73m².</p>
  <p>Keep protocol v${state.version} and source observations fixed. Other sites keep their own mappings.</p>
  ${state.mapping ? pill('Approved') : `<h2>${before} → ${before+ids.length} potential matches</h2>
  <p class="sub">${ids.length} additional matches · enrollment unchanged</p><p>${ids.join(', ')}</p>
  <button class="primary" onclick="save(Trial.approveMapping(state),'Chennai mapping approved')">Approve mapping</button>`}`);
}
function rulesText(r) {
  return `Female · T2DM · age ${r.minAge}–${r.maxAge} · negative pregnancy evidence · eGFR ≥ ${r.minEgfr} mL/min/1.73m² within ${r.days} days`;
}
function protocol() {
  return heading('Study protocol','T2DM-01 · Version '+state.version,`<button class="primary" onclick="ask()">Review a query</button>`)+
  `<article class="card"><h2>Approved pre-screening criteria</h2><p>${rulesText(state.rules)}</p>
  <p>All criteria must be met. Incomplete evidence requires verification. The investigator confirms eligibility during screening.</p>
  <h2>Study vocabulary</h2><p>E11 codes represent type 2 diabetes. E10 codes fail this study’s diagnosis rule. The EGFR measurement uses a dated result and the study unit. Missing pregnancy evidence requires review.</p>
  <button onclick="mapping()">Chennai mapping · ${state.mapping?'approved':'pending'}</button></article>`;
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
  modal('Reset synthetic study?',`<p>Replace all local edits and imported events with the original demo records.</p><button class="primary" onclick="page=0;save(Trial.seed(),'Study reset')">Reset study</button>`);
}
function render() {
  nav.innerHTML=pages.map((name,i)=>`<button ${i===page?'class="active" aria-current="page"':''} onclick="navigate(${i})">${name}</button>`).join('');
  app.innerHTML=[overview,()=>queueHTML(site,filter),protocol,feeds,activity][page]()+
   `<footer><span>Fictional data · browser-local demo</span><button class="link" onclick="resetDemo()">Reset demo</button></footer>`;
}
render();

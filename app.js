const $ = (id) => document.getElementById(id);
const form = $('scarForm');
const drugRows = $('drugRows');
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

const field = (id, value) => { $(id).value = value ?? ''; };
const checked = (id, value) => { $(id).checked = Boolean(value); };

function addDrug(data = {}) {
  const row = document.createElement('tr');
  row.innerHTML = `
    <td><input class="drug-name" placeholder="e.g. Phenytoin 300 mg/day" value="${escapeHtml(data.name)}" /></td>
    <td><input class="drug-indication" placeholder="e.g. Epilepsy" value="${escapeHtml(data.indication)}" /></td>
    <td><input class="drug-start" type="date" value="${escapeHtml(data.start)}" /></td>
    <td><input class="drug-stop" type="date" value="${escapeHtml(data.stop)}" /></td>
    <td class="delay">N/A</td><td><button class="remove-drug" type="button" title="Remove medication" aria-label="Remove medication"><i data-lucide="x"></i></button></td>`;
  drugRows.appendChild(row);
  row.querySelectorAll('input').forEach((input) => input.addEventListener('input', updateDrugRows));
  row.querySelector('.remove-drug').addEventListener('click', () => { row.remove(); updateDrugRows(); });
  lucide.createIcons(); updateDrugRows();
}

function updateDrugRows() {
  const index = $('indexDay').value;
  [...drugRows.rows].forEach((row) => {
    const start = row.querySelector('.drug-start').value;
    const delay = start && index ? Math.round((new Date(`${index}T00:00:00`) - new Date(`${start}T00:00:00`)) / 86400000) : null;
    row.querySelector('.delay').textContent = delay !== null && delay >= 0 ? `${delay} days` : 'N/A';
  });
  updateDrugChoices();
}

function updateDrugChoices() {
  const select = $('suspiciousDrug'); const current = select.value;
  const drugs = [...drugRows.rows].map((row, i) => row.querySelector('.drug-name').value || `Medication ${i + 1}`);
  select.innerHTML = drugs.map((name, i) => `<option value="${i}">${escapeHtml(name)}</option>`).join('') || '<option>No medication entered</option>';
  if ([...select.options].some((option) => option.value === current)) select.value = current;
}

function number(id) { const value = $(id).value; return value === '' ? null : Number(value); }
function text(id) { return $(id).value || 'Not Provided (N/A)'; }
function scoreLabel(score, rules) { return rules.find(([min]) => score >= min)[1]; }

function dressScore() {
  const temp = number('temp'), eos = number('eos'), rash = number('rashBsa');
  const liver = [number('ast'), number('alt')].some((v) => v !== null && v > 80);
  const renal = number('creatinine') !== null && number('creatinine') > 1.5;
  const items = [];
  const fever = temp === null ? 0 : temp >= 38.5 ? 1 : -1;
  items.push(['Fever >= 38.5 C', fever]);
  items.push(['Lymph nodes >= 2 sites', $('lymph').value === 'two' ? 1 : 0]);
  const eosScore = eos === null ? 0 : eos >= 1500 ? 2 : eos >= 700 ? 1 : 0;
  items.push(['Absolute eosinophils', eosScore]);
  items.push(['Atypical lymphocytes', $('atypical').checked ? 1 : 0]);
  const skinScore = (rash !== null && rash > 50) || $('facialEdema').checked ? 1 : 0;
  items.push(['Skin involvement', skinScore]);
  items.push(['Organ involvement', (liver ? 1 : 0) + (renal ? 1 : 0)]);
  const total = items.reduce((sum, [, score]) => sum + score, 0);
  return { total, label: scoreLabel(total, [[6, 'Definite DRESS'], [4, 'Probable DRESS'], [2, 'Possible DRESS'], [-99, 'No DRESS']],), items };
}

function aldenScore() {
  const row = drugRows.rows[$('suspiciousDrug').value];
  const start = row?.querySelector('.drug-start').value, index = $('indexDay').value;
  const days = start && index ? Math.round((new Date(`${index}T00:00:00`) - new Date(`${start}T00:00:00`)) / 86400000) : null;
  const latency = days === null ? 0 : days >= 5 && days <= 28 ? 3 : days >= 1 && days <= 4 ? 1 : days > 28 && days <= 56 ? 2 : -3;
  const items = [['Time delay from start to index day', latency], ['Drug present on index day', Number($('drugPresent').value)], ['Prechallenge / rechallenge', Number($('priorExposure').value)], ['Dechallenge', Number($('dechallenge').value)], ['Drug notoriety', Number($('notoriety').value)], ['Alternative causes', Number($('otherCauses').value)]];
  const total = items.reduce((sum, [, score]) => sum + score, 0);
  return { total, label: scoreLabel(total, [[6, 'Very probable'], [4, 'Probable'], [1, 'Possible'], [-99, 'Unlikely']],), items };
}

function renderResult() {
  const type = $('pathway').value; const outcome = type === 'dress' ? dressScore() : aldenScore();
  const patient = [text('patientName'), text('patientId')].join(' / ');
  const drug = $('suspiciousDrug').selectedOptions[0]?.textContent || 'Not Provided (N/A)';
  const rows = outcome.items.map(([name, score]) => `<div class="result-line"><span>${name}</span><span>${score > 0 ? '+' : ''}${score}</span></div>`).join('');
  const clinical = type === 'dress' ? `Temperature: ${text('temp')} C | Eosinophils: ${text('eos')} /uL` : `Index day: ${text('indexDay')} | BSA detachment: ${text('bsa')}%`;
  $('result').className = '';
  $('result').innerHTML = `<div class="score-card"><div class="score-top"><div><div class="score-name">${type === 'dress' ? 'RegiSCAR DRESS score' : 'ALDEN SJS/TEN score'}</div><div class="score-value">${outcome.total}</div><div class="interpretation">${outcome.label}</div></div><span class="score-badge">REVIEW REQUIRED</span></div></div><div class="result-list"><div class="result-line"><span>Patient</span><span>${patient}</span></div><div class="result-line"><span>Suspicious drug</span><span>${drug}</span></div><div class="result-line"><span>Recorded data</span><span>${clinical}</span></div>${rows}</div><div class="warning">This score is based only on the fields recorded here. Confirm case definition, exclusions, units, and local protocol before clinical use.</div>`;
}

function applyExtraction(data) {
  field('patientName', data.patient_name); field('patientId', data.patient_id); field('indexDay', data.index_day); field('prodromeDay', data.prodrome_day);
  field('temp', data.temp_c); field('bp', data.bp); field('hr', data.hr); field('bsa', data.detachment_bsa); field('rashBsa', data.rash_bsa); field('clinicalNote', data.clinical_note); field('lymph', data.lymphadenopathy);
  checked('facialEdema', data.facial_edema); checked('oral', data.oral); checked('ocular', data.ocular); checked('genitourinary', data.genitourinary); checked('nikolsky', data.nikolsky_positive);
  field('wbc', data.wbc); field('eos', data.eosinophils); field('neutrophils', data.neutrophils); field('crp', data.crp); field('ast', data.ast); field('alt', data.alt); field('bun', data.bun); field('creatinine', data.creatinine); checked('atypical', data.atypical_lymphocytes); checked('biopsyDone', data.biopsy_done); field('biopsyResult', data.biopsy_result);
  const morphology = { Macules: data.macules, 'Target / atypical target': data.target_lesions, Pustules: data.pustules, Purpura: data.purpura, 'Maculopapular rash': data.maculopapular_rash };
  document.querySelectorAll('input[name="morphology"]').forEach((input) => { input.checked = Boolean(morphology[input.value]); });
  drugRows.innerHTML = ''; (data.drugs || []).forEach((drug) => addDrug({ name: drug.name, indication: drug.indication, start: drug.start_date, stop: drug.stop_date })); if (!drugRows.rows.length) addDrug();
  if (data.recommended_pathway === 'dress' || data.recommended_pathway === 'alden') field('pathway', data.recommended_pathway);
  updateDrugRows(); togglePathway(); renderResult();
}

async function extractWithAi() {
  const note = $('rawNote').value.trim(); if (!note) { $('aiStatus').textContent = 'Paste a de-identified clinical note before extracting.'; return; }
  const button = $('extractAi'); button.disabled = true; $('aiStatus').textContent = 'Extracting structured fields...';
  try {
    const response = await fetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note }) });
    const payload = await response.json(); if (!response.ok) throw new Error(payload.error || 'The AI extraction request failed.');
    applyExtraction(payload.data); $('aiStatus').textContent = 'Fields extracted. Review them, then confirm the assessment.';
  } catch (error) { $('aiStatus').textContent = error.message; } finally { button.disabled = false; }
}

function clearForm() { form.reset(); drugRows.innerHTML = ''; addDrug(); $('result').className = 'empty-result'; $('result').innerHTML = '<i data-lucide="clipboard-list"></i><p>Complete the record, then calculate the assessment.</p>'; lucide.createIcons(); }
function loadExample(kind) {
  form.reset(); drugRows.innerHTML = '';
  if (kind === 'dress') {
    field('patientName', 'Jane Doe'); field('patientId', 'B987654321'); field('indexDay', '2026-02-20'); field('prodromeDay', '2026-02-20');
    addDrug({name:'Phenytoin 300 mg/day', indication:'Epilepsy', start:'2026-01-20', stop:'2026-02-23'}); field('temp', '39.2'); field('rashBsa', '60'); field('clinicalNote', 'Pruritic rash spreading to trunk and limbs'); field('lymph', 'two'); field('wbc', '12000'); field('eos', '1800'); field('ast', '150'); field('alt', '280'); field('creatinine', '0.8'); checked('atypical', true); checked('facialEdema', true); field('pathway', 'dress');
  } else {
    field('patientName', 'Alex Morgan'); field('patientId', 'SJS-2026-004'); field('indexDay', '2026-04-18'); field('prodromeDay', '2026-04-16');
    addDrug({name:'Allopurinol 100 mg/day', indication:'Gout', start:'2026-03-25', stop:'2026-04-18'}); field('temp', '38.7'); field('bsa', '12'); field('clinicalNote', 'Target lesions with oral and ocular erosions'); checked('oral', true); checked('ocular', true); checked('nikolsky', true); document.querySelector('input[name="morphology"][value="Target / atypical target"]').checked = true; field('pathway', 'alden'); field('notoriety', '2'); field('otherCauses', '1');
  }
  updateDrugRows(); togglePathway(); renderResult();
}
function togglePathway(){ $('aldenInputs').classList.toggle('hidden', $('pathway').value !== 'alden'); }

$('addDrug').addEventListener('click', () => addDrug()); $('clearForm').addEventListener('click', clearForm); $('dressExample').addEventListener('click', () => loadExample('dress')); $('sjsExample').addEventListener('click', () => loadExample('sjs')); $('extractAi').addEventListener('click', extractWithAi); $('calculate').addEventListener('click', renderResult); $('pathway').addEventListener('change', () => { togglePathway(); renderResult(); }); $('indexDay').addEventListener('change', updateDrugRows);
$('today').textContent = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date());
addDrug(); togglePathway(); lucide.createIcons();

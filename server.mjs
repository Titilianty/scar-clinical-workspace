import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 3000);
const model = process.env.OPENAI_MODEL || 'gpt-5.6';
const mimeTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

const schema = {
  type: 'object', additionalProperties: false,
  required: ['patient_name', 'patient_id', 'index_day', 'prodrome_day', 'drugs', 'temp_c', 'bp', 'hr', 'detachment_bsa', 'macules', 'target_lesions', 'pustules', 'purpura', 'maculopapular_rash', 'facial_edema', 'oral', 'ocular', 'genitourinary', 'nikolsky_positive', 'lymphadenopathy', 'rash_bsa', 'clinical_note', 'wbc', 'eosinophils', 'neutrophils', 'crp', 'ast', 'alt', 'bun', 'creatinine', 'atypical_lymphocytes', 'biopsy_done', 'biopsy_result', 'recommended_pathway'],
  properties: {
    patient_name: { type: 'string' }, patient_id: { type: 'string' }, index_day: { type: 'string' }, prodrome_day: { type: 'string' },
    drugs: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'indication', 'start_date', 'stop_date'], properties: { name: { type: 'string' }, indication: { type: 'string' }, start_date: { type: 'string' }, stop_date: { type: 'string' } } } },
    temp_c: { type: 'string' }, bp: { type: 'string' }, hr: { type: 'string' }, detachment_bsa: { type: 'string' }, macules: { type: 'boolean' }, target_lesions: { type: 'boolean' }, pustules: { type: 'boolean' }, purpura: { type: 'boolean' }, maculopapular_rash: { type: 'boolean' }, facial_edema: { type: 'boolean' }, oral: { type: 'boolean' }, ocular: { type: 'boolean' }, genitourinary: { type: 'boolean' }, nikolsky_positive: { type: 'boolean' }, lymphadenopathy: { type: 'string', enum: ['unknown', 'none', 'one', 'two'] }, rash_bsa: { type: 'string' }, clinical_note: { type: 'string' }, wbc: { type: 'string' }, eosinophils: { type: 'string' }, neutrophils: { type: 'string' }, crp: { type: 'string' }, ast: { type: 'string' }, alt: { type: 'string' }, bun: { type: 'string' }, creatinine: { type: 'string' }, atypical_lymphocytes: { type: 'boolean' }, biopsy_done: { type: 'boolean' }, biopsy_result: { type: 'string' }, recommended_pathway: { type: 'string', enum: ['dress', 'alden', 'unknown'] }
  }
};

function send(response, status, body) { response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); response.end(JSON.stringify(body)); }
async function readRequest(request) { let body = ''; for await (const chunk of request) { body += chunk; if (body.length > 30000) throw new Error('Clinical note is too long (maximum 30,000 characters).'); } return JSON.parse(body); }

async function extract(note) {
  if (!process.env.OPENAI_API_KEY) throw new Error('Server configuration is missing OPENAI_API_KEY.');
  const apiResponse = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model, store: false, instructions: 'You extract facts from de-identified clinical notes for a SCAR review form. Do not diagnose, recommend treatment, infer absent facts, or calculate any score. Use empty strings for unavailable text or numeric values, false for unavailable yes/no findings, and unknown for lymphadenopathy or pathway when unsupported. Convert known dates to YYYY-MM-DD. Return only the requested JSON.', input: note, text: { format: { type: 'json_schema', name: 'scar_extraction', strict: true, schema } } })
  });
  const data = await apiResponse.json(); if (!apiResponse.ok) throw new Error(data.error?.message || 'OpenAI API request failed.');
  return JSON.parse(data.output_text);
}

createServer(async (request, response) => {
  try {
    if (request.method === 'POST' && request.url === '/api/extract') { const { note } = await readRequest(request); if (typeof note !== 'string' || !note.trim()) return send(response, 400, { error: 'A clinical note is required.' }); return send(response, 200, { data: await extract(note) }); }
    if (request.method !== 'GET') return send(response, 405, { error: 'Method not allowed.' });
    const requested = request.url === '/' ? 'index.html' : request.url.slice(1); if (!['index.html', 'app.js', 'styles.css', 'ai.css'].includes(requested)) return send(response, 404, { error: 'Not found.' });
    const content = await readFile(join(root, requested)); response.writeHead(200, { 'Content-Type': mimeTypes[extname(requested)] }); response.end(content);
  } catch (error) { send(response, 500, { error: error.message || 'Unexpected server error.' }); }
}).listen(port, () => console.log(`SCAR Clinical Workspace is running at http://localhost:${port}`));

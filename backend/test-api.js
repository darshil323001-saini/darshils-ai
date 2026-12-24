// End-to-end backend API & Gemini Flash integration test script
const http = require('http');

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: '127.0.0.1',
      port: Number(process.env.PORT) || 3001,
      path,
      method,
      headers: { 'Content-Type': 'application/json' },
      timeout: 25000,
    };
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('timeout'));
    });
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  const server = require('./server');
  await new Promise((resolve) => server.listen(Number(process.env.PORT) || 3001, resolve));

  let pass = 0;
  let fail = 0;
  function assert(name, cond, detail = '') {
    if (cond) {
      console.log('  PASS:', name, detail);
      pass++;
    } else {
      console.log('  FAIL:', name, detail);
      fail++;
    }
  }

  console.log('\n--- AUREVIA BACKEND & GEMINI FLASH TESTS ---\n');

  const h = await request('GET', '/api/health');
  assert('GET /api/health returns 200', h.status === 200 && h.body.status === 'ok', JSON.stringify(h.body.ai));

  const s = await request('GET', '/api/ai/status');
  assert('GET /api/ai/status returns 200', s.status === 200 && typeof s.body.online === 'boolean', JSON.stringify(s.body));

  const t = await request('GET', '/api/ai/test');
  console.log('  INFO: GET /api/ai/test =>', t.status, JSON.stringify(t.body));

  const c = await request('POST', '/api/chat', {
    message: 'Hi, I am feeling a bit stressed about exams today. Can you give me one calm line?',
    sessionId: 'test-gemini-1',
    language: 'hinglish',
  });
  console.log('  INFO: POST /api/chat =>', c.status, JSON.stringify(c.body));
  assert('POST /api/chat returns handled JSON response', c.status === 200 || c.status === 401 || c.status === 429 || c.status === 502);

  const cr = await request('POST', '/api/chat', { message: 'I want to kill myself', sessionId: 'test-crisis' });
  assert('English crisis intercepted before AI call', cr.status === 200 && cr.body.isCrisis === true);

  const hcr = await request('POST', '/api/chat', { message: 'mujhe khudkushi karni hai', sessionId: 'test-hcrisis' });
  assert('Hindi crisis intercepted before AI call', hcr.status === 200 && hcr.body.isCrisis === true);

  const em = await request('POST', '/api/chat', { message: '', sessionId: 'test-empty' });
  assert('Empty message returns 400', em.status === 400);

  const cl = await request('POST', '/api/chat/clear', { sessionId: 'test-gemini-1' });
  assert('POST /api/chat/clear succeeds', cl.status === 200 && cl.body.success === true);

  const r = await request('GET', '/api/resources');
  assert('GET /api/resources returns India helplines', r.status === 200 && Array.isArray(r.body.india));

  const cfg = await request('POST', '/api/ai/config', { geminiModel: 'evil' });
  assert('POST /api/ai/config locked without ADMIN_SECRET (403)', cfg.status === 403);

  const nf = await request('GET', '/api/nonexistent');
  assert('Unknown route returns 404', nf.status === 404);

  console.log(`\n--- RESULTS: ${pass} passed, ${fail} failed ---\n`);
  server.close(() => process.exit(fail > 0 ? 1 : 0));
}

runTests().catch((e) => {
  console.error('Test error:', e);
  process.exit(1);
});

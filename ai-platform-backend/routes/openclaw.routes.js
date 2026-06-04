const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');
const { pingOpenClaw, buildAssistantContext } = require('../services/openclaw.service');

// GET /api/openclaw/config
router.get('/config', async (req, res) => {
  try {
    const db = await getDb();
    const config = await db.get('SELECT * FROM openclaw_config WHERE tenant_id = 1');
    if (config) {
      config.api_key = config.api_key ? '••••••••' : null;
    }
    res.json({ success: true, data: config });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/openclaw/config
router.put('/config', async (req, res) => {
  try {
    const db = await getDb();
    const { instance_url, api_key } = req.body;

    const current = await db.get('SELECT api_key FROM openclaw_config WHERE tenant_id = 1');
    let finalKey = api_key;
    if (api_key === '••••••••' && current) {
      finalKey = current.api_key;
    }

    await db.run(`
      UPDATE openclaw_config
      SET instance_url = ?, api_key = ?
      WHERE tenant_id = 1
    `, [instance_url, finalKey]);

    const updated = await db.get('SELECT * FROM openclaw_config WHERE tenant_id = 1');
    if (updated) {
      updated.api_key = updated.api_key ? '••••••••' : null;
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/openclaw/ping
router.get('/ping', async (req, res) => {
  try {
    const result = await pingOpenClaw();
    res.json({
      success: result.connected,
      status: result.connected ? 'connected' : 'disconnected',
      latency_ms: result.latency_ms,
      version: result.version,
      message: result.message
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/openclaw/context/:assistant_id
router.get('/context/:assistant_id', async (req, res) => {
  try {
    const context = await buildAssistantContext(parseInt(req.params.assistant_id));
    if (!context) return res.status(404).json({ success: false, message: 'Assistant not found' });
    res.json({ success: true, data: context });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/openclaw/webhook
router.post('/webhook', async (req, res) => {
  try {
    const db = await getDb();
    const { job_id, status, result_summary, openclaw_job_id, assistant_id } = req.body;

    await db.run(`
      UPDATE agent_jobs 
      SET status = ?, 
          result_summary = ?, 
          openclaw_job_id = ?, 
          completed_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [status, result_summary, openclaw_job_id, parseInt(job_id)]);

    try {
      await db.run(
        `INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail, performed_by) 
         VALUES (?, 1, 'agent_completed', ?, 'openclaw')`,
        [parseInt(assistant_id) || null, `Job #${job_id} resolved with status: ${status}`]
      );
    } catch (logErr) {
      console.error('[DB Log Error] Failed to write agent webhook log:', logErr);
    }

    // TODO: Trigger Discord notification callback if job was approval-related
    console.log('[OpenClaw Webhook] Received webhook update. Job details:', req.body);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Helper to recursively restore indexed objects with numeric keys to true Javascript arrays.
function convertIndexedObjectToArray(obj) {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(convertIndexedObjectToArray);
  }
  const keys = Object.keys(obj);
  if (keys.length === 0) {
    return obj;
  }
  const isIndexed = keys.every(key => /^\d+$/.test(key));
  if (isIndexed) {
    const arr = [];
    for (const key of keys) {
      arr[parseInt(key, 10)] = convertIndexedObjectToArray(obj[key]);
    }
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] === undefined) {
        arr[i] = null;
      }
    }
    return arr;
  }
  const newObj = {};
  for (const key of keys) {
    newObj[key] = convertIndexedObjectToArray(obj[key]);
  }
  return newObj;
}

// Google Gemini proxy
router.post('/google/*splat', async (req, res) => {
  try {
    const db = await getDb();
    const pathAndQuery = req.originalUrl.replace(/^\/api\/openclaw\/google/, '');
    
    // Parse assistant ID from the path, e.g. gemini-2.5-flash-assistant-1 -> 1
    const match = pathAndQuery.match(/-assistant-(\d+)/);
    const assistantId = match ? parseInt(match[1]) : 1;
    
    // Remove the assistant suffix to get the real model name
    const cleanPathAndQuery = pathAndQuery.replace(/-assistant-\d+/, '');
    
    // Ensure it starts with /v1beta
    const finalPath = cleanPathAndQuery.startsWith('/v1beta') ? cleanPathAndQuery : `/v1beta${cleanPathAndQuery}`;
    
    const assistant = await db.get('SELECT * FROM assistants WHERE id = ?', [assistantId]);
    if (!assistant) {
      return res.status(404).json({ error: 'Assistant not found' });
    }
    
    const apiKey = assistant.llm_api_key || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ error: 'API key not configured' });
    }
    
    const googleUrl = `https://generativelanguage.googleapis.com${finalPath}`;
    
    console.log('google proxy req.body (raw):', JSON.stringify(req.body));
    const forwardedBody = convertIndexedObjectToArray(req.body);
    console.log('google proxy req.body (mapped):', JSON.stringify(forwardedBody));
    
    const response = await fetch(googleUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(forwardedBody)
    });
    
    res.status(response.status);
    for (const [key, value] of response.headers.entries()) {
      if (key.toLowerCase() !== 'transfer-encoding') {
        res.setHeader(key, value);
      }
    }
    
    if (response.body) {
      for await (const chunk of response.body) {
        res.write(chunk);
      }
    }
    res.end();
  } catch (err) {
    console.error('[OpenClaw Google Proxy Error]', err);
    res.status(500).json({ error: err.message });
  }
});

// OpenAI proxy
router.post('/openai/*splat', async (req, res) => {
  try {
    const db = await getDb();
    const modelWithSuffix = req.body.model;
    const match = modelWithSuffix?.match(/-assistant-(\d+)$/);
    const assistantId = match ? parseInt(match[1]) : 1;
    const realModel = modelWithSuffix ? modelWithSuffix.replace(/-assistant-\d+$/, '') : 'gpt-4o';
    
    const assistant = await db.get('SELECT * FROM assistants WHERE id = ?', [assistantId]);
    if (!assistant) {
      return res.status(404).json({ error: 'Assistant not found' });
    }
    
    const apiKey = assistant.llm_api_key || process.env.OPENAI_API_KEY;
    if (!apiKey || apiKey.startsWith('sk-openai-placeholder')) {
      return res.status(400).json({ error: 'OpenAI API key not configured' });
    }
    
    const pathAndQuery = req.originalUrl.replace(/^\/api\/openclaw\/openai/, '');
    const openaiUrl = `https://api.openai.com${pathAndQuery}`;
    
    const forwardBody = { ...req.body, model: realModel };
    
    const response = await fetch(openaiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(forwardBody)
    });
    
    res.status(response.status);
    for (const [key, value] of response.headers.entries()) {
      if (key.toLowerCase() !== 'transfer-encoding') {
        res.setHeader(key, value);
      }
    }
    
    if (response.body) {
      for await (const chunk of response.body) {
        res.write(chunk);
      }
    }
    res.end();
  } catch (err) {
    console.error('[OpenClaw OpenAI Proxy Error]', err);
    res.status(500).json({ error: err.message });
  }
});

// Anthropic Claude proxy
router.post('/anthropic/*splat', async (req, res) => {
  try {
    const db = await getDb();
    const modelWithSuffix = req.body.model;
    const match = modelWithSuffix?.match(/-assistant-(\d+)$/);
    const assistantId = match ? parseInt(match[1]) : 1;
    const realModel = modelWithSuffix ? modelWithSuffix.replace(/-assistant-\d+$/, '') : 'claude-3-5-sonnet';
    
    const assistant = await db.get('SELECT * FROM assistants WHERE id = ?', [assistantId]);
    if (!assistant) {
      return res.status(404).json({ error: 'Assistant not found' });
    }
    
    const apiKey = assistant.llm_api_key || process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY;
    if (!apiKey || apiKey.startsWith('sk-ant-sid-placeholder')) {
      return res.status(400).json({ error: 'Anthropic API key not configured' });
    }
    
    const pathAndQuery = req.originalUrl.replace(/^\/api\/openclaw\/anthropic/, '');
    const anthropicUrl = `https://api.anthropic.com${pathAndQuery}`;
    
    const forwardBody = { ...req.body, model: realModel };
    
    const response = await fetch(anthropicUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': req.headers['anthropic-version'] || '2023-06-01'
      },
      body: JSON.stringify(forwardBody)
    });
    
    res.status(response.status);
    for (const [key, value] of response.headers.entries()) {
      if (key.toLowerCase() !== 'transfer-encoding') {
        res.setHeader(key, value);
      }
    }
    
    if (response.body) {
      for await (const chunk of response.body) {
        res.write(chunk);
      }
    }
    res.end();
  } catch (err) {
    console.error('[OpenClaw Anthropic Proxy Error]', err);
    res.status(500).json({ error: err.message });
  }
});

// Grok proxy
router.post('/grok/*splat', async (req, res) => {
  try {
    const db = await getDb();
    const modelWithSuffix = req.body.model;
    const match = modelWithSuffix?.match(/-assistant-(\d+)$/);
    const assistantId = match ? parseInt(match[1]) : 1;
    const realModel = modelWithSuffix ? modelWithSuffix.replace(/-assistant-\d+$/, '') : 'grok-2';
    
    const assistant = await db.get('SELECT * FROM assistants WHERE id = ?', [assistantId]);
    if (!assistant) {
      return res.status(404).json({ error: 'Assistant not found' });
    }
    
    const apiKey = assistant.llm_api_key || process.env.GROK_API_KEY || process.env.XAI_API_KEY;
    if (!apiKey || apiKey.includes('placeholder')) {
      return res.status(400).json({ error: 'Grok API key not configured' });
    }
    
    const pathAndQuery = req.originalUrl.replace(/^\/api\/openclaw\/grok/, '');
    const grokUrl = `https://api.x.ai${pathAndQuery}`;
    
    const forwardBody = { ...req.body, model: realModel };
    
    const response = await fetch(grokUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(forwardBody)
    });
    
    res.status(response.status);
    for (const [key, value] of response.headers.entries()) {
      if (key.toLowerCase() !== 'transfer-encoding') {
        res.setHeader(key, value);
      }
    }
    
    if (response.body) {
      for await (const chunk of response.body) {
        res.write(chunk);
      }
    }
    res.end();
  } catch (err) {
    console.error('[OpenClaw Grok Proxy Error]', err);
    res.status(500).json({ error: err.message });
  }
});

// Groq proxy
router.post('/groq/*splat', async (req, res) => {
  try {
    const db = await getDb();
    const modelWithSuffix = req.body.model;
    const match = modelWithSuffix?.match(/-assistant-(\d+)$/);
    const assistantId = match ? parseInt(match[1]) : 1;
    const realModel = modelWithSuffix ? modelWithSuffix.replace(/-assistant-\d+$/, '') : 'llama-3.3-70b-versatile';
    
    const assistant = await db.get('SELECT * FROM assistants WHERE id = ?', [assistantId]);
    if (!assistant) {
      return res.status(404).json({ error: 'Assistant not found' });
    }
    
    const apiKey = assistant.llm_api_key || process.env.GROQ_API_KEY;
    if (!apiKey || apiKey.includes('placeholder')) {
      return res.status(400).json({ error: 'Groq API key not configured' });
    }
    
    const pathAndQuery = req.originalUrl.replace(/^\/api\/openclaw\/groq/, '');
    const groqUrl = `https://api.groq.com/openai${pathAndQuery}`;
    
    const forwardBody = { ...req.body, model: realModel };
    
    const response = await fetch(groqUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(forwardBody)
    });
    
    res.status(response.status);
    for (const [key, value] of response.headers.entries()) {
      if (key.toLowerCase() !== 'transfer-encoding') {
        res.setHeader(key, value);
      }
    }
    
    if (response.body) {
      for await (const chunk of response.body) {
        res.write(chunk);
      }
    }
    res.end();
  } catch (err) {
    console.error('[OpenClaw Groq Proxy Error]', err);
    res.status(500).json({ error: err.message });
  }
});

// Together proxy
router.post('/together/*splat', async (req, res) => {
  try {
    const db = await getDb();
    const modelWithSuffix = req.body.model;
    const match = modelWithSuffix?.match(/-assistant-(\d+)$/);
    const assistantId = match ? parseInt(match[1]) : 1;
    const realModel = modelWithSuffix ? modelWithSuffix.replace(/-assistant-\d+$/, '') : 'meta-llama/Llama-3-70b-chat-hf';
    
    const assistant = await db.get('SELECT * FROM assistants WHERE id = ?', [assistantId]);
    if (!assistant) {
      return res.status(404).json({ error: 'Assistant not found' });
    }
    
    const apiKey = assistant.llm_api_key || process.env.TOGETHER_API_KEY;
    if (!apiKey || apiKey.includes('placeholder')) {
      return res.status(400).json({ error: 'Together API key not configured' });
    }
    
    const pathAndQuery = req.originalUrl.replace(/^\/api\/openclaw\/together/, '');
    const togetherUrl = `https://api.together.xyz${pathAndQuery}`;
    
    const forwardBody = { ...req.body, model: realModel };
    
    const response = await fetch(togetherUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(forwardBody)
    });
    
    res.status(response.status);
    for (const [key, value] of response.headers.entries()) {
      if (key.toLowerCase() !== 'transfer-encoding') {
        res.setHeader(key, value);
      }
    }
    
    if (response.body) {
      for await (const chunk of response.body) {
        res.write(chunk);
      }
    }
    res.end();
  } catch (err) {
    console.error('[OpenClaw Together Proxy Error]', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

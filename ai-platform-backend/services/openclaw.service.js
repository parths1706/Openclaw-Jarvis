// backend/services/openclaw.service.js
// This is the ONLY file that talks to OpenClaw.
// All other routes use this service — never call OpenClaw directly.

const { getDb } = require('../config/database');

async function getOpenClawConfig() {
  const db = await getDb();
  return await db.get(
    'SELECT * FROM openclaw_config WHERE tenant_id = 1 LIMIT 1'
  );
}

async function isOpenClawConnected() {
  const config = await getOpenClawConfig();
  return config?.status === 'connected' && !!config?.instance_url;
}

async function pingOpenClaw() {
  const config = await getOpenClawConfig();
  if (!config?.instance_url) {
    return { connected: false, message: 'URL not configured' };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const start = Date.now();
    const res = await fetch(config.instance_url + '/health', {
      signal: controller.signal
    });
    clearTimeout(timeout);
    const latency = Date.now() - start;
    const body = await res.json().catch(() => ({}));
    const db = await getDb();
    await db.run(
      `UPDATE openclaw_config SET status='connected', last_ping=CURRENT_TIMESTAMP,
       version=? WHERE tenant_id=1`,
      [body.version || 'unknown']
    );
    return { connected: true, latency_ms: latency, version: body.version };
  } catch(e) {
    clearTimeout(timeout);
    const db = await getDb();
    await db.run(
      `UPDATE openclaw_config SET status='disconnected' WHERE tenant_id=1`
    );
    return { connected: false, message: e.message };
  }
}

async function sendJobToOpenClaw(job) {
  // TODO Tuesday: implement this
  // This will POST the job to OpenClaw for execution
  // For now: log and return mock response
  console.log('[OpenClaw Service] Would send job:', job.id, job.job_title);
  console.log('[OpenClaw Service] TODO: implement sendJobToOpenClaw on Tuesday');
  return { queued: false, reason: 'OpenClaw not yet integrated' };
}

async function sendChatToOpenClaw(systemPrompt, cleanMessage, assistant, model) {
  const config = await getOpenClawConfig();
  if (!config?.instance_url) {
    throw new Error('OpenClaw instance URL is not configured.');
  }

  // Handle both object and string parameters (for safety)
  const assistantObj = typeof assistant === 'object' && assistant !== null ? assistant : null;
  const assistantName = assistantObj ? (assistantObj.assistant_name || assistantObj.name) : assistant;
  const assistantId = assistantObj ? assistantObj.id : 1;
  const provider = assistantObj ? (assistantObj.llm_provider || 'gemini') : 'gemini';
  const realModel = assistantObj ? (assistantObj.llm_model || 'gemini-2.5-flash') : (model || 'gemini-2.5-flash');

  // Prepend prefix to system instructions based on assistant
  let prefix = '';
  if (assistantName === 'Friday') {
    prefix = '[Role: HR AI Assistant - Friday]';
  } else if (assistantName === 'Neo') {
    prefix = '[Role: Operations Assistant - Neo]';
  }
  const updatedSystemPrompt = prefix ? `${prefix} ${systemPrompt}` : systemPrompt;

  const openclawUrl = `${config.instance_url.replace(/\/$/, '')}/v1/chat/completions`;
  const token = config.api_key;

  // Map provider name to OpenClaw's provider name (e.g. gemini -> google)
  let ocProvider = provider;
  if (provider === 'gemini') {
    ocProvider = 'google';
  }

  // Format model override header, e.g. google/gemini-2.5-flash-assistant-1
  const modelOverride = `${ocProvider}/${realModel}-assistant-${assistantId}`;

  const response = await fetch(openclawUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-openclaw-model': modelOverride,
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      model: 'openclaw',
      messages: [
        { role: 'system', content: updatedSystemPrompt },
        { role: 'user', content: cleanMessage }
      ]
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenClaw error: ${response.status} - ${errorText}`);
  }

  const responseData = await response.json();
  const text = responseData.choices?.[0]?.message?.content || '';
  
  let inputTokens = Math.round(cleanMessage.length / 4);
  let outputTokens = Math.round(text.length / 4);
  if (responseData.usage) {
    inputTokens = responseData.usage.prompt_tokens || inputTokens;
    outputTokens = responseData.usage.completion_tokens || outputTokens;
  }

  return {
    text,
    usage: {
      input_tokens: inputTokens,
      output_tokens: outputTokens
    }
  };
}

async function buildAssistantContext(assistantId, extraContext = '') {
  // Builds the full context object OpenClaw needs to run an assistant
  // This is what makes Tuesday's integration smooth — context is pre-built
  const db = await getDb();
  
  const assistant = await db.get(
    'SELECT * FROM assistants WHERE id = ?', [assistantId]
  );
  if (!assistant) return null;

  const rules = await db.all(
    `SELECT skill_name, description, scope FROM training_rules
     WHERE (assistant_id = ? OR assistant_id IS NULL) AND tenant_id = 1
     ORDER BY scope`,
     [assistantId]
  );

  const skills = await db.all(
    `SELECT s.slug, s.name, s.execution_type, s.category
     FROM skills s
     JOIN assistant_skill_assignments asa ON asa.skill_id = s.id
     WHERE asa.assistant_id = ? AND asa.is_enabled = 1 AND s.is_active = 1`,
    [assistantId]
  );

  const channels = await db.all(
    'SELECT channel_name, channel_id, is_primary FROM discord_channels WHERE assistant_id = ?',
    [assistantId]
  );

  const integrations = await db.all(
    `SELECT name, type, endpoint_url, status FROM integrations
     WHERE tenant_id = 1 AND status = 'connected'`
  );

  return {
    assistant: {
      id: assistant.id,
      name: assistant.assistant_name,
      role: assistant.role,
      language: assistant.language,
      personality: assistant.personality_tone,
      llm_provider: assistant.llm_provider,
      llm_model: assistant.llm_model,
      routing_mode: assistant.routing_mode
    },
    training_rules: rules,
    skills: skills,
    discord_channels: channels,
    connected_integrations: integrations,
    system_prompt: buildSystemPrompt(assistant, rules, extraContext)
  };
}

function buildSystemPrompt(assistant, rules, extraContext = '') {
  const today = "Wednesday, June 3, 2026";

  const rulesByScope = {};
  rules.forEach(r => {
    if (!rulesByScope[r.scope]) rulesByScope[r.scope] = [];
    rulesByScope[r.scope].push(r.description);
  });

  const rulesText = Object.entries(rulesByScope).map(([scope, descs]) =>
    `[${scope.toUpperCase()} RULES]\n` +
    descs.map((d, i) => `${i + 1}. ${d}`).join('\n')
  ).join('\n\n');

  let basePrompt = `You are ${assistant.assistant_name}, ${assistant.role}.
Today is ${today}.
Always respond in ${assistant.language}.

PERSONALITY: ${assistant.personality_tone}

CRITICAL INSTRUCTIONS:
- Only answer based on the rules below. Never invent policies.
- If unsure, say "I don't have that information. Please contact hr@inheritx.com"
- For leave requests: always collect full details before creating an approval.
- For approvals: never approve directly. Always route to HR manager for action.
- Be warm, helpful, and clear. Use simple language employees understand.
- If employee asks something outside HR scope, politely redirect.

${rulesText}

RESPONSE FORMAT:
- Keep responses concise and friendly.
- For policy questions: give direct clear answer with the rule.
- For leave requests: confirm what you understood and what you will do.
- Always end leave request confirmations with: "Your request has been submitted and is pending HR approval."`;

  if (extraContext) {
    basePrompt += `\n\n${extraContext}`;
  }

  return basePrompt;
}

module.exports = {
  getOpenClawConfig,
  isOpenClawConnected,
  pingOpenClaw,
  sendJobToOpenClaw,
  sendChatToOpenClaw,
  buildAssistantContext,
  buildSystemPrompt
};

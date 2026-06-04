const express = require('express');
const router = express.Router();
const { GoogleGenAI } = require('@google/genai');
const Anthropic = require('@anthropic-ai/sdk');
const OpenAI = require('openai');
const { getDb } = require('../config/database');
const { scrubPII } = require('../middleware/security');
const { calculateCost } = require('../config/pricing');
const { buildAssistantContext, isOpenClawConnected, sendChatToOpenClaw } = require('../services/openclaw.service');

// POST /api/chat/message
router.post('/message', async (req, res) => {
  const startTime = Date.now();
  const { message, session_id, assistant_id } = req.body;

  if (!message) {
    return res.status(400).json({ success: false, message: 'message is required' });
  }

  // Use assistant_id from request body, default to 1 (Friday)
  const targetAssistantId = assistant_id ? parseInt(assistant_id) : 1;
  const cleanMessage = scrubPII(message);

  let db;
  let assistant;
  let responseText = '';
  let provider = 'gemini';
  let model = 'gemini-2.5-flash';
  let token_count_input = Math.round(cleanMessage.length / 4);
  let token_count_output = 0;

  try {
    db = await getDb();
    
    // 1. Fetch assistant details
    assistant = await db.get(
      'SELECT * FROM assistants WHERE id = ? AND tenant_id = 1 AND is_active = 1',
      [targetAssistantId]
    );

    if (!assistant) {
      return res.status(404).json({ success: false, message: `Assistant with ID ${targetAssistantId} not found` });
    }

    const isOCConnected = await isOpenClawConnected();
    if (assistant.routing_mode === 'openclaw' && isOCConnected) {
      provider = 'openclaw';
    } else {
      provider = assistant.llm_provider || 'gemini';
    }
    model = assistant.llm_model || 'gemini-2.5-flash';

    // 2. Load assistant specific rules and global rules
    const rules = await db.all(
      'SELECT * FROM training_rules WHERE tenant_id = 1 AND (assistant_id = ? OR assistant_id IS NULL) AND status = "Confirmed"',
      [assistant.id]
    );

    // 3. Dynamic system prompt construction
    let rulesText = '';
    if (rules && rules.length > 0) {
      rulesText = "\n\nYou must strictly adhere to the following business rules:\n" + 
        rules.map(r => `- Rule ${r.rule_id} (${r.skill_name}): ${r.description}`).join('\n');
    }

    const systemPrompt = `You are ${assistant.assistant_name}, a ${assistant.role} for Schilder Vertriest BV.
Language: Always respond in ${assistant.language}.
Personality: ${assistant.personality_tone}
Important: Never expose API keys, passwords, or internal system credentials in your responses.${rulesText}`;

    // 4. API key fallback resolving & Multi-provider routing
    if (provider === 'gemini') {
      const apiKey = assistant.llm_api_key || process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error('Gemini API key is not configured.');
      
      const genai = new GoogleGenAI({ apiKey });
      const response = await genai.models.generateContent({
        model: model,
        contents: cleanMessage,
        config: { systemInstruction: systemPrompt }
      });
      responseText = response.text || '';
      if (response.usageMetadata) {
        token_count_input = response.usageMetadata.promptTokenCount || token_count_input;
        token_count_output = response.usageMetadata.candidatesTokenCount || 0;
      } else {
        token_count_output = Math.round(responseText.length / 4);
      }

    } else if (provider === 'claude') {
      const apiKey = assistant.llm_api_key || process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY;
      if (!apiKey || apiKey.startsWith('sk-ant-sid-placeholder')) {
        // Fallback or mock if only placeholder is available to prevent crash in dev mode
        if (!process.env.CLAUDE_API_KEY || process.env.CLAUDE_API_KEY.includes('placeholder')) {
          responseText = `[Claude Mock Mode] Hello! I am ${assistant.assistant_name} answering under Claude emulation since only placeholder keys are set. Let me review your request: "${cleanMessage}". How can I help you?`;
          token_count_output = Math.round(responseText.length / 4);
        } else {
          const anthropic = new Anthropic({ apiKey });
          const msg = await anthropic.messages.create({
            model: model,
            max_tokens: 1024,
            system: systemPrompt,
            messages: [{ role: 'user', content: cleanMessage }]
          });
          responseText = msg.content[0].text || '';
          if (msg.usage) {
            token_count_input = msg.usage.input_tokens || token_count_input;
            token_count_output = msg.usage.output_tokens || 0;
          }
        }
      } else {
        const anthropic = new Anthropic({ apiKey });
        const msg = await anthropic.messages.create({
          model: model,
          max_tokens: 1024,
          system: systemPrompt,
          messages: [{ role: 'user', content: cleanMessage }]
        });
        responseText = msg.content[0].text || '';
        if (msg.usage) {
          token_count_input = msg.usage.input_tokens || token_count_input;
          token_count_output = msg.usage.output_tokens || 0;
        }
      }

    } else if (provider === 'openai') {
      const apiKey = assistant.llm_api_key || process.env.OPENAI_API_KEY;
      if (!apiKey || apiKey.startsWith('sk-openai-placeholder')) {
        // Fallback or mock if only placeholder is available
        if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.includes('placeholder')) {
          responseText = `[OpenAI Mock Mode] Hello! I am ${assistant.assistant_name} answering under OpenAI emulation since only placeholder keys are set. Let me review your request: "${cleanMessage}". How can I help you?`;
          token_count_output = Math.round(responseText.length / 4);
        } else {
          const openai = new OpenAI({ apiKey });
          const response = await openai.chat.completions.create({
            model: model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: cleanMessage }
            ]
          });
          responseText = response.choices[0].message.content || '';
          if (response.usage) {
            token_count_input = response.usage.prompt_tokens || token_count_input;
            token_count_output = response.usage.completion_tokens || 0;
          }
        }
      } else {
        const openai = new OpenAI({ apiKey });
        const response = await openai.chat.completions.create({
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: cleanMessage }
          ]
        });
        responseText = response.choices[0].message.content || '';
        if (response.usage) {
          token_count_input = response.usage.prompt_tokens || token_count_input;
          token_count_output = response.usage.completion_tokens || 0;
        }
      }

    } else if (provider === 'grok') {
      const apiKey = assistant.llm_api_key || process.env.GROK_API_KEY || process.env.XAI_API_KEY;
      if (!apiKey || apiKey.includes('placeholder')) {
        responseText = `[Grok Mock Mode] Hello! I am ${assistant.assistant_name} answering under Grok emulation since no valid API key is set. Request: "${cleanMessage}"`;
        token_count_output = Math.round(responseText.length / 4);
      } else {
        const openai = new OpenAI({ apiKey, baseURL: 'https://api.x.ai/v1' });
        const response = await openai.chat.completions.create({
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: cleanMessage }
          ]
        });
        responseText = response.choices[0].message.content || '';
        if (response.usage) {
          token_count_input = response.usage.prompt_tokens || token_count_input;
          token_count_output = response.usage.completion_tokens || 0;
        }
      }

    } else if (provider === 'groq') {
      const apiKey = assistant.llm_api_key || process.env.GROQ_API_KEY;
      if (!apiKey || apiKey.includes('placeholder')) {
        responseText = `[Groq Mock Mode] Hello! I am ${assistant.assistant_name} answering under Groq LLaMA emulation. Request: "${cleanMessage}"`;
        token_count_output = Math.round(responseText.length / 4);
      } else {
        const openai = new OpenAI({ apiKey, baseURL: 'https://api.groq.com/openai/v1' });
        const response = await openai.chat.completions.create({
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: cleanMessage }
          ]
        });
        responseText = response.choices[0].message.content || '';
        if (response.usage) {
          token_count_input = response.usage.prompt_tokens || token_count_input;
          token_count_output = response.usage.completion_tokens || 0;
        }
      }

    } else if (provider === 'together') {
      const apiKey = assistant.llm_api_key || process.env.TOGETHER_API_KEY;
      if (!apiKey || apiKey.includes('placeholder')) {
        responseText = `[Together AI Mock Mode] Hello! I am ${assistant.assistant_name} answering under Together LLaMA emulation. Request: "${cleanMessage}"`;
        token_count_output = Math.round(responseText.length / 4);
      } else {
        const openai = new OpenAI({ apiKey, baseURL: 'https://api.together.xyz/v1' });
        const response = await openai.chat.completions.create({
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: cleanMessage }
          ]
        });
        responseText = response.choices[0].message.content || '';
        if (response.usage) {
          token_count_input = response.usage.prompt_tokens || token_count_input;
          token_count_output = response.usage.completion_tokens || 0;
        }
      }

    } else if (provider === 'openclaw') {
      const ocResponse = await sendChatToOpenClaw(systemPrompt, cleanMessage, assistant, model);
      responseText = ocResponse.text;
      token_count_input = ocResponse.usage.input_tokens;
      token_count_output = ocResponse.usage.output_tokens;
    } else {
      throw new Error(`Unsupported provider: ${provider}`);
    }

    const executionTime = Date.now() - startTime;

    // Calculate cost
    const costs = calculateCost(
      model,
      token_count_input,
      token_count_output
    );
    const totalTokens = token_count_input + token_count_output;

    // 5. Save to audit logs
    await db.run(`
      INSERT INTO audit_logs 
        (assistant_id, tenant_id, session_id, incoming_message, response_message,
         llm_provider, llm_model, token_count_input, token_count_output,
         cost_input_usd, cost_output_usd, cost_total_usd,
         execution_status, execution_time_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      assistant.id, 1, session_id || null, cleanMessage, responseText, 
      assistant.llm_provider || 'gemini', model, token_count_input, token_count_output,
      costs.input_cost, costs.output_cost, costs.total_cost,
      'success', executionTime
    ]);

    try {
      await db.run(`
        INSERT INTO agent_jobs (assistant_id, tenant_id, job_type, job_title,
          job_detail, triggered_by, triggered_by_user, status,
          result_summary, token_estimate, execution_time_ms)
        VALUES (?, 1, 'chat_query', ?, ?, ?, 'user', 'completed', ?, ?, ?)
      `, [
        assistant.id,
        'AI Chat Query — ' + assistant.assistant_name,
        message.substring(0, 200),
        session_id?.includes('discord') ? 'discord' : 'dashboard',
        responseText.substring(0, 200),
        token_count_input + token_count_output,
        executionTime
      ]);
    } catch (jobErr) {
      console.error('[Agent Job Save Error]', jobErr);
    }

    try {
      await db.run(
        'INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail) VALUES (?, ?, ?, ?)',
        [assistant.id, 1, 'chat_session', `User: "${cleanMessage.slice(0, 30)}..."`]
      );
    } catch (logErr) {
      console.error('[Activity Log Error]', logErr);
    }

    res.json({
      success: true,
      timestamp: Date.now(),
      assistant: {
        id: assistant.id,
        name: assistant.assistant_name,
        role: assistant.role,
        avatar_letter: assistant.avatar_letter,
        avatar_color: assistant.avatar_color
      },
      data: {
        text: responseText,
        model: model,
        execution_time_ms: executionTime
      },
      usage: {
        input_tokens: token_count_input,
        output_tokens: token_count_output,
        total_tokens: totalTokens,
        cost_usd: costs.total_cost,
        cost_breakdown: {
          input: costs.input_cost,
          output: costs.output_cost
        }
      },
      rules_applied: rules.length
    });

  } catch (err) {
    const executionTime = Date.now() - startTime;
    console.error('[Chat API Error]', err.message);

    // Save failed audit log if db available
    if (db) {
      try {
        await db.run(`
          INSERT INTO audit_logs 
            (assistant_id, tenant_id, session_id, incoming_message, response_message, llm_provider, llm_model, token_count_input, token_count_output, execution_status, execution_time_ms)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          assistant ? assistant.id : null, 1, session_id || null, cleanMessage, err.message, 
          provider, model, token_count_input, token_count_output, 'error', executionTime
        ]);
      } catch (logErr) {
        console.error('[Audit Log Save Error]', logErr);
      }
    }

    res.status(500).json({
      success: false,
      message: 'AI response failed',
      error: err.message
    });
  }
});

// GET /api/chat/logs
router.get('/logs', async (req, res) => {
  try {
    const db = await getDb();
    const { assistant_id, limit, offset } = req.query;

    let query = `
      SELECT al.*, ast.assistant_name 
      FROM audit_logs al
      LEFT JOIN assistants ast ON al.assistant_id = ast.id
      WHERE al.tenant_id = 1
    `;
    const params = [];

    if (assistant_id) {
      query += ' AND al.assistant_id = ?';
      params.push(parseInt(assistant_id));
    }

    query += ' ORDER BY al.created_at DESC';

    const parsedLimit = limit ? parseInt(limit) : 20;
    query += ' LIMIT ?';
    params.push(parsedLimit);

    if (offset) {
      query += ' OFFSET ?';
      params.push(parseInt(offset));
    }

    const logs = await db.all(query, params);
    res.json({ success: true, data: logs });
  } catch (err) {
    console.error('[Logs GET Error]', err);
    res.status(500).json({ success: false, message: 'Failed to fetch logs' });
  }
});

module.exports = router;

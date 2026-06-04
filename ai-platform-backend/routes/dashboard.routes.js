const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

router.get('/stats', async (req, res) => {
  try {
    const db = await getDb();
    const { assistant_id } = req.query;
    const today = new Date(Date.now() + 5.5*60*60*1000).toISOString().split('T')[0]; // YYYY-MM-DD

    // Build WHERE clause
    const whereAssistant = assistant_id 
      ? `AND a.assistant_id = ${parseInt(assistant_id)}` 
      : '';
    const whereAssistantSimple = assistant_id
      ? `AND assistant_id = ${parseInt(assistant_id)}`
      : '';

    // TODAY's sessions
    const todayStats = await db.get(`
      SELECT 
        COUNT(*) as session_count,
        COALESCE(AVG(execution_time_ms), 0) as avg_latency,
        COALESCE(SUM(token_count_input), 0) as total_input_tokens,
        COALESCE(SUM(token_count_output), 0) as total_output_tokens,
        COALESCE(SUM(cost_total_usd), 0) as total_cost_today
      FROM audit_logs
      WHERE DATE(datetime(created_at, '+5 hours', '+30 minutes')) = DATE(datetime('now', '+5 hours', '+30 minutes')) ${whereAssistantSimple}
      AND execution_status = 'success'
    `);

    // ALL TIME stats
    const allTimeStats = await db.get(`
      SELECT
        COUNT(*) as total_sessions,
        COALESCE(SUM(token_count_input), 0) as total_input_tokens,
        COALESCE(SUM(token_count_output), 0) as total_output_tokens,
        COALESCE(SUM(cost_total_usd), 0) as total_cost_all_time
      FROM audit_logs
      WHERE execution_status = 'success' ${whereAssistantSimple}
    `);

    const period = req.query.period || '7days';

    let chartData = [];

    if (period === 'today') {
      // Hourly buckets for today — 24 hours
      const hourlyRaw = await db.all(`
        SELECT
          strftime('%H', datetime(created_at, '+5 hours', '+30 minutes')) as hour,
          COUNT(*) as sessions,
          COALESCE(SUM(token_count_input + token_count_output), 0) as tokens,
          COALESCE(SUM(cost_total_usd), 0) as cost_usd
        FROM audit_logs
        WHERE DATE(datetime(created_at, '+5 hours', '+30 minutes')) = DATE(datetime('now', '+5 hours', '+30 minutes'))
          AND execution_status = 'success'
          ${whereAssistantSimple}
        GROUP BY strftime('%H', datetime(created_at, '+5 hours', '+30 minutes'))
      `);

      // Fill all 24 hours with 0s
      for (let h = 0; h < 24; h++) {
        const hourStr = h.toString().padStart(2, '0');
        const found = hourlyRaw.find(r => r.hour === hourStr);
        const displayHour = h === 0 ? '12am' 
          : h < 12 ? `${h}am` 
          : h === 12 ? '12pm' 
          : `${h - 12}pm`;
        chartData.push({
          date: hourStr,
          label: displayHour,
          sessions: found?.sessions || 0,
          tokens: found?.tokens || 0,
          cost_usd: parseFloat((found?.cost_usd || 0).toFixed(6))
        });
      }

    } else if (period === '7days') {
      // Daily buckets — last 7 days
      const raw = await db.all(`
        SELECT
          DATE(datetime(created_at, '+5 hours', '+30 minutes')) as date,
          COUNT(*) as sessions,
          COALESCE(SUM(token_count_input + token_count_output), 0) as tokens,
          COALESCE(SUM(cost_total_usd), 0) as cost_usd
        FROM audit_logs
        WHERE created_at >= datetime('now', '-6 days', 'start of day')
          AND execution_status = 'success'
          ${whereAssistantSimple}
        GROUP BY DATE(datetime(created_at, '+5 hours', '+30 minutes'))
        ORDER BY date ASC
      `);

      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const found = raw.find(r => r.date === dateStr);
        chartData.push({
          date: dateStr,
          label: d.toLocaleDateString('en', { weekday: 'short' }),
          sessions: found?.sessions || 0,
          tokens: found?.tokens || 0,
          cost_usd: parseFloat((found?.cost_usd || 0).toFixed(6))
        });
      }

    } else if (period === '30days') {
      // Daily buckets — last 30 days
      const raw = await db.all(`
        SELECT
          DATE(datetime(created_at, '+5 hours', '+30 minutes')) as date,
          COUNT(*) as sessions,
          COALESCE(SUM(token_count_input + token_count_output), 0) as tokens,
          COALESCE(SUM(cost_total_usd), 0) as cost_usd
        FROM audit_logs
        WHERE created_at >= datetime('now', '-29 days', 'start of day')
          AND execution_status = 'success'
          ${whereAssistantSimple}
        GROUP BY DATE(datetime(created_at, '+5 hours', '+30 minutes'))
        ORDER BY date ASC
      `);

      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const found = raw.find(r => r.date === dateStr);
        chartData.push({
          date: dateStr,
          label: i % 5 === 0
            ? d.toLocaleDateString('en', { month: 'short', day: 'numeric' })
            : '',
          sessions: found?.sessions || 0,
          tokens: found?.tokens || 0,
          cost_usd: parseFloat((found?.cost_usd || 0).toFixed(6))
        });
      }
    }

    // TRAINING RULES count
    const rulesFilter = assistant_id
      ? `WHERE (assistant_id = ${parseInt(assistant_id)} OR assistant_id IS NULL)`
      : 'WHERE 1=1';
    const rulesCount = await db.get(
      `SELECT COUNT(*) as count FROM training_rules ${rulesFilter}`
    );

    // ASSISTANTS list with their today stats
    const assistants = await db.all(`
      SELECT 
        a.id, a.assistant_name, a.role, a.avatar_letter, a.avatar_color,
        a.is_active, a.llm_provider, a.llm_model,
        COUNT(l.id) as sessions_today,
        COALESCE(SUM(l.cost_total_usd), 0) as cost_today
      FROM assistants a
      LEFT JOIN audit_logs l ON l.assistant_id = a.id 
        AND DATE(datetime(l.created_at, '+5 hours', '+30 minutes')) = DATE(datetime('now', '+5 hours', '+30 minutes'))
        AND l.execution_status = 'success'
      WHERE a.tenant_id = 1 AND a.is_active = 1
      GROUP BY a.id
    `);

    // DISCORD CHANNELS
    const channelsFilter = assistant_id
      ? `WHERE assistant_id = ${parseInt(assistant_id)}`
      : 'WHERE tenant_id = 1';
    const channels = await db.all(
      `SELECT * FROM discord_channels ${channelsFilter}`
    );

    // MONTHLY usage (current month)
    const monthStart = new Date();
    monthStart.setDate(1);
    const monthStartStr = monthStart.toISOString().split('T')[0];

    const monthlyStats = await db.get(`
      SELECT
        COALESCE(SUM(token_count_input), 0) as monthly_input_tokens,
        COALESCE(SUM(token_count_output), 0) as monthly_output_tokens,
        COALESCE(SUM(cost_total_usd), 0) as monthly_cost_usd,
        COUNT(*) as monthly_sessions
      FROM audit_logs
      WHERE DATE(datetime(created_at, '+5 hours', '+30 minutes')) >= ?
        AND execution_status = 'success'
        ${whereAssistantSimple}
    `, [monthStartStr]);

    // Fetch active assistant LLM configurations to check API Key status
    let apiKeyStatus = {
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      has_key: false,
      key_source: 'none',
      key_type: 'free',
      token_limit: 50000,
      token_usage_percent: '0.0',
      masked_key: null
    };

    const targetAssistantId = assistant_id ? parseInt(assistant_id) : 1;
    const targetAssistant = await db.get(
      'SELECT * FROM assistants WHERE id = ?', [targetAssistantId]
    );

    if (targetAssistant) {
      const provider = targetAssistant.llm_provider || 'gemini';
      const model = targetAssistant.llm_model || 'gemini-2.5-flash';
      let apiKey = targetAssistant.llm_api_key;
      let keySource = 'assistant';

      if (!apiKey) {
        keySource = 'env';
        if (provider === 'gemini') {
          apiKey = process.env.GEMINI_API_KEY;
        } else if (provider === 'openai') {
          apiKey = process.env.OPENAI_API_KEY;
        } else if (provider === 'claude') {
          apiKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY;
        } else if (provider === 'grok') {
          apiKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
        } else if (provider === 'groq') {
          apiKey = process.env.GROQ_API_KEY;
        } else if (provider === 'together') {
          apiKey = process.env.TOGETHER_API_KEY;
        }
      }

      if (apiKey) {
        apiKey = apiKey.split('#')[0].trim();
      }

      let hasKey = false;
      let keyType = 'free';
      let limit = 50000;
      let masked = null;

      if (apiKey) {
        hasKey = true;
        if (apiKey.length > 8) {
          masked = apiKey.substring(0, 8) + '••••' + apiKey.substring(apiKey.length - 4);
        } else {
          masked = '••••';
        }

        // Check if the key is a placeholder or free key
        const isPlaceholder = apiKey.includes('placeholder') || 
                              apiKey === 'AIzaSyB354eMlXZt0Y7-DZy3uaKE1eCAYD4WzfY';
        
        if (isPlaceholder) {
          keyType = 'free';
          limit = 50000;
        } else {
          keyType = 'paid';
          limit = 10000000; // 10 Million for paid keys
        }
      }

      const totalTokens = (monthlyStats.monthly_input_tokens || 0) + (monthlyStats.monthly_output_tokens || 0);
      const usagePercent = limit > 0 ? Math.min((totalTokens / limit) * 100, 100).toFixed(1) : '0.0';

      apiKeyStatus = {
        provider,
        model,
        has_key: hasKey,
        key_source: keySource,
        key_type: keyType,
        token_limit: limit,
        token_usage_percent: usagePercent,
        masked_key: masked
      };
    }

    res.json({
      success: true,
      assistant_id: assistant_id ? parseInt(assistant_id) : null,
      today: {
        sessions: todayStats.session_count || 0,
        avg_latency_ms: Math.round(todayStats.avg_latency || 0),
        input_tokens: todayStats.total_input_tokens || 0,
        output_tokens: todayStats.total_output_tokens || 0,
        cost_usd: parseFloat((todayStats.total_cost_today || 0).toFixed(4))
      },
      monthly: {
        sessions: monthlyStats.monthly_sessions || 0,
        input_tokens: monthlyStats.monthly_input_tokens || 0,
        output_tokens: monthlyStats.monthly_output_tokens || 0,
        cost_usd: parseFloat((monthlyStats.monthly_cost_usd || 0).toFixed(4)),
        token_limit: apiKeyStatus.token_limit,
        token_usage_percent: apiKeyStatus.token_usage_percent,
        api_key_status: apiKeyStatus
      },
      all_time: {
        sessions: allTimeStats.total_sessions || 0,
        input_tokens: allTimeStats.total_input_tokens || 0,
        output_tokens: allTimeStats.total_output_tokens || 0,
        cost_usd: parseFloat((allTimeStats.total_cost_all_time || 0).toFixed(4))
      },
      chart_data: chartData,
      period: period,
      training_rules_count: rulesCount.count || 0,
      assistants,
      discord_channels: channels
    });

  } catch (err) {
    console.error('[Dashboard Stats Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/cost-breakdown', async (req, res) => {
  try {
    const db = await getDb();
    const { assistant_id, period } = req.query;
    // period: 'today', '7days', '30days', 'all'
    
    let dateFilter = '';
    if (period === 'today') {
      dateFilter = `AND DATE(datetime(created_at, '+5 hours', '+30 minutes')) = DATE(datetime('now', '+5 hours', '+30 minutes'))`;
    } else if (period === '7days') {
      dateFilter = `AND created_at >= datetime('now', '-7 days')`;
    } else if (period === '30days') {
      dateFilter = `AND created_at >= datetime('now', '-30 days')`;
    }
    
    const assistantFilter = assistant_id 
      ? `AND assistant_id = ${parseInt(assistant_id)}` : '';

    const breakdown = await db.all(`
      SELECT
        llm_model,
        llm_provider,
        COUNT(*) as call_count,
        SUM(token_count_input) as total_input_tokens,
        SUM(token_count_output) as total_output_tokens,
        SUM(cost_total_usd) as total_cost_usd
      FROM audit_logs
      WHERE execution_status = 'success'
        ${dateFilter}
        ${assistantFilter}
      GROUP BY llm_model, llm_provider
      ORDER BY total_cost_usd DESC
    `);

    res.json({ success: true, data: breakdown });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/activity', async (req, res) => {
  try {
    const db = await getDb();
    const limit = parseInt(req.query.limit) || 20;
    const logs = await db.all(`
      SELECT 
        al.*,
        a.assistant_name,
        a.avatar_letter,
        a.avatar_color
      FROM activity_log al
      LEFT JOIN assistants a ON a.id = al.assistant_id
      ORDER BY al.created_at DESC
      LIMIT ?
    `, [limit]);
    res.json({ success: true, data: logs });
  } catch(err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/pricing', async (req, res) => {
  try {
    const { getAllModels } = require('../config/pricing');
    const models = getAllModels();
    res.json({
      success: true,
      data: models,
      last_updated: '2026-05-01',
      note: 'Prices in USD per 1 million tokens. Update pricing.js when providers change rates.'
    });
  } catch(err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

// GET /api/agents/pending
router.get('/pending', async (req, res) => {
  try {
    const db = await getDb();
    const jobs = await db.all(`
      SELECT aj.*, a.assistant_name, a.llm_model, a.llm_provider, a.openclaw_instance_url, a.routing_mode
      FROM agent_jobs aj
      LEFT JOIN assistants a ON a.id = aj.assistant_id
      WHERE aj.status = 'pending' AND aj.tenant_id = 1
      ORDER BY aj.created_at ASC
    `);

    for (const job of jobs) {
      const rules = await db.all(`
        SELECT description FROM training_rules
        WHERE (assistant_id = ? OR assistant_id IS NULL) AND tenant_id = 1
        ORDER BY scope
      `, [job.assistant_id]);
      
      job.training_context = rules.map(r => r.description);
    }

    res.json({ success: true, data: jobs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/agents/stats
router.get('/stats', async (req, res) => {
  try {
    const db = await getDb();
    const overall = await db.get(`
      SELECT 
        COUNT(*) as total_jobs,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        AVG(execution_time_ms) as avg_execution_ms,
        SUM(token_estimate) as total_tokens
      FROM agent_jobs
      WHERE tenant_id = 1
    `);

    const byAssistant = await db.all(`
      SELECT 
        j.assistant_id,
        a.assistant_name,
        COUNT(j.id) as count
      FROM agent_jobs j
      LEFT JOIN assistants a ON a.id = j.assistant_id
      WHERE j.tenant_id = 1
      GROUP BY j.assistant_id
    `);

    res.json({
      success: true,
      data: {
        total_jobs: overall.total_jobs || 0,
        completed: overall.completed || 0,
        avg_execution_ms: overall.avg_execution_ms || 0,
        total_tokens: overall.total_tokens || 0,
        by_assistant: byAssistant
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/agents
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const jobs = await db.all(`
      SELECT j.*, a.assistant_name, a.avatar_letter, a.avatar_color
      FROM agent_jobs j
      LEFT JOIN assistants a ON a.id = j.assistant_id
      ORDER BY j.created_at DESC
      LIMIT 50
    `);
    res.json({ success: true, data: jobs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/agents
router.post('/', async (req, res) => {
  try {
    const db = await getDb();
    const { assistant_id, job_type, job_title, job_detail, triggered_by_user, token_estimate, execution_time_ms } = req.body;

    const result = await db.run(`
      INSERT INTO agent_jobs (assistant_id, tenant_id, job_type, job_title, job_detail, triggered_by_user, status, token_estimate, execution_time_ms)
      VALUES (?, 1, ?, ?, ?, ?, 'pending', ?, ?)
    `, [
      parseInt(assistant_id), 
      job_type, 
      job_title, 
      job_detail, 
      triggered_by_user, 
      Number(token_estimate) || 0, 
      Number(execution_time_ms) || 0
    ]);

    const created = await db.get('SELECT * FROM agent_jobs WHERE id = ?', [result.lastID]);
    res.json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/agents/:id/status
router.put('/:id/status', async (req, res) => {
  try {
    const db = await getDb();
    const { status, result_summary } = req.body;
    const jobId = parseInt(req.params.id);

    const updateQuery = `
      UPDATE agent_jobs
      SET status = ?,
          result_summary = ?,
          completed_at = CASE WHEN ? IN ('completed', 'failed', 'cancelled') THEN CURRENT_TIMESTAMP ELSE completed_at END,
          started_at = CASE WHEN ? = 'running' THEN CURRENT_TIMESTAMP ELSE started_at END
      WHERE id = ?
    `;

    await db.run(updateQuery, [status, result_summary, status, status, jobId]);
    const updated = await db.get('SELECT * FROM agent_jobs WHERE id = ?', [jobId]);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

/**
 * GET /api/training
 * Fetch training rules for tenant_id=1. Supports assistant_id and scope filters.
 */
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const { assistant_id, scope } = req.query;
    
    let query = `
      SELECT tr.*, ast.assistant_name 
      FROM training_rules tr
      LEFT JOIN assistants ast ON tr.assistant_id = ast.id
      WHERE tr.tenant_id = 1
    `;
    const params = [];
    
    if (assistant_id) {
      if (assistant_id === 'all') {
        // Return global rules (null assistant_id) + all assistant specific rules
        // No specific assistant filter needed, it defaults to returning all
      } else {
        // Return global rules + specific assistant rules
        query += ' AND (tr.assistant_id = ? OR tr.assistant_id IS NULL)';
        params.push(parseInt(assistant_id));
      }
    }
    
    if (scope) {
      query += ' AND tr.scope = ?';
      params.push(scope);
    }
    
    query += ' ORDER BY tr.id DESC';
    
    const rules = await db.all(query, params);
    res.json({ success: true, data: rules });
  } catch (err) {
    console.error('[Training GET Error]', err);
    res.status(500).json({ success: false, message: 'Failed to load training rules' });
  }
});

/**
 * POST /api/training
 * Create new training rule. Auto-generates rule_id prefix.
 */
router.post('/', async (req, res) => {
  try {
    const db = await getDb();
    const { skill_name, description, scope, status, assistant_id } = req.body;
    
    if (!skill_name || !description) {
      return res.status(400).json({ success: false, message: 'skill_name and description are required' });
    }
    
    // Auto-generate rule_id
    const maxResult = await db.get('SELECT MAX(id) as maxId FROM training_rules');
    const nextId = (maxResult && maxResult.maxId ? maxResult.maxId : 0) + 1;
    const rule_id = `#${nextId}`;
    
    const astId = assistant_id ? parseInt(assistant_id) : null;
    
    await db.run(`
      INSERT INTO training_rules 
        (assistant_id, tenant_id, rule_id, skill_name, description, scope, status, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      astId, 1, rule_id, skill_name, description, scope || 'Global', status || 'Confirmed', 'manual'
    ]);
    
    try {
      await db.run(
        'INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail) VALUES (?, 1, ?, ?)',
        [assistant_id || null, 'rule_created', skill_name]
      );
    } catch (logErr) {}
    
    const created = await db.get(`
      SELECT tr.*, ast.assistant_name 
      FROM training_rules tr
      LEFT JOIN assistants ast ON tr.assistant_id = ast.id
      WHERE tr.rule_id = ? AND tr.tenant_id = 1
    `, [rule_id]);
    
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    console.error('[Training POST Error]', err);
    res.status(500).json({ success: false, message: 'Failed to create training rule' });
  }
});

/**
 * PUT /api/training/:id
 * Update training rule properties.
 */
router.put('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const { skill_name, description, scope, status, assistant_id } = req.body;
    
    const current = await db.get('SELECT * FROM training_rules WHERE id = ? AND tenant_id = 1', [req.params.id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Rule not found' });
    }
    
    const astId = assistant_id !== undefined ? (assistant_id ? parseInt(assistant_id) : null) : current.assistant_id;
    
    await db.run(`
      UPDATE training_rules SET
        assistant_id = ?,
        skill_name = COALESCE(?, skill_name),
        description = COALESCE(?, description),
        scope = COALESCE(?, scope),
        status = COALESCE(?, status),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND tenant_id = 1
    `, [
      astId, skill_name, description, scope, status, req.params.id
    ]);
    
    try {
      await db.run(
        'INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail) VALUES (?, ?, ?, ?)',
        [astId || null, 1, 'rule_updated', skill_name || '']
      );
    } catch (logErr) {
      console.error('[Activity Log Error]', logErr);
    }
    
    const updated = await db.get(`
      SELECT tr.*, ast.assistant_name 
      FROM training_rules tr
      LEFT JOIN assistants ast ON tr.assistant_id = ast.id
      WHERE tr.id = ?
    `, [req.params.id]);
    
    res.json({ success: true, message: 'Rule updated', data: updated });
  } catch (err) {
    console.error('[Training PUT Error]', err);
    res.status(500).json({ success: false, message: 'Failed to update training rule' });
  }
});

/**
 * DELETE /api/training/:id
 * Hard delete training rule from database.
 */
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    
    // Fetch rule first to log details
    const rule = await db.get('SELECT * FROM training_rules WHERE id = ?', [req.params.id]);
    const detailText = rule ? `Rule ID: ${req.params.id} (${rule.skill_name})` : `Rule ID: ${req.params.id}`;
    
    await db.run('DELETE FROM training_rules WHERE id = ? AND tenant_id = 1', [req.params.id]);
    
    try {
      await db.run(
        'INSERT INTO activity_log (tenant_id, action_type, action_detail) VALUES (1, ?, ?)',
        ['rule_deleted', `Rule ID: ${req.params.id}`]
      );
    } catch(e) {}
    
    res.json({ success: true, message: 'Rule deleted' });
  } catch (err) {
    console.error('[Training DELETE Error]', err);
    res.status(500).json({ success: false, message: 'Failed to delete training rule' });
  }
});

module.exports = router;

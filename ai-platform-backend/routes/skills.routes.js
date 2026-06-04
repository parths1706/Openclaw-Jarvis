const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

// GET /api/skills
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const skills = await db.all(`
      SELECT s.*, COUNT(asa.id) as assigned_count
      FROM skills s
      LEFT JOIN assistant_skill_assignments asa ON asa.skill_id = s.id AND asa.is_enabled = 1
      WHERE s.is_active = 1
      GROUP BY s.id
    `);
    res.json({ success: true, data: skills });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/skills/assistant/:assistant_id
router.get('/assistant/:assistant_id', async (req, res) => {
  try {
    const db = await getDb();
    const assistantId = parseInt(req.params.assistant_id);
    const skills = await db.all(`
      SELECT s.*,
        CASE WHEN asa.id IS NOT NULL AND asa.is_enabled = 1 THEN 1 ELSE 0 END as is_assigned
      FROM skills s
      LEFT JOIN assistant_skill_assignments asa
        ON asa.skill_id = s.id AND asa.assistant_id = ?
      WHERE s.is_active = 1
      ORDER BY s.category, s.name
    `, [assistantId]);
    res.json({ success: true, data: skills });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/skills/assign
router.post('/assign', async (req, res) => {
  try {
    const db = await getDb();
    const { assistant_id, skill_id, is_enabled } = req.body;
    const assistantId = parseInt(assistant_id);
    const skillId = parseInt(skill_id);
    const isEnabled = is_enabled ? 1 : 0;

    const existing = await db.get(
      'SELECT id FROM assistant_skill_assignments WHERE assistant_id = ? AND skill_id = ?',
      [assistantId, skillId]
    );

    if (existing) {
      await db.run(
        'UPDATE assistant_skill_assignments SET is_enabled = ? WHERE id = ?',
        [isEnabled, existing.id]
      );
    } else {
      await db.run(
        'INSERT INTO assistant_skill_assignments (assistant_id, skill_id, is_enabled) VALUES (?, ?, ?)',
        [assistantId, skillId, isEnabled]
      );
    }

    try {
      const skillNameObj = await db.get('SELECT name FROM skills WHERE id = ?', [skillId]);
      const skillName = skillNameObj ? skillNameObj.name : 'Unknown Skill';
      const actionType = isEnabled ? 'skill_enabled' : 'skill_disabled';
      
      await db.run(
        `INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail, performed_by) VALUES (?, 1, ?, ?, 'admin')`,
        [assistantId, actionType, skillName]
      );
    } catch (logErr) {
      console.error('[DB Log Error] Failed to write skill activity log:', logErr);
    }

    res.json({ success: true, message: 'Skill assignment saved successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/skills
router.post('/', async (req, res) => {
  try {
    const db = await getDb();
    const { name, description, category, execution_type, icon } = req.body;
    const slug = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');

    const result = await db.run(`
      INSERT INTO skills (name, slug, description, category, execution_type, icon)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [name, slug, description, category || 'General', execution_type || 'manual', icon || 'Zap']);

    const created = await db.get('SELECT * FROM skills WHERE id = ?', [result.lastID]);
    res.json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/skills/:id
router.put('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const skillId = parseInt(req.params.id);
    const { name, description, category, execution_type, icon } = req.body;
    const slug = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');

    await db.run(`
      UPDATE skills
      SET name = ?, slug = ?, description = ?, category = ?, execution_type = ?, icon = ?
      WHERE id = ?
    `, [name, slug, description, category || 'General', execution_type || 'manual', icon || 'Zap', skillId]);

    const updated = await db.get('SELECT * FROM skills WHERE id = ?', [skillId]);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/skills/:id
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const skillId = parseInt(req.params.id);
    await db.run('UPDATE skills SET is_active = 0 WHERE id = ?', [skillId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

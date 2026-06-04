const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

// GET /api/assistant/config
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const config = await db.get('SELECT * FROM assistant_config ORDER BY id LIMIT 1');
    if (!config) return res.status(404).json({ success: false, message: 'No config found' });

    config.permissions = JSON.parse(config.permissions || '{}');
    config.discord_channels = JSON.parse(config.discord_channels || '[]');
    config.active_skills = JSON.parse(config.active_skills || '[]');

    res.json({ success: true, data: config });
  } catch (err) {
    console.error('[Config GET Error]', err);
    res.status(500).json({ success: false, message: 'Failed to load config' });
  }
});

// POST /api/assistant/config
router.post('/', async (req, res) => {
  try {
    const db = await getDb();
    const { assistant_name, language, role, personality_tone, active_model, permissions, discord_channels, active_skills } = req.body;

    await db.run(`
      UPDATE assistant_config SET
        assistant_name = COALESCE(?, assistant_name),
        language = COALESCE(?, language),
        role = COALESCE(?, role),
        personality_tone = COALESCE(?, personality_tone),
        active_model = COALESCE(?, active_model),
        permissions = COALESCE(?, permissions),
        discord_channels = COALESCE(?, discord_channels),
        active_skills = COALESCE(?, active_skills),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = 1
    `, [
      assistant_name, language, role, personality_tone, active_model,
      permissions ? JSON.stringify(permissions) : null,
      discord_channels ? JSON.stringify(discord_channels) : null,
      active_skills ? JSON.stringify(active_skills) : null
    ]);

    const updated = await db.get('SELECT * FROM assistant_config WHERE id = 1');
    updated.permissions = JSON.parse(updated.permissions || '{}');
    updated.discord_channels = JSON.parse(updated.discord_channels || '[]');
    updated.active_skills = JSON.parse(updated.active_skills || '[]');

    res.json({ success: true, message: 'Config updated', data: updated });
  } catch (err) {
    console.error('[Config POST Error]', err);
    res.status(500).json({ success: false, message: 'Failed to update config' });
  }
});

module.exports = router;

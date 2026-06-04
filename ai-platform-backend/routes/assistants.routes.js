const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

/**
 * GET /api/assistants
 * Fetch all active assistants for tenant_id=1 with channels and skills.
 */
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const assistants = await db.all('SELECT * FROM assistants WHERE tenant_id = 1 AND is_active = 1');
    
    for (const ast of assistants) {
      // Mask api key
      ast.llm_api_key = ast.llm_api_key ? '••••••••' : null;
      
      // Parse permissions
      if (ast.permissions) {
        try {
          ast.permissions = typeof ast.permissions === 'string' ? JSON.parse(ast.permissions) : ast.permissions;
        } catch (_) {
          ast.permissions = { canReadOdoo: false, canWriteOdoo: false, canBrowseWeb: true, canRunShell: false };
        }
      } else {
        ast.permissions = { canReadOdoo: false, canWriteOdoo: false, canBrowseWeb: true, canRunShell: false };
      }

      // Fetch discord channels
      const channels = await db.all(
        'SELECT channel_name, channel_id, is_primary, is_active FROM discord_channels WHERE assistant_id = ? AND tenant_id = 1',
        [ast.id]
      );
      ast.discord_channels = channels;
      
      // Fetch skills count and items
      const skillCountRow = await db.get(
        'SELECT COUNT(*) as count FROM assistant_skill_assignments WHERE assistant_id = ? AND is_enabled = 1',
        [ast.id]
      );
      ast.skills_enabled_count = skillCountRow ? skillCountRow.count : 0;
    }
    
    res.json({ success: true, data: assistants });
  } catch (err) {
    console.error('[Assistants GET All Error]', err);
    res.status(500).json({ success: false, message: 'Failed to load assistants' });
  }
});

/**
 * GET /api/assistants/:id
 * Fetch single assistant details, channels, skills, and training rules count.
 */
router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const row = await db.get('SELECT * FROM assistants WHERE id = ? AND tenant_id = 1 AND is_active = 1', [req.params.id]);
    
    if (!row) {
      return res.status(404).json({ success: false, message: 'Assistant not found' });
    }
    
    // Mask api key
    row.llm_api_key = row.llm_api_key ? '••••••••' : null;

    // Parse JSON fields before returning
    const parsed = { ...row };
    try {
      parsed.permissions = typeof row.permissions === 'string' ? JSON.parse(row.permissions || '{}') : (row.permissions || {});
    } catch (_) {
      parsed.permissions = {};
    }
    try {
      parsed.discord_channels = typeof row.discord_channels === 'string' ? JSON.parse(row.discord_channels || '[]') : (row.discord_channels || []);
    } catch (_) {
      parsed.discord_channels = [];
    }
    try {
      parsed.active_skills = typeof row.active_skills === 'string' ? JSON.parse(row.active_skills || '[]') : (row.active_skills || []);
    } catch (_) {
      parsed.active_skills = [];
    }

    // Join skill count: how many skills assigned to this assistant
    const skillCountRow = await db.get(
      'SELECT COUNT(*) as count FROM assistant_skill_assignments WHERE assistant_id = ? AND is_enabled = 1',
      [req.params.id]
    );
    parsed.skills_enabled_count = skillCountRow ? skillCountRow.count : 0;
    
    res.json({ success: true, data: parsed });
  } catch (err) {
    console.error('[Assistants GET One Error]', err);
    res.status(500).json({ success: false, message: 'Failed to load assistant' });
  }
});

/**
 * POST /api/assistants
 * Register new assistant for tenant_id=1.
 */
router.post('/', async (req, res) => {
  try {
    const db = await getDb();
    let { 
      assistant_name, role, language, personality_tone, 
      llm_provider, llm_model, llm_api_key, 
      avatar_color, permissions, discord_channels, active_skills,
      routing_mode
    } = req.body;
    
    if (!assistant_name || !role || !personality_tone) {
      return res.status(400).json({ success: false, message: 'Required fields missing' });
    }
    
    const avatar_letter = assistant_name[0]?.toUpperCase() || 'A';
    const providerToSave = llm_provider || 'gemini';
    const modelToSave = llm_model || 'gemini-2.5-flash';
    const keyToSave = (llm_api_key && llm_api_key !== '••••••••') ? llm_api_key : null;
    const permissionsStr = typeof permissions === 'string' ? permissions : JSON.stringify(permissions || {});
    const routeModeToSave = routing_mode || 'direct';

    const result = await db.run(`
      INSERT INTO assistants 
        (tenant_id, assistant_name, role, language, personality_tone, llm_provider, llm_model, llm_api_key, avatar_letter, avatar_color, permissions, routing_mode)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      1, assistant_name, role, language || 'English (US)', personality_tone, 
      providerToSave, modelToSave, keyToSave, avatar_letter, avatar_color || '#7C3AED', permissionsStr, routeModeToSave
    ]);
    
    const createdId = result.lastID;

    // Save channels if provided
    if (discord_channels) {
      const channels = typeof discord_channels === 'string' ? JSON.parse(discord_channels) : discord_channels;
      for (const chan of channels) {
        await db.run(`
          INSERT INTO discord_channels (assistant_id, tenant_id, channel_name, is_primary, is_active)
          VALUES (?, ?, ?, ?, ?)
        `, [createdId, 1, chan.channel_name, chan.is_primary ? 1 : 0, chan.is_active !== undefined ? chan.is_active : 1]);
      }
    }

    // Auto-assign default skills based on role
    try {
      let defaultSlugs = ['pdf_reader', 'web_search', 'audit_logger'];
      const roleLower = role.toLowerCase();
      if (roleLower.includes('hr')) {
        defaultSlugs = ['pdf_reader', 'web_search', 'train_command', 'audit_logger', 'leave_manager', 'timesheet_validator'];
      } else if (roleLower.includes('account')) {
        defaultSlugs = ['invoice_check', 'odoo_connector', 'pdf_reader', 'csv_parser', 'web_search', 'audit_logger'];
      }

      for (const slug of defaultSlugs) {
        const skill = await db.get('SELECT id FROM skills WHERE slug = ?', [slug]);
        if (skill) {
          await db.run(
            'INSERT INTO assistant_skill_assignments (assistant_id, skill_id, is_enabled) VALUES (?, ?, 1)',
            [createdId, skill.id]
          );
        }
      }
    } catch (assignErr) {
      console.error('[Assistants Create] Failed to auto-assign default skills:', assignErr);
    }
    
    const created = await db.get('SELECT * FROM assistants WHERE id = ?', [createdId]);
    created.llm_api_key = created.llm_api_key ? '••••••••' : null;
    
    res.status(201).json({ success: true, message: 'Assistant created', data: created });
  } catch (err) {
    console.error('[Assistants POST Error]', err);
    res.status(500).json({ success: false, message: 'Failed to create assistant' });
  }
});

/**
 * PUT /api/assistants/:id
 * Update assistant details.
 */
router.put('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const { id } = req.params;
    let { 
      assistant_name, role, language, personality_tone, 
      llm_provider, llm_model, llm_api_key, 
      avatar_color, avatar_letter, permissions, discord_channels, active_skills, is_active,
      routing_mode
    } = req.body;
    
    const current = await db.get('SELECT * FROM assistants WHERE id = ? AND tenant_id = 1', [id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Assistant not found' });
    }
    
    let keyToSave = current.llm_api_key;
    if (llm_api_key !== undefined) {
      if (llm_api_key === '••••••••') {
        // Do not update key
      } else {
        keyToSave = llm_api_key || null;
      }
    }

    const calculatedLetter = assistant_name ? (assistant_name[0]?.toUpperCase() || 'A') : (avatar_letter || current.avatar_letter);
    const activeVal = is_active !== undefined ? parseInt(is_active) : current.is_active;
    const permissionsStr = permissions !== undefined ? (typeof permissions === 'string' ? permissions : JSON.stringify(permissions)) : current.permissions;
    const discordChannelsStr = discord_channels !== undefined ? (typeof discord_channels === 'string' ? discord_channels : JSON.stringify(discord_channels)) : current.discord_channels;
    const activeSkillsStr = active_skills !== undefined ? (typeof active_skills === 'string' ? active_skills : JSON.stringify(active_skills)) : current.active_skills;
    const routeModeToSave = routing_mode !== undefined ? routing_mode : current.routing_mode;

    await db.run(`
      UPDATE assistants SET
        assistant_name = COALESCE(?, assistant_name),
        role = COALESCE(?, role),
        language = COALESCE(?, language),
        personality_tone = COALESCE(?, personality_tone),
        llm_provider = COALESCE(?, llm_provider),
        llm_model = COALESCE(?, llm_model),
        avatar_letter = COALESCE(?, avatar_letter),
        avatar_color = COALESCE(?, avatar_color),
        permissions = COALESCE(?, permissions),
        discord_channels = COALESCE(?, discord_channels),
        active_skills = COALESCE(?, active_skills),
        llm_api_key = COALESCE(?, llm_api_key),
        is_active = COALESCE(?, is_active),
        routing_mode = COALESCE(?, routing_mode),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND tenant_id = 1
    `, [
      assistant_name, role, language, personality_tone, 
      llm_provider, llm_model, calculatedLetter, avatar_color, 
      permissionsStr, discordChannelsStr, activeSkillsStr, keyToSave, activeVal, routeModeToSave, id
    ]);

    try {
      await db.run(
        'INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail) VALUES (?, 1, ?, ?)',
        [id, 'assistant_updated', `Fields: ${Object.keys(req.body).join(', ')}`]
      );
    } catch (logErr) {}

    const updated = await db.get('SELECT * FROM assistants WHERE id = ?', [id]);
    updated.llm_api_key = updated.llm_api_key ? '••••••••' : null;
    
    // Parse JSON strings before returning
    try {
      updated.permissions = typeof updated.permissions === 'string' ? JSON.parse(updated.permissions || '{}') : (updated.permissions || {});
    } catch (_) {
      updated.permissions = {};
    }
    try {
      updated.discord_channels = typeof updated.discord_channels === 'string' ? JSON.parse(updated.discord_channels || '[]') : (updated.discord_channels || []);
    } catch (_) {
      updated.discord_channels = [];
    }
    try {
      updated.active_skills = typeof updated.active_skills === 'string' ? JSON.parse(updated.active_skills || '[]') : (updated.active_skills || []);
    } catch (_) {
      updated.active_skills = [];
    }

    res.json({ success: true, message: 'Assistant updated', data: updated });
  } catch (err) {
    console.error('[Assistants PUT Error]', err);
    res.status(500).json({ success: false, message: 'Failed to update assistant' });
  }
});

/**
 * DELETE /api/assistants/:id
 * Soft delete assistant by setting is_active=0.
 */
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    await db.run('UPDATE assistants SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = 1', [req.params.id]);
    res.json({ success: true, message: 'Assistant deleted' });
  } catch (err) {
    console.error('[Assistants DELETE Error]', err);
    res.status(500).json({ success: false, message: 'Failed to delete assistant' });
  }
});

module.exports = router;

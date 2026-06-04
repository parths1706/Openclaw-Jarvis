const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

// GET /api/integrations
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const integrations = await db.all('SELECT * FROM integrations WHERE tenant_id = 1');
    res.json({ success: true, data: integrations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/integrations/:id
router.put('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const { endpoint_url, api_key_hint, status, notes } = req.body;
    const integrationId = parseInt(req.params.id);

    await db.run(`
      UPDATE integrations
      SET endpoint_url = ?, api_key_hint = ?, status = ?, notes = ?, last_checked = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [endpoint_url, api_key_hint, status || 'disconnected', notes, integrationId]);

    const updated = await db.get('SELECT * FROM integrations WHERE id = ?', [integrationId]);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/integrations/test/:id
router.post('/test/:id', async (req, res) => {
  try {
    const db = await getDb();
    const integrationId = parseInt(req.params.id);
    const integration = await db.get('SELECT * FROM integrations WHERE id = ?', [integrationId]);

    if (!integration) {
      return res.status(404).json({ success: false, message: 'Integration not found' });
    }

    if (integration.type === 'openclaw' && integration.endpoint_url) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      try {
        const response = await fetch(integration.endpoint_url + '/health', { signal: controller.signal });
        clearTimeout(timeout);
        
        if (response.ok) {
          await db.run(
            "UPDATE integrations SET status = 'connected', last_checked = CURRENT_TIMESTAMP WHERE id = ?",
            [integrationId]
          );
          return res.json({ success: true, status: 'connected', message: 'Connection successful' });
        } else {
          await db.run(
            "UPDATE integrations SET status = 'error', last_checked = CURRENT_TIMESTAMP WHERE id = ?",
            [integrationId]
          );
          return res.json({ success: false, status: 'error', message: `Server returned status: ${response.status}` });
        }
      } catch (e) {
        clearTimeout(timeout);
        await db.run(
          "UPDATE integrations SET status = 'error', last_checked = CURRENT_TIMESTAMP WHERE id = ?",
          [integrationId]
        );
        return res.json({ success: false, status: 'error', message: e.message || 'Connection timed out' });
      }
    } else {
      await db.run(
        "UPDATE integrations SET status = 'pending', last_checked = CURRENT_TIMESTAMP WHERE id = ?",
        [integrationId]
      );
      return res.json({ success: true, status: 'pending', message: 'Manual verification required' });
    }
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

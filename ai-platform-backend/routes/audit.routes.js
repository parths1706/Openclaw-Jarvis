const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

// GET /api/audit — paginated audit logs
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;

    const logs = await db.all(
      'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [limit, offset]
    );
    const total = await db.get('SELECT COUNT(*) as count FROM audit_logs');

    res.json({ success: true, data: logs, total: total.count, limit, offset });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
});

module.exports = router;

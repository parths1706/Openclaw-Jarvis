const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');
const { sendDiscordDM } = require('../services/discordManager.service');

// GET /api/approvals/count
router.get('/count', async (req, res) => {
  try {
    const db = await getDb();
    const result = await db.get("SELECT COUNT(*) as count FROM approvals WHERE status = 'pending' AND tenant_id = 1");
    res.json({ success: true, count: result ? result.count : 0 });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/approvals
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const { status } = req.query;

    let query = `
      SELECT ap.*, a.assistant_name, a.avatar_color, a.avatar_letter
      FROM approvals ap
      LEFT JOIN assistants a ON a.id = ap.assistant_id
      WHERE ap.tenant_id = 1
    `;
    const params = [];

    if (status && status !== 'all') {
      query += ` AND ap.status = ?`;
      params.push(status);
    }

    query += ` ORDER BY ap.created_at DESC`;

    const approvals = await db.all(query, params);
    res.json({ success: true, data: approvals });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/approvals
router.post('/', async (req, res) => {
  try {
    const db = await getDb();
    const { assistant_id, employee_name, employee_discord_id, request_type, request_detail, discord_channel } = req.body;

    const result = await db.run(`
      INSERT INTO approvals (assistant_id, tenant_id, employee_name, employee_discord_id, request_type, request_detail, status, discord_channel)
      VALUES (?, 1, ?, ?, ?, ?, 'pending', ?)
    `, [parseInt(assistant_id), employee_name, employee_discord_id, request_type, request_detail, discord_channel]);

    try {
      await db.run(
        `INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail, performed_by) VALUES (?, 1, 'approval_created', ?, 'admin')`,
        [parseInt(assistant_id), employee_name]
      );
    } catch (logErr) {
      console.error('[DB Log Error] Failed to write approval activity log:', logErr);
    }

    const created = await db.get('SELECT * FROM approvals WHERE id = ?', [result.lastID]);
    res.json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/approvals/:id/action
router.put('/:id/action', async (req, res) => {
  try {
    const db = await getDb();
    const { action, actioned_by } = req.body;
    const approvalId = parseInt(req.params.id);

    if (!['approved', 'rejected'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid action. Must be approved or rejected.' });
    }

    const approval = await db.get('SELECT * FROM approvals WHERE id = ?', [approvalId]);
    if (!approval) {
      return res.status(404).json({ success: false, message: 'Approval not found' });
    }

    await db.run(`
      UPDATE approvals
      SET status = ?, actioned_by = ?, actioned_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [action, actioned_by || 'Admin', approvalId]);

    const updated = await db.get('SELECT * FROM approvals WHERE id = ?', [approvalId]);

    // Send Discord DM notification to employee
    if (approval.employee_discord_id) {
      const dmMessage = action === 'approved'
        ? `✨ **Leave Request Approved:** Your request for ${approval.request_type || 'Time Off'} has been officially approved by HR management.`
        : `❌ **Leave Request Update:** Your request for ${approval.request_type || 'Time Off'} was not approved. Please reach out to hr@inheritx.com for clarification.`;

      sendDiscordDM(approval.assistant_id || 1, approval.employee_discord_id, dmMessage)
        .then(() => {
          console.log(`[Approvals Action] DM notification sent to employee ${approval.employee_discord_id}`);
        })
        .catch(discordErr => {
          console.error('[Approvals Action] Failed to send DM notification to employee:', discordErr.message);
        });
    }

    try {
      const actionType = 'approval_' + action;
      const actionDetail = `${approval.employee_name} - ${approval.request_type}`;
      await db.run(
        `INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail, performed_by) VALUES (?, 1, ?, ?, 'admin')`,
        [approval.assistant_id, actionType, actionDetail]
      );
    } catch (logErr) {
      console.error('[DB Log Error] Failed to write actioned activity log:', logErr);
    }

    // Deduct leave balance and create leave_record if approved
    if (action === 'approved') {
      try {
        const employee = await db.get(
          'SELECT * FROM employees WHERE discord_id = ? AND tenant_id = 1',
          [approval.employee_discord_id]
        );

        if (employee) {
          // Normalize leave type
          let leaveType = 'cl';
          const normType = (approval.request_type || 'cl').toLowerCase();
          if (normType.includes('sick') || normType.includes('sl')) {
            leaveType = 'sl';
          } else if (normType.includes('emergency') || normType.includes('el')) {
            leaveType = 'el';
          }

          // Extract dates from request detail using YYYY-MM-DD or DD-MM-YYYY format
          const isoRegex = /\b\d{4}-\d{2}-\d{2}\b/g;
          const slashRegex = /\b\d{2}-\d{2}-\d{4}\b/g;
          let dates = approval.request_detail.match(isoRegex);
          if (!dates) {
            const matches = approval.request_detail.match(slashRegex);
            if (matches) {
              // Convert DD-MM-YYYY to YYYY-MM-DD
              dates = matches.map(d => {
                const parts = d.split('-');
                return `${parts[2]}-${parts[1]}-${parts[0]}`;
              });
            }
          }

          let startDate = new Date().toISOString().split('T')[0];
          let endDate = new Date().toISOString().split('T')[0];

          if (dates && dates.length >= 2) {
            startDate = dates[0];
            endDate = dates[1];
          } else if (dates && dates.length === 1) {
            startDate = dates[0];
            endDate = dates[0];
          }

          // Calculate duration
          const start = new Date(startDate);
          const end = new Date(endDate);
          const diffTime = Math.abs(end - start);
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

          // Create leave_record
          await db.run(`
            INSERT INTO leave_records (employee_id, tenant_id, approval_id, leave_type, start_date, end_date, days_count, status, approved_by)
            VALUES (?, 1, ?, ?, ?, ?, ?, 'approved', ?)
          `, [employee.id, approvalId, leaveType, startDate, endDate, diffDays, actioned_by || 'Admin']);

          // Update balances
          const cl_used = leaveType === 'cl' ? employee.cl_used + diffDays : employee.cl_used;
          const cl_balance = leaveType === 'cl' ? Math.max(0, employee.cl_balance - diffDays) : employee.cl_balance;

          const sl_used = leaveType === 'sl' ? employee.sl_used + diffDays : employee.sl_used;
          const sl_balance = leaveType === 'sl' ? Math.max(0, employee.sl_balance - diffDays) : employee.sl_balance;

          const el_used = leaveType === 'el' ? employee.el_used + diffDays : employee.el_used;
          const el_balance = leaveType === 'el' ? Math.max(0, employee.el_balance - diffDays) : employee.el_balance;

          await db.run(`
            UPDATE employees SET
              cl_used = ?, cl_balance = ?,
              sl_used = ?, sl_balance = ?,
              el_used = ?, el_balance = ?,
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `, [cl_used, cl_balance, sl_used, sl_balance, el_used, el_balance, employee.id]);

          console.log(`[Approvals Action] Successfully created leave record and deducted ${diffDays} day(s) ${leaveType} balance for ${employee.full_name}`);
        } else {
          console.warn(`[Approvals Action] Employee not found with Discord ID: ${approval.employee_discord_id}. Skipping balance deduction.`);
        }
      } catch (err) {
        console.error('[Approvals Action] Error processing leave balance deduction:', err);
      }
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/approvals/:id
router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const approvalId = parseInt(req.params.id);

    const approval = await db.get('SELECT * FROM approvals WHERE id = ?', [approvalId]);
    if (!approval) {
      return res.status(404).json({ success: false, message: 'Approval request not found.' });
    }

    // Revert balance deduction if the request was approved
    if (approval.status === 'approved') {
      const leaveRecords = await db.all('SELECT * FROM leave_records WHERE approval_id = ?', [approvalId]);
      
      for (const record of leaveRecords) {
        const employee = await db.get('SELECT * FROM employees WHERE id = ?', [record.employee_id]);
        if (employee) {
          let updates = [];
          let params = [];

          if (record.leave_type === 'cl') {
            updates.push('cl_used = ?, cl_balance = ?');
            params.push(Math.max(0, employee.cl_used - record.days_count), employee.cl_balance + record.days_count);
          } else if (record.leave_type === 'sl') {
            updates.push('sl_used = ?, sl_balance = ?');
            params.push(Math.max(0, employee.sl_used - record.days_count), employee.sl_balance + record.days_count);
          } else if (record.leave_type === 'el') {
            updates.push('el_used = ?, el_balance = ?');
            params.push(Math.max(0, employee.el_used - record.days_count), employee.el_balance + record.days_count);
          }

          if (updates.length > 0) {
            params.push(employee.id);
            await db.run(`
              UPDATE employees SET 
                ${updates.join(', ')},
                updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `, params);
          }
        }
      }

      // Delete leave records
      await db.run('DELETE FROM leave_records WHERE approval_id = ?', [approvalId]);
    }

    // Delete the approval request
    await db.run('DELETE FROM approvals WHERE id = ?', [approvalId]);

    // Log the activity
    try {
      const actionDetail = `${approval.employee_name} - ${approval.request_type} (Deleted)`;
      await db.run(
        `INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail, performed_by) VALUES (?, 1, 'approval_deleted', ?, 'admin')`,
        [approval.assistant_id || 1, actionDetail]
      );
    } catch (logErr) {
      console.error('[DB Log Error] Failed to write deleted activity log:', logErr);
    }

    res.json({ success: true, message: 'Approval request deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

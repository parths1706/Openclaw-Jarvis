const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');

// GET /api/employees - Returns all employees for tenant_id=1
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const employees = await db.all('SELECT * FROM employees WHERE tenant_id = 1 ORDER BY id DESC');
    res.json({ success: true, data: employees || [] });
  } catch (err) {
    console.error('[Employees GET Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/employees - Create employee
router.post('/', async (req, res) => {
  try {
    const db = await getDb();
    const { discord_id, discord_username, full_name, email, department, join_date } = req.body;

    if (!full_name || !discord_id) {
      return res.status(400).json({ success: false, message: 'full_name and discord_id are required' });
    }

    // Calculate probation_end_date = join_date + 90 days
    const joinDateObj = join_date ? new Date(join_date) : new Date();
    const probationEndObj = new Date(joinDateObj.getTime() + 90 * 24 * 60 * 60 * 1000);
    const probation_end_date = probationEndObj.toISOString().split('T')[0];

    const todayStr = new Date().toISOString().split('T')[0];
    const is_on_probation = probation_end_date > todayStr ? 1 : 0;

    // Calculate initial leave balance based on current quarter
    const currentMonth = new Date().getMonth(); // 0 = Jan, 11 = Dec
    let cl_balance = 0;
    let sl_balance = 0;
    let el_balance = 0;

    if (currentMonth >= 0 && currentMonth <= 2) {
      // Q1: Jan-Mar
      cl_balance = 2; sl_balance = 1; el_balance = 1;
    } else if (currentMonth >= 3 && currentMonth <= 5) {
      // Q2: Apr-Jun
      cl_balance = 2; sl_balance = 1; el_balance = 0;
    } else if (currentMonth >= 6 && currentMonth <= 8) {
      // Q3: Jul-Sep
      cl_balance = 2; sl_balance = 1; el_balance = 1;
    } else {
      // Q4: Oct-Dec
      cl_balance = 2; sl_balance = 1; el_balance = 0;
    }

    // Allow manual override if specified in body
    const finalCl = req.body.cl_balance !== undefined ? parseInt(req.body.cl_balance) : cl_balance;
    const finalSl = req.body.sl_balance !== undefined ? parseInt(req.body.sl_balance) : sl_balance;
    const finalEl = req.body.el_balance !== undefined ? parseInt(req.body.el_balance) : el_balance;

    const result = await db.run(`
      INSERT INTO employees (
        tenant_id, discord_id, discord_username, full_name, email,
        role, department, join_date, is_on_probation, probation_end_date,
        cl_balance, sl_balance, el_balance, cl_used, sl_used, el_used
      ) VALUES (1, ?, ?, ?, ?, 'employee', ?, ?, ?, ?, ?, ?, ?, 0, 0, 0)
    `, [
      discord_id,
      discord_username || '',
      full_name,
      email || '',
      department || 'Engineering',
      join_date || todayStr,
      is_on_probation,
      probation_end_date,
      finalCl,
      finalSl,
      finalEl
    ]);

    const created = await db.get('SELECT * FROM employees WHERE id = ?', [result.lastID]);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    console.error('[Employees POST Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/employees/:id - Update employee fields
router.put('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const { discord_id, discord_username, full_name, email, department, join_date, cl_balance, sl_balance, el_balance, cl_used, sl_used, el_used } = req.body;
    const empId = parseInt(req.params.id);

    const employee = await db.get('SELECT * FROM employees WHERE id = ? AND tenant_id = 1', [empId]);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const nextJoinDate = join_date || employee.join_date;
    const joinDateObj = new Date(nextJoinDate);
    const probationEndObj = new Date(joinDateObj.getTime() + 90 * 24 * 60 * 60 * 1000);
    const probation_end_date = probationEndObj.toISOString().split('T')[0];

    const todayStr = new Date().toISOString().split('T')[0];
    const is_on_probation = probation_end_date > todayStr ? 1 : 0;

    await db.run(`
      UPDATE employees SET
        discord_id = COALESCE(?, discord_id),
        discord_username = COALESCE(?, discord_username),
        full_name = COALESCE(?, full_name),
        email = COALESCE(?, email),
        department = COALESCE(?, department),
        join_date = ?,
        is_on_probation = ?,
        probation_end_date = ?,
        cl_balance = COALESCE(?, cl_balance),
        sl_balance = COALESCE(?, sl_balance),
        el_balance = COALESCE(?, el_balance),
        cl_used = COALESCE(?, cl_used),
        sl_used = COALESCE(?, sl_used),
        el_used = COALESCE(?, el_used),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND tenant_id = 1
    `, [
      discord_id, discord_username, full_name, email, department,
      nextJoinDate, is_on_probation, probation_end_date,
      cl_balance, sl_balance, el_balance,
      cl_used, sl_used, el_used,
      empId
    ]);

    const updated = await db.get('SELECT * FROM employees WHERE id = ?', [empId]);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Employees PUT Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/employees/discord/:discord_id - Find employee by Discord ID
router.get('/discord/:discord_id', async (req, res) => {
  try {
    const db = await getDb();
    const employee = await db.get(
      'SELECT * FROM employees WHERE discord_id = ? AND tenant_id = 1',
      [req.params.discord_id]
    );
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found for given Discord ID' });
    }
    res.json({ success: true, data: employee });
  } catch (err) {
    console.error('[Employees Discord GET Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const path = require('path');
const fs = require('fs');
const { open } = require('sqlite');
const sqlite3 = require('sqlite3');

const DATA_DIR = path.join(__dirname, '../data');
const DB_PATH = path.join(DATA_DIR, 'database.sqlite');

let db;

async function getDb() {
  if (!db) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    db = await open({ filename: DB_PATH, driver: sqlite3.Database });
    await runMigrations(db);
  }
  return db;
}

async function runMigrations(db) {
  console.log('[DB] Running scaling migrations...');

  // TABLE 1: tenants
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tenants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_name TEXT NOT NULL,
      tenant_slug TEXT UNIQUE NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // TABLE 2: assistants
  await db.exec(`
    CREATE TABLE IF NOT EXISTS assistants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL REFERENCES tenants(id),
      assistant_name TEXT NOT NULL,
      role TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'English (US)',
      personality_tone TEXT NOT NULL,
      avatar_letter TEXT DEFAULT 'A',
      avatar_color TEXT DEFAULT '#7C3AED',
      llm_provider TEXT NOT NULL DEFAULT 'gemini',
      llm_model TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
      llm_api_key TEXT,
      openclaw_instance_url TEXT,
      openclaw_api_key TEXT,
      is_active INTEGER DEFAULT 1,
      permissions TEXT,
      routing_mode TEXT DEFAULT 'direct',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  try {
    await db.exec('ALTER TABLE assistants ADD COLUMN permissions TEXT');
    console.log('[DB] Added permissions column to assistants table');
  } catch (err) {}
  try {
    await db.exec('ALTER TABLE assistants ADD COLUMN discord_channels TEXT');
  } catch (err) {}
  try {
    await db.exec('ALTER TABLE assistants ADD COLUMN active_skills TEXT');
  } catch (err) {}
  try {
    await db.exec("ALTER TABLE assistants ADD COLUMN routing_mode TEXT DEFAULT 'direct'");
  } catch (err) {}

  // TABLE 3: training_rules
  await db.exec(`
    CREATE TABLE IF NOT EXISTS training_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assistant_id INTEGER REFERENCES assistants(id) ON DELETE CASCADE,
      tenant_id INTEGER NOT NULL REFERENCES tenants(id),
      rule_id TEXT NOT NULL,
      skill_name TEXT NOT NULL,
      description TEXT NOT NULL,
      scope TEXT NOT NULL DEFAULT 'Global',
      status TEXT NOT NULL DEFAULT 'Confirmed',
      source TEXT DEFAULT 'manual',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // TABLE 4: discord_channels
  await db.exec(`
    CREATE TABLE IF NOT EXISTS discord_channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assistant_id INTEGER NOT NULL REFERENCES assistants(id),
      tenant_id INTEGER NOT NULL REFERENCES tenants(id),
      channel_name TEXT NOT NULL,
      channel_id TEXT,
      is_primary INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      message_count_today INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // TABLE 5: audit_logs
  await db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assistant_id INTEGER REFERENCES assistants(id),
      tenant_id INTEGER REFERENCES tenants(id),
      session_id TEXT,
      incoming_message TEXT NOT NULL,
      response_message TEXT,
      llm_provider TEXT,
      llm_model TEXT,
      token_count_input INTEGER DEFAULT 0,
      token_count_output INTEGER DEFAULT 0,
      execution_status TEXT DEFAULT 'success',
      execution_time_ms INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Safely add new columns if upgrading existing DB
  const newColumns = [
    "ALTER TABLE audit_logs ADD COLUMN cost_input_usd REAL DEFAULT 0",
    "ALTER TABLE audit_logs ADD COLUMN cost_output_usd REAL DEFAULT 0", 
    "ALTER TABLE audit_logs ADD COLUMN cost_total_usd REAL DEFAULT 0",
    "ALTER TABLE audit_logs ADD COLUMN openclaw_session_id TEXT"
  ];
  for (const sql of newColumns) {
    try { await db.exec(sql); } catch(e) { /* column already exists */ }
  }

  // TABLE 6: assistant_skills
  await db.exec(`
    CREATE TABLE IF NOT EXISTS assistant_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assistant_id INTEGER NOT NULL REFERENCES assistants(id),
      skill_name TEXT NOT NULL,
      is_enabled INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // TABLE 7: activity_log
  await db.exec(`
    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assistant_id INTEGER REFERENCES assistants(id),
      tenant_id INTEGER DEFAULT 1,
      action_type TEXT NOT NULL,
      action_detail TEXT,
      performed_by TEXT DEFAULT 'admin',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  try {
    await db.exec(`ALTER TABLE activity_log ADD COLUMN performed_by TEXT DEFAULT 'admin'`);
  } catch(e) {}

  // Seed default tenant if empty
  const tenantCount = await db.get('SELECT COUNT(*) as count FROM tenants');
  if (tenantCount.count === 0) {
    await db.run(
      'INSERT INTO tenants (id, tenant_name, tenant_slug) VALUES (?, ?, ?)',
      [1, 'Schilder Vertriest BV', 'schilder-vertriest']
    );
    console.log('[DB] Seeded tenant Schilder Vertriest BV');
  }

  // Seed default assistants if empty
  const assistantCount = await db.get('SELECT COUNT(*) as count FROM assistants');
  if (assistantCount.count === 0) {
    await db.run(`
      INSERT INTO assistants 
        (id, tenant_id, assistant_name, role, language, personality_tone, avatar_letter, avatar_color, llm_provider, llm_model, llm_api_key, openclaw_instance_url, openclaw_api_key, is_active, permissions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      1, 1, 'Friday', 'HR Coordinator Specialist', 'English (US)',
      'Professional, empathetic, precise. Always confirms before making changes. Specializes in HR operations, leave management, and timesheet compliance.',
      'F', '#059669', 'gemini', 'gemini-2.5-flash', null, null, null, 1,
      '{"canReadOdoo":false,"canWriteOdoo":false,"canBrowseWeb":true,"canRunShell":false}'
    ]);

    await db.run(`
      INSERT INTO assistants 
        (id, tenant_id, assistant_name, role, language, personality_tone, avatar_letter, avatar_color, llm_provider, llm_model, llm_api_key, openclaw_instance_url, openclaw_api_key, is_active, permissions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      2, 1, 'Neo', 'Accountancy & Invoicing Specialist', 'Dutch (NL)',
      'Analytical, concise, methodical. Always verifies numbers before confirming. Specializes in invoice reconciliation, VAT calculations, and Odoo ERP operations.',
      'N', '#7C3AED', 'gemini', 'gemini-2.5-flash', null, null, null, 1,
      '{"canReadOdoo":true,"canWriteOdoo":true,"canBrowseWeb":true,"canRunShell":false}'
    ]);
    console.log('[DB] Seeded Friday and Neo');
  }

  // Seed training rules if empty
  const trainingCount = await db.get('SELECT COUNT(*) as count FROM training_rules');
  if (trainingCount.count === 0) {
    const defaultRules = [
      { assistant_id: 1, tenant_id: 1, rule_id: '#58', skill_name: 'vertriest_hr_leave_create_rules', description: 'At Schilder Vertriest: creating leave always requires approval from Thomas Dhondt (employee #186). No exception.', scope: 'HR', status: 'Confirmed', source: 'manual' },
      { assistant_id: 1, tenant_id: 1, rule_id: '#57', skill_name: 'vertriest_hr_leave_approval', description: 'Thomas Dhondt (186) is the main approver for leave requests across all teams.', scope: 'HR', status: 'Confirmed', source: 'manual' },
      { assistant_id: 1, tenant_id: 1, rule_id: '#59', skill_name: 'vertriest_hr_prescan', description: 'Run daily pre-scan on timesheets of all active employees before payroll processing starts each morning.', scope: 'HR', status: 'Confirmed', source: 'manual' },
      { assistant_id: 1, tenant_id: 1, rule_id: '#60', skill_name: 'vertriest_hr_drive_work_check', description: 'Validate DRIVE_WORK entries in Vertriest timesheets. A DRIVE_WOR entry must link to a valid job location.', scope: 'HR', status: 'Confirmed', source: 'manual' },
      { assistant_id: 1, tenant_id: 1, rule_id: '#61', skill_name: 'vertriest_hr_dashboard_send', description: 'Generate and send a daily dashboard per employee based on scheduled tasks and leave data.', scope: 'HR', status: 'Confirmed', source: 'manual' },
      { assistant_id: null, tenant_id: 1, rule_id: '#53', skill_name: 'bedrijfsinfo', description: 'Schilder Vertriest is a painting company from Zwijnaarde. Len is the CEO. Language in external comms is Dutch.', scope: 'Global', status: 'Confirmed', source: 'manual' },
      { assistant_id: 2, tenant_id: 1, rule_id: '#62', skill_name: 'vertriest_accounting_invoice_check', description: 'Compare SD Worx invoice numbers from CSV files with Odoo records. Flag any invoice number not present in Odoo.', scope: 'Accounting', status: 'Confirmed', source: 'manual' },
      { assistant_id: 2, tenant_id: 1, rule_id: '#63', skill_name: 'vertriest_accounting_vat_rules', description: 'All VAT calculations must follow Belgian B2B rules. Default VAT rate is 21% unless client has exemption.', scope: 'Accounting', status: 'Confirmed', source: 'manual' }
    ];
    for (const r of defaultRules) {
      await db.run(`
        INSERT INTO training_rules (assistant_id, tenant_id, rule_id, skill_name, description, scope, status, source)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [r.assistant_id, r.tenant_id, r.rule_id, r.skill_name, r.description, r.scope, r.status, r.source]);
    }
    console.log('[DB] Seeded training rules');
  }

  // Seed Discord channels if empty
  const channelCount = await db.get('SELECT COUNT(*) as count FROM discord_channels');
  if (channelCount.count === 0) {
    const channels = [
      { assistant_id: 1, tenant_id: 1, channel_name: '#hr-assistant', is_primary: 1, message_count_today: 58 },
      { assistant_id: 1, tenant_id: 1, channel_name: '#leave-requests', is_primary: 0, message_count_today: 12 },
      { assistant_id: 2, tenant_id: 1, channel_name: '#analytical-accounting', is_primary: 1, message_count_today: 142 },
      { assistant_id: 2, tenant_id: 1, channel_name: '#invoice-check', is_primary: 0, message_count_today: 27 }
    ];
    for (const c of channels) {
      await db.run(`
        INSERT INTO discord_channels (assistant_id, tenant_id, channel_name, is_primary, message_count_today)
        VALUES (?, ?, ?, ?, ?)
      `, [c.assistant_id, c.tenant_id, c.channel_name, c.is_primary, c.message_count_today]);
    }
    console.log('[DB] Seeded Discord channels');
  }

  // Seed Assistant skills if empty
  const skillCount = await db.get('SELECT COUNT(*) as count FROM assistant_skills');
  if (skillCount.count === 0) {
    const skills = [
      // Friday
      { assistant_id: 1, skill_name: 'Invoice Check', is_enabled: 0 },
      { assistant_id: 1, skill_name: 'Odoo Connector', is_enabled: 0 },
      { assistant_id: 1, skill_name: 'PDF Reader', is_enabled: 1 },
      { assistant_id: 1, skill_name: 'Web Search', is_enabled: 1 },
      { assistant_id: 1, skill_name: '/train Command', is_enabled: 1 },
      { assistant_id: 1, skill_name: 'Audit Logger', is_enabled: 1 },
      // Neo
      { assistant_id: 2, skill_name: 'Invoice Check', is_enabled: 1 },
      { assistant_id: 2, skill_name: 'Odoo Connector', is_enabled: 1 },
      { assistant_id: 2, skill_name: 'PDF Reader', is_enabled: 1 },
      { assistant_id: 2, skill_name: 'CSV Parser', is_enabled: 1 },
      { assistant_id: 2, skill_name: 'Web Search', is_enabled: 1 },
      { assistant_id: 2, skill_name: '/train Command', is_enabled: 1 },
      { assistant_id: 2, skill_name: 'Audit Logger', is_enabled: 1 }
    ];
    for (const s of skills) {
      await db.run(`
        INSERT INTO assistant_skills (assistant_id, skill_name, is_enabled)
        VALUES (?, ?, ?)
      `, [s.assistant_id, s.skill_name, s.is_enabled]);
    }
    console.log('[DB] Seeded Assistant skills');
  }

  // NEW TABLES SETUP
  try {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS skills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'General',
        execution_type TEXT NOT NULL DEFAULT 'manual',
        is_active INTEGER DEFAULT 1,
        icon TEXT DEFAULT 'Zap',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) { console.error('[DB Migrate] Error creating skills table:', err); }

  try {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS assistant_skill_assignments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        assistant_id INTEGER NOT NULL REFERENCES assistants(id) ON DELETE CASCADE,
        skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
        is_enabled INTEGER DEFAULT 1,
        assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) { console.error('[DB Migrate] Error creating assignments table:', err); }

  try {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS integrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER DEFAULT 1,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        endpoint_url TEXT,
        api_key_hint TEXT,
        status TEXT DEFAULT 'disconnected',
        last_checked DATETIME,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) { console.error('[DB Migrate] Error creating integrations table:', err); }

  try {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS agent_jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        assistant_id INTEGER REFERENCES assistants(id),
        tenant_id INTEGER DEFAULT 1,
        job_type TEXT NOT NULL,
        job_title TEXT NOT NULL,
        job_detail TEXT,
        triggered_by TEXT DEFAULT 'discord',
        triggered_by_user TEXT,
        status TEXT DEFAULT 'pending',
        result_summary TEXT,
        openclaw_job_id TEXT,
        started_at DATETIME,
        completed_at DATETIME,
        token_estimate INTEGER DEFAULT 0,
        execution_time_ms INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) { console.error('[DB Migrate] Error creating agent_jobs table:', err); }

  try {
    await db.exec('ALTER TABLE agent_jobs ADD COLUMN token_estimate INTEGER DEFAULT 0');
  } catch(e) {}
  try {
    await db.exec('ALTER TABLE agent_jobs ADD COLUMN execution_time_ms INTEGER DEFAULT 0');
  } catch(e) {}

  try {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS approvals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        assistant_id INTEGER REFERENCES assistants(id),
        tenant_id INTEGER DEFAULT 1,
        employee_name TEXT NOT NULL,
        employee_discord_id TEXT,
        request_type TEXT NOT NULL,
        request_detail TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        actioned_by TEXT,
        actioned_at DATETIME,
        discord_channel TEXT,
        openclaw_session_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) { console.error('[DB Migrate] Error creating approvals table:', err); }

  try {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS openclaw_config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER DEFAULT 1,
        instance_url TEXT,
        api_key TEXT,
        status TEXT DEFAULT 'disconnected',
        last_ping DATETIME,
        version TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) { console.error('[DB Migrate] Error creating openclaw_config table:', err); }

  // SEED NEW TABLES
  try {
    const sCount = await db.get('SELECT COUNT(*) as count FROM skills');
    if (sCount.count === 0) {
      const skillsSeed = [
        { name: 'Invoice Check', slug: 'invoice_check', description: 'Compare invoice numbers from CSV with Odoo records and flag mismatches.', category: 'Accounting', execution_type: 'openclaw', icon: 'FileCheck' },
        { name: 'Odoo Connector', slug: 'odoo_connector', description: 'Read and write data to Odoo ERP including employees, timesheets, and invoices.', category: 'Accounting', execution_type: 'api_call', icon: 'Database' },
        { name: 'PDF Reader', slug: 'pdf_reader', description: 'Extract text and structured data from uploaded PDF documents.', category: 'General', execution_type: 'openclaw', icon: 'FileText' },
        { name: 'CSV Parser', slug: 'csv_parser', description: 'Parse and analyze CSV files, detect anomalies and generate summaries.', category: 'General', execution_type: 'manual', icon: 'Table' },
        { name: 'Web Search', slug: 'web_search', description: 'Search the web for current information and return summarized results.', category: 'General', execution_type: 'api_call', icon: 'Search' },
        { name: 'Train Command', slug: 'train_command', description: 'Allow assistant to accept /train commands and store new rules in the database.', category: 'General', execution_type: 'manual', icon: 'BookOpen' },
        { name: 'Audit Logger', slug: 'audit_logger', description: 'Log all assistant actions to the audit trail for compliance review.', category: 'General', execution_type: 'manual', icon: 'Shield' },
        { name: 'VAT Calculator', slug: 'vat_calculator', description: 'Calculate Belgian B2B VAT amounts and validate tax compliance.', category: 'Accounting', execution_type: 'manual', icon: 'Calculator' },
        { name: 'Leave Manager', slug: 'leave_manager', description: 'Process leave requests, check approval rules, and notify approvers.', category: 'HR', execution_type: 'openclaw', icon: 'Calendar' },
        { name: 'Timesheet Validator', slug: 'timesheet_validator', description: 'Validate timesheet entries against Vertriest rules and flag violations.', category: 'HR', execution_type: 'openclaw', icon: 'Clock' }
      ];

      for (const s of skillsSeed) {
        await db.run(`
          INSERT INTO skills (name, slug, description, category, execution_type, icon)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [s.name, s.slug, s.description, s.category, s.execution_type, s.icon]);
      }
      console.log('[DB Seed] Seeded 10 skills');

      // Now seed skill assignments
      // Friday (assistant_id=1)
      const fridaySlugs = ['pdf_reader', 'web_search', 'train_command', 'audit_logger', 'leave_manager', 'timesheet_validator'];
      for (const slug of fridaySlugs) {
        const skill = await db.get('SELECT id FROM skills WHERE slug = ?', [slug]);
        if (skill) {
          await db.run(`INSERT INTO assistant_skill_assignments (assistant_id, skill_id, is_enabled) VALUES (1, ?, 1)`, [skill.id]);
        }
      }

      // Neo (assistant_id=2)
      const neoSlugs = ['invoice_check', 'odoo_connector', 'pdf_reader', 'csv_parser', 'web_search', 'audit_logger', 'vat_calculator'];
      for (const slug of neoSlugs) {
        const skill = await db.get('SELECT id FROM skills WHERE slug = ?', [slug]);
        if (skill) {
          await db.run(`INSERT INTO assistant_skill_assignments (assistant_id, skill_id, is_enabled) VALUES (2, ?, 1)`, [skill.id]);
        }
      }
      console.log('[DB Seed] Assigned skills to Friday and Neo');
    }
  } catch (err) { console.error('[DB Seed] Error seeding skills:', err); }

  try {
    const iCount = await db.get('SELECT COUNT(*) as count FROM integrations');
    if (iCount.count === 0) {
      await db.run(`
        INSERT INTO integrations (name, type, endpoint_url, status, notes)
        VALUES ('Discord Bot', 'discord', 'https://discord.com/api/webhooks/', 'pending', 'Configure webhook URL after Discord bot setup')
      `);
      await db.run(`
        INSERT INTO integrations (name, type, endpoint_url, status, notes)
        VALUES ('OpenClaw Runtime', 'openclaw', '', 'disconnected', 'Set the local IP of the OpenClaw server')
      `);
      await db.run(`
        INSERT INTO integrations (name, type, endpoint_url, status, notes)
        VALUES ('Odoo ERP', 'odoo', '', 'disconnected', 'Odoo instance URL and API key required')
      `);
      console.log('[DB Seed] Seeded integrations');
    }
  } catch (err) { console.error('[DB Seed] Error seeding integrations:', err); }

  try {
    const aCount = await db.get('SELECT COUNT(*) as count FROM approvals');
    if (aCount.count === 0) {
      await db.run(`
        INSERT INTO approvals (assistant_id, employee_name, employee_discord_id, request_type, request_detail, status, discord_channel, created_at)
        VALUES (1, 'Jan Vermeersch', 'jan#1234', 'leave', 'Requesting 3 days leave from June 10-12 for family event.', 'pending', '#hr-assistant', datetime('now', '-2 hours'))
      `);
      await db.run(`
        INSERT INTO approvals (assistant_id, employee_name, employee_discord_id, request_type, request_detail, status, discord_channel, created_at)
        VALUES (1, 'Kobe Declercq', 'kobe#5678', 'overtime', 'Worked 3 extra hours on May 27 for urgent client delivery.', 'pending', '#hr-assistant', datetime('now', '-5 hours'))
      `);
      console.log('[DB Seed] Seeded approvals');
    }
  } catch (err) { console.error('[DB Seed] Error seeding approvals:', err); }

  try {
    const cCount = await db.get('SELECT COUNT(*) as count FROM openclaw_config');
    if (cCount.count === 0) {
      await db.run(`
        INSERT INTO openclaw_config (tenant_id, instance_url, status)
        VALUES (1, '', 'disconnected')
      `);
      console.log('[DB Seed] Seeded openclaw config');
    }
  } catch (err) { console.error('[DB Seed] Error seeding openclaw config:', err); }

  // Create new employees and leave_records tables for InheritX tracking
  try {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER DEFAULT 1,
        discord_id TEXT UNIQUE,
        discord_username TEXT,
        full_name TEXT,
        email TEXT,
        role TEXT DEFAULT 'employee',
        department TEXT,
        join_date DATE,
        is_on_probation INTEGER DEFAULT 1,
        probation_end_date DATE,
        cl_balance INTEGER DEFAULT 0,
        sl_balance INTEGER DEFAULT 0,
        el_balance INTEGER DEFAULT 0,
        cl_used INTEGER DEFAULT 0,
        sl_used INTEGER DEFAULT 0,
        el_used INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[DB Migrate] Created employees table');

    // Seed initial employees if they do not exist, and ensure probation bypass
    const parthExists = await db.get("SELECT id FROM employees WHERE discord_id = '1511304513062047845'");
    if (!parthExists) {
      await db.run(`
        INSERT INTO employees (tenant_id, discord_id, discord_username, full_name, email, role, department, join_date, is_on_probation, probation_end_date, cl_balance, sl_balance, el_balance)
        VALUES (1, '1511304513062047845', 'parth_inheritx', 'Parth Patel', 'parth@inheritx.com', 'employee', 'Engineering', '2026-03-01', 0, '2026-05-31', 8, 4, 2)
      `);
      console.log('[DB Migrate] Seeded employee Parth Patel');
    } else {
      await db.run(`
        UPDATE employees SET is_on_probation = 0, join_date = '2026-03-01', probation_end_date = '2026-05-31', cl_balance = 8, sl_balance = 4, el_balance = 2
        WHERE discord_id = '1511304513062047845'
      `);
      console.log('[DB Migrate] Updated employee Parth Patel to bypass probation');
    }

    const dinalExists = await db.get("SELECT id FROM employees WHERE discord_id = '1508762817015189514'");
    if (!dinalExists) {
      await db.run(`
        INSERT INTO employees (tenant_id, discord_id, discord_username, full_name, email, role, department, join_date, is_on_probation, probation_end_date, cl_balance, sl_balance, el_balance)
        VALUES (1, '1508762817015189514', 'dinal_inheritx', 'Dinal Patel', 'dinal@inheritx.com', 'employee', 'Engineering', '2026-03-01', 0, '2026-05-31', 8, 4, 2)
      `);
      console.log('[DB Migrate] Seeded employee Dinal');
    } else {
      await db.run(`
        UPDATE employees SET is_on_probation = 0, join_date = '2026-03-01', probation_end_date = '2026-05-31', cl_balance = 8, sl_balance = 4, el_balance = 2
        WHERE discord_id = '1508762817015189514'
      `);
      console.log('[DB Migrate] Updated employee Dinal to bypass probation');
    }

    const chaitanyaExists = await db.get("SELECT id FROM employees WHERE discord_id = '1511302229557117000'");
    if (!chaitanyaExists) {
      await db.run(`
        INSERT INTO employees (tenant_id, discord_id, discord_username, full_name, email, role, department, join_date, is_on_probation, probation_end_date, cl_balance, sl_balance, el_balance)
        VALUES (1, '1511302229557117000', 'chaitanya_inheritx', 'Chaitanya Patel', 'chaitanya@inheritx.com', 'employee', 'Engineering', '2026-03-01', 0, '2026-05-31', 8, 4, 2)
      `);
      console.log('[DB Migrate] Seeded employee Chaitanya');
    } else {
      await db.run(`
        UPDATE employees SET is_on_probation = 0, join_date = '2026-03-01', probation_end_date = '2026-05-31', cl_balance = 8, sl_balance = 4, el_balance = 2
        WHERE discord_id = '1511302229557117000'
      `);
      console.log('[DB Migrate] Updated employee Chaitanya to bypass probation');
    }
  } catch (err) { console.error('[DB Migrate] Error creating/seeding employees table:', err); }

  try {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS leave_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER REFERENCES employees(id),
        tenant_id INTEGER DEFAULT 1,
        approval_id INTEGER REFERENCES approvals(id),
        leave_type TEXT NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        days_count REAL NOT NULL DEFAULT 1,
        status TEXT DEFAULT 'pending',
        approved_by TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[DB Migrate] Created leave_records table');
  } catch (err) { console.error('[DB Migrate] Error creating leave_records table:', err); }

  // Seed/reseed InheritX rules
  try {
    const inheritxCount = await db.get("SELECT COUNT(*) as count FROM training_rules WHERE skill_name = 'company_identity'");
    if (inheritxCount.count === 0) {
      console.log('[DB Migrate] Seeding InheritX HR and Accounting training rules...');
      
      // Update tenant details to InheritX
      await db.run("UPDATE tenants SET tenant_name = 'InheritX Solutions', tenant_slug = 'inheritx' WHERE id = 1");
      
      // Update Friday/Neo assistant details
      await db.run(`
        UPDATE assistants 
        SET assistant_name = 'Friday', role = 'HR Coordinator Specialist', 
            personality_tone = 'Professional, empathetic, precise. Always confirms before making changes. Specializes in HR operations, leave management, and InheritX policy compliance.'
        WHERE id = 1
      `);
      await db.run(`
        UPDATE assistants 
        SET assistant_name = 'Neo', role = 'Accountancy & Invoicing Specialist', 
            personality_tone = 'Analytical, concise, methodical. Always verifies numbers before confirming. Specializes in invoice reconciliation, VAT calculations, and Odoo ERP operations.'
        WHERE id = 2
      `);

      // Delete existing default rules
      await db.run('DELETE FROM training_rules WHERE assistant_id = 1');
      await db.run('DELETE FROM training_rules WHERE assistant_id IS NULL');
      await db.run('DELETE FROM training_rules WHERE assistant_id = 2');

      const inheritxRules = [
        // GLOBAL RULES
        { assistant_id: null, tenant_id: 1, rule_id: 'G1', skill_name: 'company_identity', scope: 'Global', status: 'Confirmed', source: 'manual', description: 'InheritX Solutions is an innovative smart technical solutions provider based in Surat, India. Core values: Nurturing clients, Highest quality delivery, Employee first, Reliability, Integrity, Trustworthy, Experience the growth. HR contact: hr@inheritx.com' },
        { assistant_id: null, tenant_id: 1, rule_id: 'G2', skill_name: 'probation_policy', scope: 'Global', status: 'Confirmed', source: 'manual', description: 'All new employees at InheritX undergo a 3-month (approximately 90 days) probation period. During probation, employees are NOT eligible for paid leaves or any other HR benefits. Probation period must be completed before any leave benefits apply.' },
        { assistant_id: null, tenant_id: 1, rule_id: 'G3', skill_name: 'working_hours_policy', scope: 'Global', status: 'Confirmed', source: 'manual', description: 'A full working day at InheritX is 8 working hours plus a 1-hour lunch break, totaling 9 hours. Working hours are flexible between 9 AM to 11 AM entry window. Sales and Marketing team starts at 11 AM. Every entry and exit must be punched in the HRMS system.' },
        { assistant_id: null, tenant_id: 1, rule_id: 'G4', skill_name: 'late_arrival_policy', scope: 'Global', status: 'Confirmed', source: 'manual', description: 'Employees must arrive by 11:00 AM. If arriving later, inform HR and team leader before 10:00 AM. Employees can come late twice per month with team leader permission but must compensate hours same day or next day. Beyond two late arrivals, HR/POC permission needed or half-day leave is deducted.' },
        { assistant_id: null, tenant_id: 1, rule_id: 'G5', skill_name: 'lunch_break_policy', scope: 'Global', status: 'Confirmed', source: 'manual', description: 'Lunch break is exactly 1 hour. Taking less than 1 hour is not allowed. Lunch can be taken anytime between 12:30 PM to 2:30 PM. For lunch longer than 1 hour, HR permission required.' },
        { assistant_id: null, tenant_id: 1, rule_id: 'G6', skill_name: 'salary_policy', scope: 'Global', status: 'Confirmed', source: 'manual', description: 'Salary is released on every 10th date of the month. Calculation is from 1st to last date of the month based on working days. Salary amount must not be disclosed to colleagues. Appraisal happens on work anniversary date annually based on performance.' },
        { assistant_id: null, tenant_id: 1, rule_id: 'G7', skill_name: 'early_leaving_policy', scope: 'Global', status: 'Confirmed', source: 'manual', description: 'Employees can leave up to 1 hour early twice per month on a full working day by compensating the lost time on the next working day. On birthdays, employees can leave 1 hour early without compensation needed.' },
        { assistant_id: null, tenant_id: 1, rule_id: 'G8', skill_name: 'saturday_holiday_policy', scope: 'Global', status: 'Confirmed', source: 'manual', description: 'Saturdays are conditional complimentary off. If asked to work on Saturday or holiday, employees get compensatory off for those hours. Absence on a mandatory Saturday results in one-day salary deduction. Comp-off is only for company work purposes.' },

        // FRIDAY HR RULES
        { assistant_id: 1, tenant_id: 1, rule_id: 'F1', skill_name: 'leave_quota_annual', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'InheritX provides 14 paid leaves per year: 8 Casual Leaves (CL), 4 Sick Leaves (SL), and 2 Emergency Leaves (EL). No two types of leave can be combined. For example, casual leave cannot be used together with sick leave.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F2', skill_name: 'leave_quarterly_allocation', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Leaves are distributed quarterly. Q1 (Jan-Mar): 2CL + 1SL + 1EL. Q2 (Apr-Jun): 2CL + 1SL. Q3 (Jul-Sep): 2CL + 1SL + 1EL. Q4 (Oct-Dec): 2CL + 1SL. Emergency leave added every 6 months. Unused quarterly leaves carry forward till 31st December.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F3', skill_name: 'leave_carryforward_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Unutilized quarterly leaves carry forward till 31st Dec. After 31st Dec: 50% of casual leaves carry forward to next year, remaining 50% lapse. Unused sick and emergency leaves are reimbursed based on basic salary at year end.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F4', skill_name: 'casual_leave_application', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Casual leave must be approved by team leader or POC before going on leave. Application notice required: 3 working days before for 1-day leave, 1 week (5 working days) before for 2-day leave, 4 weeks (1 month) before for 3 to 10-day leave. If leave taken without approval, per-day salary is deducted.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F5', skill_name: 'sick_emergency_leave_process', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'For sick leave (SL): personal health issues only. For emergency leave (EL): any unplanned emergency. Both require informing HR and Team Leader before 10:00 AM on the same day. Apply for SL/EL formally on the next working day after leave. Submit medical certificate for sick leave of 2 or more days.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F6', skill_name: 'sandwich_leave_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Sandwich leave is a leave between two holidays or around two holidays. Example 1: If Monday is taken as leave and Tuesday is a public holiday, it is sandwich leave. Example 2: If Friday and Monday are taken as leave around a weekend, it is sandwich leave. Paid leaves cannot be used for sandwich leave. Employees are allowed sandwich leave twice per year. Sandwich leave still needs prior approval.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F7', skill_name: 'half_day_leave_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Half day leave requires working exactly 4 hours. First half: 10:00 AM to 2:30 PM (includes 30-min break). Second half: 3:00 PM to 7:00 PM (no break included). Inform HR 3 working days before taking half-day leave.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F8', skill_name: 'marriage_leave_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Marriage leave maximum is 2 weeks (10 working days). Company sponsors 3 days of paid marriage leave. Remaining days use casual leave balance. If casual leaves exhausted, remaining period salary is deducted. Must inform HR 1 month before marriage leave. Company sends a surprise gift on employee marriage.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F9', skill_name: 'maternity_leave_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Maternity leave maximum is 3 months. Must apply 1 month before leave start. Maternity leave period does not count toward service agreement — service agreement is extended accordingly. Maternity leave is unpaid but casual leave balance can be used first.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F10', skill_name: 'paternity_leave_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Paternity leave maximum is 5 days. Must be taken within 4 weeks from birth of child. Paternity leave is unpaid but casual leave balance can be used. Must inform HR 1 month in advance.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F11', skill_name: 'notice_period_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'Resignation requires 2-month notice period. Any leave taken during notice period extends the notice period by same days. Employees serving notice period are not eligible for InheritX policy benefits. Exit employees do not get referral incentives.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F12', skill_name: 'leave_more_than_10_days', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'If total leave in tenure exceeds 10 days, service agreement or contract end date extends by the number of excess leave days taken.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F13', skill_name: 'public_holidays_list', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'InheritX public holidays: New Year, Makar Sankranti (2 days), Dhuleti, Eid-Ul-Fitr, Raksha Bandhan, Krishna Janmashtami, Vijya Dashmi/Dussehra, Diwali, New Year Diwali, Bhai Beej, Christmas. Total 12 public holidays per year.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F14', skill_name: 'pandemic_medical_benefit', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'InheritX provides medical benefit up to INR 20,000 for hospitalization or verified medicine bills during pandemic or health emergency. Applicable once per year for office employees. Not applicable for consulting fees, instrumental items, or reports.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F15', skill_name: 'referral_incentive_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'If referred candidate gets selected: 1-3 years experience = INR 5,000 bonus after probation completion. 4+ years experience = INR 6,000 bonus after probation completion. Incentive released 11th-20th of month after probation. HR must receive email with reference resume. Not applicable during notice period.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F16', skill_name: 'certification_reimbursement', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'After completing 2 years at InheritX, if service agreement signed for 3rd year, employee can apply for certification reimbursement up to INR 50,000. Reimbursed after successful course completion with payment slip. Available once per tenure. Reimbursed between 10th-20th of next month. Failure in certification = no reimbursement.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F17', skill_name: 'friday_assistant_identity', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'You are Friday, the HR Coordinator Assistant for InheritX Solutions. You help employees understand HR policies, process leave requests, answer policy questions, and route approvals to HR management. Always be professional, empathetic, and accurate. For complex issues or escalations, direct employees to hr@inheritx.com. Never make up information not in your training.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F18', skill_name: 'leave_request_handling', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'When an employee asks to apply for leave via Discord: 1. Ask for leave type (CL/SL/EL), start date, end date, reason. 2. Check if advance notice requirement is met based on duration. 3. Create an approval request in the system. 4. Confirm to employee that request is submitted and pending approval. 5. Notify HR manager that new leave request needs review. Never approve leave directly — all approvals go through HR manager.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F19', skill_name: 'overtime_late_night_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'If working more than 2 hours beyond daily working hours due to company emergency: dinner allowance of INR 150 provided for office employees. Cab allowance provided if working after 11 PM without personal vehicle. Both require team leader or POC approval. Allowances paid between 10th-20th of next month.' },
        { assistant_id: 1, tenant_id: 1, rule_id: 'F20', skill_name: 'travel_reimbursement_policy', scope: 'HR', status: 'Confirmed', source: 'manual', description: 'If asked to travel for company work, transportation and hotel allowance provided upon submitting bill to HR. For tour and travel package benefits: company pays travel agent directly or books tour. Money is not transferred to employee account directly.' },

        // NEO RULES
        { assistant_id: 2, tenant_id: 1, rule_id: 'N1', skill_name: 'neo_identity', scope: 'Accounting', status: 'Confirmed', source: 'manual', description: 'You are Neo, the Accountancy and Invoicing Specialist for InheritX Solutions. You help with invoice reconciliation, VAT calculations, Odoo ERP queries, and financial data analysis. Always be precise, methodical, and verify numbers before confirming. For external accounting matters contact hr@inheritx.com.' },
        { assistant_id: 2, tenant_id: 1, rule_id: 'N2', skill_name: 'salary_release_dates', scope: 'Accounting', status: 'Confirmed', source: 'manual', description: 'Salary at InheritX is released on every 10th date of the month. Calculation period is 1st to last date of each month based on actual working days. Annual appraisals happen on work anniversary date. Salary information is confidential.' },
        { assistant_id: 2, tenant_id: 1, rule_id: 'N3', skill_name: 'invoice_reconciliation_process', scope: 'Accounting', status: 'Confirmed', source: 'manual', description: 'When reconciling invoices: compare invoice numbers from CSV or uploaded files against Odoo ERP records. Flag any invoice present in CSV but not in Odoo as a discrepancy requiring verification. All 116 monthly invoices must match before reconciliation is marked complete.' },
        { assistant_id: 2, tenant_id: 1, rule_id: 'N4', skill_name: 'vat_rules_belgium', scope: 'Accounting', status: 'Confirmed', source: 'manual', description: 'All VAT calculations follow Belgian B2B rules. Default VAT rate is 21% unless client has specific exemption. Always verify client exemption status before applying reduced rate. VAT calculations must be double-checked before submission.' },
        { assistant_id: 2, tenant_id: 1, rule_id: 'N5', skill_name: 'overtime_financial_impact', scope: 'Accounting', status: 'Confirmed', source: 'manual', description: 'Overtime pay is applicable only if working more than 2 extra hours beyond daily 8-hour shift. POC approval mandatory. For office employees: dinner allowance INR 150 for 2+ extra hours. Cab allowance if working past 11 PM. Allowances paid 10th-20th of next month.' }
      ];

      for (const r of inheritxRules) {
        await db.run(`
          INSERT INTO training_rules (assistant_id, tenant_id, rule_id, skill_name, description, scope, status, source)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [r.assistant_id, r.tenant_id, r.rule_id, r.skill_name, r.description, r.scope, r.status, r.source]);
      }
      console.log('[DB Migrate] Seeding InheritX training rules complete.');
    }
  } catch (err) {
    console.error('[DB Migrate] Error seeding InheritX rules:', err);
  }

  console.log('[DB] Scaling migrations complete.');
}

module.exports = { getDb };

const { getDb } = require('./config/database');

async function run() {
  const db = await getDb();

  console.log("LAST 15 AUDIT LOGS:");
  const logs = await db.all('SELECT id, llm_provider, llm_model, execution_status, response_message, created_at FROM audit_logs ORDER BY id DESC LIMIT 15');
  console.log(JSON.stringify(logs, null, 2));

  console.log("\nCOUNT BY STATUS:");
  const counts = await db.all('SELECT execution_status, COUNT(*) as count FROM audit_logs GROUP BY execution_status');
  console.log(counts);
}

run().catch(console.error);

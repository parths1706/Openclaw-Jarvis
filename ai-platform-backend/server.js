require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { getDb } = require('./config/database');
const { piiScrubberMiddleware } = require('./middleware/security');
const { requestLogger } = require('./middleware/logger');

const configRoutes = require('./routes/config.routes');
const chatRoutes = require('./routes/chat.routes');
const trainingRoutes = require('./routes/training.routes');
const auditRoutes = require('./routes/audit.routes');
const assistantsRoutes = require('./routes/assistants.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const uploadRoutes = require('./routes/upload.routes');
const skillsRoutes = require('./routes/skills.routes');
const integrationsRoutes = require('./routes/integrations.routes');
const agentsRoutes = require('./routes/agents.routes');
const approvalsRoutes = require('./routes/approvals.routes');
const openclawRoutes = require('./routes/openclaw.routes');
const employeesRoutes = require('./routes/employees.routes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'development' 
    ? '*' 
    : (process.env.FRONTEND_URL || 'http://localhost:5173'),
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));
app.use(piiScrubberMiddleware);
app.use(requestLogger);

// Routes
app.use('/api/assistant/config', configRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/training', trainingRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/assistants', assistantsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/skills', skillsRoutes);
app.use('/api/integrations', integrationsRoutes);
app.use('/api/agents', agentsRoutes);
app.use('/api/approvals', approvalsRoutes);
app.use('/api/openclaw', openclawRoutes);
app.use('/api/employees', employeesRoutes);

// Health check
app.get('/health', async (req, res) => {
  try {
    const db = await getDb();
    const result = await db.get('SELECT COUNT(*) as count FROM assistants WHERE tenant_id = 1 AND is_active = 1');
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'AI Platform Backend',
      assistants_count: result ? result.count : 0
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.url} not found` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Global Error]', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// Start server — initialize DB first
async function startServer() {
  try {
    await getDb();
    
    // Initialize Discord Bots for Friday and Neo
    try {
      const { initDiscordBots } = require('./services/discordManager.service');
      initDiscordBots();
    } catch (discordErr) {
      console.error('[SERVER] Failed to initialize Discord Bots:', discordErr);
    }

    app.listen(PORT, () => {
      console.log(`\x1b[32m[SERVER] Running on http://localhost:${PORT}\x1b[0m`);
      console.log(`\x1b[36m[ROUTES]\x1b[0m`);
      console.log(`  GET  /health`);
      console.log(`  GET  /api/assistant/config`);
      console.log(`  POST /api/assistant/config`);
      console.log(`  POST /api/chat/message`);
      console.log(`  GET  /api/chat/logs`);
      console.log(`  GET  /api/training`);
      console.log(`  POST /api/training`);
      console.log(`  PUT  /api/training/:id`);
      console.log(`  DELETE /api/training/:id`);
      console.log(`  GET  /api/assistants`);
      console.log(`  GET  /api/assistants/:id`);
      console.log(`  POST /api/assistants`);
      console.log(`  PUT  /api/assistants/:id`);
      console.log(`  DELETE /api/assistants/:id`);
      console.log(`  GET  /api/dashboard/stats`);
      console.log(`  GET  /api/dashboard/channels`);
      console.log(`  GET  /api/audit`);
      console.log(`  POST /api/upload/extract-rules`);
      console.log(`  POST /api/upload/save-rules`);
    });
  } catch (err) {
    console.error('[FATAL] Failed to start server:', err);
    process.exit(1);
  }
}

startServer();

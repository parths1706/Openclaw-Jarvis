# Database Migration Guide

## Current Setup (Local Development — Windows Laptop)
- Engine: SQLite
- File location: ./data/database.sqlite
- No installation needed. Runs as npm package.

## Moving to PostgreSQL (Office Linux / Production)

### Step 1: Install PostgreSQL on the server
sudo apt install postgresql postgresql-contrib

### Step 2: Create database
sudo -u postgres psql
CREATE DATABASE ai_platform;
CREATE USER ai_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE ai_platform TO ai_user;

### Step 3: Update .env file only
DATABASE_URL=postgresql://ai_user:your_password@localhost:5432/ai_platform

### Step 4: Replace config/database.js only
Replace the SQLite open() call with pg Pool connection.
All routes remain 100% identical — no changes needed anywhere else.

### PostgreSQL equivalent schema (same tables, same columns):
```sql
CREATE TABLE assistant_config (
  id SERIAL PRIMARY KEY,
  assistant_name TEXT NOT NULL DEFAULT 'Neo',
  language TEXT NOT NULL DEFAULT 'Dutch (NL)',
  role TEXT NOT NULL DEFAULT 'Accountancy Assistant',
  personality_tone TEXT NOT NULL,
  active_model TEXT NOT NULL DEFAULT 'gemini',
  permissions JSONB NOT NULL DEFAULT '{}',
  discord_channels JSONB NOT NULL DEFAULT '[]',
  active_skills JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE training_rules (
  id SERIAL PRIMARY KEY,
  rule_id TEXT UNIQUE NOT NULL,
  skill_name TEXT NOT NULL,
  description TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'Global',
  status TEXT NOT NULL DEFAULT 'Confirmed',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id SERIAL PRIMARY KEY,
  session_id TEXT,
  incoming_message TEXT NOT NULL,
  response_message TEXT,
  model_used TEXT DEFAULT 'gemini-2.5-flash',
  token_count_input INTEGER DEFAULT 0,
  token_count_output INTEGER DEFAULT 0,
  execution_status TEXT DEFAULT 'success',
  execution_time_ms INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE discord_channels (
  id SERIAL PRIMARY KEY,
  channel_name TEXT NOT NULL,
  assistant_name TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  message_count_today INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

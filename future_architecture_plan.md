# Future Platform Architecture Blueprint

This document details the transition plan from your current local staging environment to a production-ready, multi-assistant enterprise workspace integrated with the OpenClaw execution engine.

---

## 📊 Phase 1: Real-Time Token Cost Accounting

Currently, the dashboard uses estimated values for costs. In production, we need exact billing figures.

### The Mechanism
1. **API Metadata Extraction:** The Google GenAI SDK (and similar LLM APIs) returns the exact token count inside the response metadata:
   ```javascript
   const response = await genai.models.generateContent(...);
   const inputTokens = response.usageMetadata.promptTokenCount;
   const outputTokens = response.usageMetadata.candidatesTokenCount;
   ```
2. **Database Logging:** Instead of storing default fallback values (`150` / `280`), write these actual integers directly into your `audit_logs` database columns.
3. **Price Calculation Engine:**
   * **Gemini 2.5 Flash:** ~$0.075 per 1M input tokens, ~$0.30 per 1M output tokens.
   * **Formula:** `(input_tokens * InputRate) + (output_tokens * OutputRate)` computed dynamically in your backend route or SQL queries.

---

## 👥 Phase 2: Scaling to 9+ Assistants (Multi-Agent Registry)

When a client needs multiple specialists (e.g., HR, Accounting, Sales, IT Support, Logistics), we must transition the database from a single-row design to a relational registry.

```mermaid
graph TD
  Tenant[Schilder Vertriest BV] --> A1(Friday - IT HR Specialist)
  Tenant --> A2(Neo - Accounting Coordinator)
  Tenant --> A3(Sara - Customer Support Agent)
  Tenant --> A4(9+ Functional Assistants...)
```

### Relational Schema Shift
Change the `assistant_config` database table from a single-row constraint to support multiple records queryable by ID:
* Add a `status` (e.g., `'online'`, `'offline'`) column to track active agents.
* Each agent has their own dedicated system prompt, language, specific set of Discord channel IDs, and permitted skill tags.
* When a message enters the gateway (via Discord, Slack, or Web), the router maps the target channel to the corresponding assistant record to fetch the appropriate prompt.

---

## ⚙️ Phase 3: Connecting to the OpenClaw Engine

The OpenClaw engine provides the tools, sandboxes, and sandboxed runtimes that allow assistants to execute actions.

1. **API Integration:** OpenClaw runs as a gRPC or REST service on the server.
2. **Tool Use Loop:**
   * **Gemini** analyzes the user prompt and decides it needs to execute a tool (e.g., `read_odoo_timesheets`).
   * Gemini returns a **Tool Call** JSON payload instead of a text response.
   * Your Express backend intercepts this, wraps the tool arguments, and forwards them to the **OpenClaw Engine API**.
   * OpenClaw performs the database write/read and returns the raw results.
   * The backend sends these results back to Gemini, which translates the technical data into a friendly natural language response for the user.

---

## 🧠 Phase 4: Training Specific LLMs for Specific Tasks

In an enterprise environment, a single model is rarely used for everything. You route tasks based on speed, reasoning complexity, and costs.

```
       [User Request]
             │
      [Router Engine]
      /      │      \
     /       │       \
    ▼        ▼        ▼
 [Gemini] [Claude]  [GPT-4]
 (Data)  (Reasoning) (Code)
```

1. **Multi-Model Routing:** 
   * **Gemini 2.5 Flash:** Best for processing bulk database entries, reading raw timesheets, and high-speed execution.
   * **Claude 3.5 Sonnet:** Routed to when Friday needs to draft long corporate legal contracts, resolve complex employee disputes, or perform high-level reasoning.
   * **GPT-4:** Reserved for generating backend code adjustments or executing shell calculations in OpenClaw.
2. **Context Routing ("Training"):**
   * Instead of fine-tuning models (which is expensive), we use **Retrieval-Augmented Generation (RAG)**.
   * When an employee asks: *"What is Friday's remote equipment budget policy?"*, the system searches your SQLite `training_rules` table for matches.
   * It extracts the specific rule (`ithr_offboarding_hardware_recovery`) and injects it into the system prompt of the **assigned model** for that specific task.

---

## 📁 Phase 5: Purpose of Each Page in the Frontend Control Panel

Here is the operational blueprint for the remaining pages in your dashboard layout:

| Page | Functional Purpose |
| --- | --- |
| **Dashboard** | The Manager's view. Displays dynamic token counts, overall response latency, active database rules, and an execution playground to test the assistants. |
| **Assistants** | The Registry Profile settings. Used to create new assistant personalities, select their routing LLM models, allocate their Discord channel endpoints, and configure permissions. |
| **Agents** | Tracks the health of the underlying core agents (the execution engines on the server running node instances). |
| **Skills Directory** | The Tools library. A page to write and register custom JS/Python functions that Friday can use (e.g., PDF Extractor, Odoo Connector, WhatsApp Gateway). |
| **Integrations** | Credentials and secure webhook links to third-party business software (Odoo, Slack, Gmail, exact, QuickBooks). |
| **OpenClaw Settings** | Tracks CPU/Memory usage of the OpenClaw execution engine, showing deployment nodes health, response times, and connection states. |
| **Roles & Permissions** | Security access lists. Controls which department employees can talk to which assistants, and configures database write safety limits. |
| **Rules / Training** | The Corporate Brain. A list of rules, constraints, and operational guides that the LLM references to make sure it follows company policies. |

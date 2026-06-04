const { Client, GatewayIntentBits, Partials } = require('discord.js');
const { getDb } = require('../config/database');
const { buildAssistantContext, sendChatToOpenClaw: sendChatToOpenClawBase } = require('./openclaw.service');
const { calculateCost } = require('../config/pricing');

// Local wrapper to translate signature and perform logging/context loading
async function sendChatToOpenClaw(messageContent, sessionId, assistantId, extraContext = '') {
  const context = await buildAssistantContext(assistantId, extraContext);
  if (!context) {
    throw new Error(`Assistant context not found for ID: ${assistantId}`);
  }
  const systemPrompt = context.system_prompt;
  const assistantName = context.assistant.name;
  const model = context.assistant.llm_model || 'gemini-2.5-flash';

  const startTime = Date.now();
  const ocResponse = await sendChatToOpenClawBase(systemPrompt, messageContent, context.assistant, model);
  const executionTime = Date.now() - startTime;

  const token_count_input = ocResponse.usage?.input_tokens || Math.round(messageContent.length / 4);
  const token_count_output = ocResponse.usage?.output_tokens || Math.round(ocResponse.text.length / 4);

  try {
    const db = await getDb();
    const costs = calculateCost(model, token_count_input, token_count_output);

    await db.run(`
      INSERT INTO audit_logs 
        (assistant_id, tenant_id, session_id, incoming_message, response_message,
         llm_provider, llm_model, token_count_input, token_count_output,
         cost_input_usd, cost_output_usd, cost_total_usd,
         execution_status, execution_time_ms)
      VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      assistantId, sessionId, messageContent, ocResponse.text,
      context.assistant.llm_provider || 'gemini', model, token_count_input, token_count_output,
      costs.input_cost, costs.output_cost, costs.total_cost,
      'success', executionTime
    ]);

    await db.run(
      'INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail) VALUES (?, 1, ?, ?)',
      [assistantId, 'chat_session', `Discord: "${messageContent.slice(0, 30)}..."`]
    );
  } catch (dbErr) {
    console.error('[Discord Manager] DB logging failed:', dbErr.message);
  }

  return ocResponse;
}

const LEAVE_KEYWORDS = [
  'leave', 'vacation', 'sick', 'absent', 'off', 'holiday',
  'cl', 'sl', 'el', 'casual leave', 'sick leave', 'emergency leave',
  'half day', 'half-day', 'time off', 'day off'
];

async function handleFridayMessage(message, assistantId) {
  const content = message.content.toLowerCase();
  const db = await getDb();

  // Check if this is a leave request
  const isLeaveRequest = LEAVE_KEYWORDS.some(kw => content.includes(kw));

  if (isLeaveRequest) {
    // Extract employee info from Discord
    const employeeDiscordId = message.author.id;
    const employeeName = message.author.username;
    const channelName = message.channel?.name || 'direct-message';

    // Build context for Gemini to understand this is a leave request
    const leaveContext = `
SYSTEM ALERT: This message appears to be a leave request or leave-related query.
Employee Discord ID: ${employeeDiscordId}
Employee Name: ${employeeName}
Channel: ${channelName}
Message: "${message.content}"

If this is a leave APPLICATION (not just a policy question):
1. Extract: leave type, dates, reason from the message
2. If details are complete: respond saying you will create the request
3. If details are incomplete: ask for the missing information
4. Add [ACTION:CREATE_APPROVAL] at the very end of your response if creating an approval
   Format: [ACTION:CREATE_APPROVAL|type={leave_type}|employee={employeeName}|discord_id={employeeDiscordId}|detail={full_request_detail}]

If this is just a policy question about leaves: answer normally without ACTION tag.`;

    // Call AI with leave context appended
    const response = await sendChatToOpenClaw(message.content, `discord_${message.author.id}`, assistantId, leaveContext);
    const responseText = response.text;
    
    // Check if AI decided to create an approval
    const actionMatch = responseText.match(/\[ACTION:CREATE_APPROVAL\|([^\]]+)\]/);
    
    // Clean response text (remove action tag before sending to user)
    const cleanResponse = responseText.replace(/\[ACTION:CREATE_APPROVAL\|[^\]]+\]/g, '').trim();
    
    if (actionMatch) {
      // Parse action params
      const params = {};
      actionMatch[1].split('|').forEach(p => {
        const [key, val] = p.split('=');
        if (key && val) {
          params[key] = val;
        }
      });

      try {
        // Create approval record in database
        await db.run(`
          INSERT INTO approvals 
            (assistant_id, tenant_id, employee_name, employee_discord_id,
             request_type, request_detail, status, discord_channel)
          VALUES (?, 1, ?, ?, ?, ?, 'pending', ?)
        `, [
          assistantId,
          params.employee || employeeName,
          params.discord_id || employeeDiscordId,
          params.type || 'leave',
          params.detail || message.content,
          channelName
        ]);

        // Log to activity
        await db.run(`
          INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail)
          VALUES (?, 1, 'approval_created', ?)
        `, [assistantId, `Leave request from ${employeeName}`]);

        console.log(`[Friday] Created approval record for ${employeeName}`);
      } catch(err) {
        console.error('[Friday] Failed to create approval:', err.message);
      }
    }

    return cleanResponse;
  }

  // Not a leave request — normal AI response
  const response = await sendChatToOpenClaw(message.content, `discord_${message.author.id}`, assistantId);
  return response.text;
}

let fridayClient = null;
let neoClient = null;

async function sendDiscordDM(assistantId, userId, messageContent) {
  try {
    const client = assistantId === 2 ? neoClient : fridayClient;
    if (!client || !client.isReady()) {
      console.warn(`[Discord Manager] Bot for assistant ${assistantId} is not ready or initialized.`);
      const fallbackClient = assistantId === 2 ? fridayClient : neoClient;
      if (fallbackClient && fallbackClient.isReady()) {
        try {
          const user = await fallbackClient.users.fetch(userId);
          await user.send(messageContent);
          console.log(`[Discord Manager] Sent DM using fallback bot to user ${userId}`);
          return;
        } catch (fbErr) {
          const guild = fallbackClient.guilds.cache.first();
          if (guild) {
            const member = await guild.members.fetch(userId).catch(() => null);
            if (member) {
              await member.send(messageContent);
              console.log(`[Discord Manager] Sent DM using fallback bot via guild cache to user ${userId}`);
              return;
            }
          }
          throw fbErr;
        }
      }
      throw new Error("No active or ready Discord client found to send DM.");
    }
    
    try {
      const user = await client.users.fetch(userId);
      await user.send(messageContent);
      console.log(`[Discord Manager] Sent DM using primary bot to user ${userId}`);
    } catch (primaryErr) {
      console.warn(`[Discord Manager] Primary user.fetch failed. Attempting guild cache fallback for user ${userId}...`);
      const guild = client.guilds.cache.first();
      if (guild) {
        const member = await guild.members.fetch(userId).catch(() => null);
        if (member) {
          await member.send(messageContent);
          console.log(`[Discord Manager] Sent DM using primary bot via guild cache to user ${userId}`);
          return;
        }
      }
      throw primaryErr;
    }
  } catch (err) {
    console.error(`[Discord Manager] Failed to send Discord DM to user ${userId}:`, err.message);
    throw err;
  }
}

const initDiscordBots = async () => {
  console.log('[Discord Manager] Launching individual bot connections...');

  // 1. Initialize Friday
  try {
    fridayClient = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
      ],
      partials: [Partials.Channel]
    });

    fridayClient.on('ready', () => {
      console.log(`[DISCORD SUCCESS] Friday is ONLINE as ${fridayClient.user.tag}`);
    });

    // Handle Friday message events
    fridayClient.on('messageCreate', async (message) => {
      if (message.author.bot) return;
      
      // We ONLY want to respond to Private DMs now to ensure user privacy
      const isDM = !message.guild || message.channel.type === 1;
      if (!isDM) return;

      try {
        console.log(`[PRIVATE DM LOG] Received DM from ${message.author.tag}: ${message.content}`);

        await message.channel.sendTyping().catch(() => {});
        const responseText = await handleFridayMessage(message, 1);
        await message.reply(responseText);
      } catch (err) {
        console.error('[DM ERROR] Failed to process private message for Friday:', err);
      }
    });

    const fridayToken = process.env.FRIDAY_DISCORD_TOKEN || process.env.DISCORD_BOT_TOKEN;
    if (!fridayToken) {
      console.warn('[DISCORD SKIP] Friday connection skipped: No token provided in env.');
    } else {
      await fridayClient.login(fridayToken);
    }
  } catch (err) {
    console.error('[DISCORD FAIL] Friday connection failed:', err.message);
  }

  // 2. Initialize Neo
  try {
    neoClient = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
      ],
      partials: [Partials.Channel]
    });

    neoClient.on('ready', () => {
      console.log(`[DISCORD SUCCESS] Neo is ONLINE as ${neoClient.user.tag}`);
    });

    // Handle Neo message events
    neoClient.on('messageCreate', async (message) => {
      if (message.author.bot) return;
      
      // We ONLY want to respond to Private DMs now to ensure user privacy
      const isDM = !message.guild || message.channel.type === 1;
      if (!isDM) return;

      try {
        console.log(`[PRIVATE DM LOG] Received DM from ${message.author.tag}: ${message.content}`);

        await message.channel.sendTyping().catch(() => {});
        const response = await sendChatToOpenClaw(message.content, `discord_${message.author.id}`, 2);
        await message.reply(response.text);
      } catch (err) {
        console.error('[DM ERROR] Failed to process private message for Neo:', err);
      }
    });

    const neoToken = process.env.NEO_DISCORD_TOKEN;
    if (!neoToken) {
      console.warn('[DISCORD SKIP] Neo connection skipped: No token provided in env.');
    } else {
      await neoClient.login(neoToken);
    }
  } catch (err) {
    console.error('[DISCORD FAIL] Neo connection failed:', err.message);
  }
};

module.exports = { initDiscordBots, handleFridayMessage, sendDiscordDM };

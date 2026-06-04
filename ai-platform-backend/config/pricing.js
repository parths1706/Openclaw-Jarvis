const LLM_PRICING = {

  // ========== GOOGLE GEMINI ==========
  'gemini-2.5-flash': {
    provider: 'gemini',
    display_name: 'Gemini 2.5 Flash',
    input_per_million: 0.30,
    output_per_million: 2.50,
    input_audio_per_million: 1.00,
    cached_input_per_million: 0.03,
    currency: 'USD',
    notes: 'Best price/performance. Free tier available in AI Studio.'
  },
  'gemini-2.5-pro': {
    provider: 'gemini',
    display_name: 'Gemini 2.5 Pro',
    input_per_million: 1.25,
    output_per_million: 10.00,
    input_audio_per_million: 1.00,
    cached_input_per_million: 0.31,
    currency: 'USD',
    notes: 'Most capable Gemini model.'
  },
  'gemini-2.0-flash': {
    provider: 'gemini',
    display_name: 'Gemini 2.0 Flash',
    input_per_million: 0.10,
    output_per_million: 0.40,
    cached_input_per_million: 0.025,
    currency: 'USD',
    notes: 'Fast and cheap for simple tasks.'
  },
  'gemini-1.5-flash': {
    provider: 'gemini',
    display_name: 'Gemini 1.5 Flash',
    input_per_million: 0.075,
    output_per_million: 0.30,
    cached_input_per_million: 0.018,
    currency: 'USD',
    notes: 'Previous generation flash model.'
  },
  'gemini-1.5-pro': {
    provider: 'gemini',
    display_name: 'Gemini 1.5 Pro',
    input_per_million: 1.25,
    output_per_million: 5.00,
    cached_input_per_million: 0.31,
    currency: 'USD',
    notes: 'Previous generation pro model.'
  },

  // ========== ANTHROPIC CLAUDE ==========
  'claude-opus-4-5': {
    provider: 'claude',
    display_name: 'Claude Opus 4.5',
    input_per_million: 15.00,
    output_per_million: 75.00,
    cached_input_per_million: 1.50,
    currency: 'USD',
    notes: 'Most powerful Claude. Best for complex reasoning.'
  },
  'claude-sonnet-4-5': {
    provider: 'claude',
    display_name: 'Claude Sonnet 4.5',
    input_per_million: 3.00,
    output_per_million: 15.00,
    cached_input_per_million: 0.30,
    currency: 'USD',
    notes: 'Balanced performance and cost.'
  },
  'claude-haiku-4-5': {
    provider: 'claude',
    display_name: 'Claude Haiku 4.5',
    input_per_million: 0.80,
    output_per_million: 4.00,
    cached_input_per_million: 0.08,
    currency: 'USD',
    notes: 'Fastest and cheapest Claude model.'
  },
  'claude-opus-4-6': {
    provider: 'claude',
    display_name: 'Claude Opus 4.6',
    input_per_million: 15.00,
    output_per_million: 75.00,
    cached_input_per_million: 1.50,
    currency: 'USD',
    notes: 'Latest Opus generation.'
  },
  'claude-sonnet-4-6': {
    provider: 'claude',
    display_name: 'Claude Sonnet 4.6',
    input_per_million: 3.00,
    output_per_million: 15.00,
    cached_input_per_million: 0.30,
    currency: 'USD',
    notes: 'Latest Sonnet generation.'
  },

  // ========== OPENAI GPT ==========
  'gpt-4o': {
    provider: 'openai',
    display_name: 'GPT-4o',
    input_per_million: 2.50,
    output_per_million: 10.00,
    cached_input_per_million: 1.25,
    currency: 'USD',
    notes: 'OpenAI flagship multimodal model.'
  },
  'gpt-4o-mini': {
    provider: 'openai',
    display_name: 'GPT-4o Mini',
    input_per_million: 0.15,
    output_per_million: 0.60,
    cached_input_per_million: 0.075,
    currency: 'USD',
    notes: 'Cheap and fast for simple tasks.'
  },
  'gpt-4-turbo': {
    provider: 'openai',
    display_name: 'GPT-4 Turbo',
    input_per_million: 10.00,
    output_per_million: 30.00,
    cached_input_per_million: 0,
    currency: 'USD',
    notes: 'Previous generation GPT-4.'
  },
  'gpt-3.5-turbo': {
    provider: 'openai',
    display_name: 'GPT-3.5 Turbo',
    input_per_million: 0.50,
    output_per_million: 1.50,
    cached_input_per_million: 0,
    currency: 'USD',
    notes: 'Legacy model. Very cheap.'
  },
  'o1': {
    provider: 'openai',
    display_name: 'OpenAI o1',
    input_per_million: 15.00,
    output_per_million: 60.00,
    cached_input_per_million: 7.50,
    currency: 'USD',
    notes: 'Reasoning model. Slower but very accurate.'
  },
  'o1-mini': {
    provider: 'openai',
    display_name: 'OpenAI o1 Mini',
    input_per_million: 1.10,
    output_per_million: 4.40,
    cached_input_per_million: 0.55,
    currency: 'USD',
    notes: 'Cheaper reasoning model.'
  },
  'o3-mini': {
    provider: 'openai',
    display_name: 'OpenAI o3 Mini',
    input_per_million: 1.10,
    output_per_million: 4.40,
    cached_input_per_million: 0.55,
    currency: 'USD',
    notes: 'Latest mini reasoning model.'
  },

  // ========== XAI GROK ==========
  'grok-2': {
    provider: 'grok',
    display_name: 'Grok 2',
    input_per_million: 2.00,
    output_per_million: 10.00,
    currency: 'USD',
    notes: 'xAI flagship model.'
  },
  'grok-beta': {
    provider: 'grok',
    display_name: 'Grok Beta',
    input_per_million: 2.00,
    output_per_million: 10.00,
    currency: 'USD',
    notes: 'xAI beta reasoning model.'
  },

  // ========== GROQ (LLAMA) ==========
  'llama-3.3-70b-versatile': {
    provider: 'groq',
    display_name: 'LLaMA 3.3 70B (Groq)',
    input_per_million: 0.59,
    output_per_million: 0.79,
    currency: 'USD',
    notes: 'Fast LLaMA 3.3 inference on Groq.'
  },
  'llama-3-8b': {
    provider: 'groq',
    display_name: 'LLaMA 3 8B (Groq)',
    input_per_million: 0.05,
    output_per_million: 0.08,
    currency: 'USD',
    notes: 'Extremely fast 8B model.'
  },

  // ========== TOGETHER AI (LLAMA) ==========
  'meta-llama/Llama-3-70b-chat-hf': {
    provider: 'together',
    display_name: 'LLaMA 3 70B Chat (Together)',
    input_per_million: 0.90,
    output_per_million: 0.90,
    currency: 'USD',
    notes: 'LLaMA 3 70B Chat hosted on Together AI.'
  },

  // ========== OPENCLAW ==========
  'openclaw': {
    provider: 'openclaw',
    display_name: 'OpenClaw Runtime',
    input_per_million: 0,
    output_per_million: 0,
    cached_input_per_million: 0,
    currency: 'USD',
    notes: 'OpenClaw routes to underlying model. Cost tracked per routed model.'
  }
};

function calculateCost(model, inputTokens, outputTokens, options = {}) {
  const pricing = LLM_PRICING[model];

  if (!pricing) {
    console.warn(`[Pricing] Unknown model: ${model}. Cost set to 0.`);
    return {
      input_cost: 0,
      output_cost: 0,
      total_cost: 0,
      currency: 'USD',
      model_found: false
    };
  }

  const useCache = options.cached === true;
  const inputRate = useCache
    ? (pricing.cached_input_per_million || pricing.input_per_million)
    : pricing.input_per_million;

  const inputCost = (inputTokens / 1_000_000) * inputRate;
  const outputCost = (outputTokens / 1_000_000) * pricing.output_per_million;
  const totalCost = inputCost + outputCost;

  return {
    input_cost: parseFloat(inputCost.toFixed(8)),
    output_cost: parseFloat(outputCost.toFixed(8)),
    total_cost: parseFloat(totalCost.toFixed(8)),
    currency: pricing.currency,
    model_found: true,
    pricing_used: {
      input_rate: inputRate,
      output_rate: pricing.output_per_million,
      cached: useCache
    }
  };
}

function getModelInfo(model) {
  return LLM_PRICING[model] || null;
}

function getAllModels() {
  return Object.entries(LLM_PRICING).map(([key, val]) => ({
    model_key: key,
    display_name: val.display_name,
    provider: val.provider,
    input_per_million: val.input_per_million,
    output_per_million: val.output_per_million,
    cached_input_per_million: val.cached_input_per_million || 0,
    currency: val.currency,
    notes: val.notes
  }));
}

module.exports = { LLM_PRICING, calculateCost, getModelInfo, getAllModels };

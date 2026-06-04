const piiPatterns = [
  { pattern: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, label: 'CREDIT_CARD' },
  { pattern: /password\s*[:=]\s*\S+/gi, label: 'PASSWORD' },
  { pattern: /api[_-]?key\s*[:=]\s*\S+/gi, label: 'API_KEY' },
  { pattern: /secret\s*[:=]\s*\S+/gi, label: 'SECRET' },
  { pattern: /token\s*[:=]\s*[A-Za-z0-9_\-\.]{20,}/gi, label: 'TOKEN' },
];

function scrubPII(text) {
  if (typeof text !== 'string') return text;
  let scrubbed = text;
  for (const { pattern, label } of piiPatterns) {
    scrubbed = scrubbed.replace(pattern, `[REDACTED_${label}]`);
  }
  return scrubbed;
}

function scrubObject(obj) {
  if (typeof obj === 'string') return scrubPII(obj);
  if (typeof obj === 'object' && obj !== null) {
    const result = {};
    for (const key of Object.keys(obj)) {
      result[key] = scrubObject(obj[key]);
    }
    return result;
  }
  return obj;
}

function piiScrubberMiddleware(req, res, next) {
  if (req.body) {
    req.body = scrubObject(req.body);
  }
  next();
}

module.exports = { piiScrubberMiddleware, scrubPII };

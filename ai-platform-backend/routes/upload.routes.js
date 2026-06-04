const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const { parse } = require('csv-parse/sync');
const { GoogleGenAI } = require('@google/genai');
const { getDb } = require('../config/database');

// Store uploads temporarily in memory
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'text/csv', 'text/plain',
                     'application/vnd.ms-excel',
                     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (allowed.includes(file.mimetype) || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, CSV, and TXT files are allowed'));
    }
  }
});

const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// POST /api/upload/extract-rules
// Accepts a document file + assistant_id, extracts rules using Gemini
router.post('/extract-rules', upload.single('document'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded' });
  }

  const { assistant_id } = req.body;
  let extractedText = '';

  try {
    // Step 1: Extract raw text from file
    if (req.file.mimetype === 'application/pdf') {
      const pdfData = await pdfParse(req.file.buffer);
      extractedText = pdfData.text;
    } else {
      // CSV or TXT — read buffer directly
      extractedText = req.file.buffer.toString('utf-8');
    }

    if (!extractedText || extractedText.trim().length < 10) {
      return res.status(400).json({ 
        success: false, 
        message: 'Could not extract text from document. File may be empty or image-based.' 
      });
    }

    // Truncate to 15000 chars to stay within Gemini context safely
    const truncatedText = extractedText.substring(0, 15000);

    // Step 2: Ask Gemini to extract structured rules
    const extractionPrompt = `You are a business rules extraction specialist.
    
Read the following document text and extract EVERY distinct business rule, 
policy, or operational constraint you can identify.

For EACH rule, output a JSON object with these exact fields:
- skill_name: a short snake_case identifier (e.g. "hr_leave_policy")
- description: the full rule description in one clear sentence
- scope: one of "Global", "HR", "Accounting", "Sales", "Legal", "Operations"

Return ONLY a valid JSON array. No markdown, no explanation, no backticks.
Example output:
[{"skill_name":"leave_approval","description":"All leave requires manager approval 48 hours in advance.","scope":"HR"}]

Document text:
${truncatedText}`;

    const response = await genai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: extractionPrompt
    });

    const rawText = response.text.trim();
    
    // Clean response in case Gemini adds markdown fences
    const cleanJson = rawText
      .replace(/^```json\n?/, '')
      .replace(/^```\n?/, '')
      .replace(/\n?```$/, '')
      .trim();

    let extractedRules;
    try {
      extractedRules = JSON.parse(cleanJson);
    } catch (parseErr) {
      return res.status(500).json({
        success: false,
        message: 'Gemini returned invalid JSON. Try a cleaner document.',
        raw: rawText.substring(0, 500)
      });
    }

    if (!Array.isArray(extractedRules) || extractedRules.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No rules could be extracted from this document.'
      });
    }

    // Step 3: Return extracted rules WITHOUT saving yet
    // Frontend will show preview, user confirms which ones to save
    res.json({
      success: true,
      filename: req.file.originalname,
      rules_found: extractedRules.length,
      data: extractedRules.map((rule, index) => ({
        ...rule,
        assistant_id: assistant_id ? parseInt(assistant_id) : null,
        preview_id: `preview_${index}`,
        selected: true // all pre-selected by default in preview
      }))
    });

  } catch (err) {
    console.error('[Upload Extract Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/upload/save-rules
// Save confirmed rules from preview into the database
router.post('/save-rules', async (req, res) => {
  const { rules } = req.body; // array of confirmed rules

  if (!rules || !Array.isArray(rules) || rules.length === 0) {
    return res.status(400).json({ success: false, message: 'No rules provided' });
  }

  try {
    const db = await getDb();
    const saved = [];

    for (const rule of rules) {
      if (!rule.skill_name || !rule.description) continue;

      const count = await db.get('SELECT COUNT(*) as count FROM training_rules');
      const rule_id = '#' + (count.count + 1);

      await db.run(
        `INSERT INTO training_rules 
          (assistant_id, tenant_id, rule_id, skill_name, description, scope, status, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          rule.assistant_id || null,
          1,
          rule_id,
          rule.skill_name,
          rule.description,
          rule.scope || 'Global',
          'Confirmed',
          'uploaded_document'
        ]
      );

      const created = await db.get(
        'SELECT * FROM training_rules ORDER BY id DESC LIMIT 1'
      );
      saved.push(created);
    }

    try {
      await db.run(
        'INSERT INTO activity_log (assistant_id, tenant_id, action_type, action_detail) VALUES (?, ?, ?, ?)',
        [null, 1, 'document_uploaded', `Saved ${saved.length} rules from document.`]
      );
    } catch (logErr) {
      console.error('[Activity Log Error]', logErr);
    }

    res.json({
      success: true,
      saved_count: saved.length,
      data: saved
    });

  } catch (err) {
    console.error('[Save Rules Error]', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

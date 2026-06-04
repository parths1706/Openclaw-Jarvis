require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

async function test() {
  const apiKey = process.env.GEMINI_API_KEY;
  console.log("Raw API Key from env:", JSON.stringify(apiKey));

  const genai = new GoogleGenAI({ apiKey });

  try {
    const response = await genai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: 'Say "hi"',
    });
    console.log("Success! Response:", response.text);
  } catch (err) {
    console.error("API Call failed:", err.message);
  }
}

test().catch(console.error);

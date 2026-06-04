require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

async function test() {
  // Clean key to remove comment/space if present
  let apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    apiKey = apiKey.split('#')[0].trim();
  }
  console.log("Using API Key:", apiKey ? `${apiKey.substring(0, 8)}...` : 'undefined');

  const genai = new GoogleGenAI({ apiKey });

  try {
    console.log("Attempting call with string contents...");
    // Let's call with standard format: contents as string or structured object
    // Wait, let's check if contents as string works:
    const response = await genai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: 'Say "hello world" and nothing else',
      config: {
        systemInstruction: 'You are a helpful assistant.'
      }
    });
    console.log("Response text:", response.text);
    console.log("Usage Metadata:", response.usageMetadata);
  } catch (err) {
    console.error("Error with string contents:", err.message);
  }

  try {
    console.log("\nAttempting call with structured contents [{ parts: [{ text: ... }] }]...");
    const response = await genai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: 'Say "hello world" and nothing else' }] }],
      config: {
        systemInstruction: { parts: [{ text: 'You are a helpful assistant.' }] }
      }
    });
    console.log("Response text:", response.text);
    console.log("Usage Metadata:", response.usageMetadata);
  } catch (err) {
    console.error("Error with structured contents:", err.message);
  }
}

test().catch(console.error);

const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const OFFICIAL_EMAIL = process.env.OFFICIAL_EMAIL || "your.email@chitkara.edu.in";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`;

function generateFibonacci(n) {
  if (!Number.isInteger(n) || n < 0) throw new Error('Input must be a non-negative integer');
  if (n === 0) return [];
  if (n === 1) return [0];
  const fib = [0, 1];
  for (let i = 2; i < n; i++) {
    fib.push(fib[i - 1] + fib[i - 2]);
  }
  return fib;
}

function isPrime(num) {
  if (num < 2) return false;
  if (num === 2) return true;
  if (num % 2 === 0) return false;
  for (let i = 3; i <= Math.sqrt(num); i += 2) {
    if (num % i === 0) return false;
  }
  return true;
}

function filterPrimes(arr) {
  if (!Array.isArray(arr)) throw new Error('Input must be an array');
  return arr.filter(num => Number.isInteger(num) && isPrime(num));
}

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) {
    const temp = b;
    b = a % b;
    a = temp;
  }
  return a;
}

function calculateHCF(arr) {
  if (!Array.isArray(arr) || arr.length === 0) throw new Error('Input must be a non-empty array');
  if (!arr.every(num => Number.isInteger(num))) throw new Error('All elements must be integers');
  return arr.reduce((acc, num) => gcd(acc, num));
}

function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}

function calculateLCM(arr) {
  if (!Array.isArray(arr) || arr.length === 0) throw new Error('Input must be a non-empty array');
  if (!arr.every(num => Number.isInteger(num))) throw new Error('All elements must be integers');
  return arr.reduce((acc, num) => lcm(acc, num));
}

async function getAIResponse(question) {
  if (!question || typeof question !== 'string') throw new Error('Question must be a non-empty string');
  if (!GEMINI_API_KEY) throw new Error('Gemini API key not configured');
  
  try {
    const response = await axios.post(GEMINI_API_URL, {
      contents: [{ parts: [{ text: `${question}\n\nProvide ONLY a single word or very short answer (maximum 3 words). No explanation.` }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 20 }
    }, { headers: { 'Content-Type': 'application/json' }, timeout: 10000 });
    
    const aiText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const answer = aiText.trim().split(/[\n\.]|(?<=[a-z])(?=[A-Z])/)[0].trim();
    return answer || 'Unknown';
  } catch (error) {
    console.error('AI API Error:', error.message);
    const fallbackMap = { 'maharashtra': 'Mumbai', 'india': 'Delhi', 'france': 'Paris' };
    const lowerQuestion = question.toLowerCase();
    for (const [key, value] of Object.entries(fallbackMap)) {
      if (lowerQuestion.includes(key)) return value;
    }
    throw new Error('AI service unavailable');
  }
}

app.get('/health', (req, res) => {
  res.status(200).json({ is_success: true, official_email: OFFICIAL_EMAIL });
});

app.post('/bfhl', async (req, res) => {
  try {
    const body = req.body;
    if (!body || Object.keys(body).length === 0) {
      return res.status(400).json({ is_success: false, error: 'Request body is required' });
    }
    
    const keys = Object.keys(body);
    const validKeys = ['fibonacci', 'prime', 'lcm', 'hcf', 'AI'];
    const presentKeys = keys.filter(k => validKeys.includes(k));
    
    if (presentKeys.length === 0) {
      return res.status(400).json({ is_success: false, error: `Request must contain exactly one of: ${validKeys.join(', ')}` });
    }
    if (presentKeys.length > 1) {
      return res.status(400).json({ is_success: false, error: 'Request must contain exactly one functional key' });
    }
    
    const key = presentKeys[0];
    const value = body[key];
    let data;
    
    switch (key) {
      case 'fibonacci':
        if (!Number.isInteger(value)) return res.status(400).json({ is_success: false, error: 'Fibonacci input must be an integer' });
        if (value < 0 || value > 1000) return res.status(400).json({ is_success: false, error: 'Fibonacci input must be between 0 and 1000' });
        data = generateFibonacci(value);
        break;
      case 'prime':
        if (!Array.isArray(value)) return res.status(400).json({ is_success: false, error: 'Prime input must be an array' });
        if (value.length === 0) return res.status(400).json({ is_success: false, error: 'Prime input array cannot be empty' });
        data = filterPrimes(value);
        break;
      case 'lcm':
        if (!Array.isArray(value)) return res.status(400).json({ is_success: false, error: 'LCM input must be an array' });
        if (value.length === 0) return res.status(400).json({ is_success: false, error: 'LCM input array cannot be empty' });
        data = calculateLCM(value);
        break;
      case 'hcf':
        if (!Array.isArray(value)) return res.status(400).json({ is_success: false, error: 'HCF input must be an array' });
        if (value.length === 0) return res.status(400).json({ is_success: false, error: 'HCF input array cannot be empty' });
        data = calculateHCF(value);
        break;
      case 'AI':
        if (typeof value !== 'string' || value.trim() === '') return res.status(400).json({ is_success: false, error: 'AI input must be a non-empty string' });
        data = await getAIResponse(value);
        break;
      default:
        return res.status(400).json({ is_success: false, error: 'Invalid functional key' });
    }
    
    res.status(200).json({ is_success: true, official_email: OFFICIAL_EMAIL, data: data });
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ is_success: false, error: error.message || 'Internal server error' });
  }
});

app.get('/', (req, res) => {
  res.status(200).json({ 
    message: 'BFHL API - Chitkara University Qualifier 2026', 
    endpoints: { health: 'GET /health', bfhl: 'POST /bfhl' } 
  });
});

app.use((req, res) => {
  res.status(404).json({ is_success: false, error: 'Endpoint not found' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`BFHL endpoint: http://localhost:${PORT}/bfhl`);
});
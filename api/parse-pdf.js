/* Vercel serverless function: POST { text } -> { chapters: [...] }
   Forwards syllabus text to Gemini and returns structured chapters. */

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

const PROMPT = (metadata, frontMatter) => `You are a document-structure analyst.
Your task is to identify only the true chapter-level or major section headings of a PDF document.

We have provided TWO sources of information extracted from the PDF:
1. FRONT_MATTER_TEXT: The raw text extracted from the first few pages of the document.
2. DOCUMENT_METADATA: Structural metadata (large text candidates) found throughout the entire document.

INSTRUCTIONS:
- First, check the FRONT_MATTER_TEXT. If you see an explicit "Table of Contents", "Agenda", "Syllabus", or structured course outline, you MUST rely heavily on that to perfectly extract the chapters.
- If there is no explicit TOC found in the front matter, fallback to analyzing the DOCUMENT_METADATA to infer the chapters based on large, repeatedly occurring or sequential section headings.
- Consolidate the result into major overarching logical chapters.

Schema:
{
  "chapters": [
    {
      "number": "string",
      "name": "string",
      "estimatedHours": number,
      "priority": "high" | "medium" | "low",
      "subChapters": [
        {
          "name": "string"
        }
      ]
    }
  ]
}

FRONT_MATTER_TEXT:
"""
${(frontMatter || "").slice(0, 4000)}
"""

DOCUMENT_METADATA:
"""
${(typeof metadata === 'string' ? metadata : JSON.stringify(metadata)).slice(0, 80000)}
"""`;

function tryParseJSON(s) {
  if (!s) return null;
  try { return JSON.parse(s); } catch {}
  const m = s.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch {} }
  return null;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not configured on server' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  
  // Accept either metadata or fallback text
  const payload = body?.metadata || body?.text;
  const frontMatter = body?.frontMatter || '';
  if (!payload) {
    return res.status(400).json({ error: 'Missing "metadata" or "text" in request body' });
  }

  try {
    const upstream = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT(payload, frontMatter) }] }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return res.status(502).json({ error: 'Gemini upstream error', detail: errText.slice(0, 500) });
    }
    const data = await upstream.json();
    const out = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = tryParseJSON(out);
    if (!parsed?.chapters) {
      return res.status(502).json({ error: 'Could not parse Gemini response', raw: out.slice(0, 500) });
    }
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

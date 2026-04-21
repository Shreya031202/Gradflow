/* Gemini API wrapper.
   Tries the backend endpoint first; falls back to a direct call if the user
   has supplied their own API key in settings. */
const GeminiAPI = (() => {
  const BACKEND_URL = '/api/parse-pdf';
  const DIRECT_URL =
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
      ...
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

  async function extractChaptersViaBackend(metadata, frontMatter) {
    const res = await fetch(BACKEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ metadata, frontMatter }),
    });
    if (!res.ok) throw new Error(`Backend error ${res.status}`);
    return res.json();
  }

  async function extractChaptersDirect(metadata, frontMatter, apiKey) {
    const url = `${DIRECT_URL}?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT(metadata, frontMatter) }] }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Gemini error ${res.status}: ${err.slice(0, 200)}`);
    }
    const data = await res.json();
    const textOut = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = tryParseJSON(textOut);
    if (!parsed?.chapters) throw new Error('Could not parse Gemini response.');
    return parsed;
  }

  async function extractChapters(metadata, frontMatter) {
    const apiKey = DataManager.getSettings().apiKey;
    // Prefer backend (works when deployed). Fall back to direct call with user key.
    try {
      return await extractChaptersViaBackend(metadata, frontMatter);
    } catch (backendErr) {
      if (!apiKey) {
        throw new Error(
          'Backend unavailable and no API key set. Add a Gemini API key in settings, or deploy the backend.'
        );
      }
      return await extractChaptersDirect(metadata, frontMatter, apiKey);
    }
  }

  async function askCompanion(subjectContext, history, message, imageData) {
    const apiKey = DataManager.getSettings().apiKey;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectContext, history, message, imageData }),
      });
      if (!res.ok) throw new Error(`Backend error ${res.status}`);
      const data = await res.json();
      return data.reply;
    } catch (backendErr) {
      if (!apiKey) {
        throw new Error('Backend unavailable and no API key set. Add one in settings.');
      }
      // Direct fallback
      const url = `${DIRECT_URL}?key=${encodeURIComponent(apiKey)}`;
      
      const sysText = `You are a highly intelligent, encouraging study companion for a Master's student.\\nThe student is currently studying: ${subjectContext?.name || 'a subject'} (${subjectContext?.code || ''}).`;
      
      const contents = history.map(msg => {
        const parts = [{ text: msg.text }];
        if (msg.image) parts.push({ inlineData: { mimeType: 'image/jpeg', data: msg.image } });
        return { role: msg.role === 'user' ? 'user' : 'model', parts };
      });
      const currentParts = [{ text: message }];
      if (imageData) currentParts.push({ inlineData: { mimeType: 'image/jpeg', data: imageData } });
      contents.push({ role: 'user', parts: currentParts });

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysText }] },
          contents,
          generationConfig: { temperature: 0.7 },
        }),
      });
      if (!res.ok) throw new Error(`Gemini error ${res.status}`);
      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }
  }

  return { extractChapters, askCompanion };
})();

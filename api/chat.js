/* Vercel serverless function: POST { subjectContext, history, message }
   Forwards chat conversation to Gemini 2.5 Flash and returns companion reply. */

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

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

  const { subjectContext, history = [], message } = body;
  if (!message) return res.status(400).json({ error: 'Missing "message" in request' });

  // Format context for system instruction
  const sysText = `You are a highly intelligent, encouraging study companion for a Master's student.
The student is currently studying: ${subjectContext?.name || 'a subject'} (${subjectContext?.code || ''}).
They are trying to master the following chapters:
${(subjectContext?.chapters || []).map((c, i) => `${i+1}. ${c.name}`).join('\n')}

Adopt a helpful, concise, and academic tone (but remain approachable). Use formatting (bolding, lists) when explaining concepts.`;

  // Format history to Gemini API specification
  const contents = history.map(msg => {
    const parts = [{ text: msg.text }];
    if (msg.image) parts.push({ inlineData: { mimeType: 'image/jpeg', data: msg.image } });
    return { role: msg.role === 'user' ? 'user' : 'model', parts };
  });
  
  // Append current message
  const currentParts = [{ text: message }];
  if (body.imageData) {
    currentParts.push({ inlineData: { mimeType: 'image/jpeg', data: body.imageData } });
  }
  contents.push({ role: 'user', parts: currentParts });

  try {
    const upstream = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sysText }] },
        contents,
        generationConfig: { temperature: 0.7 }
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return res.status(502).json({ error: 'Gemini API error', detail: errText.slice(0, 500) });
    }
    
    const data = await upstream.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!reply) return res.status(502).json({ error: 'Empty response from Gemini' });
    
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// Vercel Serverless Function: /api/translate
// Full-document, CORS-free neural translation proxy for Sanatan Setu Library (all 27 languages).

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const text = String(body.text || '').trim();
    const tl = String(body.tl || '').trim();

    if (!text || !tl) {
      return res.status(400).json({ error: 'Missing text or target language code (tl)' });
    }

    // Split text into paragraph-preserving chunks <= 1600 chars so full scriptures never truncate
    const MAX_CHUNK = 1600;
    const paragraphs = text.split(/\n\n+/);
    const chunks = [];
    let current = '';

    for (const para of paragraphs) {
      if (para.length > MAX_CHUNK) {
        if (current) {
          chunks.push(current);
          current = '';
        }
        // Split very long paragraph by single newlines or sentences
        const subLines = para.split(/\n/);
        let subBuf = '';
        for (const sl of subLines) {
          if (subBuf && subBuf.length + sl.length + 1 > MAX_CHUNK) {
            chunks.push(subBuf);
            subBuf = sl.slice(0, MAX_CHUNK);
          } else {
            subBuf = subBuf ? `${subBuf}\n${sl}` : sl;
          }
        }
        if (subBuf) chunks.push(subBuf);
      } else if (current && current.length + para.length + 2 > MAX_CHUNK) {
        chunks.push(current);
        current = para;
      } else {
        current = current ? `${current}\n\n${para}` : para;
      }
    }
    if (current) chunks.push(current);

    async function translateChunk(chunkText) {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(chunkText)}`;
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; SanatanSetuLibrary/1.0)'
        }
      });
      if (!r.ok) {
        throw new Error(`Upstream translate failed (${r.status})`);
      }
      const data = await r.json();
      if (!Array.isArray(data?.[0])) return chunkText;
      return data[0].map((seg) => seg?.[0] || '').join('');
    }

    // Translate up to 5 chunks concurrently for speed
    const results = new Array(chunks.length);
    const CONCURRENCY = 5;
    for (let i = 0; i < chunks.length; i += CONCURRENCY) {
      const slice = chunks.slice(i, i + CONCURRENCY);
      const translatedSlice = await Promise.all(slice.map((c) => translateChunk(c)));
      for (let j = 0; j < translatedSlice.length; j++) {
        results[i + j] = translatedSlice[j];
      }
    }

    const translatedText = results.join('\n\n').trim();
    return res.status(200).json({ ok: true, translatedText, chunks: chunks.length });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Translation error' });
  }
}

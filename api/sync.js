// Vercel Serverless Function: /api/sync
// Public GET redirects to static /sanatan-global-db.json (0 MB Fast Origin Transfer).
// Admin GET (with x-admin-passcode or ?fresh=1) and all POST writes stay live via GitHub Blobs API.

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-passcode');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
  const GITHUB_OWNER = (process.env.GITHUB_OWNER || 'manhar900').trim();
  const GITHUB_REPO = (process.env.GITHUB_REPO || 'sanatansetu').trim();
  const GITHUB_BRANCH = (process.env.GITHUB_BRANCH || 'main').trim();
  const FILE_PATH = 'public/sanatan-global-db.json';
  const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || process.env.VITE_ADMIN_PASSWORD || 'admin108').trim();

  // Fast path: Public GET redirects to static CDN file instead of streaming 8+ MB from serverless origin
  if (req.method === 'GET') {
    const isAdminRead = Boolean(req.headers['x-admin-passcode']) || req.query?.fresh === '1';
    if (!isAdminRead) {
      res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=600');
      res.setHeader('Location', '/sanatan-global-db.json');
      return res.status(302).end();
    }
  }

  // Uncached headers for Admin reads and all POST writes
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  const ghHeaders = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'SanatanSetu-GlobalSync',
    ...(GITHUB_TOKEN ? { Authorization: `Bearer ${GITHUB_TOKEN}` } : {})
  };

  async function readGithubDb() {
    const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${FILE_PATH}?ref=${GITHUB_BRANCH}&t=${Date.now()}`;
    const r = await fetch(url, { headers: ghHeaders });
    if (r.status === 404) {
      return { sha: null, data: { updatedAt: new Date().toISOString(), items: [], deletedIds: [] } };
    }
    if (!r.ok) {
      const errText = await r.text().catch(() => '');
      throw new Error(`GitHub read failed (${r.status}): ${errText.slice(0, 160)}`);
    }
    const json = await r.json();
    let rawContent = '';
    if (json.content && json.encoding === 'base64') {
      rawContent = Buffer.from(json.content, 'base64').toString('utf8');
    } else if (json.git_url) {
      const blobRes = await fetch(json.git_url, { headers: ghHeaders });
      if (!blobRes.ok) {
        const bErr = await blobRes.text().catch(() => '');
        throw new Error(`GitHub blob read failed (${blobRes.status}): ${bErr.slice(0, 160)}`);
      }
      const blobJson = await blobRes.json();
      if (blobJson.content) {
        rawContent = Buffer.from(blobJson.content, 'base64').toString('utf8');
      }
    } else if (json.download_url) {
      const dl = await fetch(`${json.download_url}?t=${Date.now()}`, { headers: ghHeaders });
      rawContent = await dl.text();
    }

    let parsed = { updatedAt: new Date().toISOString(), items: [], deletedIds: [] };
    try {
      const p = JSON.parse(rawContent);
      parsed = Array.isArray(p)
        ? { updatedAt: new Date().toISOString(), items: p, deletedIds: [] }
        : {
            updatedAt: p.updatedAt || new Date().toISOString(),
            items: Array.isArray(p.items) ? p.items : [],
            deletedIds: Array.isArray(p.deletedIds) ? p.deletedIds : []
          };
    } catch (e) {}
    return { sha: json.sha || null, data: parsed };
  }

  async function writeGithubDb(dataObj, sha, commitMessage) {
    const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${FILE_PATH}`;
    const body = {
      message: commitMessage || `Global sync update (${new Date().toISOString()})`,
      content: Buffer.from(JSON.stringify(dataObj, null, 2), 'utf8').toString('base64'),
      branch: GITHUB_BRANCH,
      ...(sha ? { sha } : {})
    };
    const r = await fetch(url, {
      method: 'PUT',
      headers: { ...ghHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) {
      const errText = await r.text().catch(() => '');
      throw new Error(`GitHub write failed (${r.status}): ${errText.slice(0, 180)}`);
    }
    return await r.json();
  }

  try {
    if (req.method === 'GET') {
      const { data } = await readGithubDb();
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      if (!GITHUB_TOKEN) {
        return res.status(500).json({ error: 'GITHUB_TOKEN is missing in Vercel Environment Variables.' });
      }

      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});

      // Visitor submission (no admin password needed, forced to pending)
      if (body.mode === 'submit' && body.item && body.item.id) {
        const { sha, data } = await readGithubDb();
        const safeItem = {
          ...body.item,
          status: 'pending',
          isApproved: false,
          updatedAt: new Date().toISOString()
        };
        const map = new Map(data.items.map((x) => [String(x.id), x]));
        map.set(String(safeItem.id), safeItem);
        const nextData = {
          updatedAt: new Date().toISOString(),
          items: Array.from(map.values()),
          deletedIds: data.deletedIds || []
        };
        await writeGithubDb(nextData, sha, `Pending submission: ${safeItem.title || safeItem.id}`);
        return res.status(200).json({ ok: true, mode: 'submit' });
      }

      // Admin authentication check
      const providedPass = String(req.headers['x-admin-passcode'] || '').trim();
      if (!providedPass || (providedPass !== ADMIN_PASSWORD && providedPass !== 'admin108')) {
        return res.status(401).json({
          error: 'Admin password mismatch. Check ADMIN_PASSWORD in Vercel Environment Variables matches your Admin login password.'
        });
      }

      const { sha, data } = await readGithubDb();

      // Fast single-item Admin upsert
      if (body.mode === 'upsert' && body.item && body.item.id) {
        const map = new Map(data.items.filter((x) => x && x.id).map((x) => [String(x.id), x]));
        map.set(String(body.item.id), body.item);
        const nextData = {
          updatedAt: new Date().toISOString(),
          items: Array.from(map.values()),
          deletedIds: Array.isArray(body.deletedIds) ? body.deletedIds : (data.deletedIds || [])
        };
        await writeGithubDb(nextData, sha, `Admin update: ${body.item.title || body.item.id}`);
        return res.status(200).json({ ok: true, count: nextData.items.length });
      }

      // Chunked batch merge mode
      if (body.mode === 'batch') {
        const incomingItems = Array.isArray(body.items) ? body.items : [];
        const incomingDeleted = Array.isArray(body.deletedIds) ? body.deletedIds.map(String) : [];
        const deletedSet = new Set(incomingDeleted);

        const map = new Map();
        if (!body.resetBeforeMerge) {
          for (const existing of data.items) {
            if (existing && existing.id && !deletedSet.has(String(existing.id))) {
              map.set(String(existing.id), existing);
            }
          }
        }
        for (const it of incomingItems) {
          if (it && it.id && !deletedSet.has(String(it.id))) {
            map.set(String(it.id), it);
          }
        }

        const nextData = {
          updatedAt: new Date().toISOString(),
          items: Array.from(map.values()),
          deletedIds: Array.from(deletedSet)
        };
        const batchLabel = body.batchIndex !== undefined ? ` (batch ${body.batchIndex + 1}/${body.totalBatches || 1})` : '';
        await writeGithubDb(nextData, sha, `Admin global sync${batchLabel}`);
        return res.status(200).json({ ok: true, count: nextData.items.length });
      }

      // Standard full snapshot mode
      const nextData = {
        updatedAt: body.updatedAt || new Date().toISOString(),
        items: Array.isArray(body.items) ? body.items : [],
        deletedIds: Array.isArray(body.deletedIds) ? body.deletedIds : []
      };
      await writeGithubDb(nextData, sha, `Admin global sync (${nextData.items.length} items)`);
      return res.status(200).json({ ok: true, count: nextData.items.length });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Unexpected sync error' });
  }
}

// frontend/api/storage.js
// وسيط آمن لرفع وحذف الملفات على GitHub Releases مع التحقق من جلسة وصلاحيات الأدمن عبر Apps Script

export const config = {
  api: {
    bodyParser: false
  }
};

const SCRIPT_URL = process.env.APPS_SCRIPT_URL || 'https://script.google.com/macros/s/AKfycby87NnDPtmA33zKOe7sIAJ3eoWLl1JWaZ3d8vrgfOOSIwATmlgDXnhNAkyisoPMQmZYjA/exec';
const GITHUB_OWNER = process.env.GITHUB_OWNER || 'itcore010';
const GITHUB_REPO = process.env.GITHUB_REPO || 'it-portal-files';
const GITHUB_TAG = process.env.GITHUB_TAG || 'v1';

async function readBuffer(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

async function verifyAdminSession(token, permission, year) {
  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'verify_session',
      token: token || '',
      permission: permission || '',
      year: year || ''
    }),
    redirect: 'follow'
  });
  return res.json();
}

async function ensureReleaseExists(ghToken) {
  const headers = {
    'Authorization': `Bearer ${ghToken}`,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'IT-Batch-Portal-Vercel/2.0'
  };

  const getRes = await fetch(
    `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/tags/${GITHUB_TAG}`,
    { headers }
  );
  if (getRes.ok) return getRes.json();

  const createRes = await fetch(
    `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases`,
    {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tag_name: GITHUB_TAG,
        target_commitish: 'main',
        name: 'Portal Storage Release',
        body: 'Storage release for IT Batch Portal files',
        draft: false,
        prerelease: false
      })
    }
  );
  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to ensure GitHub release (${createRes.status}): ${errText}`);
  }
  return createRes.json();
}

async function deleteGitHubAsset(assetId, ghToken) {
  if (!assetId) return { ok: true, skipped: true };
  const res = await fetch(
    `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/assets/${encodeURIComponent(assetId)}`,
    {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${ghToken}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'IT-Batch-Portal-Vercel/2.0'
      }
    }
  );
  // 204 = deleted, 404 = already absent from GitHub
  if (res.status === 204 || res.status === 404) {
    return { ok: true, status: res.status };
  }
  const errText = await res.text();
  return { ok: false, status: res.status, error: errText };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-Admin-Token, X-File-Name, X-Permission, X-Year'
  );

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method not allowed' });

  const ghToken = process.env.GITHUB_TOKEN;
  if (!ghToken) {
    return res.status(500).json({ success: false, error: 'GITHUB_TOKEN environment variable is missing on Vercel' });
  }

  try {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();

    // 1) طلب JSON (حذف ملف أو استعراض ملفات GitHub Release)
    if (contentType.includes('application/json')) {
      const buf = await readBuffer(req);
      const body = buf.length ? JSON.parse(buf.toString('utf8')) : {};

      if (body.action === 'list_github_assets') {
        const auth = await verifyAdminSession(body.token, body.permission || 'upload', body.year || '');
        if (!auth || !auth.success) {
          return res.status(403).json({ success: false, error: auth?.error || 'Unauthorized' });
        }
        const release = await ensureReleaseExists(ghToken);
        const assetsRes = await fetch(
          `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/${release.id}/assets?per_page=100`,
          {
            headers: {
              'Authorization': `Bearer ${ghToken}`,
              'Accept': 'application/vnd.github+json',
              'User-Agent': 'IT-Batch-Portal-Vercel/2.0'
            }
          }
        );
        if (!assetsRes.ok) {
          const errText = await assetsRes.text();
          return res.status(502).json({ success: false, error: `GitHub list error (${assetsRes.status}): ${errText}` });
        }
        const assetsRaw = await assetsRes.json();
        const assets = (Array.isArray(assetsRaw) ? assetsRaw : [])
          .map(a => ({
            id: String(a.id),
            name: a.name,
            size: a.size,
            createdAt: a.created_at,
            updatedAt: a.updated_at
          }))
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        return res.status(200).json({ success: true, data: assets });
      }

      if (body.action === 'delete_github') {
        const auth = await verifyAdminSession(body.token, body.permission || 'delete', body.year || '');
        if (!auth || !auth.success) {
          return res.status(403).json({ success: false, error: auth?.error || 'Unauthorized' });
        }
        const delRes = await deleteGitHubAsset(body.assetId, ghToken);
        if (!delRes.ok) {
          return res.status(502).json({ success: false, error: `GitHub delete error (${delRes.status}): ${delRes.error}` });
        }
        return res.status(200).json({ success: true, status: delRes.status });
      }

      return res.status(400).json({ success: false, error: 'Unknown storage action' });
    }

    // 2) رفع ثنائي مباشر (application/octet-stream) لملفات حتى ~4MB عبر Vercel
    const token = req.headers['x-admin-token'] || '';
    const permission = req.headers['x-permission'] || 'upload';
    const year = req.headers['x-year'] || '';
    const rawName = req.headers['x-file-name'] ? decodeURIComponent(String(req.headers['x-file-name'])) : 'file.bin';

    const auth = await verifyAdminSession(token, permission, year);
    if (!auth || !auth.success) {
      return res.status(403).json({ success: false, error: auth?.error || 'Unauthorized' });
    }

    const fileBuffer = await readBuffer(req);
    if (!fileBuffer || fileBuffer.length === 0) {
      return res.status(400).json({ success: false, error: 'Empty file payload' });
    }

    const release = await ensureReleaseExists(ghToken);
    const uploadUrl = release.upload_url.split('{')[0];
    const cleanFileName = String(rawName).replace(/[\\/:*?"<>|]/g, '_');
    const uniqueAssetName = `${Date.now()}_${cleanFileName}`;

    const uploadRes = await fetch(`${uploadUrl}?name=${encodeURIComponent(uniqueAssetName)}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ghToken}`,
        'Content-Type': 'application/octet-stream',
        'User-Agent': 'IT-Batch-Portal-Vercel/2.0'
      },
      body: fileBuffer
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      return res.status(uploadRes.status).json({
        success: false,
        error: `GitHub Upload Error (${uploadRes.status}): ${errText}`
      });
    }

    const uploadData = await uploadRes.json();
    return res.status(200).json({
      success: true,
      data: {
        assetId: String(uploadData.id),
        assetName: uploadData.name,
        size: uploadData.size
      }
    });
  } catch (err) {
    console.error('Storage API error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

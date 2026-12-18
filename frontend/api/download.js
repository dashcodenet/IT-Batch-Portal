const NEWS_BOT_TOKEN = process.env.NEWS_BOT_TOKEN || '8844991808:AAGUxYZ5hY6UDh-Iubq_QkIumTFdl6djbOg';
const UPLOAD_BOT_TOKEN = process.env.UPLOAD_BOT_TOKEN || '9156609980:AAEPb_sOkRnEptzxBDa_VASCtXwEhc0YPzo';
const GH_TOKEN = process.env.GITHUB_TOKEN;

const GITHUB_OWNER = process.env.GITHUB_OWNER || 'itcore010';
const GITHUB_REPO = process.env.GITHUB_REPO || 'it-portal-files';
const VERCEL_SAFE_BUFFER_LIMIT = 3.8 * 1024 * 1024; // ~3.8 MB لتفادي حد Vercel (4.5 MB)

const STREAM_DIRECT_EXTS = new Set([
  'mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi', 'ogv', '3gp', 'flv',
  'mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac',
  'zip', 'rar', '7z', 'tar', 'gz', 'apk', 'exe', 'iso'
]);

function getExt(fileName) {
  const parts = String(fileName || '').split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

function getContentType(fileName) {
  const ext = getExt(fileName);
  const map = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
    webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', bmp: 'image/bmp',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    odt: 'application/vnd.oasis.opendocument.text',
    odp: 'application/vnd.oasis.opendocument.presentation',
    ods: 'application/vnd.oasis.opendocument.spreadsheet',
    csv: 'text/csv; charset=utf-8',
    zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
    tar: 'application/x-tar', gz: 'application/gzip',
    apk: 'application/vnd.android.package-archive',
    mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/mp4',
    mkv: 'video/x-matroska', avi: 'video/x-msvideo', ogv: 'video/ogg', '3gp': 'video/3gpp',
    mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac',
    txt: 'text/plain; charset=utf-8', md: 'text/markdown; charset=utf-8',
    json: 'application/json; charset=utf-8', xml: 'application/xml; charset=utf-8',
    html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8',
    js: 'text/javascript; charset=utf-8', ts: 'text/plain; charset=utf-8',
    py: 'text/plain; charset=utf-8', c: 'text/plain; charset=utf-8',
    cpp: 'text/plain; charset=utf-8', h: 'text/plain; charset=utf-8',
    hpp: 'text/plain; charset=utf-8', java: 'text/plain; charset=utf-8',
    kt: 'text/plain; charset=utf-8', cs: 'text/plain; charset=utf-8',
    php: 'text/plain; charset=utf-8', sql: 'text/plain; charset=utf-8',
    sh: 'text/plain; charset=utf-8', yaml: 'text/plain; charset=utf-8',
    yml: 'text/plain; charset=utf-8', log: 'text/plain; charset=utf-8'
  };
  return map[ext] || 'application/octet-stream';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { file_id, type, asset_id, name = 'download', mode = 'preview', bot = 'upload' } = req.query;

  try {
    if (type === 'github') {
      if (!asset_id) return res.status(400).send('Missing asset_id');
      if (!GH_TOKEN) return res.status(500).send('GITHUB_TOKEN environment variable is missing');

      const githubApiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/assets/${asset_id}`;
      const ghHeaders = {
        'Authorization': `Bearer ${GH_TOKEN}`,
        'Accept': 'application/octet-stream',
        'User-Agent': 'Vercel-Proxy/2.0'
      };
      if (req.headers.range) {
        ghHeaders['Range'] = req.headers.range;
      }

      const ghRes = await fetch(githubApiUrl, {
        headers: ghHeaders,
        redirect: 'manual'
      });

      const ext = getExt(name);

      if (ghRes.status === 302) {
        const location = ghRes.headers.get('location');
        if (!location) return res.status(502).send('Redirect location missing from GitHub');

        // للملفات الكبيرة، أو التحميل المباشر، أو وسائط الفيديو والصوت وطلبات Range:
        // نحوّل مباشرةً إلى رابط CDN المؤقت الموقّع من GitHub لتخطي حد 4.5MB ودعم التشغيل المتدفق حتى 2GB
        if (mode === 'download' || req.headers.range || STREAM_DIRECT_EXTS.has(ext)) {
          res.setHeader('Cache-Control', 'no-store');
          return res.redirect(302, location);
        }

        // للمعاينة (PDF / صور / ملفات نصية وبرمجية): نتحقق من الحجم أولاً
        const cdnRes = await fetch(location, { headers: { 'User-Agent': 'Vercel-Proxy/2.0' } });
        if (!cdnRes.ok && cdnRes.status !== 206) {
          return res.status(cdnRes.status).send(`GitHub Download Error: ${cdnRes.statusText}`);
        }

        const contentLen = Number(cdnRes.headers.get('content-length') || 0);
        if (contentLen > VERCEL_SAFE_BUFFER_LIMIT) {
          try { await cdnRes.body?.cancel(); } catch {}
          res.setHeader('Cache-Control', 'no-store');
          return res.redirect(302, location);
        }

        const buffer = await cdnRes.arrayBuffer();
        res.setHeader('Content-Type', getContentType(name));
        res.setHeader('Cache-Control', 'public, max-age=1800');
        const safeName = encodeURIComponent(name);
        res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${safeName}`);
        return res.status(200).send(Buffer.from(buffer));
      }

      if (!ghRes.ok && ghRes.status !== 206) {
        return res.status(ghRes.status).send(`GitHub API Error: ${ghRes.statusText}`);
      }

      const buffer = await ghRes.arrayBuffer();
      res.setHeader('Content-Type', getContentType(name));
      res.setHeader('Cache-Control', mode === 'download' ? 'no-store' : 'public, max-age=1800');
      const safeName = encodeURIComponent(name);
      res.setHeader(
        'Content-Disposition',
        mode === 'download' ? `attachment; filename*=UTF-8''${safeName}` : `inline; filename*=UTF-8''${safeName}`
      );
      return res.status(ghRes.status === 206 ? 206 : 200).send(Buffer.from(buffer));
    }

    if (!file_id) return res.status(400).send('Missing file_id or type parameter');

    const token = bot === 'news' ? NEWS_BOT_TOKEN : UPLOAD_BOT_TOKEN;
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(file_id)}`, { cache: 'no-store' });
    const tgData = await tgRes.json();

    if (!tgData.ok) return res.status(404).send('File not found on Telegram: ' + (tgData.description || ''));

    const tgFileUrl = `https://api.telegram.org/file/bot${token}/${tgData.result.file_path}`;
    const fileRes = await fetch(tgFileUrl, { cache: 'no-store' });
    if (!fileRes.ok) return res.status(fileRes.status).send('Failed to fetch file from Telegram');

    const contentLen = Number(fileRes.headers.get('content-length') || 0);
    if (contentLen > VERCEL_SAFE_BUFFER_LIMIT) {
      // في حال كان ملف تيليجرام القديم > 4MB، نحوّل للرابط مباشرةً لتفادي فشل Vercel
      try { await fileRes.body?.cancel(); } catch {}
      res.setHeader('Cache-Control', 'no-store');
      return res.redirect(302, tgFileUrl);
    }

    const buffer = await fileRes.arrayBuffer();
    res.setHeader('Content-Type', getContentType(name));
    res.setHeader('Cache-Control', mode === 'download' ? 'no-store' : 'public, max-age=1800');
    const safeName = encodeURIComponent(name);
    res.setHeader(
      'Content-Disposition',
      mode === 'download' ? `attachment; filename*=UTF-8''${safeName}` : `inline; filename*=UTF-8''${safeName}`
    );

    return res.send(Buffer.from(buffer));
  } catch (error) {
    console.error('Download API Error:', error);
    return res.status(500).send('Internal Server Error: ' + error.message);
  }
}

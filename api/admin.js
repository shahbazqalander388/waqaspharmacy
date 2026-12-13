import app from '../server/server.js';

export default function handler(req, res) {
  const rawUrl = req.url || '/';
  const urlObj = new URL(rawUrl, 'http://localhost');
  const adminPath = urlObj.searchParams.get('__adminPath');

  if (adminPath !== null) {
    urlObj.searchParams.delete('__adminPath');
    const cleanedPath = adminPath.startsWith('/') ? adminPath : `/${adminPath}`;
    const qs = urlObj.searchParams.toString();
    req.url = `/api/admin${cleanedPath}${qs ? `?${qs}` : ''}`;
  } else if (!rawUrl.startsWith('/api/admin')) {
    const normalized = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
    req.url = `/api/admin${normalized}`;
  }

  return app(req, res);
}

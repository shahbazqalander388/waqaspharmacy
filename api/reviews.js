import app from '../server/server.js';

export default function handler(req, res) {
  if (!req.url || !req.url.startsWith('/api/reviews')) {
    const queryIndex = (req.url || '').indexOf('?');
    const query = queryIndex >= 0 ? req.url.slice(queryIndex) : '';
    req.url = `/api/reviews${query}`;
  }
  return app(req, res);
}

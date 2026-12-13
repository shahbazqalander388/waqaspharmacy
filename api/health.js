import app from '../server/server.js';

export default function handler(req, res) {
  if (!req.url || !req.url.startsWith('/api/health')) {
    req.url = '/api/health';
  }
  return app(req, res);
}

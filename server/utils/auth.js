import crypto from 'node:crypto';

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function timingSafeStringEqual(a, b) {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

export function getAdminConfig() {
  const email = (process.env.ADMIN_EMAIL || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';
  const explicitSecret = (process.env.ADMIN_TOKEN_SECRET || '').trim();

  if (!email || !password) {
    return { configured: false, email: '', password: '', secret: '' };
  }

  const secret =
    explicitSecret ||
    crypto
      .createHash('sha256')
      .update(`${email.toLowerCase()}:${password}:waqas-pharmacy-admin-v1`)
      .digest('hex');

  return { configured: true, email, password, secret };
}

export function verifyAdminCredentials(emailInput, passwordInput) {
  const config = getAdminConfig();
  if (!config.configured) {
    return { ok: false, notConfigured: true };
  }

  if (typeof emailInput !== 'string' || typeof passwordInput !== 'string') {
    return { ok: false, notConfigured: false };
  }

  const emailMatches = timingSafeStringEqual(
    emailInput.trim().toLowerCase(),
    config.email.toLowerCase()
  );
  const passwordMatches = timingSafeStringEqual(passwordInput, config.password);

  if (!emailMatches || !passwordMatches) {
    return { ok: false, notConfigured: false };
  }

  return { ok: true, email: config.email };
}

export function createAdminToken(email) {
  const config = getAdminConfig();
  const payload = {
    email,
    role: 'admin',
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', config.secret)
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

export function verifyAdminToken(token) {
  const config = getAdminConfig();
  if (!config.configured || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSignature = crypto
    .createHmac('sha256', config.secret)
    .update(encodedPayload)
    .digest('base64url');

  if (!timingSafeStringEqual(signature, expectedSignature)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (
      !decoded ||
      decoded.role !== 'admin' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function requireAdmin(req, res, next) {
  const config = getAdminConfig();
  if (!config.configured) {
    return res.status(503).json({
      message: 'Admin login is not configured on the server.',
    });
  }

  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  const token = match?.[1]?.trim();

  const session = verifyAdminToken(token);
  if (!session) {
    return res.status(401).json({
      message: 'Unauthorized. Please log in to the admin panel.',
    });
  }

  req.admin = session;
  return next();
}

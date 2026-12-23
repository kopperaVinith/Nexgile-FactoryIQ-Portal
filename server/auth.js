const crypto = require('node:crypto');
const { hasCapability, hasModule } = require('./permissions');

const SECRET = process.env.FACTORYIQ_SECRET || 'nexgile-factoryiq-dev-secret-key-2026';

function hashPassword(password) {
  const salt = 'factoryiq-static-salt';
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function verifyPassword(password, hash) {
  const derived = hashPassword(password);
  return crypto.timingSafeEqual(Buffer.from(derived, 'hex'), Buffer.from(hash, 'hex'));
}

function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url');
  if (sig !== expected) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (payload.exp && payload.exp < Date.now()) return null;
  return payload;
}

function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const user = verifyToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.user = user;
  next();
}

function requireCapability(capability) {
  return (req, res, next) => {
    if (!req.user || !hasCapability(req.user, capability)) {
      return res.status(403).json({
        error: `Access denied: Role "${req.user?.role || 'Unknown'}" does not have "${capability}" permission.`,
      });
    }
    next();
  };
}

function requireModule(moduleId) {
  return (req, res, next) => {
    if (!req.user || !hasModule(req.user, moduleId)) {
      return res.status(403).json({
        error: `Access denied: Module "${moduleId}" is not permitted for role "${req.user?.role || 'Unknown'}".`,
      });
    }
    next();
  };
}

function customerFilter(user, column = 'customer_account_id') {
  if (user.user_type === 'customer') {
    return { sql: `${column} = ?`, params: [user.customer_account_id] };
  }
  return { sql: '1=1', params: [] };
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  requireAuth,
  requireCapability,
  requireModule,
  customerFilter,
};

const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { HttpError } = require('../utils/errors');

const publicProfile = { user_id: true, username: true, name: true };
const ownProfile = {
  ...publicProfile,
  email: true,
  role: true,
  profile_picture_url: true,
  created_at: true,
};
function sessionUser(profile) {
  return { ...profile, id: profile.user_id };
}

function sessions(db, config) {
  const name = 'jwt';
  const options = { httpOnly: true, secure: config.production, sameSite: 'lax', path: '/' };
  // One Render web instance: a restart ends existing sessions. A multi-process
  // deployment needs shared session storage before enabling additional replicas.
  const audience = randomUUID();
  const revoked = new Map();
  function verify(req) {
    const token = req.cookies[name];
    if (!token) return null;
    try {
      const claims = jwt.verify(token, config.secret, {
        algorithms: ['HS256'],
        audience,
        issuer: 'momentum',
      });
      if (revoked.has(claims.jti)) return null;
      return claims;
    } catch {
      return null;
    }
  }
  return {
    issue(res, user) {
      const token = jwt.sign({}, config.secret, {
        subject: String(user.user_id),
        issuer: 'momentum',
        expiresIn: config.sessionSeconds,
        audience,
        jwtid: randomUUID(),
        algorithm: 'HS256',
      });
      res.cookie(name, token, { ...options, maxAge: config.sessionSeconds * 1000 });
    },
    clear(req, res) {
      const claims = verify(req);
      const now = Date.now() / 1000;
      for (const [id, exp] of revoked) if (exp <= now) revoked.delete(id);
      if (claims) revoked.set(claims.jti, claims.exp);
      res.clearCookie(name, options);
    },
    async authenticate(req, _res, next) {
      const claims = verify(req);
      if (!claims) throw new HttpError(401, 'Please sign in to continue.');
      const user = await db.users.findUnique({
        where: { user_id: Number(claims.sub) },
        select: ownProfile,
      });
      if (!user) throw new HttpError(401, 'This session has expired.');
      req.userId = user.user_id;
      req.user = sessionUser(user);
      next();
    },
  };
}
module.exports = { sessions, publicProfile, ownProfile, sessionUser };

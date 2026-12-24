const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const { HttpError } = require('../../utils/errors');
const { username, email, password, name, body } = require('../../middleware/validation');
const { ownProfile, sessionUser } = require('../../middleware/auth');

const cost = 12;
const dummy = bcrypt.hashSync('not-an-account', cost);

function authRoutes(db, session) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 12,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: 'Too many attempts. Please wait fifteen minutes.' },
  });

  router.post('/signup', limit, async (req, res) => {
    const input = body(req, {
      username: username.required(),
      email: email.required(),
      name: name.optional(),
      password: password.min(8),
    });
    const hash = await bcrypt.hash(input.password, cost);
    let user;
    try {
      user = await db.users.create({
        data: { ...input, name: input.name || input.username, password: hash },
        select: ownProfile,
      });
    } catch (error) {
      if (error.code === 'P2002')
        throw new HttpError(409, 'That email or username is unavailable.');
      throw error;
    }
    session.issue(res, user);
    res.status(201).json({ success: true, user: sessionUser(user) });
  });

  router.post('/login', limit, async (req, res) => {
    const input = body(req, { email: email.required(), password });
    const record = await db.users.findUnique({
      where: { email: input.email },
      select: { ...ownProfile, password: true },
    });
    const matches = await bcrypt.compare(input.password, record?.password || dummy);
    if (!record || !matches) throw new HttpError(401, 'Incorrect email or password.');
    delete record.password;
    session.issue(res, record);
    res.json({ success: true, user: sessionUser(record) });
  });
  router.get('/me', session.authenticate, (req, res) =>
    res.json({ success: true, user: req.user }),
  );
  router.post('/logout', (req, res) => {
    session.clear(req, res);
    res.json({ success: true });
  });
  return router;
}
module.exports = authRoutes;

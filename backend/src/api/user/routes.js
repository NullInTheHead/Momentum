const { Router } = require('express');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const sharp = require('sharp');
const { rateLimit } = require('express-rate-limit');
const {
  username,
  email,
  name,
  body,
  password,
  query,
  Joi,
  validate,
} = require('../../middleware/validation');
const { sessionUser, ownProfile } = require('../../middleware/auth');
const { HttpError } = require('../../utils/errors');
const { activity, summary, history, statistics, deleteAccount } = require('./services');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0 },
});
async function reauthenticate(db, id, input) {
  const row = await db.users.findUnique({ where: { user_id: id }, select: { password: true } });
  if (!row || !input || !(await bcrypt.compare(input, row.password)))
    throw new HttpError(403, 'Check your current password.');
}

async function picture(file) {
  if (!file) throw new HttpError(400, 'Select a PNG or JPEG image.');
  try {
    const image = sharp(file.buffer, { limitInputPixels: 16000000 });
    const meta = await image.metadata();
    if (!['png', 'jpeg'].includes(meta.format) || meta.format !== file.mimetype.split('/')[1])
      throw new Error();
    const data = await image
      .rotate()
      .resize(192, 192, { fit: 'cover' })
      .jpeg({ quality: 82 })
      .toBuffer();
    return 'data:image/jpeg;base64,' + data.toString('base64');
  } catch {
    throw new HttpError(400, 'Use a readable PNG or JPEG under 16 megapixels.');
  }
}

module.exports = function userRoutes(db, session) {
  const router = Router();
  const protect = rateLimit({
    windowMs: 900000,
    limit: 10,
    skipSuccessfulRequests: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many attempts. Wait fifteen minutes.' },
  });
  router.get('/profile', (req, res) => res.json({ success: true, profile: req.user }));
  router.put('/profile', protect, async (req, res) => {
    const data = validate(
      req.body,
      Joi.object({
        username,
        email,
        name,
        currentPassword: password.optional(),
        profile_picture_url: Joi.valid(null),
      })
        .min(1)
        .required(),
    );
    if (data.email && data.email !== req.user.email)
      await reauthenticate(db, req.userId, data.currentPassword);
    delete data.currentPassword;
    const profile = await db.users.update({
      where: { user_id: req.userId },
      data,
      select: ownProfile,
    });
    res.json({ success: true, user: sessionUser(profile) });
  });
  router.post('/profile/upload-picture', upload.single('profilePicture'), async (req, res) => {
    const profile_picture_url = await picture(req.file);
    try {
      await db.users.update({
        where: { user_id: req.userId },
        data: { profile_picture_url },
        select: { user_id: true },
      });
    } catch (err) {
      if (err.code === 'P2000') throw new HttpError(503, 'Photo storage needs a database upgrade.');
      throw err;
    }
    res.json({ success: true, profile_picture_url });
  });
  router.delete('/account', protect, async (req, res) => {
    const data = body(req, { currentPassword: password });
    await reauthenticate(db, req.userId, data.currentPassword);
    await deleteAccount(db, req.userId);
    session.clear(req, res);
    res.json({ success: true });
  });
  router.get('/summary', async (req, res) =>
    res.json({ success: true, ...summary(await activity(db, req)) }),
  );
  router.get(['/history', '/history/daily'], async (req, res) => {
    const { months } = query(req, { months: Joi.number().integer().min(1).max(12).default(12) });
    res.json({ success: true, ...history(await activity(db, req), months) });
  });
  router.get(
    ['/stats', '/stats/monthly', '/stats/habit-performance', '/performance'],
    async (req, res) => {
      res.json({ success: true, ...statistics(await activity(db, req)) });
    },
  );
  return router;
};

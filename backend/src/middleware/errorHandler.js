const { HttpError } = require('../utils/errors');

function errorHandler(err, _req, res, _next) {
  let status = 500;
  let message = 'Something went wrong. Please try again.';
  if (err instanceof HttpError) {
    status = err.status;
    message = err.message;
  } else if (err.name === 'MulterError' || err.type === 'entity.too.large') {
    status = 413;
    message = 'Upload one PNG or JPEG, up to 2 MB.';
  } else if (
    err.type === 'entity.parse.failed' ||
    err.type === 'encoding.unsupported' ||
    err.type === 'charset.unsupported'
  ) {
    status = 400;
    message = 'Expected a valid JSON request.';
  } else if (err.code === 'P2002' || err.code === 'P2034') {
    status = 409;
    message = 'This record already exists or has just changed.';
  } else if (err.code === 'P2025') {
    status = 404;
    message = 'Item not found.';
  } else if (err.name?.startsWith('Prisma') || /^P\d{4}$/.test(err.code)) {
    status = 503;
    message = 'The data service is unavailable. Your changes are not confirmed.';
  }
  if (status >= 500) console.error('Request failed', status, err.code || err.name);
  res.status(status).json({ success: false, error: message });
}
module.exports = { errorHandler };

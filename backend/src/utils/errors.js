class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function requireFound(value, message = 'Item not found.') {
  if (!value) throw new HttpError(404, message);
  return value;
}

module.exports = { HttpError, requireFound };

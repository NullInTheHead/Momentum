const Joi = require('joi');
const { HttpError } = require('../utils/errors');
const { civilDay } = require('../utils/calendar');

const id = Joi.number().integer().min(1).max(2147483647).required();
const username = Joi.string()
  .trim()
  .lowercase()
  .pattern(/^[a-z0-9_]{3,30}$/)
  .messages({ 'string.pattern.base': 'Use 3–30 letters, digits or underscores for a username.' });
const name = Joi.string().trim().max(100);
const email = Joi.string()
  .trim()
  .lowercase()
  .email({ tlds: { allow: false } })
  .max(191);
const password = Joi.string().max(72, 'utf8').required();
const pagination = {
  page: Joi.number().integer().min(1).max(100000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
};
function validate(input, schema) {
  const { error, value } = schema.validate(input === undefined ? {} : input);
  if (error) throw new HttpError(400, error.details[0].message);
  return value;
}
function body(req, fields) {
  return validate(req.body, Joi.object(fields).required());
}
function query(req, fields) {
  return validate(req.query, Joi.object(fields));
}
function validateParams(req) {
  return validate(
    req.params,
    Joi.object(Object.fromEntries(Object.keys(req.params).map((key) => [key, id]))),
  );
}

function localClock(req, _res, next) {
  const zone = req.get('X-Time-Zone') || 'UTC';
  if (zone.length > 80) throw new HttpError(400, 'Invalid time zone.');
  try {
    req.today = civilDay(new Date(), zone);
    req.zone = zone;
  } catch {
    throw new HttpError(400, 'Invalid time zone.');
  }
  next();
}
module.exports = {
  Joi,
  id,
  username,
  name,
  email,
  password,
  pagination,
  validate,
  body,
  query,
  validateParams,
  localClock,
};

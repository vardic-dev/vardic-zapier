'use strict';
// Shared request helpers. The key is only ever sent in the x-api-key header, never in a URL.
const BASE = process.env.VARDIC_API_BASE || 'https://api.vardic.dev';

const messageOf = (res) => {
  let body = null;
  try { body = res.data !== undefined ? res.data : res.json; } catch (e) { body = null; }
  const err = body && body.error;
  return {
    code: (err && err.code) || `http_${res.status}`,
    message: (err && err.message) || `Vardic answered with status ${res.status}.`,
    requestId: body && body.meta && body.meta.requestId,
  };
};

// Turn an error response into a Zapier error. Used as an afterResponse middleware.
const handleErrors = (response, z) => {
  if (response.status < 400) return response;
  const { code, message } = messageOf(response);
  if (response.status === 401) {
    throw new z.errors.ExpiredAuthError(
      'Vardic did not accept that API key. Reconnect Vardic with a valid key from vardic.dev/account.'
    );
  }
  if (response.status === 429) {
    const wait = parseInt(response.headers.get('retry-after') || '30', 10);
    throw new z.errors.ThrottledError(
      'Vardic rate limit reached. Zapier will try again shortly.',
      Number.isFinite(wait) ? wait : 30
    );
  }
  if (response.status === 403 && code === 'plan_limit') {
    throw new z.errors.Error(message, code, 403);
  }
  throw new z.errors.Error(message, code, response.status);
};

const addHeaders = (request, z, bundle) => {
  const key = bundle.authData && bundle.authData.apiKey;
  request.headers = request.headers || {};
  if (key) request.headers['x-api-key'] = String(key).trim();
  request.headers.accept = 'application/json';
  request.headers['user-agent'] = 'Vardic-Zapier/1.0';
  return request;
};

const api = async (z, opts, { notFoundEmpty = false } = {}) => {
  const res = await z.request({
    url: `${BASE}${opts.path}`,
    method: opts.method || 'GET',
    params: opts.params,
    body: opts.body,
    skipThrowForStatus: true,
  });
  if (notFoundEmpty && res.status === 404) return null;
  handleErrors(res, z);
  return res.data;
};

// Remove empty values so optional inputs are not sent as "".
const clean = (o) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));

module.exports = { BASE, api, clean, handleErrors, addHeaders };

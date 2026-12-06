'use strict';
const crypto = require('crypto');

const TOLERANCE_SECONDS = 300;

const headerOf = (headers, name) => {
  if (!headers) return undefined;
  const k = Object.keys(headers).find((h) => h.toLowerCase() === name);
  const v = k && headers[k];
  return Array.isArray(v) ? v[0] : v;
};

// Checks a vardic-signature header: t=<unix>,v1=<hex HMAC-SHA256 of "t.rawBody">.
// Returns { ok: true } or { ok: false, reason }. Never throws on bad input.
function verifySignature({ rawBody, signature, secret, now = Math.floor(Date.now() / 1000) }) {
  if (!secret) return { ok: false, reason: 'no_secret' };
  if (typeof rawBody !== 'string' || !rawBody.length) return { ok: false, reason: 'no_body' };
  if (typeof signature !== 'string' || !signature) return { ok: false, reason: 'missing_signature' };
  let t = null;
  const candidates = [];
  for (const part of signature.split(',')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === 't') t = v;
    if (k === 'v1') candidates.push(v);
  }
  if (!t || !/^\d{1,12}$/.test(t) || !candidates.length) return { ok: false, reason: 'malformed_signature' };
  if (Math.abs(now - Number(t)) > TOLERANCE_SECONDS) return { ok: false, reason: 'stale' };
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  const match = candidates.some((c) => {
    if (!/^[0-9a-f]{64}$/i.test(c)) return false;
    return crypto.timingSafeEqual(expected, Buffer.from(c, 'hex'));
  });
  return match ? { ok: true } : { ok: false, reason: 'bad_signature' };
}

module.exports = { verifySignature, headerOf, TOLERANCE_SECONDS };

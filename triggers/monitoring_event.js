'use strict';
const { api, clean, BASE } = require('../lib/api');
const { verifySignature, headerOf } = require('../lib/verify');

const SAMPLES = {
  vehicle: { id: 'evt_sample1', type: 'vehicle.mot_due', createdAt: '2026-12-01T07:00:00.000Z', watchId: 'wch_sample1', registration: 'AB12CDE', expiryDate: '2026-12-10', daysRemaining: 9, data: { registration: 'AB12CDE', expiryDate: '2026-12-10', daysRemaining: 9 } },
  company: { id: 'evt_sample2', type: 'company.status_changed', createdAt: '2026-12-01T07:00:00.000Z', watchId: 'wch_sample2', number: '09999999', from: 'active', to: 'liquidation', data: { number: '09999999', from: 'active', to: 'liquidation' } },
  sanctions: { id: 'evt_sample3', type: 'sanctions.match_added', createdAt: '2026-12-01T07:00:00.000Z', watchId: 'wch_sample3', data: { matches: [{ score: 100, list: 'uk', name: 'Example Trading Sanctioned LLC' }] } },
};

const dynamicFields = (z, bundle) => {
  switch (bundle.inputData.watchType) {
    case 'vehicle':
      return [
        { key: 'registration', label: 'Registration', required: true, helpText: 'The vehicle to watch for MOT and tax expiry.' },
        { key: 'daysBefore', label: 'Days before expiry', helpText: 'Comma-separated, for example 30,7,1. Leave empty for 30, 7 and 1.' },
      ];
    case 'company':
      return [{ key: 'companyNumber', label: 'Company number', required: true, helpText: 'The Companies House number to watch.' }];
    case 'sanctions':
      return [
        { key: 'sanctionsName', label: 'Name to monitor', required: true },
        { key: 'sanctionsType', label: 'Type', choices: { any: 'Any', individual: 'Individual', entity: 'Entity' }, default: 'any' },
        { key: 'sanctionsCountry', label: 'Country', helpText: 'Two-letter ISO code. Optional.' },
      ];
    default:
      return [];
  }
};

const subscribeHook = async (z, bundle) => {
  const i = bundle.inputData;
  const body = { url: bundle.targetUrl };
  if (i.watchType === 'vehicle') {
    body.registration = String(i.registration || '').replace(/\s+/g, '').toUpperCase();
    const days = String(i.daysBefore || '').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => Number.isInteger(n) && n > 0);
    if (days.length) body.daysBefore = days;
  } else if (i.watchType === 'company') {
    body.companyNumber = String(i.companyNumber || '').replace(/\s+/g, '').toUpperCase();
  } else if (i.watchType === 'sanctions') {
    body.sanctions = clean({ name: i.sanctionsName, type: i.sanctionsType, country: i.sanctionsCountry });
  } else {
    throw new z.errors.Error('Choose what to watch.', 'invalid_input', 400);
  }
  const res = await z.request({ url: `${BASE}/v1/watches`, method: 'POST', body, skipThrowForStatus: true });
  if (res.status === 400 && res.data && res.data.error && res.data.error.code === 'live_key_required') {
    throw new z.errors.Error('Monitoring needs a live Vardic key (vd_live_). Reconnect Vardic with your live key.', 'live_key_required', 400);
  }
  if (res.status === 401) throw new z.errors.ExpiredAuthError('Vardic did not accept that API key. Reconnect Vardic.');
  if (res.status >= 400) {
    const e = (res.data && res.data.error) || {};
    throw new z.errors.Error(e.message || `Vardic answered with status ${res.status}.`, e.code || 'http_error', res.status);
  }
  return res.data.data;
};

const unsubscribeHook = async (z, bundle) => {
  const id = bundle.subscribeData && bundle.subscribeData.id;
  if (!id) return {};
  const res = await z.request({ url: `${BASE}/v1/watches/${encodeURIComponent(id)}`, method: 'DELETE', skipThrowForStatus: true });
  if (res.status >= 400 && res.status !== 404) {
    throw new z.errors.Error(`Could not remove the Vardic watch (status ${res.status}).`, 'http_error', res.status);
  }
  return {};
};

// Checks the vardic-signature header against the raw body with the account's webhook secret.
// Anything that fails is dropped with a HaltedError, so forged or replayed calls never start a Zap.
const perform = async (z, bundle) => {
  const raw = bundle.rawRequest || {};
  const signature = headerOf(raw.headers, 'vardic-signature');
  const rawBody = typeof raw.content === 'string' ? raw.content : '';
  const account = await api(z, { path: '/v1/account' });
  const secret = account && account.data && account.data.webhookSecret;
  const result = verifySignature({ rawBody, signature, secret });
  if (!result.ok) throw new z.errors.HaltedError(`Ignored a call that failed the Vardic signature check (${result.reason}).`);
  let ev;
  try { ev = JSON.parse(rawBody); } catch (e) { throw new z.errors.HaltedError('Ignored a call with an unreadable body.'); }
  const data = ev.data && typeof ev.data === 'object' ? ev.data : {};
  return [{ ...data, id: ev.id, type: ev.type, createdAt: ev.createdAt, watchId: ev.watchId, data }];
};

const performList = async (z, bundle) => [SAMPLES[bundle.inputData.watchType] || SAMPLES.vehicle];

module.exports = {
  key: 'monitoring_event',
  noun: 'Monitoring event',
  display: {
    label: 'New Monitoring Event',
    description: 'Triggers when Vardic sends an alert for a vehicle (MOT or tax due), a company (status, filings, insolvency notices) or a monitored sanctions name. Needs a live key.',
  },
  operation: {
    type: 'hook',
    inputFields: [
      { key: 'watchType', label: 'What to watch', required: true, choices: { vehicle: 'A vehicle (MOT and tax)', company: 'A company', sanctions: 'A name on sanctions lists' }, altersDynamicFields: true },
      dynamicFields,
    ],
    performSubscribe: subscribeHook,
    performUnsubscribe: unsubscribeHook,
    perform,
    performList,
    sample: SAMPLES.vehicle,
    outputFields: [
      { key: 'id', label: 'Event ID' }, { key: 'type', label: 'Event type' }, { key: 'createdAt', label: 'Created at', type: 'datetime' }, { key: 'watchId', label: 'Watch ID' },
    ],
  },
};

'use strict';
const nock = require('nock');
const crypto = require('crypto');
const zapier = require('zapier-platform-core');
const App = require('../index');
const { verifySignature } = require('../lib/verify');

const tester = zapier.createAppTester(App);
const API = 'https://api.vardic.dev';
const authData = { apiKey: 'vd_test_PublicDocsSandbox0000000000000001' };
const SECRET = 'whsec_unit_test_secret';

const sign = (body, t = Math.floor(Date.now() / 1000), secret = SECRET) =>
  `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

const run = (path, inputData) => tester(path.split('.').reduce((o, k) => o[k], App), { authData, inputData });
const keyed = () => nock(API, { reqheaders: { 'x-api-key': authData.apiKey } });

beforeAll(() => nock.disableNetConnect());
afterEach(() => nock.cleanAll());
afterAll(() => nock.enableNetConnect());

describe('authentication', () => {
  test('connects with a valid key and builds a label', async () => {
    keyed().get('/v1/account').reply(200, { data: { email: 'a@b.co', mode: 'test', webhookSecret: SECRET } });
    const res = await tester(App.authentication.test, { authData });
    expect(res.data.mode).toBe('test');
    expect(App.authentication.connectionLabel(null, { inputData: res })).toBe('Sandbox key (a@b.co)');
  });
  test('rejects a bad key with a plain message', async () => {
    nock(API).get('/v1/account').reply(401, { error: { code: 'invalid_api_key', message: 'no' } });
    await expect(tester(App.authentication.test, { authData })).rejects.toThrow(/not valid/);
  });
});

describe('vehicle', () => {
  const v = { registration: 'AB12CDE', make: 'FORD', model: 'FIESTA', tax: { status: 'Taxed', dueDate: '2027-06-01', daysUntilDue: 185 }, mot: { status: 'Valid', expiryDate: '2026-12-10', daysUntilExpiry: 12, latestResult: 'pass' } };
  test('lookup normalises the registration', async () => {
    keyed().get('/v1/vehicles/AB12CDE').reply(200, { data: v });
    const r = await run('searches.vehicle_lookup.operation.perform', { registration: 'ab12 cde' });
    expect(r[0].make).toBe('FORD');
  });
  test('MOT and tax is flat', async () => {
    keyed().get('/v1/vehicles/AB12CDE').reply(200, { data: v });
    const r = await run('searches.mot_tax_status.operation.perform', { registration: 'AB12CDE' });
    expect(r[0]).toMatchObject({ motStatus: 'Valid', motExpiryDate: '2026-12-10', taxStatus: 'Taxed', taxDaysUntilDue: 185 });
  });
  test('unknown vehicle gives no result, not an error', async () => {
    keyed().get('/v1/vehicles/ZZ99ZZZ').reply(404, { error: { code: 'not_found', message: 'x' } });
    expect(await run('searches.vehicle_lookup.operation.perform', { registration: 'ZZ99ZZZ' })).toEqual([]);
  });
  test('401 asks to reconnect', async () => {
    keyed().get('/v1/vehicles/AB12CDE').reply(401, { error: { code: 'invalid_api_key', message: 'x' } });
    await expect(run('searches.vehicle_lookup.operation.perform', { registration: 'AB12CDE' })).rejects.toThrow(/Vardic did not accept/);
  });
  test('429 is throttled for retry', async () => {
    keyed().get('/v1/vehicles/AB12CDE').reply(429, { error: { code: 'rate_limited', message: 'x' } }, { 'retry-after': '3' });
    await expect(run('searches.vehicle_lookup.operation.perform', { registration: 'AB12CDE' })).rejects.toThrow(/Too Many Requests.*\"delay\":3/);
  });
  test('other errors show the API message', async () => {
    keyed().get('/v1/vehicles/AB12CDE').reply(400, { error: { code: 'invalid_registration', message: 'Send a UK registration.' } });
    await expect(run('searches.vehicle_lookup.operation.perform', { registration: 'AB12CDE' })).rejects.toThrow('Send a UK registration.');
  });
});

describe('company', () => {
  test('check', async () => {
    keyed().get('/v1/companies/00445790').reply(200, { data: { company: { number: '00445790', name: 'X' } } });
    const r = await run('searches.company_check.operation.perform', { number: '445790' === '' ? '' : '00445790' });
    expect(r[0].company.name).toBe('X');
  });
  test('search returns one result per company with an id', async () => {
    keyed().get('/v1/companies/search').query({ q: 'example' }).reply(200, { data: { items: [{ number: '09999999', name: 'E' }] } });
    const r = await run('searches.company_search.operation.perform', { q: 'example' });
    expect(r).toEqual([{ id: '09999999', number: '09999999', name: 'E' }]);
  });
  test('officers', async () => {
    keyed().get('/v1/companies/00445790/officers').query({ size: '10' }).reply(200, { data: { items: [{ name: 'A', officerId: 'O1' }] } });
    const r = await run('searches.company_officers.operation.perform', { number: '00445790', size: '10' });
    expect(r[0]).toMatchObject({ id: 'O1', companyNumber: '00445790', name: 'A' });
  });
});

describe('location and trade', () => {
  test('postcode', async () => {
    keyed().get('/v1/postcodes/SW1A2AA').reply(200, { data: { postcode: 'SW1A 2AA' } });
    expect((await run('searches.postcode_check.operation.perform', { postcode: 'sw1a 2aa', include: '' }))[0].postcode).toBe('SW1A 2AA');
  });
  test('eori', async () => {
    keyed().get('/v1/eori/GB123456789000').reply(200, { data: { eori: 'GB123456789000', valid: true } });
    expect((await run('searches.eori_check.operation.perform', { eori: 'gb123456789000' }))[0].valid).toBe(true);
  });
});

describe('sanctions', () => {
  test('posts only the filled fields', async () => {
    keyed().post('/v1/sanctions/screen', { name: 'Example Trading Sanctioned LLC', type: 'entity', threshold: 80, lists: ['uk', 'eu'] })
      .reply(200, { data: { matchCount: 2, matches: [{}, {}] } });
    const r = await run('creates.sanctions_screen.operation.perform', { name: 'Example Trading Sanctioned LLC', type: 'entity', dob: '', country: '', lists: ['uk', 'eu'], threshold: '80', limit: '', record: '', reference: '' });
    expect(r).toMatchObject({ matchCount: 2, hasMatches: true });
  });
  test('no matches', async () => {
    keyed().post('/v1/sanctions/screen').reply(200, { data: { matchCount: 0, matches: [] } });
    expect((await run('creates.sanctions_screen.operation.perform', { name: 'Nobody Here' })).hasMatches).toBe(false);
  });
});

describe('monitoring trigger', () => {
  const trig = App.triggers.monitoring_event.operation;
  test('dynamic fields follow the watch type', () => {
    const f = (t) => trig.inputFields[1](null, { inputData: { watchType: t } }).map((x) => x.key);
    expect(f('vehicle')).toEqual(['registration', 'daysBefore']);
    expect(f('company')).toEqual(['companyNumber']);
    expect(f('sanctions')).toContain('sanctionsName');
  });
  test('subscribe creates a watch and returns its id', async () => {
    keyed().post('/v1/watches', { url: 'https://hooks.zapier.com/x', registration: 'AB12CDE', daysBefore: [30, 7] })
      .reply(201, { data: { id: 'wch_1' } });
    const r = await tester(trig.performSubscribe, { authData, targetUrl: 'https://hooks.zapier.com/x', inputData: { watchType: 'vehicle', registration: 'ab12 cde', daysBefore: '30, 7' } });
    expect(r.id).toBe('wch_1');
  });
  test('subscribe with a sandbox key explains the live key', async () => {
    keyed().post('/v1/watches').reply(400, { error: { code: 'live_key_required', message: 'x' } });
    await expect(tester(trig.performSubscribe, { authData, targetUrl: 'https://hooks.zapier.com/x', inputData: { watchType: 'company', companyNumber: '00445790' } })).rejects.toThrow(/live Vardic key/);
  });
  test('unsubscribe deletes the watch', async () => {
    const s = keyed().delete('/v1/watches/wch_1').reply(204);
    await tester(trig.performUnsubscribe, { authData, subscribeData: { id: 'wch_1' } });
    expect(s.isDone()).toBe(true);
  });

  const event = { id: 'evt_1', type: 'vehicle.mot_due', createdAt: '2026-12-01T07:00:00.000Z', watchId: 'wch_1', data: { registration: 'AB12CDE', daysRemaining: 7 } };
  const deliver = (content, signature) => ({ rawRequest: { content, headers: signature ? { 'Vardic-Signature': signature } : {} } });
  const withSecret = () => keyed().get('/v1/account').reply(200, { data: { webhookSecret: SECRET } });

  test('accepts a correctly signed event and flattens it', async () => {
    const body = JSON.stringify(event);
    withSecret();
    const r = await tester(trig.perform, { authData, ...deliver(body, sign(body)) });
    expect(r[0]).toMatchObject({ id: 'evt_1', type: 'vehicle.mot_due', registration: 'AB12CDE', daysRemaining: 7 });
  });
  test('halts on a tampered body', async () => {
    const body = JSON.stringify(event);
    withSecret();
    await expect(tester(trig.perform, { authData, ...deliver(body.replace('7', '8'), sign(body)) })).rejects.toThrow(/bad_signature/);
  });
  test('halts on a stale signature', async () => {
    const body = JSON.stringify(event);
    withSecret();
    await expect(tester(trig.perform, { authData, ...deliver(body, sign(body, Math.floor(Date.now() / 1000) - 3600)) })).rejects.toThrow(/stale/);
  });
  test('halts when the signature is missing', async () => {
    withSecret();
    await expect(tester(trig.perform, { authData, ...deliver(JSON.stringify(event), null) })).rejects.toThrow(/missing_signature/);
  });
  test('halts on a signature made with another secret', async () => {
    const body = JSON.stringify(event);
    withSecret();
    await expect(tester(trig.perform, { authData, ...deliver(body, sign(body, undefined, 'whsec_other')) })).rejects.toThrow(/bad_signature/);
  });
  test('list returns a sample for the chosen type', async () => {
    const r = await tester(trig.performList, { authData, inputData: { watchType: 'company' } });
    expect(r[0].type).toBe('company.status_changed');
  });
});

describe('verifySignature', () => {
  const body = '{"a":1}';
  const now = 1_800_000_000;
  test.each([
    ['good', sign(body, now), true, undefined],
    ['wrong length hex', `t=${now},v1=abcd`, false, 'bad_signature'],
    ['malformed', 'garbage', false, 'malformed_signature'],
    ['no timestamp', 'v1=' + 'a'.repeat(64), false, 'malformed_signature'],
    ['just inside tolerance', sign(body, now - 300), true, undefined],
    ['just outside tolerance', sign(body, now - 301), false, 'stale'],
    ['future timestamp', sign(body, now + 4000), false, 'stale'],
  ])('%s', (_n, header, ok, reason) => {
    const r = verifySignature({ rawBody: body, signature: header, secret: SECRET, now });
    expect(r.ok).toBe(ok);
    if (reason) expect(r.reason).toBe(reason);
  });
  test('no secret fails closed', () => {
    expect(verifySignature({ rawBody: body, signature: sign(body, now), secret: '', now }).ok).toBe(false);
  });
});

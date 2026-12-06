'use strict';
// Runs every action against the real sandbox API (public sandbox key, never billed).
const zapier = require('zapier-platform-core');
const App = require('../index');
const tester = zapier.createAppTester(App);
const authData = { apiKey: process.env.VARDIC_API_KEY || 'vd_test_PublicDocsSandbox0000000000000001' };

const cases = [
  ['auth test', App.authentication.test, {}],
  ['Look Up a Vehicle', App.searches.vehicle_lookup.operation.perform, { registration: 'AB12CDE' }],
  ['Get MOT and Tax Status', App.searches.mot_tax_status.operation.perform, { registration: 'AB12CDE' }],
  ['Vehicle not found', App.searches.vehicle_lookup.operation.perform, { registration: 'ZZ99ZZZ' }],
  ['Check a Company', App.searches.company_check.operation.perform, { number: '00445790' }],
  ['Search Companies', App.searches.company_search.operation.perform, { q: 'example' }],
  ['List Company Officers', App.searches.company_officers.operation.perform, { number: '00445790' }],
  ['Screen a Name', App.creates.sanctions_screen.operation.perform, { name: 'Example Trading Sanctioned LLC', type: 'entity' }],
  ['Check a Postcode', App.searches.postcode_check.operation.perform, { postcode: 'SW1A 2AA', include: 'areas' }],
  ['Check an EORI Number', App.searches.eori_check.operation.perform, { eori: 'GB123456789000' }],
];

(async () => {
  let failed = 0;
  for (const [name, fn, inputData] of cases) {
    try {
      const r = await tester(fn, { authData, inputData });
      const n = Array.isArray(r) ? `${r.length} result(s)` : 'ok';
      console.log(`PASS ${name}: ${n}`);
    } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
  }
  // Monitoring: the sandbox key cannot create watches; check the error is the plain one.
  try {
    await tester(App.triggers.monitoring_event.operation.performSubscribe, { authData, targetUrl: 'https://hooks.zapier.com/x', inputData: { watchType: 'company', companyNumber: '00445790' } });
    failed++; console.log('FAIL subscribe should need a live key');
  } catch (e) { console.log(`PASS subscribe with sandbox key refused: ${e.message}`); }
  process.exit(failed ? 1 : 0);
})();

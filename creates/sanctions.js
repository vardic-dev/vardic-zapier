'use strict';
const { api, clean } = require('../lib/api');

module.exports = {
  key: 'sanctions_screen',
  noun: 'Screening',
  display: {
    label: 'Screen a Name Against Sanctions Lists',
    description: 'Screens a person or organisation against the UK, OFAC and EU lists. A screening aid: review every potential match.',
  },
  operation: {
    inputFields: [
      { key: 'name', label: 'Name', required: true, helpText: 'A person or an organisation. Sandbox keys give matches for "Example Trading Sanctioned LLC".' },
      { key: 'type', label: 'Type', choices: { any: 'Any', individual: 'Individual', entity: 'Entity', vessel: 'Vessel', aircraft: 'Aircraft' }, default: 'any' },
      { key: 'dob', label: 'Date of birth', helpText: 'YYYY, YYYY-MM or YYYY-MM-DD. A matching year raises the score.' },
      { key: 'country', label: 'Country', helpText: 'Two-letter ISO code, for example GB.' },
      { key: 'lists', label: 'Lists', list: true, choices: { uk: 'UK', ofac_sdn: 'OFAC SDN', ofac_cons: 'OFAC consolidated', eu: 'EU' }, helpText: 'Leave empty to check every list.' },
      { key: 'threshold', label: 'Lowest score returned', type: 'integer', default: '80', helpText: '50 to 100.' },
      { key: 'limit', label: 'Most matches returned', type: 'integer', default: '10', helpText: '1 to 50.' },
      { key: 'record', label: 'Keep a screening record', type: 'boolean', helpText: 'Stores the name and a PDF certificate on your Vardic account. Leave empty to follow your account setting.' },
      { key: 'reference', label: 'Your reference', helpText: 'Shown on the record, for example a CRM ID.' },
    ],
    perform: async (z, bundle) => {
      const i = bundle.inputData;
      const body = clean({
        name: i.name, type: i.type, dob: i.dob, country: i.country,
        lists: Array.isArray(i.lists) && i.lists.length ? i.lists : undefined,
        threshold: i.threshold ? Number(i.threshold) : undefined,
        limit: i.limit ? Number(i.limit) : undefined,
        record: i.record === undefined || i.record === '' ? undefined : (i.record === true || i.record === 'true' || i.record === 'yes'),
        reference: i.reference,
      });
      const r = await api(z, { path: '/v1/sanctions/screen', method: 'POST', body });
      const d = r.data || {};
      return { ...d, hasMatches: (d.matchCount || 0) > 0 };
    },
    sample: {
      matchCount: 1, hasMatches: true,
      matches: [{ score: 100, list: 'ofac_sdn', name: 'EXAMPLE TRADING SANCTIONED LLC', type: 'entity' }],
    },
    outputFields: [
      { key: 'matchCount', label: 'Number of potential matches', type: 'integer' },
      { key: 'hasMatches', label: 'Has potential matches', type: 'boolean' },
    ],
  },
};

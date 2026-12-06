'use strict';
const { api } = require('../lib/api');

const postcode = {
  key: 'postcode_check',
  noun: 'Postcode',
  display: { label: 'Check a Postcode', description: 'Looks up a Great Britain postcode: area codes, flood risk, crime and nearby schools.' },
  operation: {
    inputFields: [
      { key: 'postcode', label: 'Postcode', required: true, helpText: 'A postcode in Great Britain, for example SW1A 2AA.' },
      { key: 'include', label: 'Parts to return', helpText: 'Comma-separated: areas, flood, crime, schools. Leave empty for all.' },
    ],
    perform: async (z, bundle) => {
      const pc = String(bundle.inputData.postcode || '').replace(/\s+/g, '').toUpperCase();
      const params = bundle.inputData.include ? { include: String(bundle.inputData.include).replace(/\s+/g, '') } : undefined;
      const r = await api(z, { path: `/v1/postcodes/${encodeURIComponent(pc)}`, params }, { notFoundEmpty: true });
      return r && r.data ? [r.data] : [];
    },
    sample: { postcode: 'SW1A 2AA', areas: { country: 'England', region: 'London' } },
    outputFields: [{ key: 'postcode', label: 'Postcode' }],
  },
};

const eori = {
  key: 'eori_check',
  noun: 'EORI number',
  display: { label: 'Check an EORI Number', description: 'Checks a UK EORI number: whether it is valid and the trader it belongs to.' },
  operation: {
    inputFields: [{ key: 'eori', label: 'EORI number', required: true, helpText: 'GB followed by 12 or 15 digits.' }],
    perform: async (z, bundle) => {
      const e = String(bundle.inputData.eori || '').replace(/\s+/g, '').toUpperCase();
      const r = await api(z, { path: `/v1/eori/${encodeURIComponent(e)}` }, { notFoundEmpty: true });
      return r && r.data ? [r.data] : [];
    },
    sample: { eori: 'GB123456789000', valid: true },
    outputFields: [{ key: 'eori', label: 'EORI number' }, { key: 'valid', label: 'Valid', type: 'boolean' }],
  },
};

module.exports = { postcode, eori };

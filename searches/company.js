'use strict';
const { api, clean } = require('../lib/api');

const numberField = {
  key: 'number', label: 'Company number', required: true,
  helpText: 'The Companies House number, for example 00445790 or SC123456. Leading zeros are added for you.',
};

const check = {
  key: 'company_check',
  noun: 'Company',
  display: { label: 'Check a Company', description: 'Finds a UK company by Companies House number: status, filings due, risk and registered office.' },
  operation: {
    inputFields: [numberField],
    perform: async (z, bundle) => {
      const num = String(bundle.inputData.number || '').replace(/\s+/g, '').toUpperCase();
      const r = await api(z, { path: `/v1/companies/${encodeURIComponent(num)}` }, { notFoundEmpty: true });
      return r && r.data ? [r.data] : [];
    },
    sample: {
      company: {
        number: '00445790', name: 'EXAMPLE TRADING LIMITED', status: 'active', type: 'ltd', incorporatedOn: '1948-07-01',
        registeredOffice: { locality: 'London', postcode: 'EC1A 1BB', country: 'England' },
      },
    },
    outputFields: [
      { key: 'company__number', label: 'Company number' }, { key: 'company__name', label: 'Name' },
      { key: 'company__status', label: 'Status' }, { key: 'company__type', label: 'Type' },
      { key: 'company__incorporatedOn', label: 'Incorporated on' },
      { key: 'company__registeredOffice__postcode', label: 'Registered office postcode' },
    ],
  },
};

const search = {
  key: 'company_search',
  noun: 'Company',
  display: { label: 'Search Companies', description: 'Finds UK companies by name. Returns matches one by one.' },
  operation: {
    inputFields: [{ key: 'q', label: 'Company name', required: true, helpText: 'The name or part of it, at least 2 characters.' }],
    perform: async (z, bundle) => {
      const r = await api(z, { path: '/v1/companies/search', params: { q: bundle.inputData.q } });
      const d = r && r.data;
      const items = Array.isArray(d) ? d : (d && (d.items || d.results)) || [];
      return items.map((c, i) => ({ id: c.number || c.companyNumber || String(i), ...c }));
    },
    sample: { id: '00445790', number: '00445790', name: 'EXAMPLE TRADING LIMITED', status: 'active' },
    outputFields: [{ key: 'number', label: 'Company number' }, { key: 'name', label: 'Name' }, { key: 'status', label: 'Status' }],
  },
};

const officers = {
  key: 'company_officers',
  noun: 'Officer',
  display: { label: 'List Company Officers', description: 'Lists directors and other officers of a company, as published by Companies House. One officer per result.' },
  operation: {
    inputFields: [
      numberField,
      { key: 'size', label: 'How many to return', type: 'integer', default: '35', helpText: 'Up to 100.' },
    ],
    perform: async (z, bundle) => {
      const num = String(bundle.inputData.number || '').replace(/\s+/g, '').toUpperCase();
      const r = await api(
        z,
        { path: `/v1/companies/${encodeURIComponent(num)}/officers`, params: clean({ size: bundle.inputData.size }) },
        { notFoundEmpty: true }
      );
      const d = r && r.data;
      const items = Array.isArray(d) ? d : (d && d.items) || [];
      return items.map((o, i) => ({ id: o.id || o.officerId || `${num}-${i}`, companyNumber: num, ...o }));
    },
    sample: { id: 'abc123', companyNumber: '00445790', name: 'SMITH, Jane', role: 'director', appointedOn: '2019-03-01' },
    outputFields: [
      { key: 'companyNumber', label: 'Company number' }, { key: 'name', label: 'Name' },
      { key: 'role', label: 'Role' }, { key: 'appointedOn', label: 'Appointed on' }, { key: 'resignedOn', label: 'Resigned on' },
    ],
  },
};

module.exports = { check, search, officers };

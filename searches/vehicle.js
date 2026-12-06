'use strict';
const { api, clean } = require('../lib/api');

const regField = {
  key: 'registration',
  label: 'Registration',
  required: true,
  helpText: 'A UK registration. Spaces and capitals do not matter. Sandbox keys answer for AB12CDE.',
};

const sample = {
  registration: 'AB12CDE', make: 'FORD', model: 'FIESTA', colour: 'BLUE', fuelType: 'PETROL', engineCapacityCc: 998,
  yearOfManufacture: 2017, firstRegistered: '2017-12',
  tax: { status: 'Taxed', dueDate: '2027-06-01', daysUntilDue: 185 },
  mot: { status: 'Valid', expiryDate: '2026-12-10', daysUntilExpiry: 12, latestResult: 'pass', testCount: 7 },
};

const get = async (z, bundle) => {
  const reg = String(bundle.inputData.registration || '').replace(/\s+/g, '').toUpperCase();
  const data = await api(z, { path: `/v1/vehicles/${encodeURIComponent(reg)}` }, { notFoundEmpty: true });
  return data && data.data ? data.data : null;
};

const lookup = {
  key: 'vehicle_lookup',
  noun: 'Vehicle',
  display: {
    label: 'Look Up a Vehicle',
    description: 'Finds a UK vehicle by registration: DVLA record, MOT history and tax status. Counts as one lookup.',
  },
  operation: {
    inputFields: [regField],
    perform: async (z, bundle) => {
      const v = await get(z, bundle);
      return v ? [v] : [];
    },
    sample,
    outputFields: [
      { key: 'registration', label: 'Registration' }, { key: 'make', label: 'Make' }, { key: 'model', label: 'Model' },
      { key: 'colour', label: 'Colour' }, { key: 'fuelType', label: 'Fuel type' },
      { key: 'engineCapacityCc', label: 'Engine size (cc)', type: 'integer' },
      { key: 'yearOfManufacture', label: 'Year of manufacture', type: 'integer' },
      { key: 'tax__status', label: 'Tax status' }, { key: 'tax__dueDate', label: 'Tax due date' },
      { key: 'tax__daysUntilDue', label: 'Days until tax due', type: 'integer' },
      { key: 'mot__status', label: 'MOT status' }, { key: 'mot__expiryDate', label: 'MOT expiry date' },
      { key: 'mot__daysUntilExpiry', label: 'Days until MOT expiry', type: 'integer' },
      { key: 'mot__latestResult', label: 'Latest MOT result' },
    ],
  },
};

const motTax = {
  key: 'mot_tax_status',
  noun: 'MOT and tax status',
  display: {
    label: 'Get MOT and Tax Status',
    description: 'Returns a short, flat record with MOT and tax dates for a registration. Uses one vehicle lookup.',
  },
  operation: {
    inputFields: [regField],
    perform: async (z, bundle) => {
      const v = await get(z, bundle);
      if (!v) return [];
      const mot = v.mot || {};
      const tax = v.tax || {};
      return [clean({
        registration: v.registration, make: v.make, model: v.model,
        motStatus: mot.status, motExpiryDate: mot.expiryDate, motDaysUntilExpiry: mot.daysUntilExpiry, motLatestResult: mot.latestResult,
        taxStatus: tax.status, taxDueDate: tax.dueDate, taxDaysUntilDue: tax.daysUntilDue,
      })];
    },
    sample: {
      registration: 'AB12CDE', make: 'FORD', model: 'FIESTA', motStatus: 'Valid', motExpiryDate: '2026-12-10',
      motDaysUntilExpiry: 12, motLatestResult: 'pass', taxStatus: 'Taxed', taxDueDate: '2027-06-01', taxDaysUntilDue: 185,
    },
    outputFields: [
      { key: 'registration', label: 'Registration' }, { key: 'make', label: 'Make' }, { key: 'model', label: 'Model' },
      { key: 'motStatus', label: 'MOT status' }, { key: 'motExpiryDate', label: 'MOT expiry date' },
      { key: 'motDaysUntilExpiry', label: 'Days until MOT expiry', type: 'integer' },
      { key: 'motLatestResult', label: 'Latest MOT result' }, { key: 'taxStatus', label: 'Tax status' },
      { key: 'taxDueDate', label: 'Tax due date' }, { key: 'taxDaysUntilDue', label: 'Days until tax due', type: 'integer' },
    ],
  },
};

module.exports = { lookup, motTax };

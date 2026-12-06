'use strict';
const authentication = require('./authentication');
const { addHeaders } = require('./lib/api');
const { version } = require('./package.json');
const platformVersion = '19.3.0';
const vehicle = require('./searches/vehicle');
const company = require('./searches/company');
const location = require('./searches/location');
const sanctions = require('./creates/sanctions');
const monitoring = require('./triggers/monitoring_event');

const searches = [vehicle.lookup, vehicle.motTax, company.check, company.search, company.officers, location.postcode, location.eori];

module.exports = {
  version,
  platformVersion,
  flags: { cleanInputData: false },
  authentication,
  beforeRequest: [addHeaders],
  triggers: { [monitoring.key]: monitoring },
  searches: Object.fromEntries(searches.map((s) => [s.key, s])),
  creates: { [sanctions.key]: sanctions },
};

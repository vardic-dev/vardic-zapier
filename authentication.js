'use strict';
const { BASE } = require('./lib/api');

const test = async (z) => {
  const res = await z.request({ url: `${BASE}/v1/account`, skipThrowForStatus: true });
  if (res.status === 401 || res.status === 403) {
    throw new z.errors.Error(
      'That API key is not valid. Copy it from your Vardic account page, or use the sandbox key from vardic.dev/docs.',
      'invalid_api_key',
      res.status
    );
  }
  if (res.status >= 400) throw new z.errors.Error(`Vardic answered with status ${res.status}.`, 'http_error', res.status);
  return res.data;
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'API key',
      type: 'password',
      required: true,
      helpText:
        'Your Vardic key from [vardic.dev/account](https://vardic.dev/account). Keys starting vd_test_ return sandbox data and are never billed; vd_live_ keys return real data. Monitoring triggers need a live key.',
    },
  ],
  test,
  connectionLabel: (z, bundle) => {
    const d = (bundle.inputData && bundle.inputData.data) || {};
    const kind = d.mode === 'test' ? 'Sandbox key' : 'Live key';
    return d.email ? `${kind} (${d.email})` : kind;
  },
};

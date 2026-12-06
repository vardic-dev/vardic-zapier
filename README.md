# Vardic for Zapier

Link a CRM, form or sheet to Vardic's UK data checks without writing code.

| Type | Name | What it does |
|---|---|---|
| Search | Look Up a Vehicle | DVLA record, MOT history and tax status for a registration |
| Search | Get MOT and Tax Status | A short, flat record of MOT and tax dates |
| Search | Check a Company | Companies House status, filings due and risk |
| Search | Search Companies | Find companies by name |
| Search | List Company Officers | Directors and other officers, one per result |
| Action | Screen a Name Against Sanctions Lists | UK, OFAC and EU lists, with potential matches |
| Search | Check a Postcode | Area codes, flood risk, crime and schools |
| Search | Check an EORI Number | UK EORI validity |
| Trigger | New Monitoring Event | Signed Vardic webhook: MOT/tax due, company changes and insolvency notices, sanctions list matches |

Lookups that find nothing return an empty result, so a Zap can use "Create if not found" paths.

## Authentication

An API key sent in the `x-api-key` header (never in a URL). Connection test: `GET /v1/account`. The public sandbox key `vd_test_PublicDocsSandbox0000000000000001` returns made-up data and is never billed. Monitoring needs a live key (`vd_live_`).

## Monitoring trigger and signatures

On turn-on the Zap creates a Vardic watch (`POST /v1/watches`) pointing at the Zapier hook URL, and removes it on turn-off (`DELETE /v1/watches/{id}`). Each delivery is checked in `lib/verify.js` before the Zap runs: HMAC-SHA256 of `t.rawBody` with the account webhook secret (fetched from `GET /v1/account`), constant-time compare, 300 second tolerance. Anything that fails, including a missing header, is dropped with a `HaltedError`.

The check needs Zapier to pass the raw body and headers in `bundle.rawRequest`. The typings document both, but confirm on the first live run (use "Send a test delivery" in the Vardic docs). If Zapier does not forward the header, every delivery is halted rather than accepted unchecked.

## Develop

```
npm install
npm test            # jest + nock, no network
npm run live        # every action against the real sandbox
npm run validate    # zapier-platform validate, works offline
```

Deploying needs a Zapier account: `zapier login`, `zapier register "Vardic"`, `zapier push`. See the founder publish steps.

Contains public sector information licensed under the Open Government Licence v3.0.

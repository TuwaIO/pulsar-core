# Eip5792FetchResult

> **Eip5792FetchResult** = `object`

Defined in: trackers/eip5792Tracker.ts:34

The result [createEip5792Fetcher](/packages/pulsar-evm/functions/createEip5792Fetcher.md)'s fetcher reports on each polling tick.

## Properties

### hash?

> `optional` **hash?**: `Hex`

Defined in: trackers/eip5792Tracker.ts:40

The hash of the transaction that executed the batch (its last receipt), once known.

***

### reason?

> `optional` **reason?**: `string`

Defined in: trackers/eip5792Tracker.ts:42

The failure reason.

***

### status

> **status**: `"pending"` \| `"success"` \| `"failed"`

Defined in: trackers/eip5792Tracker.ts:36

`pending` while the wallet has not executed the batch, then `success` or `failed`.

***

### statusCode?

> `optional` **statusCode?**: `number`

Defined in: trackers/eip5792Tracker.ts:38

The EIP-5792 status code the wallet reported (100 pending, 200 confirmed, 400, 500, 600 failures).

# Eip5792FetchResult

> **Eip5792FetchResult** = `object`

Defined in: [trackers/eip5792Tracker.ts:34](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/eip5792Tracker.ts#L34)

The result [createEip5792Fetcher](/packages/pulsar-evm/functions/createEip5792Fetcher.md)'s fetcher reports on each polling tick.

## Properties

### hash?

> `optional` **hash?**: `Hex`

Defined in: [trackers/eip5792Tracker.ts:40](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/eip5792Tracker.ts#L40)

The hash of the transaction that executed the batch (its last receipt), once known.

***

### mightHaveLanded?

> `optional` **mightHaveLanded?**: `boolean`

Defined in: [trackers/eip5792Tracker.ts:47](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/eip5792Tracker.ts#L47)

`true` on a failure when some of the calls went through all the same, as in a wallet that sends them one by one: sent again,
the batch would do them twice.

***

### reason?

> `optional` **reason?**: `string`

Defined in: [trackers/eip5792Tracker.ts:42](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/eip5792Tracker.ts#L42)

The failure reason.

***

### status

> **status**: `"pending"` \| `"success"` \| `"failed"`

Defined in: [trackers/eip5792Tracker.ts:36](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/eip5792Tracker.ts#L36)

`pending` while the wallet has not executed the batch, then `success` or `failed`.

***

### statusCode?

> `optional` **statusCode?**: `number`

Defined in: [trackers/eip5792Tracker.ts:38](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/eip5792Tracker.ts#L38)

The EIP-5792 status code the wallet reported (100 pending, 200 confirmed, 400, 500, 600 failures).

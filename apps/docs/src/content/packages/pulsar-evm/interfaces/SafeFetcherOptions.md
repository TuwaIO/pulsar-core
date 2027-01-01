# SafeFetcherOptions

Defined in: [trackers/safeTracker.ts:168](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L168)

The options of [createSafeFetcher](/packages/pulsar-evm/functions/createSafeFetcher.md): those of the tracker, and the API key a server may have.

## Extends

- [`SafeTrackerOptions`](/packages/pulsar-evm/type-aliases/SafeTrackerOptions.md)

## Properties

### apiKey?

> `optional` **apiKey?**: `string`

Defined in: [trackers/safeTracker.ts:178](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L178)

Your API key of Safe, for a fetcher that runs on a server: with one Safe answers more requests than the 5,000 in 30 days
it answers one IP address without. It is sent as `Authorization: Bearer` to `https://api.safe.global` alone, never to
another address of `transactionServiceUrls`, and no error or warning repeats it. Once Safe refuses the key (401: one
that expired or was revoked), the fetcher says so with `console.warn` and goes on without it.

Never give it to code that runs in a page: whatever a page sends, everybody who opens the page can read. The adapter
and [safeTrackerForStore](/packages/pulsar-evm/functions/safeTrackerForStore.md) take no key for that reason.

***

### notFoundGraceMs?

> `optional` **notFoundGraceMs?**: `number`

Defined in: [trackers/safeTracker.ts:155](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L155)

How long the service may answer 404 for a transaction, in milliseconds from the first such answer, before it counts
as a final failure; until then a 404 is a failed attempt, so let the polling have enough of them (`maxRetries` of
`initializePollingTracker`). Defaults to 10 minutes, as a new proposal is indexed with a delay. With 0 the first 404
is final.

#### Inherited from

`SafeTrackerOptions.notFoundGraceMs`

***

### pendingTimeoutMs?

> `optional` **pendingTimeoutMs?**: `number` \| `null`

Defined in: [trackers/safeTracker.ts:148](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L148)

How long a transaction may stay unexecuted, counted from when it was proposed (`submissionDate`), before the
tracker marks it `Failed`. `null` keeps tracking it for as long as the page is open. [createSafeFetcher](/packages/pulsar-evm/functions/createSafeFetcher.md)
defaults to one day ([SAFE\_DEFAULT\_PENDING\_TIMEOUT\_MS](/packages/pulsar-evm/variables/SAFE_DEFAULT_PENDING_TIMEOUT_MS.md)) and [safeTrackerForStore](/packages/pulsar-evm/functions/safeTrackerForStore.md) to `null`, as collecting
the signatures of several owners can take days.

#### Inherited from

`SafeTrackerOptions.pendingTimeoutMs`

***

### transactionServiceUrls?

> `optional` **transactionServiceUrls?**: `Record`\<`number`, `string`\>

Defined in: [trackers/safeTracker.ts:162](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L162)

The base URL of the Safe Transaction Service API by chain ID, its `/api/v2` (or `/api/v1`) included, for the networks
that should not use [SafeTransactionServiceUrls](/packages/pulsar-evm/variables/SafeTransactionServiceUrls.md): your own server, which adds your Safe API key and passes the
request on, or a service you host, also on a network Safe does not serve. Never put a key into a page: everybody who
opens the page can read it.

#### Inherited from

`SafeTrackerOptions.transactionServiceUrls`

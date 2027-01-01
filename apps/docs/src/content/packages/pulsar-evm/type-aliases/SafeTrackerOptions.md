# SafeTrackerOptions

> **SafeTrackerOptions** = `object`

Defined in: [trackers/safeTracker.ts:141](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L141)

The options of the Safe tracker.

## Extended by

- [`SafeFetcherOptions`](/packages/pulsar-evm/interfaces/SafeFetcherOptions.md)

## Properties

### notFoundGraceMs?

> `optional` **notFoundGraceMs?**: `number`

Defined in: [trackers/safeTracker.ts:155](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L155)

How long the service may answer 404 for a transaction, in milliseconds from the first such answer, before it counts
as a final failure; until then a 404 is a failed attempt, so let the polling have enough of them (`maxRetries` of
`initializePollingTracker`). Defaults to 10 minutes, as a new proposal is indexed with a delay. With 0 the first 404
is final.

***

### pendingTimeoutMs?

> `optional` **pendingTimeoutMs?**: `number` \| `null`

Defined in: [trackers/safeTracker.ts:148](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L148)

How long a transaction may stay unexecuted, counted from when it was proposed (`submissionDate`), before the
tracker marks it `Failed`. `null` keeps tracking it for as long as the page is open. [createSafeFetcher](/packages/pulsar-evm/functions/createSafeFetcher.md)
defaults to one day ([SAFE\_DEFAULT\_PENDING\_TIMEOUT\_MS](/packages/pulsar-evm/variables/SAFE_DEFAULT_PENDING_TIMEOUT_MS.md)) and [safeTrackerForStore](/packages/pulsar-evm/functions/safeTrackerForStore.md) to `null`, as collecting
the signatures of several owners can take days.

***

### transactionServiceUrls?

> `optional` **transactionServiceUrls?**: `Record`\<`number`, `string`\>

Defined in: [trackers/safeTracker.ts:162](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L162)

The base URL of the Safe Transaction Service API by chain ID, its `/api/v2` (or `/api/v1`) included, for the networks
that should not use [SafeTransactionServiceUrls](/packages/pulsar-evm/variables/SafeTransactionServiceUrls.md): your own server, which adds your Safe API key and passes the
request on, or a service you host, also on a network Safe does not serve. Never put a key into a page: everybody who
opens the page can read it.

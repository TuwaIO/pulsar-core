# safePollingInterval()

> **safePollingInterval**(`elapsedMs`): `number`

Defined in: [trackers/safeTracker.ts:111](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L111)

The polling schedule of the Safe tracker: every 5 s for 5 minutes, every 30 s until an hour has passed, every 2 minutes
until a day has, then every 5 minutes. Collecting the signatures of several owners can take days, and without an API key
Safe answers 5,000 requests in 30 days to one IP address, for all networks together: a transaction that waits for a whole
day takes about 860 of them.

## Parameters

### elapsedMs

`number`

Milliseconds since tracking started, or since something last happened to the transaction.

## Returns

`number`

The delay before the next check, in milliseconds.

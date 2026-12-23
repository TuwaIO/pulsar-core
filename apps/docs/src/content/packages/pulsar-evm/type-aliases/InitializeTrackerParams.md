# InitializeTrackerParams\<T\>

> **InitializeTrackerParams**\<`T`\> = `Pick`\<[`ITxTrackingStore`](/packages/pulsar-core/type-aliases/ITxTrackingStore.md)\<`T`\>, `"updateTxParams"` \| `"removeTxFromPool"` \| `"transactionsPool"`\> & `Partial`\<`Pick`\<[`ITxTrackingStore`](/packages/pulsar-core/type-aliases/ITxTrackingStore.md)\<`T`\>, `"isTxTracked"`\>\> & `object` & [`TrackerCallbacks`](/packages/pulsar-core/interfaces/TrackerCallbacks.md)\<`T`\>

Defined in: [utils/checkAndInitializeTrackerInStore.ts:25](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/utils/checkAndInitializeTrackerInStore.ts#L25)

The parameters of [checkAndInitializeTrackerInStore](/packages/pulsar-evm/functions/checkAndInitializeTrackerInStore.md).

## Type Parameters

### T

`T` *extends* [`Transaction`](/packages/pulsar-core/type-aliases/Transaction.md)

The application transaction type.

## Type Declaration

### config

> **config**: `Config`

The wagmi config of the app.

### releaseTrackedTx?

> `optional` **releaseTrackedTx?**: (`txKey`) => `void`

Releases `txKey` from the store's tracked set if a tracker exits early without starting.

#### Parameters

##### txKey

`string`

#### Returns

`void`

### safePendingTimeoutMs?

> `optional` **safePendingTimeoutMs?**: `number` \| `null`

How long a Safe transaction may stay unexecuted before the Safe tracker gives up (see `SafeTrackerOptions`); `null`
waits without a limit, the default, as collecting the signatures of several owners can take days.

### safeTransactionServiceUrls?

> `optional` **safeTransactionServiceUrls?**: `Record`\<`number`, `string`\>

The Safe Transaction Service to ask instead of that of Safe, by chain ID (see `SafeTrackerOptions`).

### tracker

> **tracker**: [`TransactionTracker`](/packages/pulsar-core/enumerations/TransactionTracker.md)

The tracker to run, usually `tx.tracker`.

### tx

> **tx**: `T`

The transaction to track.

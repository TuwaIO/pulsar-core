# CheckTxTracker

> **CheckTxTracker** = `object`

Defined in: packages/pulsar-core/src/types.ts:431

The input of `TxAdapter.checkTransactionsTracker`: the key returned by the action and the context needed to pick a
tracker.

## Properties

### actionTxKey

> **actionTxKey**: [`ActionTxKey`](/packages/pulsar-core/type-aliases/ActionTxKey.md)

Defined in: packages/pulsar-core/src/types.ts:433

The key returned by `actionFunction`.

***

### bundlerUrl?

> `optional` **bundlerUrl?**: `string`

Defined in: packages/pulsar-core/src/types.ts:439

Custom bundler RPC URL for ERC-4337 UserOperation tracking.

***

### connectorType

> **connectorType**: `string`

Defined in: packages/pulsar-core/src/types.ts:435

The connector that signed the transaction, for example `evm:safe` for a Safe wallet.

***

### pimlicoApiKey?

> `optional` **pimlicoApiKey?**: `string`

Defined in: packages/pulsar-core/src/types.ts:441

Pimlico API key for ERC-4337 UserOperation tracking.

***

### tracker?

> `optional` **tracker?**: [`TransactionTracker`](/packages/pulsar-core/enumerations/TransactionTracker.md)

Defined in: packages/pulsar-core/src/types.ts:437

The tracker requested in `executeTxAction` params, if any.

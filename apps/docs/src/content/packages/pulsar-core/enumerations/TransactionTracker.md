# TransactionTracker

Defined in: [packages/pulsar-core/src/types.ts:27](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L27)

Tracking strategy of a transaction. The chain adapter picks it after the action returns (see
`TxAdapter.checkTransactionsTracker`) and routes the transaction to the matching tracker.

New members come in minor versions: keep a default branch.

## Enumeration Members

### EIP5792

> **EIP5792**: `"eip5792"`

Defined in: [packages/pulsar-core/src/types.ts:40](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L40)

A batch of calls sent with EIP-5792 `wallet_sendCalls`, tracked by its batch ID through the wallet's
`wallet_getCallsStatus` and then on-chain (`@tuwaio/pulsar-evm`).

***

### ERC4337

> **ERC4337**: `"erc4337"`

Defined in: [packages/pulsar-core/src/types.ts:35](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L35)

An ERC-4337 UserOperation, tracked by its `userOpHash` through a bundler RPC and then on-chain.

***

### Ethereum

> **Ethereum**: `"ethereum"`

Defined in: [packages/pulsar-core/src/types.ts:29](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L29)

A standard EVM transaction, tracked by its hash through RPC (`@tuwaio/pulsar-evm`).

***

### Safe

> **Safe**: `"safe"`

Defined in: [packages/pulsar-core/src/types.ts:31](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L31)

A Safe multisig transaction, tracked by its `safeTxHash` through the Safe Transaction Service API.

***

### Solana

> **Solana**: `"solana"`

Defined in: [packages/pulsar-core/src/types.ts:33](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L33)

A Solana transaction, tracked by its signature through RPC (`@tuwaio/pulsar-solana`).

# NonceSlot

> **NonceSlot** = `object`

Defined in: utils/readNonceSlot.ts:36

The sender and nonce of a transaction, and the fields it was sent with, which tell a speed-up from another
transaction.

## Properties

### from

> **from**: `Address`

Defined in: utils/readNonceSlot.ts:38

The sender as the chain knows it: for a relayed transaction the relayer, not the wallet.

***

### input?

> `optional` **input?**: `Hex`

Defined in: utils/readNonceSlot.ts:46

The calldata.

***

### nonce

> **nonce**: `number`

Defined in: utils/readNonceSlot.ts:40

The nonce of the transaction.

***

### to?

> `optional` **to?**: `Address` \| `null`

Defined in: utils/readNonceSlot.ts:42

The recipient. Without `to`, `value` and `input` a replacement is never reported as `repriced`.

***

### value?

> `optional` **value?**: `bigint`

Defined in: utils/readNonceSlot.ts:44

The value, in wei.

# StarknetTransaction

> **StarknetTransaction** = [`BaseTransaction`](/packages/pulsar-core/type-aliases/BaseTransaction.md) & `object`

Defined in: [packages/pulsar-core/src/types.ts:258](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L258)

**`Experimental`**

A Starknet transaction. Reserved for a Starknet adapter: Pulsar does not ship one, and until it does this type may
change or be removed in a minor version.

## Type Declaration

### actualFee?

> `optional` **actualFee?**: `object`

The actual fee paid for the transaction.

#### actualFee.amount

> **amount**: `string`

The fee amount.

#### actualFee.unit

> **unit**: `string`

The fee unit.

### adapter

> **adapter**: `OrbitAdapter.Starknet`

Always `OrbitAdapter.Starknet`.

### contractAddress?

> `optional` **contractAddress?**: `string`

The address of the contract being interacted with.

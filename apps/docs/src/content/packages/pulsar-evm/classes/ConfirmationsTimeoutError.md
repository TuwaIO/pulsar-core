# ConfirmationsTimeoutError

Defined in: trackers/evmTracker.ts:56

The error of `onFailure` when a mined transaction did not reach its confirmations within `confirmationsTimeout`. The
transaction is mined: `receipt` says how.

## Extends

- `Error`

## Constructors

### Constructor

> **new ConfirmationsTimeoutError**(`receipt`, `needed`): `ConfirmationsTimeoutError`

Defined in: trackers/evmTracker.ts:65

#### Parameters

##### receipt

`TransactionReceipt`

The receipt of the transaction.

##### needed

`number`

The confirmations it did not reach.

#### Returns

`ConfirmationsTimeoutError`

#### Overrides

`Error.constructor`

## Properties

### name

> **name**: `string` = `'ConfirmationsTimeoutError'`

Defined in: trackers/evmTracker.ts:57

#### Overrides

`Error.name`

***

### receipt

> `readonly` **receipt**: `TransactionReceipt`

Defined in: trackers/evmTracker.ts:59

The receipt of the transaction.

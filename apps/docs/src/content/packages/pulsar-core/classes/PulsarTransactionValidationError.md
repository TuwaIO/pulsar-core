# PulsarTransactionValidationError

Defined in: packages/pulsar-core/src/utils/transactionValidation.ts:27

Thrown when the title, description or payload of a transaction breaks Pulsar's safety limits.

## Extends

- `Error`

## Constructors

### Constructor

> **new PulsarTransactionValidationError**(`field`, `message`): `PulsarTransactionValidationError`

Defined in: packages/pulsar-core/src/utils/transactionValidation.ts:35

#### Parameters

##### field

`string`

The field that failed.

##### message

`string`

The error message.

#### Returns

`PulsarTransactionValidationError`

#### Overrides

`Error.constructor`

## Properties

### field

> `readonly` **field**: `string`

Defined in: packages/pulsar-core/src/utils/transactionValidation.ts:29

The field that failed, for example `title`, `description[1]` or `payload.amount`.

# createSafeFetcher()

> **createSafeFetcher**(`options?`): (`__namedParameters`) => `Promise`\<`void`\>

Defined in: [trackers/safeTracker.ts:232](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/trackers/safeTracker.ts#L232)

Creates a fetcher for `initializePollingTracker` from `@tuwaio/pulsar-core` that checks a Safe multisig transaction once
through the Safe Transaction Service API of `tx.chainId` (`transactionServiceUrls`, else
[SafeTransactionServiceUrls](/packages/pulsar-evm/variables/SafeTransactionServiceUrls.md)). `tx.txKey` is the `safeTxHash` and `tx.from` the Safe address.

Requests: `GET <service>/multisig-transactions/<safeTxHash>/` in the first check, which gives the nonce, and
`GET <service>/safes/<from>/multisig-transactions/?nonce=<nonce>` in every check, which holds the transaction and one
executed in its place. The nonce is remembered for the `tx` object the fetcher is given: pass the same one each time.

- Executed: calls `onSuccess` or `onFailure` (by `isSuccessful`) and stops polling, keeping the transaction.
- Another transaction with the same nonce was executed: calls `onReplaced` with it and stops polling, keeping the
  transaction.
- Still pending `pendingTimeoutMs` after `submissionDate` (one day by default): calls `onFailure` with the status
  and stops polling, keeping the transaction. Without a timeout (`null`) it keeps waiting.
- The service returns 404 past `notFoundGraceMs` (10 minutes by default): calls `onFailure()` without a response and
  stops polling, keeping the transaction. Within it, a 404 throws like a failed request.
- An unsupported chain throws `FinalPollingError` from `@tuwaio/pulsar-core`, so the polling tracker fails at once.
  Another failed request, or one without an answer for 10 seconds, throws, so it counts as a failed attempt.

## Parameters

### options?

[`SafeFetcherOptions`](/packages/pulsar-evm/interfaces/SafeFetcherOptions.md) = `{}`

The tracker options.

## Returns

The fetcher. Its promise resolves when the check is done.

(`__namedParameters`) => `Promise`\<`void`\>

## Throws

TypeError when the key has a character a request cannot carry; the error does not repeat the key.

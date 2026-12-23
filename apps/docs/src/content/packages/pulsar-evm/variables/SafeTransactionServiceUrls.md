# SafeTransactionServiceUrls

> `const` **SafeTransactionServiceUrls**: `Record`\<`number`, `string`\>

Defined in: [utils/safeConstants.ts:87](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/src/utils/safeConstants.ts#L87)

Safe Transaction Service API base URLs by chain ID, such as `https://api.safe.global/tx-service/eth/api/v2`.
[safeFetcher](/packages/pulsar-evm/variables/safeFetcher.md) uses them; another network can be tracked with a URL of your own (`transactionServiceUrls` of
[SafeTrackerOptions](/packages/pulsar-evm/type-aliases/SafeTrackerOptions.md)).

All of them are on `api.safe.global`, which a page with a Content-Security-Policy names in its `connect-src`.

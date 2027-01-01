# TxInMemoryPagination

> **TxInMemoryPagination** = `object`

Defined in: [packages/pulsar-core/src/types.ts:768](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L768)

The pagination state and action of the in-memory history store, as consumed by UI components.

## Properties

### currentPage

> **currentPage**: `number`

Defined in: [packages/pulsar-core/src/types.ts:776](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L776)

The last loaded page number.

***

### fetchNextPage

> **fetchNextPage**: (`walletAddress`) => `Promise`\<`void`\>

Defined in: [packages/pulsar-core/src/types.ts:782](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L782)

Loads the page after `currentPage` and merges it into the pool. Does nothing while loading, when `hasMore` is
`false`, or without `getHistory`.

#### Parameters

##### walletAddress

`string`

The wallet whose history is loaded.

#### Returns

`Promise`\<`void`\>

***

### hasMore

> **hasMore**: `boolean`

Defined in: [packages/pulsar-core/src/types.ts:774](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L774)

`true` when the last loaded page reported a next page.

***

### isError

> **isError**: `boolean`

Defined in: [packages/pulsar-core/src/types.ts:772](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L772)

`true` when the last history request failed.

***

### isLoading

> **isLoading**: `boolean`

Defined in: [packages/pulsar-core/src/types.ts:770](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L770)

`true` while a history page is loading.

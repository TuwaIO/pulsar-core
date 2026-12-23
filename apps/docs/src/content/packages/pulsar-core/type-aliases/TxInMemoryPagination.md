# TxInMemoryPagination

> **TxInMemoryPagination** = `object`

Defined in: [packages/pulsar-core/src/types.ts:756](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L756)

The pagination state and action of the in-memory history store, as consumed by UI components.

## Properties

### currentPage

> **currentPage**: `number`

Defined in: [packages/pulsar-core/src/types.ts:764](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L764)

The last loaded page number.

***

### fetchNextPage

> **fetchNextPage**: (`walletAddress`) => `Promise`\<`void`\>

Defined in: [packages/pulsar-core/src/types.ts:770](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L770)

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

Defined in: [packages/pulsar-core/src/types.ts:762](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L762)

`true` when the last loaded page reported a next page.

***

### isError

> **isError**: `boolean`

Defined in: [packages/pulsar-core/src/types.ts:760](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L760)

`true` when the last history request failed.

***

### isLoading

> **isLoading**: `boolean`

Defined in: [packages/pulsar-core/src/types.ts:758](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-core/src/types.ts#L758)

`true` while a history page is loading.

# createBoundedUseStore

> `const` **createBoundedUseStore**: \<`S`\>(`store`) => \{(): [`ExtractState`](/packages/pulsar-react/type-aliases/ExtractState.md)\<`S`\>; \<`T`\>(`selector`): `T`; \}

Defined in: [createBoundedUseStore.ts:38](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-react/src/hooks/createBoundedUseStore.ts#L38)

Creates a React hook bound to a vanilla Zustand store, so components do not pass the store on every call.

The hook calls `useStore` from `zustand`, so it follows the rules of React hooks. Call it without arguments to subscribe
to the whole state, or with a selector to subscribe to a slice. A selector that returns a new object or array on every
call (such as the transaction selectors) re-renders on every store update; select stable values or memoize.

## Type Parameters

### S

`S` *extends* `StoreApi`\<`unknown`\>

The store type.

## Parameters

### store

`S`

The vanilla Zustand store, for example the result of `createPulsarStore` of `@tuwaio/pulsar-core`.

## Returns

A hook: `useBoundedStore()` returns the whole state, `useBoundedStore(selector)` returns the selected value.

\{(): [`ExtractState`](/packages/pulsar-react/type-aliases/ExtractState.md)\<`S`\>; \<`T`\>(`selector`): `T`; \}

## Example

```ts
import { createBoundedUseStore } from '@tuwaio/pulsar-react';

import { pulsarStore } from './pulsarStore';

export const usePulsarStore = createBoundedUseStore(pulsarStore);
const executeTxAction = usePulsarStore((state) => state.executeTxAction);
```

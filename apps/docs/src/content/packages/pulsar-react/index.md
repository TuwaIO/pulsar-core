# @tuwaio/pulsar-react

`@tuwaio/pulsar-react` is the React Layer 4 (L4) package of **Pulsar**, the transaction tracking project of TUWA Stage 2 ("State & Connection", next to Satellite Connect). Built on **`react`** and **`zustand`**, it ships `createBoundedUseStore`, which turns the store of [`@tuwaio/pulsar-core`](https://pulsar.docs.tuwa.io/packages/pulsar-core) into a typed hook, and two hooks: `useInitializeTransactionsPool`, which restarts the trackers of pending transactions when your app mounts, and `useTxFinished`, which reacts to every finished transaction, also after a reload. It has no UI components and no dependency on the other Pulsar packages.

---

## 🏛️ Core Capabilities

- **The store in components:** `createBoundedUseStore` binds a store to React once, at module level; the hook it returns gives the whole state, or a slice by a selector.
- **Resume after reload:** `useInitializeTransactionsPool` calls the store's `initializeTransactionsPool` in an effect, on the client and after the store has restored its pool from `localStorage`, so transactions that were pending before a reload are tracked again.
- **Runs once:** the effect depends only on `initializeTransactionsPool`, and the latest `onError` is read without re-running it, so an inline `onError` does not start new trackers on every render.
- **Errors:** a rejected initialization goes to `onError`, or to `console.error` by default; nothing is reported after unmount.
- **Finished transactions:** `useTxFinished` subscribes to the store's "transaction finished" event while the component is mounted and calls `onFinished` for every transaction that reaches `Success`, `Failed` or `Replaced`, also for transactions resumed after a reload, which no longer have the `onSuccess` of `executeTxAction`. The latest `onFinished` is used without subscribing again.

---

## 💾 Installation

```bash
pnpm add @tuwaio/pulsar-react react @tuwaio/pulsar-core @tuwaio/orbit-core zustand immer dayjs
```

> [!IMPORTANT]
> `react` (>=19.2.3) and `zustand` (5.x) are peer dependencies and must be installed alongside `@tuwaio/pulsar-react`. The hooks are used with a store from [`@tuwaio/pulsar-core`](https://pulsar.docs.tuwa.io/packages/pulsar-core), which also needs `@tuwaio/orbit-core`, `immer` and `dayjs`.

---

## 🚀 Usage

Create the store and its hook once, and render the initializer in a component that stays mounted, such as your root providers:

```tsx
'use client';

import { createPulsarStore, type Transaction, type TxAdapter } from '@tuwaio/pulsar-core';
import { createBoundedUseStore, useInitializeTransactionsPool } from '@tuwaio/pulsar-react';

declare const adapter: TxAdapter<Transaction>; // pulsarEvmAdapter(...) or pulsarSolanaAdapter(...)

export const pulsarStore = createPulsarStore<Transaction>({ name: 'pulsar-transactions', adapter });

// In a component: usePulsarStore((state) => state.transactionsPool)
export const usePulsarStore = createBoundedUseStore(pulsarStore);

export function PulsarInitializer() {
  useInitializeTransactionsPool({
    initializeTransactionsPool: pulsarStore.getState().initializeTransactionsPool,
    onError: (error) => console.warn('Could not resume transaction tracking:', error),
  });

  return null;
}
```

With `@tuwaio/pulsar-core` 0.12 and later a transaction already tracked is not tracked twice, so React Strict Mode, which runs effects twice in development, does no harm. The complete setup is in the **[React transaction tracking guide](https://docs.tuwa.io/guides/react-transaction-tracking)**.

React to finished transactions where the data lives, for example to refetch a list once a transaction that changed it succeeds, also after a reload. Use `useTxFinished` for data that must stay correct, and the `onSuccess`, `onError` and `onReplaced` of `executeTxAction` for the interface of the page that sent the transaction (closing a dialog, a message in place); those do not run for transactions resumed after a reload. The comparison is in the [`@tuwaio/pulsar-core` README](https://pulsar.docs.tuwa.io/packages/pulsar-core):

```tsx
'use client';

import { TransactionStatus } from '@tuwaio/pulsar-core';
import { useTxFinished } from '@tuwaio/pulsar-react';

import { pulsarStore } from './pulsarStore';

export function CountersRefresher({ refetch }: { refetch: () => void }) {
  useTxFinished({
    subscribeTxFinished: pulsarStore.getState().subscribeTxFinished,
    onFinished: (tx) => {
      if (tx.status === TransactionStatus.Success) refetch();
    },
  });

  return null;
}
```

---

## 📚 API Reference

Every public export, with signatures and types generated from the source, is documented at **[pulsar.docs.tuwa.io/packages/pulsar-react](https://pulsar.docs.tuwa.io/packages/pulsar-react)**. An export that is not listed there is internal to the TUWA packages and can change in a minor version.

## 📄 License

Licensed under the **Apache-2.0 License**. See the [LICENSE](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-react/LICENSE) file for details.

## Type Aliases

- [ExtractState](/packages/pulsar-react/type-aliases/ExtractState.md)
- [UseInitializeTransactionsPoolParams](/packages/pulsar-react/type-aliases/UseInitializeTransactionsPoolParams.md)
- [UseTxFinishedParams](/packages/pulsar-react/type-aliases/UseTxFinishedParams.md)

## Variables

- [createBoundedUseStore](/packages/pulsar-react/variables/createBoundedUseStore.md)

## Functions

- [useInitializeTransactionsPool](/packages/pulsar-react/functions/useInitializeTransactionsPool.md)
- [useTxFinished](/packages/pulsar-react/functions/useTxFinished.md)

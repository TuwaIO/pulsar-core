/**
 * @file An in-memory store that merges a paginated remote transaction history with the local transaction pool.
 */

import { Immer } from 'immer';
import { createStore } from 'zustand/vanilla';

import {
  ITxInMemoryStore,
  ITxInMemoryStoreParameters,
  Transaction,
  TransactionPool,
  TransactionStatus,
} from '../types';
import { keepsItsResult, provesNothing } from '../utils/mergeTabPools';
import { validateTransaction } from '../utils/transactionValidation';

/**
 * Immer instance of the in-memory store. Auto-freeze is off because the store is updated often and its pool holds
 * objects shared with the persistent store; unlike `setAutoFreeze(false)`, it leaves the global Immer config alone.
 */
const { produce } = new Immer({ autoFreeze: false });

/**
 * Drops remote transactions whose title, description or payload break Pulsar's safety limits.
 *
 * @param remoteTxs - Transactions returned by `getHistory`.
 * @returns The valid transactions.
 */
const filterValidTransactions = <T extends Transaction>(remoteTxs: T[]): T[] =>
  remoteTxs.filter((remoteTx) => {
    try {
      validateTransaction(remoteTx);
      return true;
    } catch (error) {
      console.warn('[Pulsar] Skipped invalid transaction from history:', error);
      return false;
    }
  });

/**
 * Returns `true` when a transaction has already reached its final on-chain state.
 *
 * Terminal transactions should not be overwritten by stale data from a local cache or
 * by a later remote payload that is older than the confirmed state.
 *
 * @param status The current transaction status.
 * @returns `true` if the status is terminal; otherwise, `false`.
 */
const isTerminalStatus = (status?: TransactionStatus): boolean =>
  status === TransactionStatus.Success || status === TransactionStatus.Failed || status === TransactionStatus.Replaced;

/**
 * Safely merges a transaction into the in-memory pool:
 * - a final result stays, except a `Failed` that the chain now answers otherwise, as it may be a server's time limit; a
 *   server's `Replaced` whose reason it does not know is no such answer;
 * - of a pending copy, a local record wins with its fields (the nonce and fees that speed-up and cancel need), and a remote
 *   one only with more confirmations or a result;
 * - a server's `Failed`, or its `Replaced` whose reason it does not know, does not replace a pending copy: only the tracker can
 *   tell then.
 *   When the tracker finishes, its result arrives here through `syncWithLocalPool`.
 *
 * @template T The transaction type.
 * @param pool The target transaction pool.
 * @param tx The transaction to merge into the pool.
 * @param source Where it comes from: the local pool or the remote history.
 * @returns `true` if the transaction was written to the pool; otherwise, `false`.
 */
const mergeTransactionIntoPool = <T extends Transaction>(
  pool: TransactionPool<T>,
  tx: T,
  source: 'local' | 'remote',
): boolean => {
  const existingTx = pool[tx.txKey];

  if (existingTx) {
    if (isTerminalStatus(existingTx.status)) {
      // The local pool is this device's answer from the chain: after a reorganization the original landed, with no trace of the
      // replacement to keep
      if (
        source === 'local' &&
        existingTx.status === TransactionStatus.Replaced &&
        tx.status === TransactionStatus.Success
      ) {
        pool[tx.txKey] = tx;
        return true;
      }
      if (keepsItsResult(existingTx.status, tx.status) || (source === 'remote' && provesNothing(tx))) return false;
      pool[tx.txKey] = { ...existingTx, ...tx, error: tx.error, mightHaveLanded: tx.mightHaveLanded };
      return true;
    }

    if (existingTx.pending) {
      if (source === 'local') {
        pool[tx.txKey] = { ...existingTx, ...tx };
        return true;
      }

      if (isTerminalStatus(tx.status)) {
        if (provesNothing(tx)) return false;
        pool[tx.txKey] = { ...existingTx, ...tx };
        return true;
      }

      // If both are pending, we only update if the new one has more confirmations.
      const newConfirmations = typeof tx.confirmations === 'number' ? tx.confirmations : 0;
      const oldConfirmations = typeof existingTx.confirmations === 'number' ? existingTx.confirmations : 0;

      if (newConfirmations > oldConfirmations) {
        pool[tx.txKey] = { ...existingTx, ...tx };
        return true;
      }

      return false;
    }
  }

  pool[tx.txKey] = tx;
  return true;
};

/**
 * Creates an in-memory store that shows the remote transaction history of a wallet (for example from Quasar) together
 * with the local pool of the persistent store. Nothing in it is persisted. Keep it in sync with the persistent store by
 * calling `syncWithLocalPool` from that store's `subscribe` listener.
 *
 * Merge rules: a transaction that is `Success` or `Replaced` in memory is never overwritten, and a `Failed` one only by
 * `Success` or `Replaced`, as a server's `Failed` may be its own time limit. A pending one is overwritten by a record of the
 * local pool, and by a remote one with a result or more confirmations; a remote `Failed`, or a remote `Replaced` with no
 * `replacedReason` or with `unknown`, leaves it pending until its tracker answers, and such a `Replaced` leaves a `Failed`
 * one as it is. Any other one is overwritten.
 *
 * History pages are validated like `injectExternalPendingTxs` does: transactions whose title, description or payload
 * break the safety limits are skipped with a warning and are not passed to `onHistoryFetched`.
 *
 * Side effects: `fetchInitial` and `fetchNextPage` call `getHistory`, usually a network request. The store uses its
 * own Immer instance without auto-freeze and does not change the global Immer configuration.
 *
 * @template T - The application transaction type.
 * @param params - The store configuration.
 * @param params.localTransactionsPool - The initial pool.
 * @param params.isTxRemoved - Usually `isTxRemoved` of the persistent store: leaves out the pending row of a transaction that a
 * person stopped tracking, also after a page load.
 * @param params.reconcileUnsyncedTransactions - Called by `fetchInitial` before the first page is loaded.
 * @param params.getHistory - Loads one page of the remote history. A `null` result stops loading without changing the
 * pool; a thrown error sets `isError`.
 * @param params.onHistoryFetched - Called in a microtask with the valid transactions of every loaded page.
 * @returns A vanilla Zustand store; bind it to React with `createBoundedUseStore` of `@tuwaio/pulsar-react`.
 */
export function createTxInMemoryStore<T extends Transaction>({
  localTransactionsPool,
  isTxRemoved,
  reconcileUnsyncedTransactions,
  getHistory,
  onHistoryFetched,
}: ITxInMemoryStoreParameters<T>) {
  /**
   * Normalizes loading/error flags before any async request.
   *
   * @param isLoading Whether the store is currently loading.
   */
  const setRequestState = (isLoading: boolean) => {
    return { isLoading, isError: false };
  };

  /**
   * Applies a page response to the in-memory store in a single, consistent way.
   *
   * @param response The paginated response returned by `getHistory`.
   */
  /** The newest request of the first page: another wallet may have connected while an older answer was on its way. */
  let newestRequest = 0;

  const applyHistoryResponse = (response: Awaited<ReturnType<NonNullable<typeof getHistory>>>) => {
    if (!response) return { isLoading: false };

    const validDocs = filterValidTransactions(response.docs);

    // TRIGGER THE BRIDGE: Pass the fetched documents to the external callback
    if (onHistoryFetched) {
      // Use setTimeout or queueMicrotask to avoid blocking the state update render cycle
      queueMicrotask(() => onHistoryFetched!(validDocs));
    }

    return (state: ITxInMemoryStore<T>) =>
      produce(state, (draft) => {
        const pool = draft.transactionsPool as TransactionPool<T>;

        for (const remoteTx of validDocs) {
          if (removedTxKeys.has(remoteTx.txKey) || (remoteTx.pending && isTxRemoved?.(remoteTx.txKey))) continue;
          mergeTransactionIntoPool(pool, remoteTx, 'remote');
        }

        draft.currentPage = response.page;
        draft.hasMore = response.hasNextPage;
        draft.isLoading = false;
      });
  };

  // Removed here, so the next sync or the next page of the history does not bring them back, frozen on pending: their
  // tracker has been stopped
  const removedTxKeys = new Set<string>();

  return createStore<ITxInMemoryStore<T>>()((set, get) => ({
    transactionsPool: localTransactionsPool,
    isLoading: false,
    isError: false,
    hasMore: false,
    currentPage: 1,

    syncWithLocalPool: (localPool) => {
      set((state) =>
        produce(state, (draft) => {
          const pool = draft.transactionsPool as TransactionPool<T>;
          for (const localTx of Object.values(localPool)) {
            if (!removedTxKeys.has(localTx.txKey)) mergeTransactionIntoPool(pool, localTx, 'local');
          }
        }),
      );
    },

    removeTxFromPool: (txKey) => {
      removedTxKeys.add(txKey);
      set((state) =>
        produce(state, (draft) => {
          delete (draft.transactionsPool as TransactionPool<T>)[txKey];
        }),
      );
    },

    fetchInitial: async (walletAddress) => {
      if (!getHistory || !walletAddress) return;

      const request = ++newestRequest;
      // The paging of the wallet before is not this one's: its first page may never come
      set({ ...setRequestState(true), currentPage: 1, hasMore: false });

      if (reconcileUnsyncedTransactions) {
        await reconcileUnsyncedTransactions();
      }

      try {
        const response = await getHistory({ page: 1, walletAddress });
        if (request === newestRequest) set(applyHistoryResponse(response));
      } catch (error) {
        console.error('[Pulsar] Failed to fetch initial transaction history:', error);
        if (request === newestRequest) set({ isLoading: false, isError: true });
      }
    },

    fetchNextPage: async (walletAddress) => {
      const { hasMore, isLoading, currentPage } = get();

      if (!getHistory || !hasMore || isLoading || !walletAddress) return;

      const request = newestRequest;
      set(setRequestState(true));

      try {
        const nextPage = currentPage + 1;
        const response = await getHistory({ page: nextPage, walletAddress });
        if (request === newestRequest) set(applyHistoryResponse(response));
      } catch (error) {
        console.error(`[Pulsar] Failed to fetch transaction history page ${currentPage + 1}:`, error);
        // A failed page of the wallet before says nothing of this one
        if (request === newestRequest) set({ isLoading: false, isError: true });
      }
    },
  }));
}

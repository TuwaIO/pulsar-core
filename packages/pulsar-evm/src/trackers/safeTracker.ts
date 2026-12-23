/**
 * @file The tracker for Safe multisig transactions. It polls the Safe Transaction Service API for the status of a
 * `safeTxHash`.
 */

import { joinUrlPath, normalizeError, OrbitAdapter, toEvmChainId } from '@tuwaio/orbit-core';
import {
  createAbandonCheck,
  createTxUpdater,
  FinalPollingError,
  initializePollingTracker,
  ITxTrackingStore,
  PollingFetcherParams,
  TrackerCallbacks,
  Transaction,
  TransactionStatus,
} from '@tuwaio/pulsar-core';
import dayjs from 'dayjs';
import { Address, getAddress, Hex, isAddress, zeroHash } from 'viem';

import { SafeTransactionServiceUrls } from '../utils/safeConstants';

// =================================================================================================
// 1. TYPES
// =================================================================================================

/**
 * The fields of a multisig transaction returned by the Safe Transaction Service API that the Safe tracker reads.
 */
export type SafeTxStatusResponse = {
  /** The hash of the executed on-chain transaction, or `null` before execution. */
  transactionHash: Hex | null;
  /** The Safe transaction hash (the `txKey` of the tracked transaction). */
  safeTxHash: Hex;
  /** `true` once the multisig transaction has been executed on-chain. */
  isExecuted: boolean;
  /** Whether the execution succeeded; `null` before execution. */
  isSuccessful: boolean | null;
  /** ISO date of the execution, or `null` before execution. */
  executionDate: string | null;
  /** ISO date when the transaction was proposed to the service. */
  submissionDate: string;
  /** ISO date of the last change. */
  modified: string;
  /** The Safe nonce of the transaction. */
  nonce: number;
  /** The number of owner confirmations the Safe needs to execute the transaction (its threshold). */
  confirmationsRequired?: number;
  /** The owner confirmations collected so far. */
  confirmations?: { owner: string }[] | null;
};

/** How long a Safe transaction may stay unexecuted before {@link createSafeFetcher} gives up by default: one day. */
export const SAFE_DEFAULT_PENDING_TIMEOUT_MS = 24 * 60 * 60 * 1000;

/** How long the store's tracker lets the service not know a transaction: a new proposal is indexed with a delay. */
const STORE_NOT_FOUND_GRACE_MS = 10 * 60 * 1000;
/** How often the store's tracker asks once 10 checks in a row failed: a service being down says nothing about a Safe. */
const STORE_RETRY_EVERY_MS = 60_000;

/** How long one request may take, its body included. */
const REQUEST_TIMEOUT_MS = 10_000;

/** Asks the service. A request that takes too long throws like a failed one, or a silent service would hold the tracker. */
const askService = (url: string): Promise<Response> => fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

const HOUR_MS = 60 * 60 * 1000;

/**
 * The polling schedule of the Safe tracker: every 5 s during the first hour of tracking, then every 30 s, since
 * collecting the signatures of several owners can take days.
 *
 * @param elapsedMs - Milliseconds since tracking started.
 * @returns The delay before the next check, in milliseconds.
 */
export const safePollingInterval = (elapsedMs: number): number => (elapsedMs < HOUR_MS ? 5000 : 30000);

/**
 * Describes a duration in whole days, hours or minutes for the error of a stale transaction.
 *
 * @param ms - The duration in milliseconds.
 * @returns For example `a day`, `3 days`, `12 hours` or `30 minutes`.
 */
function describeDuration(ms: number): string {
  const units: [number, string][] = [
    [24 * HOUR_MS, 'day'],
    [HOUR_MS, 'hour'],
    [60 * 1000, 'minute'],
  ];
  for (const [unitMs, unit] of units) {
    if (ms >= unitMs && ms % unitMs === 0) {
      const count = ms / unitMs;
      return count === 1 ? `a ${unit}` : `${count} ${unit}s`;
    }
  }
  return `${Math.round(ms / 1000)} seconds`;
}

/**
 * The options of the Safe tracker.
 */
export type SafeTrackerOptions = {
  /**
   * How long a transaction may stay unexecuted, counted from when it was proposed (`submissionDate`), before the
   * tracker marks it `Failed`. `null` keeps tracking it for as long as the page is open. {@link createSafeFetcher}
   * defaults to one day ({@link SAFE_DEFAULT_PENDING_TIMEOUT_MS}) and {@link safeTrackerForStore} to `null`, as collecting
   * the signatures of several owners can take days.
   */
  pendingTimeoutMs?: number | null;
  /**
   * How long the service may answer 404 for a transaction, in milliseconds from the first such answer, before it counts
   * as a final failure; until then a 404 is a failed attempt. Defaults to 0, final at once, and to 10 minutes in
   * {@link safeTrackerForStore}, as a new proposal is indexed with a delay.
   */
  notFoundGraceMs?: number;
  /**
   * The base URL of the Safe Transaction Service API by chain ID, its `/api/v2` (or `/api/v1`) included, for the networks
   * that should not use {@link SafeTransactionServiceUrls}: your own server, which adds your Safe API key and passes the
   * request on, or a service you host, also on a network Safe does not serve. Never put a key into a page: everybody who
   * opens the page can read it.
   */
  transactionServiceUrls?: Record<number, string>;
};

/** A transaction as the service writes it: the second version of its API gives the nonce as text. */
type SafeTxRecord = Omit<SafeTxStatusResponse, 'nonce'> & { nonce: number | string };

/**
 * The response of the Safe Transaction Service when listing the transactions of a nonce.
 */
type SafeTxSameNonceResponse = {
  count: number;
  results: SafeTxRecord[];
};

// =================================================================================================
// 2. FETCHER IMPLEMENTATION
// =================================================================================================

/** The service to ask about a chain: the URL of the app for it, else that of Safe. */
const serviceUrlOf = (
  chainId: number | undefined,
  { transactionServiceUrls }: Pick<SafeTrackerOptions, 'transactionServiceUrls'>,
): string | undefined =>
  chainId === undefined ? undefined : transactionServiceUrls?.[chainId] || SafeTransactionServiceUrls[chainId];

const statusOf = (record: SafeTxRecord): SafeTxStatusResponse => ({ ...record, nonce: Number(record.nonce) });

/**
 * Creates a fetcher for `initializePollingTracker` from `@tuwaio/pulsar-core` that checks a Safe multisig transaction once
 * through the Safe Transaction Service API of `tx.chainId` (`transactionServiceUrls`, else
 * {@link SafeTransactionServiceUrls}). `tx.txKey` is the `safeTxHash` and `tx.from` the Safe address.
 *
 * Requests: `GET <service>/multisig-transactions/<safeTxHash>/`, and while it is not executed,
 * `GET <service>/safes/<from>/multisig-transactions/?nonce=<nonce>`.
 *
 * - Executed: calls `onSuccess` or `onFailure` (by `isSuccessful`) and stops polling, keeping the transaction.
 * - Another transaction with the same nonce was executed: calls `onReplaced` with it and stops polling, keeping the
 *   transaction.
 * - Still pending `pendingTimeoutMs` after `submissionDate` (one day by default): calls `onFailure` with the status
 *   and stops polling, keeping the transaction. Without a timeout (`null`) it keeps waiting.
 * - The service returns 404 past `notFoundGraceMs`: calls `onFailure()` without a response and stops polling, keeping the
 *   transaction. Within it, a 404 throws like a failed request.
 * - An unsupported chain throws `FinalPollingError` from `@tuwaio/pulsar-core`, so the polling tracker fails at once.
 *   Another failed request, or one without an answer for 10 seconds, throws, so it counts as a failed attempt.
 *
 * @param options - The tracker options.
 * @param options.pendingTimeoutMs - How long the transaction may stay unexecuted; `null` waits without a limit.
 * @param options.notFoundGraceMs - How long a 404 is not final.
 * @param options.transactionServiceUrls - The services to ask instead of those of Safe, by chain ID.
 * @returns The fetcher. Its promise resolves when the check is done.
 */
export const createSafeFetcher = ({
  pendingTimeoutMs = SAFE_DEFAULT_PENDING_TIMEOUT_MS,
  notFoundGraceMs = 0,
  transactionServiceUrls,
}: SafeTrackerOptions = {}) => {
  const firstNotFoundAt = new Map<string, number>();

  return async ({
    tx,
    stopPolling,
    onSuccess,
    onFailure,
    onReplaced,
    onIntervalTick,
  }: PollingFetcherParams<SafeTxStatusResponse, Pick<Transaction, 'txKey' | 'chainId' | 'from'>>): Promise<void> => {
    // Normalize numeric, decimal-string, and CAIP-2 chain IDs (e.g. "eip155:1") before Safe service lookup.
    const baseUrl = serviceUrlOf(toEvmChainId(tx.chainId), { transactionServiceUrls });
    if (!baseUrl) {
      // No later check can change this, unlike a service that is down: it must not poll forever
      throw new FinalPollingError(`Safe Transaction Service URL not found for chainId: ${tx.chainId}`);
    }

    // 1. Fetch the status of the primary transaction (encode txKey to prevent path/query injection).
    const primaryTxResponse = await askService(
      joinUrlPath(baseUrl, `multisig-transactions/${encodeURIComponent(tx.txKey)}/`),
    );
    if (!primaryTxResponse.ok) {
      // Treat 404 as a terminal failure (the service does not know the transaction).
      if (primaryTxResponse.status === 404) {
        if (notFoundGraceMs > 0) {
          const firstAt = firstNotFoundAt.get(tx.txKey) ?? Date.now();
          firstNotFoundAt.set(tx.txKey, firstAt);
          if (Date.now() - firstAt < notFoundGraceMs) {
            throw new Error(`The Safe Transaction Service does not know ${tx.txKey} yet.`);
          }
          firstNotFoundAt.delete(tx.txKey);
        }
        onFailure();
        stopPolling({ withoutRemoving: true });
        return;
      }
      throw new Error(`Safe API responded with status: ${primaryTxResponse.status}`);
    }
    // Known now: a later 404 is judged on its own, not against an indexing delay from days ago
    firstNotFoundAt.delete(tx.txKey);
    const safeStatus = statusOf((await primaryTxResponse.json()) as SafeTxRecord);
    onIntervalTick?.(safeStatus);

    // 2. Check if the primary transaction itself has been executed.
    if (safeStatus.isExecuted) {
      if (safeStatus.isSuccessful === true) {
        // Keep polling until the Safe Transaction Service indexes the executing on-chain transaction hash.
        if (!safeStatus.transactionHash) {
          return;
        }
        onSuccess(safeStatus);
      } else if (safeStatus.isSuccessful === false) {
        onFailure(safeStatus);
      } else {
        // Execution outcome is not indexed yet (isSuccessful === null); keep polling.
        return;
      }
      stopPolling({ withoutRemoving: true });
      return;
    }

    // 3. If still pending, check for replacements.
    // This is necessary because another transaction with the same nonce might have been executed.
    const safeAddress = isAddress(tx.from as Address) ? getAddress(tx.from as Address) : tx.from;
    const nonceTxsResponse = await askService(
      // Checksummed: the service answers nothing for a lower-case address, so a replaced proposal was never seen
      joinUrlPath(
        baseUrl,
        `safes/${encodeURIComponent(safeAddress)}/multisig-transactions/?nonce=${encodeURIComponent(String(safeStatus.nonce))}`,
      ),
    );
    if (!nonceTxsResponse.ok) {
      throw new Error(`Safe API (nonce check) responded with status: ${nonceTxsResponse.status}`);
    }
    const sameNonceTxs = (await nonceTxsResponse.json()) as SafeTxSameNonceResponse;
    // Not our own: it can be executed between the two requests, and the next tick reads that from the first one
    const executedTx = sameNonceTxs.results.find(
      (t) => t.isExecuted && t.safeTxHash.toLowerCase() !== tx.txKey.toLowerCase(),
    );

    if (executedTx) {
      // If an executed transaction exists and it's not ours, our transaction was replaced.
      onReplaced?.(statusOf(executedTx));
      stopPolling({ withoutRemoving: true });
      return;
    }

    // 4. Safeguard: give up on transactions still pending `pendingTimeoutMs` after they were proposed.
    if (pendingTimeoutMs !== null && dayjs().diff(dayjs(safeStatus.submissionDate)) >= pendingTimeoutMs) {
      onFailure(safeStatus);
      stopPolling({ withoutRemoving: true });
    }
  };
};

/**
 * {@link createSafeFetcher} with the default options: gives up one day after the transaction was proposed.
 */
export const safeFetcher = createSafeFetcher();

// =================================================================================================
// 3. STORE-CONNECTED TRACKER
// =================================================================================================

/**
 * Tracks a Safe multisig transaction of the Pulsar store with {@link createSafeFetcher} ({@link safePollingInterval}:
 * the first look 5 s away; then by its age, every 5 s for the first hour, then every 30 s) and writes the results to the
 * store: while it waits, the owner confirmations collected (`confirmations`) and the Safe threshold
 * (`requiredConfirmations`) and the executed transaction `hash`; then `Success`, `Failed` or `Replaced` (with the
 * `safeTxHash` of the executed transaction as `replacedTxHash`) and the execution date as `finishedTimestamp`.
 *
 * A service that cannot be reached says nothing about the Safe: after 10 consecutive failed attempts it keeps asking every
 * minute. Tracking gives up on a 404 that lasts 10 minutes, or when the transaction is still pending `pendingTimeoutMs`
 * after it was proposed (no limit by default); the transaction is then marked `Failed` with an error that says why and
 * `mightHaveLanded: true`, as the owners can still execute it, and it stays in the pool.
 *
 * Side effects: sends requests to the Safe Transaction Service. The callbacks receive the transaction with every update
 * written by the tracker.
 *
 * @template T - The application transaction type.
 * @param params - The transaction, the store members and the callbacks.
 * @param params.tx - The transaction to track; `txKey` is the `safeTxHash` and `from` the Safe address.
 * @param params.updateTxParams - The store's `updateTxParams`.
 * @param params.removeTxFromPool - Not used: failed transactions stay in the pool.
 * @param params.transactionsPool - The store's pool when tracking starts.
 * @param params.onSuccess - Called when the transaction was executed successfully.
 * @param params.onError - Called when the execution failed or tracking gave up.
 * @param params.onReplaced - Called when another transaction with the same nonce was executed.
 * @param params.pendingTimeoutMs - How long the transaction may stay unexecuted (see {@link SafeTrackerOptions}).
 * @param params.notFoundGraceMs - How long a 404 is not final (see {@link SafeTrackerOptions}).
 * @param params.transactionServiceUrls - The services to ask instead of those of Safe, by chain ID (see
 * {@link SafeTrackerOptions}).
 * @param params.isTxTracked - `isTxTracked` of the store: the tracker stops when it says no.
 */
export function safeTrackerForStore<T extends Transaction>({
  tx,
  updateTxParams,
  transactionsPool,
  onSuccess,
  onError,
  onReplaced,
  pendingTimeoutMs = null,
  notFoundGraceMs = STORE_NOT_FOUND_GRACE_MS,
  transactionServiceUrls,
  isTxTracked,
  releaseTrackedTx,
}: Pick<ITxTrackingStore<T>, 'updateTxParams' | 'removeTxFromPool' | 'transactionsPool'> &
  Partial<Pick<ITxTrackingStore<T>, 'isTxTracked'>> & {
    tx: T;
    releaseTrackedTx?: (txKey: string) => void;
  } & TrackerCallbacks<T> &
  SafeTrackerOptions) {
  if (!serviceUrlOf(toEvmChainId(tx.chainId), { transactionServiceUrls })) {
    // A chain without a service to ask is a tracker coverage limitation, not a failed execution:
    // keep the transaction pending instead of failing via FinalPollingError, and release trackedTxKeys so remote
    // sync or another tab can still resolve it.
    console.warn(`[safeTracker] Chain ${tx.chainId} has no Safe Transaction Service URL: ${tx.txKey} stays pending.`);
    releaseTrackedTx?.(tx.txKey);
    return;
  }

  const updateTx = createTxUpdater({ tx, transactionsPool, updateTxParams });

  return initializePollingTracker<SafeTxStatusResponse, T>({
    tx,
    fetcher: createSafeFetcher({ pendingTimeoutMs, notFoundGraceMs, transactionServiceUrls }),
    // By the age of the transaction: each page load put a days-old one back on the 5-second schedule. Only the first look
    // stays 5 seconds away: coming back to a page must not wait out the slow schedule
    pollingInterval: (elapsedMs) =>
      safePollingInterval(elapsedMs < 1000 ? 0 : Date.now() - Number(tx.localTimestamp) * 1000),
    retryForeverEveryMs: STORE_RETRY_EVERY_MS,
    isAbandoned: createAbandonCheck(isTxTracked, tx.txKey),
    // `removeTxFromPool` is not passed: failed transactions stay in the pool as `Failed`.
    onSuccess: (response) => {
      const updatedTx = updateTx({
        status: TransactionStatus.Success,
        pending: false,
        isError: false,
        hash: response.transactionHash ?? undefined,
        finishedTimestamp: response.executionDate ? dayjs(response.executionDate).unix() : undefined,
      });

      if (onSuccess && updatedTx) {
        onSuccess(updatedTx);
      }
    },
    onIntervalTick: (response) => {
      // Only update fields that might change while pending: the signatures collected so far and the threshold.
      updateTx({
        hash: response.transactionHash ?? undefined,
        confirmations: response.confirmations?.length ?? 0,
        requiredConfirmations: response.confirmationsRequired,
      });
    },
    onFailure: (response) => {
      const err = !response
        ? new Error('Safe transaction not found, or tracking failed.')
        : response.isExecuted
          ? new Error('Safe transaction failed or was rejected.')
          : new Error(
              `Safe transaction was not executed within ${describeDuration(pendingTimeoutMs ?? SAFE_DEFAULT_PENDING_TIMEOUT_MS)}.`,
            );
      const updatedTx = updateTx({
        status: TransactionStatus.Failed,
        pending: false,
        isError: true,
        hash: response?.transactionHash ?? undefined,
        error: normalizeError(err),
        // Not executed yet, the owners can still sign and execute it
        ...(!response?.isExecuted && { mightHaveLanded: true }),
        finishedTimestamp: response?.executionDate ? dayjs(response.executionDate).unix() : undefined,
      });
      if (onError && updatedTx) {
        onError(err, updatedTx);
      }
    },
    onReplaced: (response) => {
      const updatedTx = updateTx({
        status: TransactionStatus.Replaced,
        pending: false,
        hash: tx.adapter === OrbitAdapter.EVM ? tx.hash : zeroHash,
        // The `replacedTxHash` is the `safeTxHash` of the transaction that was executed instead.
        replacedTxHash: response.safeTxHash ?? zeroHash,
        finishedTimestamp: response.executionDate ? dayjs(response.executionDate).unix() : undefined,
      });

      if (onReplaced && updatedTx) {
        onReplaced(updatedTx, tx);
      }
    },
  });
}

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

/** How long the service may not know a transaction by default: a new proposal is indexed with a delay. */
const DEFAULT_NOT_FOUND_GRACE_MS = 10 * 60 * 1000;
/** How often the store's tracker asks once 10 checks in a row failed: a service being down says nothing about a Safe. */
const STORE_RETRY_EVERY_MS = 60_000;

/** How long one request may take, its body included. */
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Asks the service. A request that takes too long throws like a failed one, or a silent service would hold the tracker.
 *
 * @param url - The address to ask.
 * @param apiKey - The key of Safe to send with it, if any.
 */
const askService = (url: string, apiKey?: string): Promise<Response> =>
  fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    ...(apiKey && { headers: { Authorization: `Bearer ${apiKey}` } }),
  });

/**
 * Whether an address is on the service of Safe itself, over an encrypted connection: the only one a key of Safe is sent to.
 * A path of the same server, which has no host, is not.
 */
const isSafesOwn = (url: string): boolean => {
  if (!URL.canParse(url)) return false;
  const { protocol, hostname } = new URL(url);
  return protocol === 'https:' && hostname === 'api.safe.global';
};

/**
 * The key as a request can carry it, or `undefined` for none. `fetch` quotes a header it cannot send in its error, so a key
 * with a line break in it, as a copy from a file may have, would stand whole in the log: it is refused here instead.
 */
const sendableKey = (apiKey: string | undefined): string | undefined => {
  const key = apiKey?.trim();
  if (!key) return undefined;
  if (!/^[\x21-\x7e]+$/.test(key)) {
    throw new TypeError('The Safe API key has a character a request cannot carry, such as a line break or a space.');
  }
  return key;
};

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * The polling schedule of the Safe tracker: every 5 s for 5 minutes, every 30 s until an hour has passed, every 2 minutes
 * until a day has, then every 5 minutes. Collecting the signatures of several owners can take days, and without an API key
 * Safe answers 5,000 requests in 30 days to one IP address, for all networks together: a transaction that waits for a whole
 * day takes about 860 of them.
 *
 * @param elapsedMs - Milliseconds since tracking started, or since something last happened to the transaction.
 * @returns The delay before the next check, in milliseconds.
 */
export const safePollingInterval = (elapsedMs: number): number => {
  if (elapsedMs < 5 * MINUTE_MS) return 5000;
  if (elapsedMs < HOUR_MS) return 30_000;
  return elapsedMs < 24 * HOUR_MS ? 2 * MINUTE_MS : 5 * MINUTE_MS;
};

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
    [MINUTE_MS, 'minute'],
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
   * as a final failure; until then a 404 is a failed attempt, so let the polling have enough of them (`maxRetries` of
   * `initializePollingTracker`). Defaults to 10 minutes, as a new proposal is indexed with a delay. With 0 the first 404
   * is final.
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

/**
 * The options of {@link createSafeFetcher}: those of the tracker, and the API key a server may have.
 */
export interface SafeFetcherOptions extends SafeTrackerOptions {
  /**
   * Your API key of Safe, for a fetcher that runs on a server: with one Safe answers more requests than the 5,000 in 30 days
   * it answers one IP address without. It is sent as `Authorization: Bearer` to `https://api.safe.global` alone, never to
   * another address of `transactionServiceUrls`, and no error or warning repeats it. Once Safe refuses the key (401: one
   * that expired or was revoked), the fetcher says so with `console.warn` and goes on without it.
   *
   * Never give it to code that runs in a page: whatever a page sends, everybody who opens the page can read. The adapter
   * and {@link safeTrackerForStore} take no key for that reason.
   */
  apiKey?: string;
}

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
 * Requests: `GET <service>/multisig-transactions/<safeTxHash>/` in the first check, which gives the nonce, and
 * `GET <service>/safes/<from>/multisig-transactions/?nonce=<nonce>` in every check, which holds the transaction and one
 * executed in its place. The nonce is remembered for the `tx` object the fetcher is given: pass the same one each time.
 *
 * - Executed: calls `onSuccess` or `onFailure` (by `isSuccessful`) and stops polling, keeping the transaction.
 * - Another transaction with the same nonce was executed: calls `onReplaced` with it and stops polling, keeping the
 *   transaction.
 * - Still pending `pendingTimeoutMs` after `submissionDate` (one day by default): calls `onFailure` with the status
 *   and stops polling, keeping the transaction. Without a timeout (`null`) it keeps waiting.
 * - The service returns 404 past `notFoundGraceMs` (10 minutes by default): calls `onFailure()` without a response and
 *   stops polling, keeping the transaction. Within it, a 404 throws like a failed request.
 * - An unsupported chain throws `FinalPollingError` from `@tuwaio/pulsar-core`, so the polling tracker fails at once.
 *   Another failed request, or one without an answer for 10 seconds, throws, so it counts as a failed attempt.
 *
 * @param options - The tracker options.
 * @param options.pendingTimeoutMs - How long the transaction may stay unexecuted; `null` waits without a limit.
 * @param options.notFoundGraceMs - How long a 404 is not final.
 * @param options.transactionServiceUrls - The services to ask instead of those of Safe, by chain ID.
 * @param options.apiKey - Your API key of Safe, on a server only (see {@link SafeFetcherOptions}).
 * @returns The fetcher. Its promise resolves when the check is done.
 * @throws TypeError when the key has a character a request cannot carry; the error does not repeat the key.
 */
export const createSafeFetcher = ({
  pendingTimeoutMs = SAFE_DEFAULT_PENDING_TIMEOUT_MS,
  notFoundGraceMs = DEFAULT_NOT_FOUND_GRACE_MS,
  transactionServiceUrls,
  apiKey,
}: SafeFetcherOptions = {}) => {
  const firstNotFoundAt = new Map<string, number>();
  // By the transaction as it is given to every check, so nothing of one that is followed no more stays here
  const nonces = new WeakMap<object, number>();
  let key = sendableKey(apiKey);

  const ask = async (url: string): Promise<Response> => {
    if (!key || !isSafesOwn(url)) return askService(url);
    const response = await askService(url, key);
    if (response.status !== 401) return response;
    // The keys of Safe expire, and it answers without one too: a transaction must not wait for a new key
    key = undefined;
    console.warn('[safeFetcher] Safe refused the API key (401). Going on without it, within the limits for no key.');
    return askService(url);
  };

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

    const isOurs = (t: SafeTxStatusResponse) => t.safeTxHash.toLowerCase() === tx.txKey.toLowerCase();
    const wasExecutedInstead = (t: SafeTxStatusResponse) => t.isExecuted && !isOurs(t);
    const askNonce = async (nonce: number): Promise<SafeTxStatusResponse[]> => {
      // Checksummed: the service refuses a lower-case address, so a replaced proposal was never seen
      const safeAddress = isAddress(tx.from as Address) ? getAddress(tx.from as Address) : tx.from;
      const response = await ask(
        joinUrlPath(baseUrl, `safes/${encodeURIComponent(safeAddress)}/multisig-transactions/?nonce=${nonce}`),
      );
      if (!response.ok) {
        throw new Error(`Safe API (nonce check) responded with status: ${response.status}`);
      }
      return ((await response.json()) as SafeTxSameNonceResponse).results.map(statusOf);
    };

    // 1. Once the nonce is known, its transactions say everything in one request: ours, and one executed in its place.
    const knownNonce = nonces.get(tx);
    const sameNonceTxs = knownNonce === undefined ? undefined : await askNonce(knownNonce);
    let safeStatus = sameNonceTxs?.find(isOurs);
    let executedTx = sameNonceTxs?.find(wasExecutedInstead);

    // 2. Else ask for the transaction itself: the first time, and when the list leaves it out, as it does a proposal no
    // owner has signed (encode txKey to prevent path/query injection).
    if (!safeStatus && !executedTx) {
      const primaryTxResponse = await ask(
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
      safeStatus = statusOf((await primaryTxResponse.json()) as SafeTxRecord);
      nonces.set(tx, safeStatus.nonce);
    }

    if (safeStatus) {
      // Known now: a later 404 is judged on its own, not against an indexing delay from days ago
      firstNotFoundAt.delete(tx.txKey);
      onIntervalTick?.(safeStatus);
    }

    // 3. Check if the primary transaction itself has been executed.
    if (safeStatus?.isExecuted) {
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

    // 4. Check for replacements: another transaction with the same nonce might have been executed. Ours is no such one: it
    // can be executed between the two requests of the first check, and the next check reads that.
    if (safeStatus && !sameNonceTxs) {
      executedTx = (await askNonce(safeStatus.nonce)).find(wasExecutedInstead);
    }
    if (executedTx) {
      onReplaced?.(executedTx);
      stopPolling({ withoutRemoving: true });
      return;
    }

    // 5. Safeguard: give up on transactions still pending `pendingTimeoutMs` after they were proposed.
    if (safeStatus && pendingTimeoutMs !== null && dayjs().diff(dayjs(safeStatus.submissionDate)) >= pendingTimeoutMs) {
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
 * the first look 5 s away; then by the time since it was sent or since another owner signed it) and writes the results to the
 * store: while it waits, the owner confirmations collected (`confirmations`) and the Safe threshold
 * (`requiredConfirmations`) and the executed transaction `hash`; then `Success`, `Failed` or `Replaced` (with the
 * `safeTxHash` of the executed transaction as `replacedTxHash`) and the execution date as `finishedTimestamp`.
 *
 * A service that cannot be reached says nothing about the Safe: after 10 consecutive failed attempts it keeps asking, every
 * minute at most. Tracking gives up on a 404 that lasts 10 minutes, or when the transaction is still pending `pendingTimeoutMs`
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
  notFoundGraceMs = DEFAULT_NOT_FOUND_GRACE_MS,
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
  // The owner who collects the last signature executes the transaction next, and looks at this page for the result
  let lastChangeAt = Number(tx.localTimestamp) * 1000;
  let signatures = tx.confirmations ?? undefined;

  return initializePollingTracker<SafeTxStatusResponse, T>({
    tx,
    fetcher: createSafeFetcher({ pendingTimeoutMs, notFoundGraceMs, transactionServiceUrls }),
    // By the last change of the transaction: each page load put a days-old one back on the 5-second schedule. Only the first
    // look stays 5 seconds away: coming back to a page must not wait out the slow schedule
    pollingInterval: (elapsedMs) => safePollingInterval(elapsedMs < 1000 ? 0 : Date.now() - lastChangeAt),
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
      const collected = response.confirmations?.length ?? 0;
      if (signatures !== undefined && collected !== signatures) lastChangeAt = Date.now();
      signatures = collected;
      // Only update fields that might change while pending: the signatures collected so far and the threshold.
      updateTx({
        hash: response.transactionHash ?? undefined,
        confirmations: collected,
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

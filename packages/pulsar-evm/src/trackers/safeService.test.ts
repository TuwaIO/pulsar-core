/**
 * @file Which address the Safe tracker asks: the service of Safe, or the one an app gives for a network.
 */

import { FinalPollingError, Transaction } from '@tuwaio/pulsar-core';
import { zeroAddress } from 'viem';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { createSafeFetcher, safeTrackerForStore, SafeTxStatusResponse } from './safeTracker';

const SAFE_TX_HASH = `0x${'a'.repeat(64)}` as const;
/** A network Safe has no service for. */
const OTHER_CHAIN = 424_242;

const txOn = (chainId: number) =>
  ({
    txKey: SAFE_TX_HASH,
    from: zeroAddress,
    chainId,
    pending: true,
    localTimestamp: Math.floor(Date.now() / 1000),
  }) as unknown as Transaction;

/** A transaction as the service writes it, its nonce as text. */
const proposal = (overrides: Record<string, unknown> = {}) => ({
  safeTxHash: SAFE_TX_HASH,
  transactionHash: null,
  isExecuted: false,
  isSuccessful: null,
  executionDate: null,
  submissionDate: new Date().toISOString(),
  modified: new Date().toISOString(),
  nonce: '7',
  ...overrides,
});

const asked = () => vi.mocked(fetch).mock.calls.map(([url]) => String(url));
const answer = (body: unknown) => ({ ok: true, json: async () => body }) as Response;

describe('the address the Safe tracker asks', () => {
  const callbacks = {
    onSuccess: vi.fn<(response: SafeTxStatusResponse) => void>(),
    onFailure: vi.fn<(response?: SafeTxStatusResponse) => void>(),
    onReplaced: vi.fn<(response: SafeTxStatusResponse) => void>(),
    onIntervalTick: vi.fn<(response: SafeTxStatusResponse) => void>(),
    stopPolling: vi.fn(),
  };
  let sameNonce: unknown[];

  beforeEach(() => {
    vi.clearAllMocks();
    sameNonce = [proposal()];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => answer(url.includes('?nonce=') ? { results: sameNonce } : proposal())),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  test('is the one the app gives for the network, and that of Safe for any other', async () => {
    const fetcher = createSafeFetcher({ transactionServiceUrls: { 1: 'https://shop.example/safe/eth/api/v2' } });

    await fetcher({ tx: txOn(1), ...callbacks });
    expect(asked()).toEqual([
      `https://shop.example/safe/eth/api/v2/multisig-transactions/${SAFE_TX_HASH}/`,
      `https://shop.example/safe/eth/api/v2/safes/${zeroAddress}/multisig-transactions/?nonce=7`,
    ]);

    vi.mocked(fetch).mockClear();
    await fetcher({ tx: txOn(8453), ...callbacks });
    expect(asked()[0]).toBe(`https://api.safe.global/tx-service/base/api/v2/multisig-transactions/${SAFE_TX_HASH}/`);
  });

  test('may end in a slash', async () => {
    const fetcher = createSafeFetcher({ transactionServiceUrls: { 1: 'https://shop.example/safe/' } });

    await fetcher({ tx: txOn(1), ...callbacks });

    expect(asked()).toEqual([
      `https://shop.example/safe/multisig-transactions/${SAFE_TX_HASH}/`,
      `https://shop.example/safe/safes/${zeroAddress}/multisig-transactions/?nonce=7`,
    ]);
  });

  test('opens a network Safe has no service for', async () => {
    await expect(createSafeFetcher()({ tx: txOn(OTHER_CHAIN), ...callbacks })).rejects.toBeInstanceOf(
      FinalPollingError,
    );

    const fetcher = createSafeFetcher({ transactionServiceUrls: { [OTHER_CHAIN]: 'https://safe.example/api/v1' } });
    await fetcher({ tx: txOn(OTHER_CHAIN), ...callbacks });

    expect(asked()[0]).toBe(`https://safe.example/api/v1/multisig-transactions/${SAFE_TX_HASH}/`);
  });

  test('is used by the tracker of the store, on such a network too', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const releaseTrackedTx = vi.fn();
    const tx = txOn(OTHER_CHAIN);
    const store = {
      tx,
      transactionsPool: { [tx.txKey]: tx },
      updateTxParams: vi.fn(),
      removeTxFromPool: vi.fn(),
      releaseTrackedTx,
    };

    safeTrackerForStore(store);
    expect(releaseTrackedTx).toHaveBeenCalledWith(tx.txKey);
    expect(warned).toHaveBeenCalledTimes(1);

    safeTrackerForStore({ ...store, transactionServiceUrls: { [OTHER_CHAIN]: 'https://safe.example/api/v1' } });
    await vi.advanceTimersByTimeAsync(5000);

    expect(asked()[0]).toBe(`https://safe.example/api/v1/multisig-transactions/${SAFE_TX_HASH}/`);
    expect(releaseTrackedTx).toHaveBeenCalledTimes(1);
    expect(warned).toHaveBeenCalledTimes(1);
    warned.mockRestore();
  });

  // The type says a number, and an app may compare it
  test('gives the nonce as a number, whichever way the service writes it', async () => {
    const executed = proposal({ safeTxHash: `0x${'b'.repeat(64)}`, isExecuted: true, isSuccessful: true });
    sameNonce = [proposal(), executed];

    await createSafeFetcher()({ tx: txOn(1), ...callbacks });

    expect(callbacks.onIntervalTick.mock.lastCall?.[0].nonce).toBe(7);
    expect(callbacks.onReplaced.mock.lastCall?.[0]).toEqual({ ...executed, nonce: 7 });
  });
});

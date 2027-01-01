/**
 * @file How often the Safe tracker asks. Without an API key the service of Safe answers 5,000 requests in 30 days to one
 * IP address, for all networks together, and a transaction can wait days for its owners.
 */

import { Transaction, TransactionStatus } from '@tuwaio/pulsar-core';
import { Hex, zeroAddress } from 'viem';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { createSafeFetcher, safePollingInterval, safeTrackerForStore, SafeTxStatusResponse } from './safeTracker';

const OURS = `0x${'a'.repeat(64)}` as Hex;
const RIVAL = `0x${'b'.repeat(64)}` as Hex;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const record = (overrides: Record<string, unknown> = {}) => ({
  safeTxHash: OURS,
  transactionHash: null,
  isExecuted: false,
  isSuccessful: null,
  executionDate: null,
  submissionDate: new Date().toISOString(),
  modified: new Date().toISOString(),
  nonce: '7',
  confirmationsRequired: 2,
  confirmations: [{ owner: zeroAddress }],
  ...overrides,
});
const executed = (safeTxHash: Hex) =>
  record({ safeTxHash, isExecuted: true, isSuccessful: true, transactionHash: `0x${'c'.repeat(64)}` });

/** What the service knows: the transactions it lists for the nonce, and those it gives by their hash. */
let listed: ReturnType<typeof record>[];
let known: ReturnType<typeof record>[];
let down: number | undefined;

const asked = () => vi.mocked(fetch).mock.calls.map(([url]) => (String(url).includes('?nonce=') ? 'nonce' : 'hash'));

beforeEach(() => {
  down = undefined;
  listed = [record()];
  known = [record()];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (down) return { ok: false, status: down };
      if (url.includes('?nonce=')) return { ok: true, json: async () => ({ results: listed }) };
      const found = known.find((one) => url.includes(one.safeTxHash));
      return found ? { ok: true, json: async () => found } : { ok: false, status: 404 };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('one check of a Safe transaction', () => {
  const callbacks = {
    onSuccess: vi.fn<(response: SafeTxStatusResponse) => void>(),
    onFailure: vi.fn<(response?: SafeTxStatusResponse) => void>(),
    onReplaced: vi.fn<(response: SafeTxStatusResponse) => void>(),
    onIntervalTick: vi.fn<(response: SafeTxStatusResponse) => void>(),
    stopPolling: vi.fn(),
  };
  const tx = { txKey: OURS, from: zeroAddress, chainId: 1 };
  const check = (fetcher: ReturnType<typeof createSafeFetcher>, one = tx) => {
    vi.mocked(fetch).mockClear();
    return fetcher({ tx: one, ...callbacks });
  };

  beforeEach(() => vi.clearAllMocks());

  // The transactions of a nonce hold ours and whatever was executed in its place
  test('is one request once its nonce is known', async () => {
    const fetcher = createSafeFetcher({ pendingTimeoutMs: null });

    await check(fetcher);
    expect(asked()).toEqual(['hash', 'nonce']);

    listed = [record({ confirmations: [{ owner: zeroAddress }, { owner: OURS }] })];
    await check(fetcher);
    expect(asked()).toEqual(['nonce']);
    expect(callbacks.onIntervalTick.mock.lastCall?.[0].confirmations).toHaveLength(2);
    expect(callbacks.stopPolling).not.toHaveBeenCalled();
  });

  test('sees its execution in that one request', async () => {
    const fetcher = createSafeFetcher();
    await check(fetcher);

    listed = [executed(OURS)];
    await check(fetcher);

    expect(asked()).toEqual(['nonce']);
    expect(callbacks.onSuccess.mock.lastCall?.[0].safeTxHash).toBe(OURS);
    expect(callbacks.onReplaced).not.toHaveBeenCalled();
    expect(callbacks.stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
  });

  test('sees another transaction executed in its place in that one request', async () => {
    const fetcher = createSafeFetcher();
    await check(fetcher);

    listed = [record(), executed(RIVAL)];
    await check(fetcher);

    expect(asked()).toEqual(['nonce']);
    expect(callbacks.onReplaced.mock.lastCall?.[0].safeTxHash).toBe(RIVAL);
    expect(callbacks.onSuccess).not.toHaveBeenCalled();
    expect(callbacks.stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
  });

  // The list leaves out a proposal no owner has signed yet, and one the owners deleted
  test('asks for the transaction itself when the list does not hold it', async () => {
    const fetcher = createSafeFetcher({ notFoundGraceMs: 0 });
    await check(fetcher);

    listed = [record({ safeTxHash: RIVAL })];
    await check(fetcher);
    expect(asked()).toEqual(['nonce', 'hash']);
    expect(callbacks.onFailure).not.toHaveBeenCalled();
    expect(callbacks.onIntervalTick).toHaveBeenCalledTimes(2);

    known = [];
    await check(fetcher);
    expect(asked()).toEqual(['nonce', 'hash']);
    expect(callbacks.onFailure).toHaveBeenCalledWith();
    expect(callbacks.stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
  });

  test('says replaced, not failed, of a transaction the service dropped once another was executed', async () => {
    const fetcher = createSafeFetcher();
    await check(fetcher);

    listed = [executed(RIVAL)];
    known = [];
    await check(fetcher);

    expect(callbacks.onReplaced.mock.lastCall?.[0].safeTxHash).toBe(RIVAL);
    expect(callbacks.onFailure).not.toHaveBeenCalled();
  });

  test('keeps the nonce of each transaction apart: one fetcher can follow many', async () => {
    const fetcher = createSafeFetcher();
    await check(fetcher);

    const other = { ...tx, txKey: RIVAL };
    known = [record({ safeTxHash: RIVAL, nonce: '9' })];
    listed = [record({ safeTxHash: RIVAL, nonce: '9' })];
    await check(fetcher, other);
    expect(asked()).toEqual(['hash', 'nonce']);
    expect(String(vi.mocked(fetch).mock.lastCall?.[0])).toContain('?nonce=9');

    listed = [record()];
    await check(fetcher);
    expect(String(vi.mocked(fetch).mock.lastCall?.[0])).toContain('?nonce=7');
  });

  test('is a failed attempt when the list does not answer', async () => {
    const fetcher = createSafeFetcher();
    await check(fetcher);

    down = 429;
    await expect(check(fetcher)).rejects.toThrow('429');
    expect(asked()).toEqual(['nonce']);
    expect(callbacks.onFailure).not.toHaveBeenCalled();
  });
});

describe('the schedule of a Safe transaction', () => {
  test('slows down with the time it takes', () => {
    expect([0, 5 * MINUTE - 1].map(safePollingInterval)).toEqual([5000, 5000]);
    expect([5 * MINUTE, HOUR - 1].map(safePollingInterval)).toEqual([30_000, 30_000]);
    expect([HOUR, DAY - 1].map(safePollingInterval)).toEqual([2 * MINUTE, 2 * MINUTE]);
    expect([DAY, 30 * DAY].map(safePollingInterval)).toEqual([5 * MINUTE, 5 * MINUTE]);
  });

  const follow = (saved: { ageMs?: number; confirmations?: number } = {}) => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const tx = {
      txKey: OURS,
      from: zeroAddress,
      chainId: 1,
      pending: true,
      localTimestamp: Math.floor((Date.now() - (saved.ageMs ?? 0)) / 1000),
      confirmations: saved.confirmations,
    } as unknown as Transaction;
    const updateTxParams = vi.fn();
    safeTrackerForStore({ tx, transactionsPool: { [OURS]: tx }, updateTxParams, removeTxFromPool: vi.fn() });
    return updateTxParams;
  };

  test('leaves room in the month for other transactions of the same address', async () => {
    follow();
    await vi.advanceTimersByTimeAsync(DAY);
    expect(vi.mocked(fetch).mock.calls.length).toBeLessThan(900);

    await vi.advanceTimersByTimeAsync(6 * DAY);
    expect(vi.mocked(fetch).mock.calls.length).toBeLessThan(2600);
  });

  // The person who collects the last signature executes the transaction next, and looks at this page for the result
  test('asks often again once another owner has signed', async () => {
    const updateTxParams = follow();
    await vi.advanceTimersByTimeAsync(3 * HOUR);

    listed = [record({ confirmations: [{ owner: zeroAddress }, { owner: OURS }] })];
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(updateTxParams.mock.lastCall?.[1]).toMatchObject({ confirmations: 2 });

    listed = [executed(OURS)];
    await vi.advanceTimersByTimeAsync(5000);
    expect(updateTxParams.mock.lastCall?.[1]).toMatchObject({ status: TransactionStatus.Success });
  });

  test.each([
    ['has not read it before', undefined],
    ['read the same signatures before', 1],
  ])('is not started anew by a page that %s', async (_name, confirmations) => {
    follow({ ageMs: 3 * DAY, confirmations });
    await vi.advanceTimersByTimeAsync(5000);
    expect(asked()).toEqual(['hash', 'nonce']);

    await vi.advanceTimersByTimeAsync(5 * MINUTE - 1);
    expect(asked()).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked()).toHaveLength(3);
  });

  test('is started anew by a signature that came while the page was closed', async () => {
    follow({ ageMs: 3 * DAY, confirmations: 0 });
    await vi.advanceTimersByTimeAsync(5000);

    await vi.advanceTimersByTimeAsync(5000);
    expect(asked()).toEqual(['hash', 'nonce', 'nonce']);
  });

  // Used up, the allowance answers 429 to the end of the month: asking faster than a working service would be asked helps nobody
  test('does not ask more often when it is refused', async () => {
    follow();
    await vi.advanceTimersByTimeAsync(2 * DAY);

    down = 429;
    vi.mocked(fetch).mockClear();
    await vi.advanceTimersByTimeAsync(10 * HOUR);
    expect(vi.mocked(fetch).mock.calls.length).toBeLessThanOrEqual(10 * 12);
  });
});

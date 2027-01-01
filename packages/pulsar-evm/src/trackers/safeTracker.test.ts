/**
 * @file Unit tests for the Safe transaction tracker.
 * This file tests the core fetcher logic (`safeFetcher`) and the store integration (`safeTrackerForStore`).
 * It mocks the Safe Transaction Service API responses to ensure tests are deterministic.
 * @vitest-environment jsdom
 */

import {
  FinalPollingError,
  initializePollingTracker,
  ITxTrackingStore,
  PollingFetcherParams,
  TrackerCallbacks,
  Transaction,
  TransactionStatus,
} from '@tuwaio/pulsar-core';
import dayjs from 'dayjs';
import { Hex, zeroAddress, zeroHash } from 'viem';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { createSafeFetcher, safeFetcher, safeTrackerForStore, SafeTxStatusResponse } from './safeTracker';

// Mock the core polling utility.
vi.mock('@tuwaio/pulsar-core', async (importActual) => {
  const original = await importActual<typeof import('@tuwaio/pulsar-core')>();
  return {
    ...original,
    initializePollingTracker: vi.fn(),
  };
});

// --- Test Data and Helpers ---

const mockTxKey = '0x91d23240ffbf66a85d3e6057ca9d7826b47de1095a0e85f3d65a113ddfe48ee9' as Hex;

const mockTx = {
  txKey: mockTxKey,
  from: zeroAddress,
  chainId: 1,
} as unknown as Transaction;

const createMockSafeResponse = (overrides: Partial<SafeTxStatusResponse> = {}): SafeTxStatusResponse => ({
  transactionHash: zeroHash,
  safeTxHash: mockTxKey,
  isExecuted: false,
  isSuccessful: null,
  submissionDate: dayjs().toISOString(),
  executionDate: null,
  modified: dayjs().toISOString(),
  nonce: 1,
  ...overrides,
});

type MockParams = Pick<ITxTrackingStore<Transaction>, 'updateTxParams' | 'removeTxFromPool' | 'transactionsPool'> &
  TrackerCallbacks<Transaction> & { tx: Transaction };

describe('safeTrackerForStore', () => {
  let mockParams: MockParams;

  beforeEach(() => {
    mockParams = {
      tx: mockTx,
      transactionsPool: { [mockTx.txKey]: mockTx },
      updateTxParams: vi.fn() as unknown as ITxTrackingStore<Transaction>['updateTxParams'],
      onSuccess: vi.fn() as unknown as TrackerCallbacks<Transaction>['onSuccess'],
      onError: vi.fn() as unknown as TrackerCallbacks<Transaction>['onError'],
      onReplaced: vi.fn() as unknown as TrackerCallbacks<Transaction>['onReplaced'],
      removeTxFromPool: vi.fn() as unknown as ITxTrackingStore<Transaction>['removeTxFromPool'],
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test('should call initializePollingTracker with the correct fetcher', async () => {
    safeTrackerForStore(mockParams);

    expect(initializePollingTracker).toHaveBeenCalledTimes(1);
    expect(vi.mocked(initializePollingTracker).mock.calls[0][0].fetcher).toEqual(expect.any(Function));
    // Failed transactions stay in the pool.
    expect(vi.mocked(initializePollingTracker).mock.calls[0][0].removeTxFromPool).toBeUndefined();
  });

  test('should explain a stale transaction in the error', () => {
    safeTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    config.onFailure(createMockSafeResponse({ isExecuted: false }));

    expect(mockParams.onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Safe transaction was not executed within a day.' }),
      expect.objectContaining({ status: TransactionStatus.Failed, pending: false }),
    );
    expect(mockParams.removeTxFromPool).not.toHaveBeenCalled();
  });

  test('says a failed proposal might still land unless the Safe has executed it', () => {
    safeTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];
    const written = () => vi.mocked(mockParams.updateTxParams).mock.lastCall?.[1];

    config.onFailure(createMockSafeResponse({ isExecuted: true, isSuccessful: false }));
    expect(written()).toMatchObject({ status: TransactionStatus.Failed });
    expect(written()).not.toHaveProperty('mightHaveLanded');

    // The owners can go on signing it, and a service that does not know it says nothing about the chain
    config.onFailure(createMockSafeResponse({ isExecuted: false }));
    expect(written()).toMatchObject({ status: TransactionStatus.Failed, mightHaveLanded: true });
    config.onFailure();
    expect(written()).toMatchObject({ status: TransactionStatus.Failed, mightHaveLanded: true });
  });

  test('should call user onSuccess callback when transaction succeeds', () => {
    safeTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    const mockResponse = createMockSafeResponse({ isExecuted: true, isSuccessful: true });
    config.onSuccess(mockResponse);

    expect(mockParams.updateTxParams).toHaveBeenCalledWith(
      mockTx.txKey,
      expect.objectContaining({
        status: TransactionStatus.Success,
        pending: false,
        isError: false,
      }),
    );
    expect(mockParams.onSuccess).toHaveBeenCalledWith(expect.objectContaining({ txKey: mockTx.txKey }));
  });

  test('should call user onError callback when transaction fails', () => {
    safeTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    const mockResponse = createMockSafeResponse({ isExecuted: true, isSuccessful: false });
    config.onFailure(mockResponse);

    expect(mockParams.updateTxParams).toHaveBeenCalledWith(
      mockTx.txKey,
      expect.objectContaining({
        status: TransactionStatus.Failed,
        pending: false,
        isError: true,
      }),
    );
    expect(mockParams.onError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ txKey: mockTx.txKey }),
    );
  });

  test('should call user onReplaced callback when transaction is replaced', () => {
    safeTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    const mockResponse = createMockSafeResponse({
      isExecuted: true,
      isSuccessful: true,
      safeTxHash: '0xREPLACED_SAFE_TX_HASH' as Hex,
    });
    config.onReplaced?.(mockResponse);

    expect(mockParams.updateTxParams).toHaveBeenCalledWith(
      mockTx.txKey,
      expect.objectContaining({
        status: TransactionStatus.Replaced,
        pending: false,
      }),
    );
    expect(mockParams.onReplaced).toHaveBeenCalledWith(expect.objectContaining({ txKey: mockTx.txKey }), mockTx);
  });

  test('should leave transaction pending without starting polling when Safe chain is unsupported', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const releaseTrackedTx = vi.fn();

    safeTrackerForStore({
      ...mockParams,
      tx: { ...mockTx, chainId: 999_999 },
      releaseTrackedTx,
    });

    expect(initializePollingTracker).not.toHaveBeenCalled();
    expect(mockParams.updateTxParams).not.toHaveBeenCalled();
    expect(mockParams.onError).not.toHaveBeenCalled();
    expect(releaseTrackedTx).toHaveBeenCalledWith(mockTx.txKey);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test.each(['eip155:1', '1'])(
    'should normalize string chainId %s via toEvmChainId before starting polling',
    (stringChainId) => {
      safeTrackerForStore({
        ...mockParams,
        tx: { ...mockTx, chainId: stringChainId },
      });

      expect(initializePollingTracker).toHaveBeenCalledTimes(1);
    },
  );
});

// Each check of a new transaction takes an object of its own: the fetcher remembers the nonce of the one it was given
describe('safeFetcher', () => {
  let pollingCallbacks: Omit<PollingFetcherParams<SafeTxStatusResponse, Transaction>, 'tx'>;

  beforeEach(() => {
    global.fetch = vi.fn();
    pollingCallbacks = {
      onSuccess: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['onSuccess'],
      onFailure: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['onFailure'],
      onReplaced: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['onReplaced'],
      onIntervalTick: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['onIntervalTick'],
      stopPolling: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['stopPolling'],
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test('should call onSuccess if primary tx is executed successfully', async () => {
    const primaryResponse = createMockSafeResponse({ isExecuted: true, isSuccessful: true });
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => primaryResponse,
    } as Response);

    await safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onSuccess).toHaveBeenCalledWith(primaryResponse);
    expect(fetch).toHaveBeenCalledTimes(1); // Should not make the second API call
  });

  test.each(['eip155:1', '1'])(
    'should normalize string chainId %s via toEvmChainId when looking up the Safe service URL',
    async (stringChainId) => {
      const primaryResponse = createMockSafeResponse({ isExecuted: true, isSuccessful: true });
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => primaryResponse,
      } as Response);

      await safeFetcher({ tx: { ...mockTx, chainId: stringChainId }, ...pollingCallbacks });

      expect(pollingCallbacks.onSuccess).toHaveBeenCalledWith(primaryResponse);
      expect(fetch).toHaveBeenCalledWith(
        `https://api.safe.global/tx-service/eth/api/v2/multisig-transactions/${mockTxKey}/`,
        expect.anything(),
      );
    },
  );

  test('should keep polling when executed response reports success without transactionHash', async () => {
    const primaryResponse = createMockSafeResponse({
      isExecuted: true,
      isSuccessful: true,
      transactionHash: null,
    });
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => primaryResponse,
    } as Response);

    await safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onSuccess).not.toHaveBeenCalled();
    expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();
    expect(pollingCallbacks.stopPolling).not.toHaveBeenCalled();
    expect(pollingCallbacks.onIntervalTick).toHaveBeenCalledWith(primaryResponse);
  });

  test('should keep polling when executed response has not indexed isSuccessful yet', async () => {
    const primaryResponse = createMockSafeResponse({
      isExecuted: true,
      isSuccessful: null,
      transactionHash: null,
    });
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => primaryResponse,
    } as Response);

    await safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onSuccess).not.toHaveBeenCalled();
    expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();
    expect(pollingCallbacks.stopPolling).not.toHaveBeenCalled();
  });

  test('should encode txKey via encodeURIComponent when requesting Safe Transaction Service', async () => {
    const primaryResponse = createMockSafeResponse({ isExecuted: true, isSuccessful: true });
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => primaryResponse,
    } as Response);

    const trickyKey = '../other?foo=bar';
    await safeFetcher({ tx: { ...mockTx, txKey: trickyKey }, ...pollingCallbacks });

    expect(fetch).toHaveBeenCalledWith(
      `https://api.safe.global/tx-service/eth/api/v2/multisig-transactions/${encodeURIComponent(trickyKey)}/`,
      expect.anything(),
    );
  });

  test('should call onFailure if primary tx is executed but failed', async () => {
    const primaryResponse = createMockSafeResponse({ isExecuted: true, isSuccessful: false });
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => primaryResponse,
    } as Response);

    await safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onFailure).toHaveBeenCalledWith(primaryResponse);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('should call onReplaced if another tx with same nonce is executed', async () => {
    const primaryResponse = createMockSafeResponse({ isExecuted: false }); // Our tx is pending
    const executedTx = createMockSafeResponse({
      isExecuted: true,
      isSuccessful: true,
      safeTxHash: '0xREPLACED_SAFE_TX_HASH' as Hex,
    });

    vi.mocked(fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => primaryResponse } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [executedTx] }) } as Response);

    await safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onReplaced).toHaveBeenCalledWith(executedTx);
    expect(pollingCallbacks.onSuccess).not.toHaveBeenCalled();
    expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();
  });

  test('should only call onIntervalTick if tx is still pending and not replaced', async () => {
    const primaryResponse = createMockSafeResponse({ isExecuted: false });

    vi.mocked(fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => primaryResponse } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [primaryResponse] }) } as Response);

    await safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onIntervalTick).toHaveBeenCalledWith(primaryResponse);
    expect(pollingCallbacks.onSuccess).not.toHaveBeenCalled();
    expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();
    expect(pollingCallbacks.onReplaced).not.toHaveBeenCalled();
  });

  test('should fail and stop, keeping the transaction, for a stale pending transaction', async () => {
    const oldDate = dayjs().subtract(2, 'days').toISOString();
    const primaryResponse = createMockSafeResponse({ isExecuted: false, submissionDate: oldDate });

    vi.mocked(fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => primaryResponse } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [primaryResponse] }) } as Response);

    await safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onFailure).toHaveBeenCalledWith(primaryResponse);
    expect(pollingCallbacks.stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
  });

  test('without a grace the first 404 is final, and the transaction is kept', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 404 } as Response);

    await createSafeFetcher({ notFoundGraceMs: 0 })({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onFailure).toHaveBeenCalledWith();
    expect(pollingCallbacks.stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
  });

  // A new proposal is indexed with a delay, so for the first ten minutes a 404 is a failed attempt
  test.each([
    ['createSafeFetcher()', () => createSafeFetcher(), 600_000],
    ['safeFetcher', () => safeFetcher, 600_000],
    ['its own grace', () => createSafeFetcher({ notFoundGraceMs: 60_000 }), 60_000],
  ])('a 404 is final only after the grace: %s', async (_name, create, grace) => {
    vi.useFakeTimers();
    try {
      const fetcher = create();
      vi.mocked(fetch).mockResolvedValue({ ok: false, status: 404 } as Response);

      await expect(fetcher({ tx: mockTx, ...pollingCallbacks })).rejects.toThrow(/does not know/);
      expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(grace - 1_000);
      await expect(fetcher({ tx: mockTx, ...pollingCallbacks })).rejects.toThrow(/does not know/);

      await vi.advanceTimersByTimeAsync(2_000);
      await fetcher({ tx: mockTx, ...pollingCallbacks });
      expect(pollingCallbacks.onFailure).toHaveBeenCalledWith();
      expect(pollingCallbacks.stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
    } finally {
      vi.useRealTimers();
    }
  });

  test('one late 404 after the service knew the transaction starts its own grace', async () => {
    vi.useFakeTimers();
    try {
      const fetcher = createSafeFetcher({ notFoundGraceMs: 600_000 });
      const pending = createMockSafeResponse({ isExecuted: false });
      vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 404 } as Response);
      await expect(fetcher({ tx: mockTx, ...pollingCallbacks })).rejects.toThrow(/does not know/);

      vi.mocked(fetch)
        .mockResolvedValueOnce({ ok: true, json: async () => pending } as Response)
        .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [] }) } as Response);
      await fetcher({ tx: mockTx, ...pollingCallbacks });

      await vi.advanceTimersByTimeAsync(3 * 24 * 60 * 60 * 1000);
      vi.mocked(fetch)
        .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [] }) } as Response)
        .mockResolvedValueOnce({ ok: false, status: 404 } as Response);
      await expect(fetcher({ tx: mockTx, ...pollingCallbacks })).rejects.toThrow(/does not know/);
      expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test('a chain the service does not cover is final: no later check can change it', async () => {
    await expect(safeFetcher({ tx: { ...mockTx, chainId: 424242 }, ...pollingCallbacks })).rejects.toBeInstanceOf(
      FinalPollingError,
    );
  });

  test('its own execution between the two requests is not a replacement', async () => {
    const primaryResponse = createMockSafeResponse({ isExecuted: false });
    const own = createMockSafeResponse({
      isExecuted: true,
      isSuccessful: true,
      safeTxHash: mockTx.txKey.toUpperCase().replace('0X', '0x') as Hex,
    });
    vi.mocked(fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => primaryResponse } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [own] }) } as Response);

    await safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks });

    expect(pollingCallbacks.onReplaced).not.toHaveBeenCalled();
    expect(pollingCallbacks.stopPolling).not.toHaveBeenCalled();
  });

  test('should throw an error if the primary fetch fails', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 500 } as Response);

    await expect(safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks })).rejects.toThrow();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(pollingCallbacks.onSuccess).not.toHaveBeenCalled();
  });

  // The tracker asks again only once a request has ended, and a browser keeps one with no answer open for minutes
  test.each([
    ['the transaction', []],
    ['the other transactions of its nonce', [{ ok: true, json: async () => createMockSafeResponse() } as Response]],
  ])('counts a request for %s that stays without an answer as a failed attempt', async (_name, answered) => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new Error('timed out')), ms);
      return controller.signal;
    });
    vi.mocked(fetch).mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason as Error));
        }),
    );
    for (const answer of answered) vi.mocked(fetch).mockResolvedValueOnce(answer);

    try {
      let failed: unknown;
      void safeFetcher({ tx: { ...mockTx }, ...pollingCallbacks }).catch((error: unknown) => (failed = error));
      await vi.advanceTimersByTimeAsync(9_999);
      expect(failed).toBeUndefined();
      await vi.advanceTimersByTimeAsync(1);
      expect(failed).toEqual(new Error('timed out'));
      expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();
      expect(pollingCallbacks.stopPolling).not.toHaveBeenCalled();
    } finally {
      timeout.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe('Safe transactions of multi-owner Safes', () => {
  const pendingFor = (days: number) =>
    createMockSafeResponse({ isExecuted: false, submissionDate: dayjs().subtract(days, 'day').toISOString() });

  let pollingCallbacks: Omit<PollingFetcherParams<SafeTxStatusResponse, Transaction>, 'tx'>;

  const respondPending = (response: SafeTxStatusResponse) =>
    vi
      .mocked(fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => response } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [response] }) } as Response);

  beforeEach(() => {
    global.fetch = vi.fn();
    pollingCallbacks = {
      onSuccess: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['onSuccess'],
      onFailure: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['onFailure'],
      onReplaced: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['onReplaced'],
      onIntervalTick: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['onIntervalTick'],
      stopPolling: vi.fn() as PollingFetcherParams<SafeTxStatusResponse, Transaction>['stopPolling'],
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test('keeps waiting past a day without a timeout', async () => {
    respondPending(pendingFor(10));

    await createSafeFetcher({ pendingTimeoutMs: null })({ tx: mockTx, ...pollingCallbacks });

    expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();
    expect(pollingCallbacks.stopPolling).not.toHaveBeenCalled();
  });

  test('gives up only after the configured time', async () => {
    const threeDays = 3 * 24 * 60 * 60 * 1000;
    respondPending(pendingFor(2));
    await createSafeFetcher({ pendingTimeoutMs: threeDays })({ tx: mockTx, ...pollingCallbacks });
    expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();

    respondPending(pendingFor(4));
    await createSafeFetcher({ pendingTimeoutMs: threeDays })({ tx: mockTx, ...pollingCallbacks });
    expect(pollingCallbacks.onFailure).toHaveBeenCalledTimes(1);
    expect(pollingCallbacks.stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
  });

  test('the store tracker uses the timeout it is given', async () => {
    const params = {
      tx: mockTx,
      transactionsPool: { [mockTx.txKey]: mockTx },
      updateTxParams: vi.fn() as unknown as ITxTrackingStore<Transaction>['updateTxParams'],
      removeTxFromPool: vi.fn() as unknown as ITxTrackingStore<Transaction>['removeTxFromPool'],
      onError: vi.fn() as unknown as TrackerCallbacks<Transaction>['onError'],
    };
    safeTrackerForStore({ ...params, pendingTimeoutMs: null });
    const fetcher = vi.mocked(initializePollingTracker).mock.calls[0][0].fetcher as typeof safeFetcher;

    respondPending(pendingFor(10));
    await fetcher({ tx: mockTx, ...pollingCallbacks });

    expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();
  });

  test('the store tracker gives a new proposal ten minutes to be indexed', async () => {
    vi.useFakeTimers();
    try {
      safeTrackerForStore({
        tx: mockTx,
        transactionsPool: { [mockTx.txKey]: mockTx },
        updateTxParams: vi.fn(),
        removeTxFromPool: vi.fn(),
      });
      const fetcher = vi.mocked(initializePollingTracker).mock.lastCall![0].fetcher as typeof safeFetcher;
      vi.mocked(fetch).mockResolvedValue({ ok: false, status: 404 } as Response);

      await expect(fetcher({ tx: mockTx, ...pollingCallbacks })).rejects.toThrow(/does not know/);
      await vi.advanceTimersByTimeAsync(599_000);
      await expect(fetcher({ tx: mockTx, ...pollingCallbacks })).rejects.toThrow(/does not know/);
      expect(pollingCallbacks.onFailure).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(2_000);
      await fetcher({ tx: mockTx, ...pollingCallbacks });
      expect(pollingCallbacks.onFailure).toHaveBeenCalledWith();
    } finally {
      vi.useRealTimers();
    }
  });

  test('names the configured time when it gives up', () => {
    const updateTxParams = vi.fn();
    const onError = vi.fn();
    safeTrackerForStore({
      tx: mockTx,
      transactionsPool: { [mockTx.txKey]: mockTx },
      updateTxParams,
      removeTxFromPool: vi.fn(),
      onError,
      pendingTimeoutMs: 3 * 24 * 60 * 60 * 1000,
    });
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    config.onFailure(createMockSafeResponse({ isExecuted: false }));

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Safe transaction was not executed within 3 days.' }),
      expect.anything(),
    );
  });

  test('polls a new transaction every 5 s', () => {
    safeTrackerForStore({
      tx: { ...mockTx, localTimestamp: Math.floor(Date.now() / 1000) },
      transactionsPool: { [mockTx.txKey]: mockTx },
      updateTxParams: vi.fn(),
      removeTxFromPool: vi.fn(),
    });
    const { pollingInterval } = vi.mocked(initializePollingTracker).mock.calls[0][0];

    expect(typeof pollingInterval).toBe('function');
    expect((pollingInterval as (elapsedMs: number) => number)(10_000)).toBe(5000);
  });

  // Each page load put a days-old transaction back on the 5-second schedule: it goes by the age of the transaction
  test('polls a transaction by its age, not by when this page started', () => {
    vi.mocked(initializePollingTracker).mockClear();
    safeTrackerForStore({
      tx: { ...mockTx, localTimestamp: Math.floor(Date.now() / 1000) - 2 * 60 * 60 },
      transactionsPool: { [mockTx.txKey]: mockTx },
      updateTxParams: vi.fn(),
      removeTxFromPool: vi.fn(),
    });
    const { pollingInterval } = vi.mocked(initializePollingTracker).mock.calls[0][0];
    expect((pollingInterval as (elapsedMs: number) => number)(5000)).toBe(120_000);
    // The delay comes before the first attempt too: a reload must not wait two minutes to read a finished one
    expect((pollingInterval as (elapsedMs: number) => number)(0)).toBe(5000);
  });

  test('writes the owner confirmations and the threshold while the transaction waits', () => {
    const updateTxParams = vi.fn();
    safeTrackerForStore({
      tx: mockTx,
      transactionsPool: { [mockTx.txKey]: mockTx },
      updateTxParams,
      removeTxFromPool: vi.fn(),
    });
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    config.onIntervalTick?.(
      createMockSafeResponse({
        confirmationsRequired: 3,
        confirmations: [{ owner: zeroAddress }, { owner: '0x0000000000000000000000000000000000000002' }],
      }),
    );

    expect(updateTxParams).toHaveBeenCalledWith(
      mockTx.txKey,
      expect.objectContaining({ confirmations: 2, requiredConfirmations: 3 }),
    );
  });
});

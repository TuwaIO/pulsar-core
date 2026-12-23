/**
 * @file Unit tests for the Solana transaction tracker.
 * This suite tests the store-connected `solanaTrackerForStore` function.
 * It mocks the internal `initializePollingTracker` to verify that callbacks
 * correctly update the transaction state in the store.
 * @vitest-environment jsdom
 */

import type { TransactionError } from '@solana/kit';
import { OrbitAdapter } from '@tuwaio/orbit-core';
import {
  initializePollingTracker,
  ITxTrackingStore,
  SolanaTransaction,
  TrackerCallbacks,
  TransactionStatus,
  TransactionTracker,
} from '@tuwaio/pulsar-core';
import dayjs from 'dayjs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { rememberSolanaTxLifetime } from '../utils/solanaTxLifetimes';
import { solanaTrackerForStore } from './solanaTracker';

// --- Mocks ---

// Mock the core polling utility.
vi.mock('@tuwaio/pulsar-core', async (importActual) => {
  const original = await importActual<typeof import('@tuwaio/pulsar-core')>();
  return {
    ...original,
    initializePollingTracker: vi.fn(),
  };
});

// Mock normalizeError to return a predictable structure.
vi.mock('@tuwaio/orbit-core', async (importActual) => {
  const original = await importActual<typeof import('@tuwaio/orbit-core')>();
  return {
    ...original,
    normalizeError: (err: unknown) => ({
      message: err instanceof Error ? err.message : 'Unknown error',
      raw: { originalError: err },
    }),
  };
});

// --- Test Suite ---

type MockParams = Pick<
  ITxTrackingStore<SolanaTransaction>,
  'updateTxParams' | 'removeTxFromPool' | 'transactionsPool'
> &
  TrackerCallbacks<SolanaTransaction> & { tx: SolanaTransaction };

describe('solanaTrackerForStore', () => {
  let mockTx: SolanaTransaction;
  let mockParams: MockParams;

  beforeEach(() => {
    // Define a mock Solana transaction with proper fields.
    mockTx = {
      adapter: OrbitAdapter.SOLANA,
      txKey: 'mockedTxKey',
      localTimestamp: dayjs().unix(),
      pending: true,
      from: 'mockAddress',
      chainId: 'mainnet',
      tracker: TransactionTracker.Solana,
      type: 'mockType',
      connectorType: 'mockConnectorType',
    };

    // Define mock store methods for testing.
    mockParams = {
      tx: mockTx,
      transactionsPool: { [mockTx.txKey]: mockTx },
      updateTxParams: vi.fn() as unknown as ITxTrackingStore<SolanaTransaction>['updateTxParams'],
      onSuccess: vi.fn() as unknown as TrackerCallbacks<SolanaTransaction>['onSuccess'],
      onError: vi.fn() as unknown as TrackerCallbacks<SolanaTransaction>['onError'],
      removeTxFromPool: vi.fn() as unknown as ITxTrackingStore<SolanaTransaction>['removeTxFromPool'],
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test('should call initializePollingTracker with the correct parameters', async () => {
    await solanaTrackerForStore(mockParams);

    // Validate that the polling tracker is initialized with the correct configuration.
    expect(initializePollingTracker).toHaveBeenCalled();
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];
    expect(config.tx).toBe(mockTx);
    expect(config.maxRetries).toBe(30);
  });

  // Every second while it can still land, so `confirmed` shows as fast as it did; an old one need not cost 3600 calls an hour
  test('reads every second for two minutes after sending, then every 15 seconds', async () => {
    await solanaTrackerForStore(mockParams);
    const fresh = vi.mocked(initializePollingTracker).mock.calls[0][0].pollingInterval as (elapsedMs: number) => number;
    expect(fresh(5000)).toBe(1000);
    vi.mocked(initializePollingTracker).mockClear();
    await solanaTrackerForStore({ ...mockParams, tx: { ...mockTx, localTimestamp: dayjs().unix() - 121 } });
    const old = vi.mocked(initializePollingTracker).mock.calls[0][0].pollingInterval as (elapsedMs: number) => number;
    expect(old(5000)).toBe(15_000);
  });

  // The delay comes before the first attempt too: going by age alone, a reload waited 15 seconds to read a finished one
  test('the first look at an old transaction stays a second away', async () => {
    await solanaTrackerForStore({ ...mockParams, tx: { ...mockTx, localTimestamp: dayjs().unix() - 3600 } });
    const old = vi.mocked(initializePollingTracker).mock.calls[0][0].pollingInterval as (elapsedMs: number) => number;
    expect(old(0)).toBe(1000);
    expect(old(1001)).toBe(15_000);
  });

  test('reads through the endpoint it is given, and writes it to no record', async () => {
    await solanaTrackerForStore({ ...mockParams, rpcUrl: 'https://rpc.example/key' });
    expect(vi.mocked(initializePollingTracker).mock.calls[0][0].tx).toMatchObject({
      rpcUrl: 'https://rpc.example/key',
    });
    for (const call of vi.mocked(mockParams.updateTxParams).mock.calls) expect(call[1]).not.toHaveProperty('rpcUrl');
  });

  test('should call updateTxParams with SUCCESS on onSuccess callback', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    // Simulate a successful transaction update via the `onSuccess` callback.
    const mockSuccessResponse = {
      slot: 12345,
      confirmations: 10,
      err: null,
      confirmationStatus: 'finalized' as const,
    };
    config.onSuccess(mockSuccessResponse);

    // Ensure the store's `updateTxParams` function is called with the correct parameters.
    expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
      status: TransactionStatus.Success,
      pending: false,
      isError: false,
      finishedTimestamp: expect.any(Number),
      confirmations: 'MAX',
      confirmationStatus: 'finalized',
      slot: 12345,
    });
  });

  test('should call user onSuccess callback when transaction succeeds', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    const mockSuccessResponse = {
      slot: 12345,
      confirmations: 10,
      err: null,
      confirmationStatus: 'finalized' as const,
    };
    config.onSuccess(mockSuccessResponse);

    // The callback receives the transaction after the terminal update, not the snapshot taken at start.
    expect(mockParams.onSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        txKey: mockTx.txKey,
        status: TransactionStatus.Success,
        pending: false,
        confirmations: 'MAX',
        slot: 12345,
      }),
    );
  });

  test('should call updateTxParams with FAILED on onFailure callback (on-chain error)', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    // Define a simulated on-chain error response.
    const txError: TransactionError = { InstructionError: [0, { Custom: 123 }] };
    const mockFailureResponse = {
      slot: 12345,
      confirmations: 0,
      err: txError,
      confirmationStatus: 'finalized' as const,
    };
    config.onFailure(mockFailureResponse);

    // Ensure the store's state is updated to reflect the failure.
    expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
      status: TransactionStatus.Failed,
      pending: false,
      isError: true,
      error: expect.objectContaining({
        // A TransactionError is no Error: on its own it reaches a person as "Unknown error", with the code only in `raw`
        message: 'The transaction failed on the chain: {"InstructionError":[0,{"Custom":123}]}',
        raw: expect.objectContaining({ originalError: txError }),
      }),
      finishedTimestamp: expect.any(Number),
    });
  });

  test('an on-chain error given as a word, or holding big numbers, still reads', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];
    const failure = { slot: 1, confirmations: 0, confirmationStatus: 'finalized' as const };

    config.onFailure({ ...failure, err: 'AccountInUse' });
    expect(vi.mocked(mockParams.updateTxParams).mock.lastCall?.[1].error?.message).toBe(
      'The transaction failed on the chain: AccountInUse',
    );

    config.onFailure({ ...failure, err: { InstructionError: [1n, { Custom: 6000n }] } as unknown as TransactionError });
    expect(vi.mocked(mockParams.updateTxParams).mock.lastCall?.[1].error?.message).toBe(
      'The transaction failed on the chain: {"InstructionError":[1,{"Custom":6000}]}',
    );
  });

  test('should call user onError callback when transaction fails', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    const txError: TransactionError = { InstructionError: [0, { Custom: 123 }] };
    const mockFailureResponse = {
      slot: 12345,
      confirmations: 0,
      err: txError,
      confirmationStatus: 'finalized' as const,
    };
    config.onFailure(mockFailureResponse);

    // The error passed to onError should be the raw TransactionError
    expect(mockParams.onError).toHaveBeenCalledWith(
      txError,
      expect.objectContaining({ txKey: mockTx.txKey, status: TransactionStatus.Failed, pending: false }),
    );
  });

  test('should call updateTxParams with FAILED on onFailure callback (timeout)', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    // Simulate a timeout by invoking `onFailure` with `undefined`.
    config.onFailure(undefined);

    // Confirm the store's state is updated to reflect a timeout failure.
    expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
      status: TransactionStatus.Failed,
      pending: false,
      isError: true,
      error: expect.objectContaining({
        message: 'Transaction tracking timed out or the transaction was not found.',
        raw: expect.anything(),
      }),
      finishedTimestamp: expect.any(Number),
      mightHaveLanded: true,
    });
  });

  // `expired: false` is a page that came back late to a node which may keep no old statuses
  test.each([
    ['an on-chain error', { err: 'AccountInUse', confirmationStatus: 'finalized' }, false],
    ['an expired blockhash', { err: null, confirmationStatus: null, expired: true }, false],
    ['no answer for a signature, long after', { err: null, confirmationStatus: null, expired: false }, true],
    ['an hour in a block that did not stay', { err: null, confirmationStatus: 'processed' }, true],
  ] as const)('after %s it says whether the transaction might have landed', async (_name, answer, mightHaveLanded) => {
    await solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    config.onFailure({ slot: 1, confirmations: 0, ...answer });

    const written = vi.mocked(mockParams.updateTxParams).mock.lastCall?.[1];
    expect(written?.status).toBe(TransactionStatus.Failed);
    if (mightHaveLanded) expect(written?.mightHaveLanded).toBe(true);
    else expect(written).not.toHaveProperty('mightHaveLanded');
  });

  test('should call user onError callback on timeout', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    config.onFailure(undefined);

    expect(mockParams.onError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ txKey: mockTx.txKey }),
    );
  });

  test('should call updateTxParams with confirmations on onIntervalTick callback', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    // Mock the intermediate response.
    const mockIntervalResponse = {
      slot: 12344,
      confirmations: 5,
      err: null,
      confirmationStatus: 'confirmed' as const,
    };

    // Simulate calling `onIntervalTick`.
    config.onIntervalTick?.(mockIntervalResponse);

    // Check that only the progress fields are updated for ongoing tracking, without terminal updates.
    expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
      confirmations: 5,
      slot: 12344,
      confirmationStatus: 'confirmed',
    });
  });

  test('should keep failed transactions in the pool', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    // Without `removeTxFromPool`, the polling tracker never removes the transaction when it gives up.
    expect(config.removeTxFromPool).toBeUndefined();
    config.onFailure(undefined);
    expect(mockParams.removeTxFromPool).not.toHaveBeenCalled();
  });

  test('should handle non-finalized transaction states (e.g., pending)', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    // Define a pending mock response.
    const mockPendingResponse = {
      slot: 12344,
      confirmations: 3,
      err: null,
      confirmationStatus: 'processed' as const,
    };

    // Call `onIntervalTick` to simulate periodic updates for a pending transaction.
    config.onIntervalTick?.(mockPendingResponse);

    // Validate that the store is updated correctly for non-finalized states.
    expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
      confirmations: 3,
      slot: 12344,
      confirmationStatus: 'processed',
    });
  });

  test('marks a successful transaction finalized', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    config.onSuccess({ slot: 12345, confirmations: 0, err: null, confirmationStatus: 'finalized' });

    expect(mockParams.updateTxParams).toHaveBeenCalledWith(
      mockTx.txKey,
      expect.objectContaining({ status: TransactionStatus.Success, confirmationStatus: 'finalized' }),
    );
  });

  test('saves the last valid block height recorded by signAndSendSolanaTx and tracks with it', async () => {
    rememberSolanaTxLifetime(mockTx.txKey, 123);

    await solanaTrackerForStore(mockParams);

    expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, { lastValidBlockHeight: 123 });
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];
    expect(config.tx).toMatchObject({ txKey: mockTx.txKey, lastValidBlockHeight: 123 });
  });

  test('fails an expired transaction with an error that says so', () => {
    solanaTrackerForStore(mockParams);
    const config = vi.mocked(initializePollingTracker).mock.calls[0][0];

    config.onFailure({ slot: 0, confirmations: null, err: null, confirmationStatus: null, expired: true });

    expect(mockParams.updateTxParams).toHaveBeenCalledWith(
      mockTx.txKey,
      expect.objectContaining({
        status: TransactionStatus.Failed,
        error: expect.objectContaining({ message: expect.stringContaining('expired') }),
      }),
    );
    expect(mockParams.onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('expired') }),
      expect.anything(),
    );
  });
});

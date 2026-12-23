/**
 * @file Unit tests for ERC-4337 UserOperation tracker.
 */

import { OrbitAdapter } from '@tuwaio/orbit-core';
import { createBundlerRpcClient } from '@tuwaio/orbit-evm';
import {
  EvmTransaction,
  initializePollingTracker,
  ITxTrackingStore,
  TrackerCallbacks,
  TransactionStatus,
  TransactionTracker,
} from '@tuwaio/pulsar-core';
import { Config, createConfig, http } from '@wagmi/core';
import { mainnet } from 'viem/chains';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { erc4337Fetcher, Erc4337FetchResult, erc4337TrackerForStore } from './erc4337Tracker';
import { evmTracker } from './evmTracker';

// Mock the core polling utility to isolate tracker logic
vi.mock('@tuwaio/pulsar-core', async (importActual) => {
  const original = await importActual<typeof import('@tuwaio/pulsar-core')>();
  return {
    ...original,
    initializePollingTracker: vi.fn(),
  };
});

// Mock @tuwaio/orbit-evm's createBundlerRpcClient
const mockGetUserOperationReceipt = vi.fn();
vi.mock('@tuwaio/orbit-evm', () => ({
  createBundlerRpcClient: vi.fn(() => ({
    getUserOperationReceipt: mockGetUserOperationReceipt,
  })),
}));

// Mock evmTracker for Stage 2 on-chain testing
vi.mock('./evmTracker', () => ({
  evmTracker: vi.fn(),
}));

// Mock viem/actions getBlock
vi.mock('viem/actions', () => ({
  getBlock: vi.fn().mockResolvedValue({ timestamp: 1700000042n }),
}));

describe('erc4337Tracker', () => {
  let mockTx: EvmTransaction;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTx = {
      txKey: '0x1111111111111111111111111111111111111111111111111111111111111111',
      chainId: 1,
      from: '0x0000000000000000000000000000000000000001',
      type: 'USER_OP',
      connectorType: 'smart-account',
      tracker: TransactionTracker.ERC4337,
      pending: true,
      adapter: OrbitAdapter.EVM,
      localTimestamp: 1700000000,
      pimlicoApiKey: 'test-pimlico-key',
      requiredConfirmations: 2,
    };
  });

  describe('erc4337Fetcher', () => {
    test('should trigger onIntervalTick when UserOperation is still pending (receipt is null)', async () => {
      mockGetUserOperationReceipt.mockResolvedValueOnce(null);

      const stopPolling = vi.fn();
      const onSuccess = vi.fn();
      const onFailure = vi.fn();
      const onIntervalTick = vi.fn();

      await erc4337Fetcher({
        tx: mockTx,
        stopPolling,
        onSuccess,
        onFailure,
        onIntervalTick,
      });

      expect(onIntervalTick).toHaveBeenCalledWith({
        receipt: null,
        status: 'pending',
      });
      expect(stopPolling).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onFailure).not.toHaveBeenCalled();
    });

    test('should treat UserOperationReceiptNotFoundError as pending without throwing or stopping', async () => {
      const notFoundError = new Error('User Operation receipt with hash "0x1111" could not be found.');
      notFoundError.name = 'UserOperationReceiptNotFoundError';
      mockGetUserOperationReceipt.mockRejectedValueOnce(notFoundError);

      const stopPolling = vi.fn();
      const onSuccess = vi.fn();
      const onFailure = vi.fn();
      const onIntervalTick = vi.fn();

      await erc4337Fetcher({
        tx: mockTx,
        stopPolling,
        onSuccess,
        onFailure,
        onIntervalTick,
      });

      expect(onIntervalTick).toHaveBeenCalledWith({
        receipt: null,
        status: 'pending',
      });
      expect(stopPolling).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onFailure).not.toHaveBeenCalled();
    });

    test('should trigger onSuccess and stopPolling WITH withoutRemoving: true when UserOperation succeeded', async () => {
      const mockReceipt = {
        success: true,
        userOpHash: mockTx.txKey,
        receipt: {
          transactionHash: '0x9999999999999999999999999999999999999999999999999999999999999999',
          blockNumber: 123456n,
        },
      };
      mockGetUserOperationReceipt.mockResolvedValueOnce(mockReceipt);

      const stopPolling = vi.fn();
      const onSuccess = vi.fn();
      const onFailure = vi.fn();

      await erc4337Fetcher({
        tx: mockTx,
        stopPolling,
        onSuccess,
        onFailure,
      });

      expect(stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
      expect(onSuccess).toHaveBeenCalledWith({
        receipt: mockReceipt,
        status: 'success',
        hash: mockReceipt.receipt.transactionHash,
      });
      expect(onFailure).not.toHaveBeenCalled();
    });

    test('should trigger onFailure and stopPolling WITH withoutRemoving: true when UserOperation reverted', async () => {
      const mockReceipt = {
        success: false,
        userOpHash: mockTx.txKey,
        reason: 'AA21 prefund failed',
        receipt: {
          transactionHash: '0x8888888888888888888888888888888888888888888888888888888888888888',
        },
      };
      mockGetUserOperationReceipt.mockResolvedValueOnce(mockReceipt);

      const stopPolling = vi.fn();
      const onSuccess = vi.fn();
      const onFailure = vi.fn();

      await erc4337Fetcher({
        tx: mockTx,
        stopPolling,
        onSuccess,
        onFailure,
      });

      expect(stopPolling).toHaveBeenCalledWith({ withoutRemoving: true });
      expect(onFailure).toHaveBeenCalledWith({
        receipt: mockReceipt,
        status: 'failed',
        hash: mockReceipt.receipt.transactionHash,
        reason: 'AA21 prefund failed',
      });
      expect(onSuccess).not.toHaveBeenCalled();
    });

    test('should keep UserOperation pending when receipt reports success without transactionHash', async () => {
      const mockReceipt = {
        success: true,
        userOpHash: mockTx.txKey,
        receipt: {},
      };
      mockGetUserOperationReceipt.mockResolvedValueOnce(mockReceipt);

      const stopPolling = vi.fn();
      const onSuccess = vi.fn();
      const onFailure = vi.fn();
      const onIntervalTick = vi.fn();

      await erc4337Fetcher({
        tx: mockTx,
        stopPolling,
        onSuccess,
        onFailure,
        onIntervalTick,
      });

      expect(stopPolling).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onFailure).not.toHaveBeenCalled();
      expect(onIntervalTick).toHaveBeenCalledWith({
        receipt: mockReceipt,
        status: 'pending',
      });
    });

    test('should parse CAIP-2 string chainId via toEvmChainId', async () => {
      mockGetUserOperationReceipt.mockResolvedValueOnce(null);

      const stopPolling = vi.fn();
      const onSuccess = vi.fn();
      const onFailure = vi.fn();
      const onIntervalTick = vi.fn();

      await erc4337Fetcher({
        tx: { ...mockTx, chainId: 'eip155:1' },
        stopPolling,
        onSuccess,
        onFailure,
        onIntervalTick,
      });

      expect(createBundlerRpcClient).toHaveBeenCalledWith(
        expect.objectContaining({
          chainId: 1,
        }),
      );
      expect(onFailure).not.toHaveBeenCalled();
      expect(onIntervalTick).toHaveBeenCalledWith({
        receipt: null,
        status: 'pending',
      });
    });

    test('should reject malformed or non-EVM string chainIds instead of loosely parsing a numeric prefix', async () => {
      for (const badChainId of ['10abc', 'solana:mainnet', 'eip155:0', '']) {
        vi.mocked(createBundlerRpcClient).mockClear();
        const stopPolling = vi.fn();
        const onSuccess = vi.fn();
        const onFailure = vi.fn();

        await erc4337Fetcher({
          tx: { ...mockTx, chainId: badChainId },
          stopPolling,
          onSuccess,
          onFailure,
        });

        expect(createBundlerRpcClient, badChainId).not.toHaveBeenCalled();
        expect(stopPolling, badChainId).toHaveBeenCalledWith({ withoutRemoving: true });
        expect(onFailure, badChainId).toHaveBeenCalledWith({
          receipt: null,
          status: 'failed',
          reason: `Invalid chainId: ${badChainId}`,
        });
      }
    });
  });

  describe('erc4337TrackerForStore', () => {
    type MockStoreParams = Pick<
      ITxTrackingStore<EvmTransaction>,
      'updateTxParams' | 'removeTxFromPool' | 'transactionsPool'
    > &
      TrackerCallbacks<EvmTransaction> & { tx: EvmTransaction; config?: Config };

    let mockParams: MockStoreParams;
    const mockConfig = createConfig({
      chains: [mainnet],
      transports: { [mainnet.id]: http() },
    });

    beforeEach(() => {
      mockParams = {
        tx: mockTx,
        config: mockConfig,
        transactionsPool: { [mockTx.txKey]: mockTx },
        updateTxParams: vi.fn(),
        onSuccess: vi.fn(),
        onError: vi.fn(),
        onReplaced: vi.fn(),
        removeTxFromPool: vi.fn(),
      };
    });

    test('should initialize polling without passing removeTxFromPool to prevent pool eviction', async () => {
      await erc4337TrackerForStore(mockParams);

      const callArg = vi.mocked(initializePollingTracker).mock.calls[0][0];
      expect(callArg.removeTxFromPool).toBeUndefined();
    });

    test('should execute Two-Stage tracking: update hash and delegate to evmTracker for Stage 2', async () => {
      await erc4337TrackerForStore(mockParams);

      const pollingConfig = vi.mocked(initializePollingTracker).mock.calls[0][0] as unknown as {
        onSuccess: (res: Erc4337FetchResult) => Promise<void>;
      };

      const onChainTxHash = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

      // Simulate Stage 1 success: Bundler returns on-chain hash
      await pollingConfig.onSuccess({
        receipt: null,
        status: 'success',
        hash: onChainTxHash,
      });

      // 1. Must immediately commit on-chain hash
      expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
        hash: onChainTxHash,
      });

      // 2. Must delegate to evmTracker with txKey = onChainTxHash
      expect(evmTracker).toHaveBeenCalledWith(
        expect.objectContaining({
          tx: {
            chainId: mockTx.chainId,
            txKey: onChainTxHash,
            requiredConfirmations: mockTx.requiredConfirmations,
          },
          config: mockConfig,
        }),
      );

      // Simulate Stage 2 callbacks from evmTracker
      const evmParams = vi.mocked(evmTracker).mock.calls[0][0];

      // On tx details fetched
      evmParams.onTxDetailsFetched({
        to: '0x1234567890123456789012345678901234567890',
        input: '0xabcdef',
        nonce: 5,
        maxFeePerGas: 2000000000n,
        maxPriorityFeePerGas: 1000000000n,
      } as unknown as Parameters<typeof evmParams.onTxDetailsFetched>[0]);

      expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
        to: '0x1234567890123456789012345678901234567890',
        input: '0xabcdef',
        value: undefined,
        nonce: 5,
        maxFeePerGas: '2000000000',
        maxPriorityFeePerGas: '1000000000',
      });

      // On confirmations update
      evmParams.onConfirmationsUpdate?.(2);
      expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
        confirmations: 2,
      });

      // On Stage 2 success
      await evmParams.onSuccess(
        {} as unknown as Parameters<typeof evmParams.onSuccess>[0],
        { status: 'success', blockNumber: 123456n } as unknown as Parameters<typeof evmParams.onSuccess>[1],
        {} as unknown as Parameters<typeof evmParams.onSuccess>[2],
      );

      expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
        status: TransactionStatus.Success,
        pending: false,
        isError: false,
        hash: onChainTxHash,
        finishedTimestamp: 1700000042,
      });

      // The callback receives the transaction with every update written by the tracker, not the stale snapshot.
      expect(mockParams.onSuccess).toHaveBeenCalledWith({
        ...mockTx,
        hash: onChainTxHash,
        to: '0x1234567890123456789012345678901234567890',
        input: '0xabcdef',
        value: undefined,
        nonce: 5,
        maxFeePerGas: '2000000000',
        maxPriorityFeePerGas: '1000000000',
        confirmations: 2,
        status: TransactionStatus.Success,
        pending: false,
        isError: false,
        finishedTimestamp: 1700000042,
      });
    });

    test('should resume directly at Stage 2 if tx.hash is already populated (session restoration)', async () => {
      const restoredTx: EvmTransaction = {
        ...mockTx,
        hash: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      };

      await erc4337TrackerForStore({
        ...mockParams,
        tx: restoredTx,
      });

      // Stage 1 (Bundler polling) must NOT be started
      expect(initializePollingTracker).not.toHaveBeenCalled();

      // Stage 2 (EVM tracking) must be invoked immediately
      expect(evmTracker).toHaveBeenCalledWith(
        expect.objectContaining({
          tx: {
            chainId: restoredTx.chainId,
            txKey: restoredTx.hash,
            requiredConfirmations: restoredTx.requiredConfirmations,
          },
          config: mockConfig,
        }),
      );
    });

    // The delay comes before the first attempt too: a reload must not wait 30 seconds to read a finished one
    test('reads every 2 seconds for five minutes, then every 30, with the first look always 2 seconds away', async () => {
      const localTimestamp = Math.floor(Date.now() / 1000);
      await erc4337TrackerForStore({ ...mockParams, tx: { ...mockParams.tx, localTimestamp } });
      const fresh = vi.mocked(initializePollingTracker).mock.calls.at(-1)?.[0].pollingInterval as (
        ms: number,
      ) => number;
      expect(fresh(60_000)).toBe(2000);

      await erc4337TrackerForStore({ ...mockParams, tx: { ...mockParams.tx, localTimestamp: localTimestamp - 3600 } });
      const old = vi.mocked(initializePollingTracker).mock.calls.at(-1)?.[0].pollingInterval as (ms: number) => number;
      expect(old(0)).toBe(2000);
      expect(old(2001)).toBe(30_000);
    });

    test('should update hash on onIntervalTick when hash is present', async () => {
      await erc4337TrackerForStore(mockParams);

      const config = vi.mocked(initializePollingTracker).mock.calls[0][0] as unknown as {
        onIntervalTick: (res: Erc4337FetchResult) => void;
      };

      const txHash = '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc';
      config.onIntervalTick({
        receipt: null,
        status: 'pending',
        hash: txHash,
      });

      expect(mockParams.updateTxParams).toHaveBeenCalledWith(mockTx.txKey, {
        hash: txHash,
      });
    });

    test('should update store on failure and invoke onError callback', async () => {
      await erc4337TrackerForStore(mockParams);

      const config = vi.mocked(initializePollingTracker).mock.calls[0][0] as unknown as {
        onFailure: (res?: Erc4337FetchResult) => void;
      };

      config.onFailure({
        receipt: null,
        status: 'failed',
        reason: 'AA21 prefund failed',
      });

      expect(mockParams.updateTxParams).toHaveBeenCalledWith(
        mockTx.txKey,
        expect.objectContaining({
          status: TransactionStatus.Failed,
          pending: false,
          isError: true,
        }),
      );
      expect(mockParams.onError).toHaveBeenCalled();
    });

    test('says a failed UserOperation might have landed unless its own receipt says it reverted', async () => {
      await erc4337TrackerForStore(mockParams);
      const config = vi.mocked(initializePollingTracker).mock.calls[0][0] as unknown as {
        onFailure: (res?: Erc4337FetchResult) => void;
      };
      const written = () => vi.mocked(mockParams.updateTxParams).mock.lastCall?.[1];

      config.onFailure({ receipt: { success: false } as never, status: 'failed', reason: 'AA23 reverted' });
      expect(written()).toMatchObject({ status: TransactionStatus.Failed });
      expect(written()).not.toHaveProperty('mightHaveLanded');

      config.onFailure({ receipt: null, status: 'failed', reason: 'Invalid chainId: x' });
      expect(written()).toMatchObject({ status: TransactionStatus.Failed, mightHaveLanded: true });
      config.onFailure();
      expect(written()).toMatchObject({ status: TransactionStatus.Failed, mightHaveLanded: true });
    });

    test('should not mark transaction Success when onSuccess receives no hash', async () => {
      await erc4337TrackerForStore(mockParams);

      const pollingConfig = vi.mocked(initializePollingTracker).mock.calls[0][0] as unknown as {
        onSuccess: (res: Erc4337FetchResult) => Promise<void>;
      };

      await pollingConfig.onSuccess({
        receipt: null,
        status: 'success',
        hash: undefined,
      });

      expect(mockParams.updateTxParams).not.toHaveBeenCalled();
      expect(mockParams.onSuccess).not.toHaveBeenCalled();
      expect(evmTracker).not.toHaveBeenCalled();
    });
  });
});

/**
 * @file Unit tests for the shared on-chain tracking stage (ERC-4337 / EIP-5792).
 */

import { OrbitAdapter } from '@tuwaio/orbit-core';
import { EvmTransaction, TransactionStatus, TransactionTracker } from '@tuwaio/pulsar-core';
import { createConfig, http } from '@wagmi/core';
import { TransactionReceipt, zeroAddress } from 'viem';
import { mainnet } from 'viem/chains';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { trackOnChainStage } from './onChainStage';

vi.mock('viem/actions', async (importActual) => {
  const original = await importActual<typeof import('viem/actions')>();
  return {
    ...original,
    getBlock: vi.fn(),
    getBlockNumber: vi.fn(),
    getTransaction: vi.fn(),
    waitForTransactionReceipt: vi.fn(),
  };
});

const { getBlock, getBlockNumber, getTransaction, waitForTransactionReceipt } = await import('viem/actions');

const EXECUTED_HASH = '0x2222222222222222222222222222222222222222222222222222222222222222' as const;

const wagmiConfig = createConfig({
  chains: [mainnet],
  transports: { [mainnet.id]: http() },
});

function makeTx(tracker: TransactionTracker, chainId: number | string): EvmTransaction {
  return {
    txKey: '0x1111111111111111111111111111111111111111111111111111111111111111',
    hash: EXECUTED_HASH,
    chainId,
    from: '0x0000000000000000000000000000000000000001',
    type: 'PAYMENT',
    connectorType: 'evm:smart-account',
    tracker,
    pending: true,
    adapter: OrbitAdapter.EVM,
    localTimestamp: 1700000000,
    requiredConfirmations: 1,
  };
}

describe('trackOnChainStage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test.each([TransactionTracker.ERC4337, TransactionTracker.EIP5792])(
    'does not mark an already-executed %s transaction Failed when its chain is not configured',
    async (tracker) => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const tx = makeTx(tracker, 999_999);
      const updateTx = vi.fn((fields) => ({ ...tx, ...fields }));
      const onError = vi.fn();
      const onSuccess = vi.fn();
      const releaseTrackedTx = vi.fn();

      await trackOnChainStage({
        tx,
        hash: EXECUTED_HASH,
        config: wagmiConfig,
        updateTx,
        releaseTrackedTx,
        onSuccess,
        onError,
      });

      expect(updateTx).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
      expect(releaseTrackedTx).toHaveBeenCalledWith(tx.txKey);
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('999999'));
    },
  );

  test('marks the transaction Success immediately when no wagmi config is provided', async () => {
    const tx = makeTx(TransactionTracker.ERC4337, 999_999);
    const updateTx = vi.fn((fields) => ({ ...tx, ...fields }));
    const onSuccess = vi.fn();

    await trackOnChainStage({
      tx,
      hash: EXECUTED_HASH,
      config: undefined,
      updateTx,
      onSuccess,
    });

    expect(updateTx).toHaveBeenCalledWith(
      expect.objectContaining({
        status: TransactionStatus.Success,
        pending: false,
        isError: false,
        hash: EXECUTED_HASH,
      }),
    );
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  test.each(['eip155:1', '1'])(
    'normalizes string chainId %s via toEvmChainId and tracks on-chain end-to-end when chain 1 is configured',
    async (stringChainId) => {
      vi.mocked(getBlockNumber).mockResolvedValue(10n);
      vi.mocked(getTransaction).mockResolvedValue({
        hash: EXECUTED_HASH,
        nonce: 1,
        from: zeroAddress,
        to: zeroAddress,
        value: 0n,
        input: '0x',
      } as never);
      vi.mocked(waitForTransactionReceipt).mockResolvedValue({
        status: 'success',
        transactionHash: EXECUTED_HASH,
        blockNumber: 10n,
      } as unknown as TransactionReceipt);
      vi.mocked(getBlock).mockResolvedValue({ timestamp: 1700000010n } as never);

      const tx = makeTx(TransactionTracker.ERC4337, stringChainId);
      const updateTx = vi.fn((fields) => ({ ...tx, ...fields }));
      const onSuccess = vi.fn();
      const onError = vi.fn();

      await trackOnChainStage({
        tx,
        hash: EXECUTED_HASH,
        config: wagmiConfig,
        updateTx,
        onSuccess,
        onError,
      });

      expect(updateTx).toHaveBeenCalledWith(
        expect.objectContaining({
          status: TransactionStatus.Success,
          pending: false,
          isError: false,
          hash: EXECUTED_HASH,
        }),
      );
      expect(onSuccess).toHaveBeenCalledTimes(1);
      expect(onError).not.toHaveBeenCalled();
    },
  );
});

/**
 * @file Unit tests for the shared on-chain tracking stage (ERC-4337 / EIP-5792).
 */

import { OrbitAdapter } from '@tuwaio/orbit-core';
import { EvmTransaction, TransactionStatus, TransactionTracker } from '@tuwaio/pulsar-core';
import { createConfig, http } from '@wagmi/core';
import { mainnet } from 'viem/chains';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { trackOnChainStage } from './onChainStage';

const EXECUTED_HASH = '0x2222222222222222222222222222222222222222222222222222222222222222' as const;

const wagmiConfig = createConfig({
  chains: [mainnet],
  transports: { [mainnet.id]: http() },
});

function makeTx(tracker: TransactionTracker, chainId: number): EvmTransaction {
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

      await trackOnChainStage({
        tx,
        hash: EXECUTED_HASH,
        config: wagmiConfig,
        updateTx,
        onSuccess,
        onError,
      });

      expect(updateTx).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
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
});

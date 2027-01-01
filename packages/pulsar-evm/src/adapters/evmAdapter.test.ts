/**
 * @file Unit tests for the explorer links of `pulsarEvmAdapter`.
 */

import { OrbitAdapter } from '@tuwaio/orbit-core';
import {
  createPulsarStore,
  EvmTransaction,
  TransactionStatus,
  TransactionTracker,
  TxAdapter,
} from '@tuwaio/pulsar-core';
import { type Config, createConfig, http } from '@wagmi/core';
import { type Chain } from 'viem';
import { mainnet, sepolia } from 'viem/chains';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createJSONStorage } from 'zustand/middleware';

import { pulsarEvmAdapter } from './evmAdapter';

const getConnection = vi.fn();

vi.mock('@wagmi/core', async (importActual) => {
  const original = await importActual<typeof import('@wagmi/core')>();
  return { ...original, getConnection: (...args: unknown[]) => getConnection(...args) };
});

const noExplorerChain = { ...sepolia, id: 999_999, blockExplorers: undefined } as unknown as Chain;
const adapter = pulsarEvmAdapter({} as Config, [mainnet, sepolia, noExplorerChain]);

describe('pulsarEvmAdapter.getExplorerUrl', () => {
  beforeEach(() => {
    getConnection.mockReturnValue({ chain: mainnet });
  });

  test('uses the chain of chainId when it is passed', () => {
    expect(adapter.getExplorerUrl('/address/0x1', sepolia.id)).toBe('https://sepolia.etherscan.io/address/0x1');
  });

  test('uses the connected chain when chainId is omitted, without a double slash', () => {
    expect(adapter.getExplorerUrl('tx/0x1')).toBe('https://etherscan.io/tx/0x1');
    expect(adapter.getExplorerUrl('/tx/0x1')).toBe('https://etherscan.io/tx/0x1');
    expect(adapter.getExplorerUrl()).toBe('https://etherscan.io');
  });

  test('returns undefined when the chain has no block explorer', () => {
    expect(adapter.getExplorerUrl('/tx/0x1', noExplorerChain.id)).toBeUndefined();
    getConnection.mockReturnValue({ chain: undefined });
    expect(adapter.getExplorerUrl('/tx/0x1')).toBeUndefined();
  });
});

describe('pulsarEvmAdapter.getConnectorInfo', () => {
  // The name went in lower-cased, which no known name of Orbit's table matches, so Base Account was `evm:baseaccount`
  // on its transactions and `evm:coinbase` on its connection
  test.each([
    ['Base Account', 'evm:coinbase'],
    ['Trust Wallet', 'evm:trust'],
    ['Brave Wallet', 'evm:brave'],
    ['Safe', 'evm:safe'],
    ['Impersonated Connector', 'evm:impersonatedwallet'],
    ['MetaMask', 'evm:metamask'],
    ['Rabby Wallet', 'evm:rabbywallet'],
  ])('names %s as its connection does', (name, connectorType) => {
    getConnection.mockReturnValue({ address: '0x1', chain: mainnet, connector: { name } });
    expect(adapter.getConnectorInfo().connectorType).toBe(connectorType);
  });

  test('says unknown with no connector', () => {
    getConnection.mockReturnValue({ chain: mainnet });
    expect(adapter.getConnectorInfo().connectorType).toBe('evm:unknown');
  });
});

describe('pulsarEvmAdapter.retryTxAction', () => {
  // A Retry comes back with the action of the first call and nothing else of it: the next step of an app never ran, and
  // its session check was skipped
  test('keeps the callbacks and the check of the call it repeats, through the real store', async () => {
    const hash = `0x${'a'.repeat(64)}`;
    const startTracker = vi.fn().mockResolvedValue(undefined);
    const retrying: TxAdapter<EvmTransaction> = {
      ...pulsarEvmAdapter<EvmTransaction>({} as Config, [sepolia]),
      getConnectorInfo: () => ({ walletAddress: '0x1', connectorType: 'evm:metamask' }),
      checkChainForTx: vi.fn().mockResolvedValue(undefined),
      checkAndInitializeTrackerInStore: startTracker,
    };
    const saved = new Map<string, string>();
    const store = createPulsarStore<EvmTransaction>({
      name: 'evm-retry',
      adapter: retrying,
      storage: createJSONStorage(() => ({
        getItem: (key) => saved.get(key) ?? null,
        setItem: (key, value) => void saved.set(key, value),
        removeItem: (key) => void saved.delete(key),
      })),
    });
    const params = {
      adapter: OrbitAdapter.EVM,
      desiredChainID: sepolia.id,
      title: 'Swap',
      description: 'Swap tokens',
      type: 'SWAP',
    };
    const onSuccess = vi.fn();
    const beforeTxProcess = vi.fn();
    const action = vi.fn().mockRejectedValueOnce(new Error('rejected')).mockResolvedValueOnce(hash);

    await expect(
      store.getState().executeTxAction({ actionFunction: action, params, onSuccess, beforeTxProcess }),
    ).rejects.toThrow('rejected');

    await retrying.retryTxAction?.({
      tx: { ...params, actionFunction: store.getState().initialTx!.actionFunction },
      txKey: '',
      onClose: vi.fn(),
      executeTxAction: store.getState().executeTxAction,
    });

    expect(beforeTxProcess).toHaveBeenCalledTimes(2);
    const tx = store.getState().transactionsPool[hash];
    expect(tx).not.toHaveProperty('actionFunction');
    startTracker.mock.lastCall?.[0].onSuccess?.(tx);
    expect(onSuccess).toHaveBeenCalledWith(tx);
  });
});

describe('pulsarEvmAdapter unconfigured-chain tracking release', () => {
  test.each([
    ['Ethereum', TransactionTracker.Ethereum, undefined],
    ['Safe', TransactionTracker.Safe, undefined],
    ['ERC4337 (resumed with hash)', TransactionTracker.ERC4337, `0x${'c'.repeat(64)}` as const],
    ['EIP5792 (resumed with hash)', TransactionTracker.EIP5792, `0x${'d'.repeat(64)}` as const],
  ])(
    'releases trackedTxKeys when %s exits early on an unconfigured chain so remote sync can heal it',
    async (_label, tracker, hash) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      try {
        const wagmiConfig = createConfig({
          chains: [mainnet],
          transports: { [mainnet.id]: http() },
        });
        const saved = new Map<string, string>();
        const store = createPulsarStore<EvmTransaction>({
          name: `evm-unconfigured-${tracker}`,
          adapter: pulsarEvmAdapter<EvmTransaction>(wagmiConfig, [mainnet]),
          storage: createJSONStorage(() => ({
            getItem: (key) => saved.get(key) ?? null,
            setItem: (key, value) => void saved.set(key, value),
            removeItem: (key) => void saved.delete(key),
          })),
        });
        const txKey = `0x${'b'.repeat(64)}`;
        const pendingTx: EvmTransaction = {
          txKey,
          ...(hash ? { hash } : {}),
          chainId: 999_999,
          from: '0x0000000000000000000000000000000000000001',
          type: 'SWAP',
          connectorType: 'evm:metamask',
          tracker,
          pending: true,
          adapter: OrbitAdapter.EVM,
          localTimestamp: Math.floor(Date.now() / 1000),
        };

        await store.getState().addTxToPool(pendingTx);
        await store.getState().initializeTransactionsPool();

        // Tracker did not start a watcher/poller for the unconfigured chain, so trackedTxKeys must be released.
        expect(store.getState().isTxTracked(txKey)).toBe(false);

        // Remote backend healing with Failed must not be blocked by a leaked trackedTxKeys entry.
        await store.getState().injectExternalPendingTxs([
          {
            ...pendingTx,
            pending: false,
            status: TransactionStatus.Failed,
            isError: true,
            finishedTimestamp: Math.floor(Date.now() / 1000),
          },
        ]);

        expect(store.getState().transactionsPool[txKey]?.status).toBe(TransactionStatus.Failed);
        expect(store.getState().transactionsPool[txKey]?.pending).toBe(false);
      } finally {
        warn.mockRestore();
      }
    },
  );
});

describe('pulsarEvmAdapter and the service of Safe', () => {
  // The option of the adapter is what a transaction followed again after a reload has: nothing else reaches its tracker
  test('asks the URL given to the adapter, through the real store', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetched = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    vi.stubGlobal('fetch', fetched);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const saved = new Map<string, string>();
      const store = createPulsarStore<EvmTransaction>({
        name: 'evm-safe-service',
        adapter: pulsarEvmAdapter<EvmTransaction>({} as Config, [mainnet], {
          safeTransactionServiceUrls: { 999_999: 'https://safe.example/api/v2' },
        }),
        storage: createJSONStorage(() => ({
          getItem: (key) => saved.get(key) ?? null,
          setItem: (key, value) => void saved.set(key, value),
          removeItem: (key) => void saved.delete(key),
        })),
      });
      const txKey = `0x${'e'.repeat(64)}`;

      await store.getState().addTxToPool({
        txKey,
        chainId: 999_999,
        from: '0x0000000000000000000000000000000000000001',
        type: 'SWAP',
        connectorType: 'evm:safe',
        tracker: TransactionTracker.Safe,
        pending: true,
        adapter: OrbitAdapter.EVM,
        localTimestamp: Math.floor(Date.now() / 1000),
      });
      await store.getState().initializeTransactionsPool();
      expect(store.getState().isTxTracked(txKey)).toBe(true);
      await vi.advanceTimersByTimeAsync(5000);

      expect(String(fetched.mock.calls[0]?.[0])).toBe(`https://safe.example/api/v2/multisig-transactions/${txKey}/`);
    } finally {
      logged.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});

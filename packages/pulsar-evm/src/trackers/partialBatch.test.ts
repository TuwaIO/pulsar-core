/**
 * @file A call batch of which only a part went through, on the real store, adapter, wagmi and viem. Only the wallet is made up: one
 * without EIP-5792, for which viem sends the calls one by one (`experimental_fallback`).
 * @vitest-environment jsdom
 */

import { OrbitAdapter } from '@tuwaio/orbit-core';
import { createPulsarStore, EvmTransaction, TransactionStatus, TransactionTracker } from '@tuwaio/pulsar-core';
import { connect, createConfig, createStorage, http, injected, noopStorage, sendCalls } from '@wagmi/core';
import { numberToHex } from 'viem';
import { base } from 'viem/chains';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { pulsarEvmAdapter } from '../adapters/evmAdapter';

const WALLET = '0x1111111111111111111111111111111111111111';
const SHOP = '0x2222222222222222222222222222222222222222';
const hashOf = (call: number) => `0x${String(call).repeat(64)}` as const;

/** What became of each call: the person declined it in the wallet, or it was sent and its receipt has this status. */
type Call = 'declined' | '0x0' | '0x1';

/** Runs a batch of a transfer and a swap to its end. */
async function runBatch(calls: [transfer: Call, swap: Call]) {
  let sent = 0;
  const receiptOf = (hash: string) => ({
    transactionHash: hash,
    status: calls.find((_call, index) => hashOf(index + 1) === hash),
    blockNumber: '0x1',
    blockHash: hashOf(9),
    gasUsed: '0x1',
    logs: [],
  });
  const request = async ({ method, params }: { method: string; params?: unknown[] }) => {
    switch (method) {
      case 'eth_requestAccounts':
      case 'eth_accounts':
        return [WALLET];
      case 'eth_chainId':
        return numberToHex(base.id);
      case 'eth_sendTransaction': {
        const call = calls[sent++];
        if (call === 'declined') throw Object.assign(new Error('User rejected the request.'), { code: 4001 });
        return hashOf(sent);
      }
      case 'eth_getTransactionReceipt':
        return receiptOf(params?.[0] as string);
      default:
        throw Object.assign(new Error('Method not found'), { code: -32601 });
    }
  };
  const config = createConfig({
    chains: [base],
    transports: { [base.id]: http('http://127.0.0.1:1', { retryCount: 0 }) },
    storage: createStorage({ storage: noopStorage }),
    connectors: [
      injected({
        target: { id: 'wallet', name: 'Wallet', provider: { request, on: vi.fn(), removeListener: vi.fn() } as never },
      }),
    ],
  });
  await connect(config, { connector: config.connectors[0] });

  const store = createPulsarStore<EvmTransaction>({ name: 'partial-batch', adapter: pulsarEvmAdapter(config, [base]) });
  const payAndSwap = () =>
    sendCalls(config, { calls: [{ to: SHOP }, { to: SHOP }], experimental_fallback: true }).then(({ id }) => id);
  await store.getState().executeTxAction({
    actionFunction: payAndSwap,
    defaultTracker: TransactionTracker.EIP5792,
    params: { adapter: OrbitAdapter.EVM, desiredChainID: base.id, type: 'PAY', tracker: TransactionTracker.EIP5792 },
  });
  await vi.advanceTimersByTimeAsync(2100);
  return Object.values(store.getState().transactionsPool)[0];
}

describe('a batch the wallet did not execute as one', () => {
  beforeEach(() => {
    // Time goes on by itself for viem's own timers; only the wait of the tracker is skipped
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  // The transfer is paid, and a Retry runs the whole action again
  test.each<[string, [Call, Call]]>([
    ['the second call was declined', ['0x1', 'declined']],
    ['the second call reverted', ['0x1', '0x0']],
    ['the first call reverted', ['0x0', '0x1']],
  ])('is Failed and says it might have landed when %s', async (_name, calls) => {
    expect(await runBatch(calls)).toMatchObject({
      status: TransactionStatus.Failed,
      isError: true,
      mightHaveLanded: true,
      error: { message: 'Some calls reverted on-chain.' },
    });
  });

  test('says nothing of the kind when every call reverted', async () => {
    const tx = await runBatch(['0x0', '0x0']);
    expect(tx).toMatchObject({ status: TransactionStatus.Failed, isError: true });
    expect(tx).not.toHaveProperty('mightHaveLanded');
  });
});

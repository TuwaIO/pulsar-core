/**
 * @file A node that takes a read and never answers, over the real client of `@tuwaio/orbit-solana`: no error ever comes of
 * it, and a browser keeps such a request open for minutes.
 */

import type { TransactionSendingSigner } from '@solana/kit';
import { OrbitAdapter } from '@tuwaio/orbit-core';
import { createSolanaClientWithCache } from '@tuwaio/orbit-solana';
import dayjs from 'dayjs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { solanaFetcher, SolanaFetcherTx } from '../trackers/solanaTracker';
import { signAndSendSolanaTx } from './signAndSendSolanaTx';

const URL_OF_NODE = 'https://node.example/';

describe('a node that takes a read and never answers', () => {
  let silent: string[];
  let known: boolean;

  beforeEach(() => {
    known = true;
    vi.useFakeTimers();
    // The fake timers leave this one alone
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException('No answer in time', 'TimeoutError')), ms);
      return controller.signal;
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        const { method } = JSON.parse(String(init.body)) as { method: string };
        if (silent.includes(method)) {
          return new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(init.signal?.reason as Error));
          });
        }
        const status = { slot: 1, confirmations: 1, err: null, status: { Ok: null }, confirmationStatus: 'confirmed' };
        const result = method === 'getSignatureStatuses' ? { context: { slot: 1 }, value: [known ? status : null] } : 7;
        return Response.json({ jsonrpc: '2.0', id: '1', result });
      }),
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  /** What became of it by the 30th second, and that nothing had by the 29th. */
  const afterTheLimit = async (work: Promise<unknown>) => {
    let outcome: unknown;
    work.then(
      () => (outcome = 'done'),
      (error: Error) => (outcome = error.name),
    );
    await vi.advanceTimersByTimeAsync(29_999);
    expect(outcome).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    return outcome;
  };
  const check = () => {
    const callbacks = { stopPolling: vi.fn(), onSuccess: vi.fn(), onFailure: vi.fn(), onIntervalTick: vi.fn() };
    const tx: SolanaFetcherTx = {
      adapter: OrbitAdapter.SOLANA,
      txKey: 'signature',
      chainId: 'solana:devnet',
      rpcUrl: URL_OF_NODE,
      localTimestamp: dayjs().unix(),
      lastValidBlockHeight: 100,
    };
    return { ...callbacks, work: solanaFetcher({ tx, ...callbacks }) };
  };

  test.each([
    ['getSignatureStatuses', true],
    ['getBlockHeight', false],
  ])('a check that waits for %s fails, so that the tracker asks again', async (method, isKnown) => {
    silent = [method];
    known = isKnown;
    const { work, onFailure, stopPolling } = check();

    expect(await afterTheLimit(work)).toBe('TimeoutError');
    expect(onFailure).not.toHaveBeenCalled();
    expect(stopPolling).not.toHaveBeenCalled();
  });

  test('a check that waits for the details goes on without them', async () => {
    silent = ['getTransaction'];
    const { work, onIntervalTick } = check();

    expect(await afterTheLimit(work)).toBe('done');
    expect(onIntervalTick).toHaveBeenCalledWith(expect.objectContaining({ confirmationStatus: 'confirmed' }));
  });

  test('a transaction that waits for its blockhash fails before the wallet is asked', async () => {
    silent = ['getLatestBlockhash'];
    const signAndSendTransactions = vi.fn();
    const signer = { address: '11111111111111111111111111111111', signAndSendTransactions };
    const client = createSolanaClientWithCache({ rpcUrlOrMoniker: URL_OF_NODE });
    const work = signAndSendSolanaTx({
      client,
      signer: signer as unknown as TransactionSendingSigner,
      instruction: [],
    });

    expect(await afterTheLimit(work)).toBe('TimeoutError');
    expect(signAndSendTransactions).not.toHaveBeenCalled();
  });
});

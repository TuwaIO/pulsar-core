/**
 * @file The API key of Safe, which a server gives the fetcher: where it goes, and that nobody else reads it.
 */

import { Transaction } from '@tuwaio/pulsar-core';
import { zeroAddress } from 'viem';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { createSafeFetcher, safeTrackerForStore } from './safeTracker';

const KEY = 'eyJhbGciOi.made-up_key.for-tests';
const SAFE_TX_HASH = `0x${'a'.repeat(64)}` as const;
const tx = {
  txKey: SAFE_TX_HASH,
  from: zeroAddress,
  chainId: 1,
  pending: true,
  localTimestamp: Math.floor(Date.now() / 1000),
} as unknown as Transaction;
const proposal = {
  safeTxHash: SAFE_TX_HASH,
  transactionHash: null,
  isExecuted: false,
  isSuccessful: null,
  executionDate: null,
  submissionDate: new Date().toISOString(),
  modified: new Date().toISOString(),
  nonce: '7',
};
const callbacks = { onSuccess: vi.fn(), onFailure: vi.fn(), onIntervalTick: vi.fn(), stopPolling: vi.fn() };
const service = 'https://api.safe.global/tx-service/eth/api/v2';

/** The key each request carried, by its address. */
const keysSent = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([url, init]) => [String(url), new Headers(init?.headers).get('Authorization')] as const);

describe('the API key of Safe', () => {
  /** What Safe answers a request that carries a key. */
  let statusWithKey: number;
  let warned: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    statusWithKey = 200;
    warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const status = new Headers(init?.headers).has('Authorization') ? statusWithKey : 200;
        return Response.json(url.includes('?nonce=') ? { results: [proposal] } : proposal, { status });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    warned.mockRestore();
  });

  test('goes to the service of Safe with every request', async () => {
    const fetcher = createSafeFetcher({ apiKey: ` ${KEY}\n` });
    await fetcher({ tx, ...callbacks });
    await fetcher({ tx, ...callbacks });

    const byNonce = `${service}/safes/${zeroAddress}/multisig-transactions/?nonce=7`;
    expect(keysSent()).toEqual([
      [`${service}/multisig-transactions/${SAFE_TX_HASH}/`, `Bearer ${KEY}`],
      [byNonce, `Bearer ${KEY}`],
      [byNonce, `Bearer ${KEY}`],
    ]);
  });

  // Whoever runs another service would read the key, and so would anybody on the way of a request that is not encrypted
  test.each([
    ['a service of your own', 'https://shop.example/safe/eth/api/v2'],
    ['a path of the same server', '/safe/eth/api/v2'],
    ['a name that starts like it', 'https://api.safe.global.example/api/v2'],
    ['a name that ends like it', 'https://not-api.safe.global/api/v2'],
    ['a name before an at sign', 'https://api.safe.global@shop.example/api/v2'],
    ['a connection that is not encrypted', 'http://api.safe.global/tx-service/eth/api/v2'],
  ])('does not go to %s', async (_what, url) => {
    await createSafeFetcher({ apiKey: KEY, transactionServiceUrls: { 1: url } })({ tx, ...callbacks });

    expect(keysSent()).toHaveLength(2);
    expect(keysSent().map(([, key]) => key)).toEqual([null, null]);
  });

  test('goes to another version of the API of Safe', async () => {
    const first = 'https://api.safe.global/tx-service/eth/api/v1';
    await createSafeFetcher({ apiKey: KEY, transactionServiceUrls: { 1: first } })({ tx, ...callbacks });

    expect(keysSent()[0]).toEqual([`${first}/multisig-transactions/${SAFE_TX_HASH}/`, `Bearer ${KEY}`]);
  });

  test.each([undefined, '', '  '])('is not sent when there is none (%j)', async (apiKey) => {
    await createSafeFetcher({ apiKey })({ tx, ...callbacks });

    expect(keysSent().map(([, key]) => key)).toEqual([null, null]);
  });

  // The keys of Safe expire: with one that did, every request was refused, though Safe answers without a key too
  test('is left out once Safe refuses it, and the tracking goes on', async () => {
    statusWithKey = 401;
    const fetcher = createSafeFetcher({ apiKey: KEY });
    await fetcher({ tx, ...callbacks });

    expect(keysSent().map(([, key]) => key)).toEqual([`Bearer ${KEY}`, null, null]);
    expect(callbacks.onIntervalTick).toHaveBeenCalledTimes(1);
    expect(warned).toHaveBeenCalledTimes(1);
    expect(String(warned.mock.calls[0])).toContain('refused the API key');

    await fetcher({ tx, ...callbacks });
    expect(keysSent().at(-1)?.[1]).toBeNull();
    expect(warned).toHaveBeenCalledTimes(1);
  });

  test('stays when Safe refuses the request for another reason', async () => {
    statusWithKey = 429;
    const fetcher = createSafeFetcher({ apiKey: KEY });
    for (let check = 0; check < 2; check++) {
      await expect(fetcher({ tx, ...callbacks })).rejects.toThrow('Safe API responded with status: 429');
    }

    expect(keysSent().map(([, key]) => key)).toEqual([`Bearer ${KEY}`, `Bearer ${KEY}`]);
    expect(warned).not.toHaveBeenCalled();
  });

  test('is never part of what is said', async () => {
    // `fetch` quotes a header it cannot send in its error
    for (const broken of [`${KEY}\nX`, `${KEY} X`, `${KEY}\u2026`]) {
      const refused = (() => {
        try {
          createSafeFetcher({ apiKey: broken });
          return 'nothing';
        } catch (error) {
          return String(error);
        }
      })();
      expect(refused).toMatch(/The Safe API key has a character/);
      expect(refused).not.toContain(KEY);
    }

    statusWithKey = 401;
    await createSafeFetcher({ apiKey: KEY })({ tx, ...callbacks });
    expect(JSON.stringify(warned.mock.calls)).not.toContain(KEY);
  });

  // Whatever a page sends, everybody who opens it can read
  test('has no place in the tracker of a page', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    safeTrackerForStore({
      tx,
      transactionsPool: { [tx.txKey]: tx },
      updateTxParams: vi.fn(),
      removeTxFromPool: vi.fn(),
      // @ts-expect-error - only the fetcher of a server takes the key
      apiKey: KEY,
    });
    await vi.advanceTimersByTimeAsync(5000);

    expect(keysSent().map(([, key]) => key)).toEqual([null, null]);
  });
});

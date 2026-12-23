/**
 * @file The networks of Safe: the address of the service of each, and the prefix its web app knows it by.
 */

import { boba, goerli, polygonZkEvm } from 'viem/chains';
import { describe, expect, test } from 'vitest';

import { gnosisSafeLinksHelper, SafeTransactionServiceUrls } from './safeConstants';

describe('the networks of Safe', () => {
  // The old hosts answer with a redirect: a page whose Content-Security-Policy names them alone cannot follow it
  test('are asked on the host that answers itself', () => {
    const urls = Object.values(SafeTransactionServiceUrls);

    expect(urls.length).toBeGreaterThan(15);
    for (const url of urls) expect(url).toMatch(/^https:\/\/api\.safe\.global\/tx-service\/[\w-]+\/api\/v2$/);
    expect(new Set(urls).size).toBe(urls.length);
  });

  // The app takes the short name of the network, and the service sometimes goes by another one
  test.each([
    [1, 'eth', 'eth'],
    [10, 'oeth', 'oeth'],
    [100, 'gno', 'gno'],
    [137, 'pol', 'matic'],
    [143, 'monad', 'mon'],
    [8453, 'base', 'base'],
    [59144, 'linea', 'linea'],
    [84532, 'basesep', 'basesep'],
    [11155111, 'sep', 'sep'],
  ])('network %i is %s for the service and %s for the app', (chainId, service, app) => {
    expect(SafeTransactionServiceUrls[chainId]).toBe(`https://api.safe.global/tx-service/${service}/api/v2`);
    expect(gnosisSafeLinksHelper[chainId]).toBe(`https://app.safe.global/${app}:`);
  });

  test('all have a link to the app', () => {
    expect(Object.keys(gnosisSafeLinksHelper)).toEqual(Object.keys(SafeTransactionServiceUrls));
  });

  // A host that no longer exists would be asked for as long as the page is open
  test.each([goerli, boba, polygonZkEvm])('leave out $name, which Safe no longer serves', ({ id }) => {
    expect(SafeTransactionServiceUrls[id]).toBeUndefined();
    expect(gnosisSafeLinksHelper[id]).toBeUndefined();
  });
});

/**
 * @file The networks of Safe (formerly Gnosis Safe): the URLs of its web app and of its Safe Transaction Service by chain.
 */

/**
 * The networks Safe serves: the chain ID, the name of the network in the Safe Transaction Service, and its short name in
 * the web app (EIP-3770) where that is another one. Both are taken from the lists of Safe's own SDK (`api-kit`,
 * `protocol-kit`), as neither follows from the other.
 */
const SAFE_NETWORKS: readonly (readonly [chainId: number, service: string, app?: string])[] = [
  [1, 'eth'],
  [10, 'oeth'],
  [50, 'xdc'],
  [56, 'bnb'],
  [100, 'gno'],
  [130, 'unichain'],
  [137, 'pol', 'matic'],
  [143, 'monad', 'mon'],
  [146, 'sonic'],
  [196, 'okb'],
  [204, 'opbnb'],
  [324, 'zksync'],
  [480, 'wc'],
  [677, 'bot'],
  [988, 'stable'],
  [999, 'hyper', 'hyper_evm'],
  [1001, 'kairos', 'kaia-kairos'],
  [1672, 'pharos'],
  [1874, 'wch-sepolia'],
  [1875, 'wch'],
  [2818, 'morph'],
  [3338, 'peaq', 'PEAQ'],
  [4217, 'tempo'],
  [4221, 'bradbury', 'genlayer-testnets'],
  [4326, 'mega', 'megaeth'],
  [4663, 'robinhood', 'robinhoodchain'],
  [5000, 'mantle'],
  [5003, 'mnt-sep'],
  [5042, 'arc'],
  [8217, 'kaia', 'kaia-mainnet'],
  [8453, 'base'],
  [9745, 'plasma'],
  [10143, 'monad-testnet', 'mon-testnet'],
  [10200, 'chi'],
  [16661, '0g'],
  [20994, 'fluent-testnet'],
  [25363, 'fluent'],
  [33002, 'zero', 'zero-evm'],
  [36900, 'adi'],
  [42161, 'arb1'],
  [42220, 'celo'],
  [42431, 'tempo-moderato'],
  [43111, 'hemi'],
  [43114, 'avax'],
  [46630, 'robinhood-testnet', 'robinhoodchaintestnet'],
  [57073, 'ink'],
  [59144, 'linea'],
  [80069, 'bep', 'berachain-bepolia'],
  [80094, 'berachain'],
  [84532, 'basesep'],
  [102030, 'ctc'],
  [534352, 'scr'],
  [747474, 'katana'],
  [936485, 'zenith-testnet', 'zenith-evm-testnet'],
  [5042002, 'arc-testnet'],
  [11142220, 'celo-sep'],
  [11155111, 'sep'],
  [42424242, 'genlayer'],
  [1313161554, 'aurora'],
];

/**
 * Safe web app URL prefixes by chain ID, such as `https://app.safe.global/eth:`. The Safe address follows the prefix.
 * Used by {@link selectEvmTxExplorerLink} to link Safe transactions.
 *
 * @internal
 */
export const gnosisSafeLinksHelper: Record<number, string> = Object.fromEntries(
  SAFE_NETWORKS.map(([chainId, service, app = service]) => [chainId, `https://app.safe.global/${app}:`]),
);

/**
 * Safe Transaction Service API base URLs by chain ID, such as `https://api.safe.global/tx-service/eth/api/v2`.
 * {@link safeFetcher} uses them; another network can be tracked with a URL of your own (`transactionServiceUrls` of
 * {@link SafeTrackerOptions}).
 *
 * All of them are on `api.safe.global`, which a page with a Content-Security-Policy names in its `connect-src`.
 */
export const SafeTransactionServiceUrls: Record<number, string> = Object.fromEntries(
  SAFE_NETWORKS.map(([chainId, service]) => [chainId, `https://api.safe.global/tx-service/${service}/api/v2`]),
);

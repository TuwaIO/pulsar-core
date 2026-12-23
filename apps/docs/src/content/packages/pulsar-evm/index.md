# @tuwaio/pulsar-evm

`@tuwaio/pulsar-evm` is the EVM Layer 4 (L4) package of **Pulsar**, the transaction tracking project of TUWA Stage 2 ("State & Connection", next to Satellite Connect). Built on **`@wagmi/core`**, **`viem`** and **`@tuwaio/orbit-evm`**, it provides the EVM adapter for [`@tuwaio/pulsar-core`](https://pulsar.docs.tuwa.io/packages/pulsar-core) and trackers for standard transactions, ERC-4337 UserOperations, EIP-5792 call batches and Safe multisig transactions. It does not use `ethers.js` or `web3.js`.

---

## 🏛️ Core Capabilities

- **Adapter:** `pulsarEvmAdapter(wagmiConfig, appChains, options?)` reads the wallet from the active wagmi connection, asks the wallet to switch to `desiredChainID` before signing, picks the tracker, builds explorer links, and adds speed-up, cancel and retry actions for UI kits such as Nova Transactions.
- **Tracker routing:** the key returned by your `actionFunction` is tracked as a Safe transaction when the connector is a Safe wallet, and as a standard transaction otherwise. ERC-4337 and EIP-5792 are never detected automatically: pass `tracker: TransactionTracker.ERC4337` (or `EIP5792`) in the transaction params.
- **Standard transactions:** `evmTracker` retries `getTransaction` while the node has not indexed the transaction yet, waits for the receipt in attempts, waits for `requiredConfirmations` and records the block timestamp. It sees a speed-up or cancel made in the wallet at any moment (`Replaced` with `replacedTxHash` and `replacedReason`): after every attempt without an answer it reads the sender's nonce (`readNonceSlot`), which stays true when a node no longer returns the old hash, and after a reload it reads the sender and nonce saved on the transaction. A hash no public node shows is also asked of the wallet connected on its chain, through the wallet's provider and with no prompt: a fee below what public nodes keep or a private mempool may leave only the wallet's RPC holding it, and without its nonce no speed-up of it can be seen.
- **A speed-up continues in a new record:** the old record stays as `Replaced`, with the new hash in `replacedTxHash`, and a new record under the new hash, linked by `replaces`, goes on to its own confirmations and `Success` or `Failed`, with the callbacks of `executeTxAction`. A cancel (`replacedReason: 'cancelled'`) or another transaction in the nonce (`replaced`) is not the same operation, so it only ends the old record. A speed-up made in the wallet can be seen only once it is in a block.
- **A slow transaction is not a failed one:** in the store, time alone never means `Failed`. A transaction stays pending until it has a receipt or its nonce is spent, as in a wallet, and an RPC error only means asking again. Only a hash that no node has ever shown, with nothing saved to read instead, fails, 24 hours after it was sent. Alone, on a server, `evmTracker` gives up after `receiptAttempts` (6 by default, 435 s).
- **ERC-4337 UserOperations:** a two-stage tracker polls `eth_getUserOperationReceipt` on your bundler (`bundlerUrl`, or Pimlico with `pimlicoApiKey`), then follows the bundle transaction on-chain like a standard transaction. After a reload it resumes at the stage it reached.
- **EIP-5792 call batches:** for an `actionFunction` that returns the batch ID of `wallet_sendCalls` (`sendCalls` of `@wagmi/core`), a two-stage tracker asks the connected wallet for the batch status (`wallet_getCallsStatus`), then follows the transaction that executed the batch on-chain. The status comes from the wallet, so the wallet that sent the batch must stay connected until it is executed. A wallet that does not execute the calls as one transaction can end with only some of them done: the transaction is then `Failed` with `mightHaveLanded: true`, and sending it again would run those calls twice.
- **Safe multisig:** polls the Safe Transaction Service until the `safeTxHash` is executed, and reports it as replaced when another transaction with the same nonce was executed. While it waits, the transaction shows how many owners confirmed it (`confirmations`) out of the Safe threshold (`requiredConfirmations`), which Nova Transactions displays as "x / y". After it was sent, and again after another owner signed it, it is checked every 5 s for 5 minutes, every 30 s until an hour has passed, every 2 minutes until a day has, then every 5 minutes; a page that is opened looks once after 5 s. Collecting signatures can take days, so by default the tracker waits without a limit; set `safePendingTimeoutMs` in the adapter options to give up after a time. A service that cannot be reached never ends tracking, and a 404 is final only after 10 minutes, as a new proposal is indexed with a delay.
- **Your own Safe service URL:** the tracker asks Safe's public service on `api.safe.global`. Without an API key it answers 5,000 requests in 30 days to one IP address, for all networks together, and a transaction that waits a whole day takes about 860 of them; past the limit it refuses, and the transaction stays pending. `safeTransactionServiceUrls` in the adapter options (`transactionServiceUrls` of `createSafeFetcher`) names another base URL for a network, such as `{ [mainnet.id]: 'https://shop.example/safe/eth/api/v2' }`: your server, which adds your Safe API key and passes the request on, or a Transaction Service you host, also on a network Safe does not serve. Never put the key into the page: everybody who opens the page can read it. A tracker that runs on your server takes it: `createSafeFetcher({ apiKey: process.env.SAFE_API_KEY })` sends the key to `api.safe.global` alone, and once Safe refuses it, as one that expired, warns and goes on without it.
- **Safe without wagmi:** `@tuwaio/pulsar-evm/safe` exports the Safe tracker alone (`createSafeFetcher`, `safeFetcher`, `safeTrackerForStore`, `SafeTransactionServiceUrls`). It loads neither `@wagmi/core` nor `@tuwaio/orbit-evm`, so apps built on `viem` alone can use it.
- **Speed up and cancel:** `speedUpTxAction` and `cancelTxAction` resend a pending EIP-1559 transaction with the same nonce, 15% above the fees last sent for it and at least at the market estimate, as a transaction stuck below the base fee stays stuck with 15% more. They work only from the account that sent the transaction, and a transaction whose nonce is already used is refused with no wallet prompt (`NonceAlreadyUsedError`, the `cause` of the error). When the app's node does not answer, the estimate and the nonce are read through the wallet connected on the chain. The original tracker then reports it as `Replaced`, with `replacedReason` `repriced` or `cancelled`.
- **Standalone use:** the trackers and fetchers work without the store, in your own state or on a server. See [EVM Trackers Standalone](https://pulsar.docs.tuwa.io/evmStandalone).

Trackers write their results to the store with `updateTxParams`, and the `onSuccess`, `onError` and `onReplaced` callbacks of `executeTxAction` receive the updated transaction; the store's `onTxFinished` and `subscribeTxFinished` run for every finished transaction, also after a reload. No tracker removes a transaction from the pool: when a tracker gives up (for example a Safe transaction still not executed when `safePendingTimeoutMs` runs out), the transaction is marked `Failed` with the reason in `error` and `mightHaveLanded: true`, and stays in the pool. An error thrown by your callback is logged and never changes the status of the transaction.

---

## 💾 Installation

```bash
pnpm add @tuwaio/pulsar-evm @tuwaio/pulsar-core @tuwaio/orbit-core @tuwaio/orbit-evm @wagmi/core viem zustand immer dayjs
```

> [!IMPORTANT]
> `@tuwaio/pulsar-core` (>=0.12), `@tuwaio/orbit-core` (>=0.4), `viem` (2.x) and `dayjs` (1.x) are peer dependencies and must be installed alongside `@tuwaio/pulsar-evm`. The main entry also needs `@tuwaio/orbit-evm` (>=0.3) and `@wagmi/core` (3.x); they are optional peers because the `@tuwaio/pulsar-evm/safe` entry does not use them. `zustand` and `immer` are the peer dependencies of `@tuwaio/pulsar-core`.

For the Safe tracker alone, on `viem` without wagmi:

```bash
pnpm add @tuwaio/pulsar-evm @tuwaio/pulsar-core @tuwaio/orbit-core viem dayjs
```

---

## 🚀 Usage

Add the adapter to the store and pass `tracker` for UserOperations:

```typescript
import { OrbitAdapter } from '@tuwaio/orbit-core';
import { createPimlicoSmartAccountClient } from '@tuwaio/orbit-evm';
import { createPulsarStore, type EvmTransaction, TransactionTracker } from '@tuwaio/pulsar-core';
import { pulsarEvmAdapter } from '@tuwaio/pulsar-evm';
import { type Config } from '@wagmi/core';
import { mainnet, sepolia } from 'viem/chains';

declare const wagmiConfig: Config;
const pimlicoApiKey = process.env.NEXT_PUBLIC_PIMLICO_API_KEY;

export const pulsarStore = createPulsarStore<EvmTransaction>({
  name: 'pulsar-transactions',
  // Safe owners get three days to collect their signatures before the tracker gives up
  adapter: pulsarEvmAdapter(wagmiConfig, [mainnet, sepolia], { safePendingTimeoutMs: 3 * 24 * 60 * 60 * 1000 }),
});

export async function pingWithSmartAccount() {
  await pulsarStore.getState().executeTxAction({
    actionFunction: async () => {
      const { account, bundlerClient } = await createPimlicoSmartAccountClient({
        chain: sepolia,
        wagmiConfig,
        apiKey: pimlicoApiKey,
      });
      // Returns the userOpHash, which becomes the txKey.
      return bundlerClient.sendUserOperation({ account, calls: [{ to: account.address, value: 0n }] });
    },
    params: {
      adapter: OrbitAdapter.EVM,
      desiredChainID: sepolia.id,
      type: 'ping',
      title: 'Smart account ping',
      tracker: TransactionTracker.ERC4337, // required for UserOperations
      pimlicoApiKey, // saved locally to resume tracking after a reload, never sent to onRemoteCreate; or bundlerUrl, which is sent
    },
  });
}
```

The step-by-step React setup is in the **[React transaction tracking guide](https://docs.tuwa.io/guides/react-transaction-tracking)**, and tracking without the store on **[EVM Trackers Standalone](https://pulsar.docs.tuwa.io/evmStandalone)**.

---

## 🗄️ Browser Storage

`speedUpTxAction` and `cancelTxAction` save the fees they last sent for a nonce in `sessionStorage`, under `pulsar-evm:replacementFees:<chain>:<sender>:<nonce>`, so the next replacement goes above them after a reload too. Only the two fees are saved, and they go away with the tab. The fees of a replacement sent by the wallet itself or from another tab are not known: if they are higher, the node refuses this one and the error says so. Everything else is saved by `@tuwaio/pulsar-core`.

---

## 🌐 External Services

The trackers send requests to these hosts. The transaction hash, `userOpHash` or `safeTxHash` (and for Safe, the Safe address) is sent to them:

| Tracker           | Host                                                                                                                    | Purpose                                                                                                                                                                                                                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Standard, stage 2 | The RPC transports of your wagmi config                                                                                 | `getTransaction`, receipts, confirmations and block timestamps; the sender's nonce after every attempt without an answer, and once it is spent `eth_getTransactionBySenderAndNonce`, or its count at past blocks to find the one block to read; only a node without old state is read block by block, up to 1000 full blocks |
| ERC-4337 stage 1  | `bundlerUrl`, else `api.pimlico.io` (with `pimlicoApiKey` in the URL), else the rate-limited public `public.pimlico.io` | `eth_getUserOperationReceipt`                                                                                                                                                                                                                                                                                                |
| EIP-5792 stage 1  | The connected wallet (no host): `wallet_getCallsStatus` through the wagmi connector                                     | Status of the call batch and the hash of the transaction that executed it                                                                                                                                                                                                                                                    |
| Safe              | `api.safe.global` (see `SafeTransactionServiceUrls`), or your own `safeTransactionServiceUrls`                          | Status of the multisig transaction and of other transactions with its nonce                                                                                                                                                                                                                                                  |

A page with a Content-Security-Policy names these hosts in its `connect-src`. Versions up to 0.13.5 ask `safe-transaction-<network>.safe.global`, which now only redirects to `api.safe.global`: with them the page has to allow both hosts.

Explorer links point to the block explorer configured in your viem chains, or to `app.safe.global` for Safe transactions; they are not requested by the package.

---

## 📚 API Reference

Every export, with signatures and types generated from the source, is documented at **[pulsar.docs.tuwa.io/packages/pulsar-evm](https://pulsar.docs.tuwa.io/packages/pulsar-evm)**.

## 📄 License

Licensed under the **Apache-2.0 License**. See the [LICENSE](https://github.com/TuwaIO/pulsar-core/blob/main/packages/pulsar-evm/LICENSE) file for details.

## Classes

- [ConfirmationsTimeoutError](/packages/pulsar-evm/classes/ConfirmationsTimeoutError.md)
- [NonceAlreadyUsedError](/packages/pulsar-evm/classes/NonceAlreadyUsedError.md)
- [NonceSlotSpentError](/packages/pulsar-evm/classes/NonceSlotSpentError.md)

## Interfaces

- [SafeFetcherOptions](/packages/pulsar-evm/interfaces/SafeFetcherOptions.md)

## Type Aliases

- [Eip5792FetcherTx](/packages/pulsar-evm/type-aliases/Eip5792FetcherTx.md)
- [Eip5792FetchResult](/packages/pulsar-evm/type-aliases/Eip5792FetchResult.md)
- [Eip5792TrackerConfig](/packages/pulsar-evm/type-aliases/Eip5792TrackerConfig.md)
- [Eip5792TrackerForStoreParams](/packages/pulsar-evm/type-aliases/Eip5792TrackerForStoreParams.md)
- [Erc4337FetcherTx](/packages/pulsar-evm/type-aliases/Erc4337FetcherTx.md)
- [Erc4337FetchResult](/packages/pulsar-evm/type-aliases/Erc4337FetchResult.md)
- [Erc4337TrackerConfig](/packages/pulsar-evm/type-aliases/Erc4337TrackerConfig.md)
- [Erc4337TrackerForStoreParams](/packages/pulsar-evm/type-aliases/Erc4337TrackerForStoreParams.md)
- [Erc4337UserOpReceipt](/packages/pulsar-evm/type-aliases/Erc4337UserOpReceipt.md)
- [EVMTrackerParams](/packages/pulsar-evm/type-aliases/EVMTrackerParams.md)
- [InitializeTrackerParams](/packages/pulsar-evm/type-aliases/InitializeTrackerParams.md)
- [NonceSlot](/packages/pulsar-evm/type-aliases/NonceSlot.md)
- [NonceSlotReading](/packages/pulsar-evm/type-aliases/NonceSlotReading.md)
- [NonceSlotScan](/packages/pulsar-evm/type-aliases/NonceSlotScan.md)
- [SafeTrackerOptions](/packages/pulsar-evm/type-aliases/SafeTrackerOptions.md)
- [SafeTxStatusResponse](/packages/pulsar-evm/type-aliases/SafeTxStatusResponse.md)

## Variables

- [gnosisSafeLinksHelper](/packages/pulsar-evm/variables/gnosisSafeLinksHelper.md)
- [SAFE\_DEFAULT\_PENDING\_TIMEOUT\_MS](/packages/pulsar-evm/variables/SAFE_DEFAULT_PENDING_TIMEOUT_MS.md)
- [safeFetcher](/packages/pulsar-evm/variables/safeFetcher.md)
- [SafeTransactionServiceUrls](/packages/pulsar-evm/variables/SafeTransactionServiceUrls.md)

## Functions

- [cancelTxAction](/packages/pulsar-evm/functions/cancelTxAction.md)
- [checkAndInitializeTrackerInStore](/packages/pulsar-evm/functions/checkAndInitializeTrackerInStore.md)
- [checkTransactionsTracker](/packages/pulsar-evm/functions/checkTransactionsTracker.md)
- [createEip5792Fetcher](/packages/pulsar-evm/functions/createEip5792Fetcher.md)
- [createSafeFetcher](/packages/pulsar-evm/functions/createSafeFetcher.md)
- [eip5792Tracker](/packages/pulsar-evm/functions/eip5792Tracker.md)
- [eip5792TrackerForStore](/packages/pulsar-evm/functions/eip5792TrackerForStore.md)
- [erc4337Fetcher](/packages/pulsar-evm/functions/erc4337Fetcher.md)
- [erc4337Tracker](/packages/pulsar-evm/functions/erc4337Tracker.md)
- [erc4337TrackerForStore](/packages/pulsar-evm/functions/erc4337TrackerForStore.md)
- [evmTracker](/packages/pulsar-evm/functions/evmTracker.md)
- [evmTrackerForStore](/packages/pulsar-evm/functions/evmTrackerForStore.md)
- [pulsarEvmAdapter](/packages/pulsar-evm/functions/pulsarEvmAdapter.md)
- [readNonceSlot](/packages/pulsar-evm/functions/readNonceSlot.md)
- [safePollingInterval](/packages/pulsar-evm/functions/safePollingInterval.md)
- [safeTrackerForStore](/packages/pulsar-evm/functions/safeTrackerForStore.md)
- [selectEvmTxExplorerLink](/packages/pulsar-evm/functions/selectEvmTxExplorerLink.md)
- [speedUpTxAction](/packages/pulsar-evm/functions/speedUpTxAction.md)

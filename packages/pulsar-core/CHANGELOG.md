# Changelog

## [1.0.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.12.5...pulsar-core-v1.0.0) (2027-01-01)


### Features

* **pulsar-core:** mark a failed transaction that may have landed with mightHaveLanded ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-evm:** send a Safe API key from a server with createSafeFetcher ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-evm:** track Safe transactions on 59 networks through api.safe.global ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-evm:** use your own Safe service with safeTransactionServiceUrls ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))


### Bug Fixes

* **pulsar-core:** refuse a transaction without an adapter for its chain before the wallet is asked ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-core:** remove finished transactions past their term from browser storage ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-core:** run without React, with createBoundedUseStore in pulsar-react ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-core:** track a transaction again when a reorganization brings it back ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-evm:** ask the Safe service less often while a transaction waits for signatures ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-evm:** confirm a batch or a user operation only with its transaction hash ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-evm:** evmTracker calls onMined for every mined transaction, a reverted one too ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-evm:** give a new Safe proposal 10 minutes to appear in the Safe service ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-solana:** end a read that has no answer after 30 seconds ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-solana:** keep a confirmed transaction pending until it is finalized ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))
* **pulsar-solana:** set an upper bound for the @solana/kit peer ([674bae1](https://github.com/TuwaIO/pulsar-core/commit/674bae1bee9c564b33e01418ad5490aed6e15eab))

## [0.12.5](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.12.4...pulsar-core-v0.12.5) (2026-11-17)


### Bug Fixes

* **deps:** Next.js 16.4.6, docs-ui 0.12.3, and the latest external packages ([#120](https://github.com/TuwaIO/pulsar-core/issues/120)) ([8341f87](https://github.com/TuwaIO/pulsar-core/commit/8341f8768417ce39af07ba7d246fdad611e915da))

## [0.12.4](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.12.3...pulsar-core-v0.12.4) (2026-11-07)


### Bug Fixes

* **pulsar-core:** stopping the tracking of a transaction holds across page loads and tabs ([#112](https://github.com/TuwaIO/pulsar-core/issues/112)) ([e4109a6](https://github.com/TuwaIO/pulsar-core/commit/e4109a6ee8f2aff7cb02c74c3f29be628c743861))

## [0.12.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.12.2...pulsar-core-v0.12.3) (2026-11-07)


### Bug Fixes

* a Retry keeps what its first call was given, and a failing confirmations callback holds nothing up ([#110](https://github.com/TuwaIO/pulsar-core/issues/110)) ([6cbd5eb](https://github.com/TuwaIO/pulsar-core/commit/6cbd5ebb2bc8fecbc0de042a03db99312dca5ef3))

## [0.12.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.12.1...pulsar-core-v0.12.2) (2026-11-07)


### Bug Fixes

* what the audit of Pulsar found, a replacement at less cost, and Gelato removed ([#108](https://github.com/TuwaIO/pulsar-core/issues/108)) ([8a2482e](https://github.com/TuwaIO/pulsar-core/commit/8a2482e49365131fc90d0af32a54a221800e0450))

## [0.12.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.12.0...pulsar-core-v0.12.1) (2026-11-05)


### Bug Fixes

* **pulsar-core:** stopping the tracking of a transaction also holds in the history store and in the modal of another tab ([#100](https://github.com/TuwaIO/pulsar-core/issues/100)) ([b92351e](https://github.com/TuwaIO/pulsar-core/commit/b92351e13f390587a0eeee7153e1e104c0616222))

## [0.12.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.11.1...pulsar-core-v0.12.0) (2026-11-05)


### Features

* a wallet's speed-up is followed to its result, and a slow transaction is not a failed one ([#98](https://github.com/TuwaIO/pulsar-core/issues/98)) ([6740c87](https://github.com/TuwaIO/pulsar-core/commit/6740c87b78280c4e49b0d4cdeb810bf15f03f76c))

## [0.11.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.11.0...pulsar-core-v0.11.1) (2026-10-28)


### Bug Fixes

* **deps:** update dependencies except TypeScript ([eb0c743](https://github.com/TuwaIO/pulsar-core/commit/eb0c7430d3ca511534c06465273bbc0a68eb6199))

## [0.11.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.10.2...pulsar-core-v0.11.0) (2026-10-20)


### Features

* transaction finished event, pending transactions kept in the pool, Safe tracker for multi-owner Safes ([881f436](https://github.com/TuwaIO/pulsar-core/commit/881f4364475e592816e2ecf42c33794f14fb7d89))

## [0.10.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.10.1...pulsar-core-v0.10.2) (2026-10-16)


### Bug Fixes

* added transactions retention option ([3bcba9b](https://github.com/TuwaIO/pulsar-core/commit/3bcba9b2d2e9263bb8c57b3f07d6eb5169604979))

## [0.10.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.10.0...pulsar-core-v0.10.1) (2026-10-15)


### Bug Fixes

* updated packages and docs ([53db815](https://github.com/TuwaIO/pulsar-core/commit/53db8159097a6b20b15218eacc477936d1f0f649))

## [0.10.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.9.1...pulsar-core-v0.10.0) (2026-10-09)


### Features

* updates ([#89](https://github.com/TuwaIO/pulsar-core/issues/89)) ([049f454](https://github.com/TuwaIO/pulsar-core/commit/049f4544e4b09ba49351d36cc03913ab274031ba))

## [0.9.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.9.0...pulsar-core-v0.9.1) (2026-10-07)


### Bug Fixes

* update dependencies and @tuwaio/orbit-core 0.5 ([7f58032](https://github.com/TuwaIO/pulsar-core/commit/7f58032ba57bd6d68509a24a5c2675418f7472cb))

## [0.9.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.8.3...pulsar-core-v0.9.0) (2026-10-03)


### Features

* save Solana transactions under genesis-hash chain IDs ([1c9b568](https://github.com/TuwaIO/pulsar-core/commit/1c9b56880e9d0e46b894f6049e949efd2dd0316f))

## [0.8.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.8.2...pulsar-core-v0.8.3) (2026-10-02)


### Bug Fixes

* txInMemoryStore ([2ab38cb](https://github.com/TuwaIO/pulsar-core/commit/2ab38cbd595fa72a63d2c7821dfd016563ce388f))

## [0.8.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.8.1...pulsar-core-v0.8.2) (2026-09-30)


### Bug Fixes

* updated docs links and packages ([9f14b20](https://github.com/TuwaIO/pulsar-core/commit/9f14b20f9e8bda56dd6fc0e6d57e75f558119c7f))

## [0.8.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.8.0...pulsar-core-v0.8.1) (2026-09-29)


### Bug Fixes

* docs ([98b3590](https://github.com/TuwaIO/pulsar-core/commit/98b35909357ddd8753b1601dc3fb97094af1d789))

## [0.8.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.7.0...pulsar-core-v0.8.0) (2026-09-26)


### Features

* packages docs layout and security fixes ([0341a65](https://github.com/TuwaIO/pulsar-core/commit/0341a65150d2ef2de112046cc22f9d137d1a48c8))

## [0.7.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.12...pulsar-core-v0.7.0) (2026-09-08)


### Features

* update ([#80](https://github.com/TuwaIO/pulsar-core/issues/80)) ([4b1685d](https://github.com/TuwaIO/pulsar-core/commit/4b1685d871160ded7fd13e67ad98f66186313487))

## [0.6.12](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.11...pulsar-core-v0.6.12) (2026-08-09)

### Bug Fixes

- updated beforeTxProcess logic ([b2b11bd](https://github.com/TuwaIO/pulsar-core/commit/b2b11bd75adf6240e7268fce4938f7d66c7beb0c))

## [0.6.11](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.10...pulsar-core-v0.6.11) (2026-08-08)

### Bug Fixes

- updated packages and docs fix ([#77](https://github.com/TuwaIO/pulsar-core/issues/77)) ([fce6612](https://github.com/TuwaIO/pulsar-core/commit/fce661257912a256f3eaf57f15371325f3781b9a))

## [0.6.10](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.9...pulsar-core-v0.6.10) (2026-08-02)

### Bug Fixes

- fixed reconcileUnsyncedTransactions call logic ([f697719](https://github.com/TuwaIO/pulsar-core/commit/f6977197b42dd0efb83627052e9c414b74e643f1))

## [0.6.9](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.8...pulsar-core-v0.6.9) (2026-08-02)

### Bug Fixes

- updated packages and onRemoteCreate sync logic ([3bd8a45](https://github.com/TuwaIO/pulsar-core/commit/3bd8a45b7a59ed43f69b5f98ca282878438e4905))

## [0.6.8](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.7...pulsar-core-v0.6.8) (2026-07-24)

### Bug Fixes

- updated packages and added socket.json ([0bf8a38](https://github.com/TuwaIO/pulsar-core/commit/0bf8a3823a81bb778a4031cf267f41ab92eb0cad))

## [0.6.7](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.6...pulsar-core-v0.6.7) (2026-07-20)

### Bug Fixes

- linter errors ([8cfbade](https://github.com/TuwaIO/pulsar-core/commit/8cfbadec1ff006fcd5a609038bad8f215abfa284))

## [0.6.6](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.5...pulsar-core-v0.6.6) (2026-07-19)

### Bug Fixes

- updated packages ([ae61f17](https://github.com/TuwaIO/pulsar-core/commit/ae61f1787897b7163cf2cc06d33dc8ad814d390b))

## [0.6.5](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.4...pulsar-core-v0.6.5) (2026-07-03)

### Bug Fixes

- updated documentation ([#69](https://github.com/TuwaIO/pulsar-core/issues/69)) ([ddb42c5](https://github.com/TuwaIO/pulsar-core/commit/ddb42c597301861e1911221937bb0c67c958c6dd))

## [0.6.4](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.3...pulsar-core-v0.6.4) (2026-05-28)

### Bug Fixes

- updated packages and added `abortOnTxError` logic ([755f667](https://github.com/TuwaIO/pulsar-core/commit/755f6677e76c48f0b667547515d766084a888303))

## [0.6.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.2...pulsar-core-v0.6.3) (2026-05-14)

### Bug Fixes

- added transaction metadata validation ([976655e](https://github.com/TuwaIO/pulsar-core/commit/976655ef39137a77c638c9a13294bb5f861f1914))

## [0.6.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.1...pulsar-core-v0.6.2) (2026-05-09)

### Bug Fixes

- tx in memory store logic ([bfc0aae](https://github.com/TuwaIO/pulsar-core/commit/bfc0aae5e0464a9da46a97e56a60b533c56f1df2))

## [0.6.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.6.0...pulsar-core-v0.6.1) (2026-05-09)

### Bug Fixes

- update sync tx with db and fix docs a little ([fa9c9b1](https://github.com/TuwaIO/pulsar-core/commit/fa9c9b1b8256863123bb4dc8df0a24b7bef3545a))
- updated packages ([fa9c9b1](https://github.com/TuwaIO/pulsar-core/commit/fa9c9b1b8256863123bb4dc8df0a24b7bef3545a))

## [0.6.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.5.1...pulsar-core-v0.6.0) (2026-04-27)

### Features

- added in memory logic & requiredConfirmation logic; updated: packages; ([#63](https://github.com/TuwaIO/pulsar-core/issues/63)) ([2916e7c](https://github.com/TuwaIO/pulsar-core/commit/2916e7c38725fb40e18fa42dfb539f4a8d0ca334))

## [0.5.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.5.0...pulsar-core-v0.5.1) (2026-03-03)

### Bug Fixes

- added remote sync logic ([#60](https://github.com/TuwaIO/pulsar-core/issues/60)) ([519f4d8](https://github.com/TuwaIO/pulsar-core/commit/519f4d89669ea26ac36d52c0628d99fc9619daf2))
- gelato tracker logic ([#62](https://github.com/TuwaIO/pulsar-core/issues/62)) ([2101eb0](https://github.com/TuwaIO/pulsar-core/commit/2101eb0bbdb68c2760b3f89393eb0e2f54f33e1c))
- updated packages ([1372a4f](https://github.com/TuwaIO/pulsar-core/commit/1372a4faf098bee85b0f68ea93869b4c7fca6afb))

## [0.5.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.4.1...pulsar-core-v0.5.0) (2026-02-02)

### Features

- updated errors handling | updated packages ([#58](https://github.com/TuwaIO/pulsar-core/issues/58)) ([85b8a6e](https://github.com/TuwaIO/pulsar-core/commit/85b8a6ed830865ab886827bbfba1ec3f94682fc9))

## [0.4.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.4.0...pulsar-core-v0.4.1) (2026-01-29)

### Bug Fixes

- update docs and packages ([#56](https://github.com/TuwaIO/pulsar-core/issues/56)) ([9c6786b](https://github.com/TuwaIO/pulsar-core/commit/9c6786bf72b1a1215228a49c3a466372280d2a4c))

## [0.4.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.3.3...pulsar-core-v0.4.0) (2026-01-25)

### Features

- changed trackers callbacks logic (added onError, and onReplaced) | added FIFO logic to transactions pool ([#54](https://github.com/TuwaIO/pulsar-core/issues/54)) ([520b8b5](https://github.com/TuwaIO/pulsar-core/commit/520b8b501469bb803a69f8b31ce30a95ae80d9d2))

## [0.3.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.3.2...pulsar-core-v0.3.3) (2026-01-14)

### Bug Fixes

- update packages ([1e8c257](https://github.com/TuwaIO/pulsar-core/commit/1e8c257a4c223db2b96c85430f854ac839061003))

## [0.3.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.3.1...pulsar-core-v0.3.2) (2026-01-07)

### Bug Fixes

- optimization ([77740bb](https://github.com/TuwaIO/pulsar-core/commit/77740bbd7a3ede4bac26e3e3809eb2449ec983a9))

## [0.3.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.3.0...pulsar-core-v0.3.1) (2025-12-28)

### Bug Fixes

- update packages ([#50](https://github.com/TuwaIO/pulsar-core/issues/50)) ([a762352](https://github.com/TuwaIO/pulsar-core/commit/a76235299752267adebec301f6dcd09fd65a24e4))

## [0.3.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.2.2...pulsar-core-v0.3.0) (2025-12-01)

### Features

- update packages and logic ([#46](https://github.com/TuwaIO/pulsar-core/issues/46)) ([3ebdcd1](https://github.com/TuwaIO/pulsar-core/commit/3ebdcd1afd6eeafa5d45c55aa169f39befcbe708))

## [0.2.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.2.1...pulsar-core-v0.2.2) (2025-10-26)

### Bug Fixes

- update readme ([8c3fc31](https://github.com/TuwaIO/pulsar-core/commit/8c3fc313082c7ff8f95f6517271dfd75c2b16c48))

## [0.2.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.2.0...pulsar-core-v0.2.1) (2025-10-26)

### Bug Fixes

- docs ([#43](https://github.com/TuwaIO/pulsar-core/issues/43)) ([23d0cf5](https://github.com/TuwaIO/pulsar-core/commit/23d0cf51156de0dc1deeffbc2d59579d96cf4022))

## [0.2.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.10...pulsar-core-v0.2.0) (2025-10-21)

### Features

- orbit integrated ([#41](https://github.com/TuwaIO/pulsar-core/issues/41)) ([25fb278](https://github.com/TuwaIO/pulsar-core/commit/25fb278002e0f631005bfc7102e1b4b7692fac3d))

## [0.1.10](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.9...pulsar-core-v0.1.10) (2025-09-22)

### Bug Fixes

- updates documentation and examples ([75de3ad](https://github.com/TuwaIO/pulsar-core/commit/75de3ad138a5aa9fa986a4589ba24513d05cd16c))

## [0.1.9](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.8...pulsar-core-v0.1.9) (2025-09-22)

### Bug Fixes

- readme ([c1e8baa](https://github.com/TuwaIO/pulsar-core/commit/c1e8baae9bcaaa2894e253b2c2036ca70db60f85))

## [0.1.8](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.7...pulsar-core-v0.1.8) (2025-09-20)

### Bug Fixes

- chain id for solana tx ([923452b](https://github.com/TuwaIO/pulsar-core/commit/923452b427d2daf66135fb57d9045723803297c2))

## [0.1.7](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.6...pulsar-core-v0.1.7) (2025-09-18)

### Bug Fixes

- added getAdapter function to the store ([#35](https://github.com/TuwaIO/pulsar-core/issues/35)) ([7e69680](https://github.com/TuwaIO/pulsar-core/commit/7e69680ec209a74535aad43d1c33560b0caae3c3))

## [0.1.6](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.5...pulsar-core-v0.1.6) (2025-09-18)

### Bug Fixes

- calbacks ([#33](https://github.com/TuwaIO/pulsar-core/issues/33)) ([f44fe46](https://github.com/TuwaIO/pulsar-core/commit/f44fe46cdc7c6e69f995f115b31deb8b40d694e7))

## [0.1.5](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.4...pulsar-core-v0.1.5) (2025-09-17)

### Bug Fixes

- rework onSuccessCallback logic ([77da5c0](https://github.com/TuwaIO/pulsar-core/commit/77da5c0b0eefc5928c5a9c42082fc4f9cc9c4da1))

## [0.1.4](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.3...pulsar-core-v0.1.4) (2025-09-17)

### Bug Fixes

- update generic types ([edaede8](https://github.com/TuwaIO/pulsar-core/commit/edaede861fb6cb145a3efa13c0c6f0ff17761c1f))

## [0.1.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.2...pulsar-core-v0.1.3) (2025-09-17)

### Bug Fixes

- update solana tracker to get more tx params ([c9934e8](https://github.com/TuwaIO/pulsar-core/commit/c9934e82ee1ba89de9b8287dd42cbebd70edc529))

## [0.1.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.1...pulsar-core-v0.1.2) (2025-09-17)

### Bug Fixes

- updated core adapters type ([82cab11](https://github.com/TuwaIO/pulsar-core/commit/82cab115b46a7ee0fbd4192b2549a48713d9d983))

## [0.1.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.1.0...pulsar-core-v0.1.1) (2025-09-15)

### Bug Fixes

- retry actions ([#19](https://github.com/TuwaIO/pulsar-core/issues/19)) ([74c1ed8](https://github.com/TuwaIO/pulsar-core/commit/74c1ed8a6bc1c9548951bb05b389d70abbacb840))

## [0.1.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.0.6...pulsar-core-v0.1.0) (2025-09-11)

### Features

- initialize @tuwaio/pulsar-solana ([373dccc](https://github.com/TuwaIO/pulsar-core/commit/373dccce06ee13a18c95b474a67af22f01fbb980))

## [0.0.6](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.0.5...pulsar-core-v0.0.6) (2025-09-10)

### Bug Fixes

- added donations to readme ([d7bfc79](https://github.com/TuwaIO/pulsar-core/commit/d7bfc79fb0d918c5af2e46224278a2ad9c64ea26))

## [0.0.5](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.0.4...pulsar-core-v0.0.5) (2025-09-09)

### Bug Fixes

- adapters logic ([#14](https://github.com/TuwaIO/pulsar-core/issues/14)) ([b347711](https://github.com/TuwaIO/pulsar-core/commit/b3477117e051ceadaa75a119427c5ec9acecaeb6))

## [0.0.4](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.0.3...pulsar-core-v0.0.4) (2025-08-19)

### Bug Fixes

- added getWalletInfo to addepters type ([ac94959](https://github.com/TuwaIO/pulsar-core/commit/ac9495923e01fe0a5b726d977924d7e55dc2aa45))
- readmes ([0719815](https://github.com/TuwaIO/pulsar-core/commit/07198153161fb7ab8490c2e80caac344eea77477))

## [0.0.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.0.2...pulsar-core-v0.0.3) (2025-08-19)

### Bug Fixes

- packages readme ([04cc067](https://github.com/TuwaIO/pulsar-core/commit/04cc0678f80f210bbd245c5f9669c34dd5c2dc13))

## [0.0.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-core-v0.0.1...pulsar-core-v0.0.2) (2025-08-18)

### Bug Fixes

- exports ([684b9aa](https://github.com/TuwaIO/pulsar-core/commit/684b9aadd11220d1da13f5769f3b64f7e630140d))

## 0.0.1 (2025-08-18)

### Bug Fixes

- initialize ([44f872c](https://github.com/TuwaIO/pulsar-core/commit/44f872c8f9b5fcd7d79be45723669fe08a279bbb))

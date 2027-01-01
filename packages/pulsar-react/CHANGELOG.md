# Changelog

## [1.0.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.8.0...pulsar-react-v1.0.0) (2027-01-01)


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

## [0.8.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.7.0...pulsar-react-v0.8.0) (2026-11-05)


### Features

* a wallet's speed-up is followed to its result, and a slow transaction is not a failed one ([#98](https://github.com/TuwaIO/pulsar-core/issues/98)) ([6740c87](https://github.com/TuwaIO/pulsar-core/commit/6740c87b78280c4e49b0d4cdeb810bf15f03f76c))

## [0.7.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.6.2...pulsar-react-v0.7.0) (2026-10-20)


### Features

* transaction finished event, pending transactions kept in the pool, Safe tracker for multi-owner Safes ([881f436](https://github.com/TuwaIO/pulsar-core/commit/881f4364475e592816e2ecf42c33794f14fb7d89))

## [0.6.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.6.1...pulsar-react-v0.6.2) (2026-10-15)


### Bug Fixes

* updated packages and docs ([53db815](https://github.com/TuwaIO/pulsar-core/commit/53db8159097a6b20b15218eacc477936d1f0f649))

## [0.6.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.6.0...pulsar-react-v0.6.1) (2026-09-29)


### Bug Fixes

* docs ([98b3590](https://github.com/TuwaIO/pulsar-core/commit/98b35909357ddd8753b1601dc3fb97094af1d789))

## [0.6.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.5.0...pulsar-react-v0.6.0) (2026-09-26)


### Features

* packages docs layout and security fixes ([0341a65](https://github.com/TuwaIO/pulsar-core/commit/0341a65150d2ef2de112046cc22f9d137d1a48c8))

## [0.5.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.9...pulsar-react-v0.5.0) (2026-09-08)


### Features

* update ([#80](https://github.com/TuwaIO/pulsar-core/issues/80)) ([4b1685d](https://github.com/TuwaIO/pulsar-core/commit/4b1685d871160ded7fd13e67ad98f66186313487))

## [0.4.9](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.8...pulsar-react-v0.4.9) (2026-08-08)

### Bug Fixes

- updated packages and docs fix ([#77](https://github.com/TuwaIO/pulsar-core/issues/77)) ([fce6612](https://github.com/TuwaIO/pulsar-core/commit/fce661257912a256f3eaf57f15371325f3781b9a))

## [0.4.8](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.7...pulsar-react-v0.4.8) (2026-08-02)

### Bug Fixes

- updated packages and onRemoteCreate sync logic ([3bd8a45](https://github.com/TuwaIO/pulsar-core/commit/3bd8a45b7a59ed43f69b5f98ca282878438e4905))

## [0.4.7](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.6...pulsar-react-v0.4.7) (2026-07-24)

### Bug Fixes

- updated packages and added socket.json ([0bf8a38](https://github.com/TuwaIO/pulsar-core/commit/0bf8a3823a81bb778a4031cf267f41ab92eb0cad))

## [0.4.6](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.5...pulsar-react-v0.4.6) (2026-07-20)

### Bug Fixes

- linter errors ([8cfbade](https://github.com/TuwaIO/pulsar-core/commit/8cfbadec1ff006fcd5a609038bad8f215abfa284))

## [0.4.5](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.4...pulsar-react-v0.4.5) (2026-07-19)

### Bug Fixes

- updated packages ([ae61f17](https://github.com/TuwaIO/pulsar-core/commit/ae61f1787897b7163cf2cc06d33dc8ad814d390b))

## [0.4.4](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.3...pulsar-react-v0.4.4) (2026-07-03)

### Bug Fixes

- updated documentation ([#69](https://github.com/TuwaIO/pulsar-core/issues/69)) ([ddb42c5](https://github.com/TuwaIO/pulsar-core/commit/ddb42c597301861e1911221937bb0c67c958c6dd))

## [0.4.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.2...pulsar-react-v0.4.3) (2026-05-28)

### Bug Fixes

- updated packages and added `abortOnTxError` logic ([755f667](https://github.com/TuwaIO/pulsar-core/commit/755f6677e76c48f0b667547515d766084a888303))

## [0.4.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.1...pulsar-react-v0.4.2) (2026-05-14)

### Bug Fixes

- added transaction metadata validation ([976655e](https://github.com/TuwaIO/pulsar-core/commit/976655ef39137a77c638c9a13294bb5f861f1914))

## [0.4.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.4.0...pulsar-react-v0.4.1) (2026-05-09)

### Bug Fixes

- update sync tx with db and fix docs a little ([fa9c9b1](https://github.com/TuwaIO/pulsar-core/commit/fa9c9b1b8256863123bb4dc8df0a24b7bef3545a))
- updated packages ([fa9c9b1](https://github.com/TuwaIO/pulsar-core/commit/fa9c9b1b8256863123bb4dc8df0a24b7bef3545a))

## [0.4.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.3.2...pulsar-react-v0.4.0) (2026-04-27)

### Features

- added in memory logic & requiredConfirmation logic; updated: packages; ([#63](https://github.com/TuwaIO/pulsar-core/issues/63)) ([2916e7c](https://github.com/TuwaIO/pulsar-core/commit/2916e7c38725fb40e18fa42dfb539f4a8d0ca334))

## [0.3.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.3.1...pulsar-react-v0.3.2) (2026-03-03)

### Bug Fixes

- updated packages ([1372a4f](https://github.com/TuwaIO/pulsar-core/commit/1372a4faf098bee85b0f68ea93869b4c7fca6afb))

## [0.3.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.3.0...pulsar-react-v0.3.1) (2026-01-29)

### Bug Fixes

- update docs and packages ([#56](https://github.com/TuwaIO/pulsar-core/issues/56)) ([9c6786b](https://github.com/TuwaIO/pulsar-core/commit/9c6786bf72b1a1215228a49c3a466372280d2a4c))

## [0.3.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.2.4...pulsar-react-v0.3.0) (2026-01-25)

### Features

- changed trackers callbacks logic (added onError, and onReplaced) | added FIFO logic to transactions pool ([#54](https://github.com/TuwaIO/pulsar-core/issues/54)) ([520b8b5](https://github.com/TuwaIO/pulsar-core/commit/520b8b501469bb803a69f8b31ce30a95ae80d9d2))

## [0.2.4](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.2.3...pulsar-react-v0.2.4) (2026-01-14)

### Bug Fixes

- update packages ([1e8c257](https://github.com/TuwaIO/pulsar-core/commit/1e8c257a4c223db2b96c85430f854ac839061003))

## [0.2.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.2.2...pulsar-react-v0.2.3) (2026-01-07)

### Bug Fixes

- optimization ([77740bb](https://github.com/TuwaIO/pulsar-core/commit/77740bbd7a3ede4bac26e3e3809eb2449ec983a9))

## [0.2.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.2.1...pulsar-react-v0.2.2) (2025-12-15)

### Bug Fixes

- update packages ([a5f8169](https://github.com/TuwaIO/pulsar-core/commit/a5f816924392244ea39cf8eeb42bbdce92b9d029))

## [0.2.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.2.0...pulsar-react-v0.2.1) (2025-12-04)

### Bug Fixes

- update packages ([43455b0](https://github.com/TuwaIO/pulsar-core/commit/43455b03e32c8dbfd73ec025c184b98c50f47bc4))

## [0.2.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.1.1...pulsar-react-v0.2.0) (2025-12-01)

### Features

- update packages and logic ([#46](https://github.com/TuwaIO/pulsar-core/issues/46)) ([3ebdcd1](https://github.com/TuwaIO/pulsar-core/commit/3ebdcd1afd6eeafa5d45c55aa169f39befcbe708))

## [0.1.1](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.1.0...pulsar-react-v0.1.1) (2025-10-26)

### Bug Fixes

- docs ([#43](https://github.com/TuwaIO/pulsar-core/issues/43)) ([23d0cf5](https://github.com/TuwaIO/pulsar-core/commit/23d0cf51156de0dc1deeffbc2d59579d96cf4022))

## [0.1.0](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.0.7...pulsar-react-v0.1.0) (2025-10-21)

### Features

- orbit integrated ([#41](https://github.com/TuwaIO/pulsar-core/issues/41)) ([25fb278](https://github.com/TuwaIO/pulsar-core/commit/25fb278002e0f631005bfc7102e1b4b7692fac3d))

## [0.0.7](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.0.6...pulsar-react-v0.0.7) (2025-09-22)

### Bug Fixes

- updates documentation and examples ([75de3ad](https://github.com/TuwaIO/pulsar-core/commit/75de3ad138a5aa9fa986a4589ba24513d05cd16c))

## [0.0.6](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.0.5...pulsar-react-v0.0.6) (2025-09-22)

### Bug Fixes

- readme ([c1e8baa](https://github.com/TuwaIO/pulsar-core/commit/c1e8baae9bcaaa2894e253b2c2036ca70db60f85))

## [0.0.5](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.0.4...pulsar-react-v0.0.5) (2025-09-10)

### Bug Fixes

- added donations to readme ([d7bfc79](https://github.com/TuwaIO/pulsar-core/commit/d7bfc79fb0d918c5af2e46224278a2ad9c64ea26))

## [0.0.4](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.0.3...pulsar-react-v0.0.4) (2025-09-09)

### Bug Fixes

- adapters logic ([#14](https://github.com/TuwaIO/pulsar-core/issues/14)) ([b347711](https://github.com/TuwaIO/pulsar-core/commit/b3477117e051ceadaa75a119427c5ec9acecaeb6))

## [0.0.3](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.0.2...pulsar-react-v0.0.3) (2025-08-19)

### Bug Fixes

- readmes ([0719815](https://github.com/TuwaIO/pulsar-core/commit/07198153161fb7ab8490c2e80caac344eea77477))

## [0.0.2](https://github.com/TuwaIO/pulsar-core/compare/pulsar-react-v0.0.1...pulsar-react-v0.0.2) (2025-08-19)

### Bug Fixes

- packages readme ([04cc067](https://github.com/TuwaIO/pulsar-core/commit/04cc0678f80f210bbd245c5f9669c34dd5c2dc13))

## 0.0.1 (2025-08-18)

### Bug Fixes

- initialize ([44f872c](https://github.com/TuwaIO/pulsar-core/commit/44f872c8f9b5fcd7d79be45723669fe08a279bbb))

# Stellar Testnet Wallet

A mini dApp that connects to the [Freighter](https://www.freighter.app/) wallet,
displays the connected account's XLM balance, and sends an XLM payment on the
**Stellar Test Network** — with live transaction feedback.

Built with React + TypeScript + Vite and the official
[`@stellar/stellar-sdk`](https://www.npmjs.com/package/@stellar/stellar-sdk) and
[`@stellar/freighter-api`](https://www.npmjs.com/package/@stellar/freighter-api).

## Features

- **Wallet connect / disconnect** via Freighter.
- **Network awareness** — warns if Freighter is not pointed at the Test Network.
- **Balance handling** — fetches and displays the connected account's XLM
  balance from Horizon (shows `0` for unfunded accounts).
- **Send XLM** — builds a payment transaction, signs it with Freighter, and
  submits it to the testnet.
- **Transaction feedback** — pending / success / failure states, the
  transaction hash, and a link to view it on
  [Stellar Expert](https://stellar.expert/explorer/testnet).

## Prerequisites

1. Install the [Freighter browser extension](https://www.freighter.app/).
2. In Freighter, switch the network to **Test Net**.
3. Fund your testnet account with free XLM using
   [Friendbot](https://lab.stellar.org/account/fund).

## Getting started

```bash
npm install
npm run dev
```

Open the printed local URL, click **Connect Freighter**, and approve the
connection in the extension popup.

## Scripts

| Command           | Description                          |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Start the Vite dev server            |
| `npm run build`   | Type-check and build for production   |
| `npm run preview` | Preview the production build          |
| `npm run lint`    | Run ESLint                           |

## Project structure

```
src/
  lib/
    stellar.ts     # Horizon client: balance, build & submit transactions
    freighter.ts   # Freighter wallet: connect, disconnect, sign
  App.tsx          # UI and wallet/transaction flow
  App.css          # Styles
```

## How it works

1. `connectWallet()` requests access through Freighter and returns the public key.
2. `getXlmBalance()` loads the account from Horizon and reads the native balance.
3. To send, the app builds an unsigned transaction (`buildPaymentXdr`), has
   Freighter sign it (`signWithFreighter`), then submits the signed XDR
   (`submitSignedXdr`) and surfaces the resulting transaction hash.

All operations target the Stellar Test Network
(`https://horizon-testnet.stellar.org`).

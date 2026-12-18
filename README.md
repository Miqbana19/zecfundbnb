# ZecFundBNB — Fund BNB Chain from Shielded ZEC

**BNB Privacy Hackathon · Shielded Labs × NoirWallet track ($10,000)**

Top up a BNB Chain wallet from shielded ZEC through NoirWallet — without
publicly linking your shielded source to your BNB address. When a merchant or
exchange asks "where did this money come from?", you hand them a one-time,
read-only source-of-funds proof scoped to that single funding — not your
viewing key, not your history.

## The problem

Funding a fresh BNB wallet usually means a transparent trail: exchange
withdrawal → address → every trade after it, forever linkable. Shielded ZEC
already solves the source side, but the moment you bridge or swap into BNB
publicly, the link is rebuilt. And when compliance asks for provenance, the
only tools are screenshots or a full viewing key that exposes everything.

## How it works

1. **Seal the request.** Amount + BNB destination address are sealed as a
   salted SHA-256 commitment. Public view: corridor, commitment, status only.
2. **Fund from shielded ZEC.** Execution is checked against the sealed request:
   wrong corridor or amount above the sealed amount is rejected before anything
   moves. Double-funding is rejected (409).
3. **Prove selectively.** A one-time proof code (10 minutes, read-only,
   `canSpend:false`) reveals amount, destination, shielded origin and a
   verified commitment to exactly one merchant. Reuse and wrong codes get 403.

```mermaid
flowchart LR
    U[User + NoirWallet<br/>shielded ZEC] -->|seal amount + BNB address| C[Commitment<br/>salted SHA-256]
    C --> P[Public view<br/>corridor + commitment + status]
    U -->|fund inside sealed request| B[BNB wallet<br/>BSC 56 / testnet 97]
    U -->|one-time proof code| M[Merchant<br/>source-of-funds proof<br/>read-only, cannot spend]
    C -.->|verify| M
```

## Who sees what

| Viewer | Sees | Never sees |
|---|---|---|
| Public / chain watchers | Corridor, commitment, status, timestamps | Amount, BNB address, shielded source |
| Merchant (proof code) | Amount, destination, shielded origin, commitment proof | Other history; cannot spend |
| User (NoirWallet) | Shielded balance, full request | — |

## Verified live (2026-12-18, see `evidence/`)

- `@noir-wallet/sdk` **2.1.0** installs and imports; 20 exports including
  `getNoirWallet` / `isNoirWalletInstalled`.
- Without the Noir Wallet extension: `isNoirWalletInstalled()` → `false`,
  `getNoirWallet()` throws — the extension gate is proven, not assumed.
- Docs confirm: `wallet.zcash.connect()` (transparent + shielded addresses),
  shielded `getBalance()`, `sendTransaction({fundingSource:'shielded'})`,
  UFVK viewing-key export, EIP-1193 EVM provider; BSC **56** / testnet **97**.
- BSC testnet RPC answers `eth_chainId` = `0x61` (97).

## Production path

In the browser with Noir Wallet installed:

```ts
import { getNoirWallet, isNoirWalletInstalled } from '@noir-wallet/sdk'
const wallet = getNoirWallet()
const { shielded } = await wallet.zcash.connect()
const balance = await wallet.zcash.getBalance()          // shielded balance
const txid = await wallet.zcash.sendTransaction({
  to: fundingAddress, amount: '0.25', fundingSource: 'shielded',
})
// EVM side: wallet.ethereum (EIP-1193) on BSC 56 / testnet 97
```

The swap / confidential-funding leg settles BNB via the RHEA-gated service;
`contracts/ZecFundAnchor.sol` anchors each sealed commitment on BSC so merchant
proofs verify against an immutable record.

## Honest demo boundary

This repo is a **working demo model** of the flow: commitments, corridor/amount
enforcement, double-fund rejection and one-time selective disclosure all run
and are tested (**12/12**). It moves **no real ZEC and no BNB**. The live flow
needs three things we deliberately did not fake: the Noir Wallet extension in
the user's browser, real shielded ZEC, and RHEA access for the swap leg.

## Run it

```bash
npm start        # http://localhost:3000
npm test         # 12/12
```

No dependencies. Node ≥ 18.

<div align="center">
  <img src="docs/banner.svg" alt="LandBlock — On-chain land registry" width="100%" />
</div>

<br />

<p align="center">
  <strong>Register parcels with IPFS deeds. Verify with registrar signatures. Settle transfers atomically in ETH.</strong>
</p>

<p align="center">
  <a href="#how-it-works">How it works</a>
  &nbsp;&middot;&nbsp;
  <a href="#quick-start">Quick start</a>
  &nbsp;&middot;&nbsp;
  <a href="#smart-contracts">Contracts</a>
  &nbsp;&middot;&nbsp;
  <a href="#backend-api">API</a>
  &nbsp;&middot;&nbsp;
  <a href="#roles">Roles</a>
  &nbsp;&middot;&nbsp;
  <a href="#known-limitations">Limitations</a>
</p>

---

LandBlock is a full-stack decentralized land registry built on Ethereum, IPFS, Express, and React. Every approved parcel receives a 1:1 **ERC-721 title deed token (`BLAND`)**, sale settlements run through a non-reentrant smart contract, and contested claims freeze transfers until a government registrar resolves them on-chain.

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>Verifiable titles</strong><br />
      Deeds are pinned to IPFS (Pinata with local SHA-256 fallback) and referenced by CID inside <code>LandRegistry.sol</code>.
    </td>
    <td width="33%" valign="top">
      <strong>Atomic settlement</strong><br />
      <code>buyLand()</code> updates ownership, transfers the NFT, pays the seller, and refunds excess ETH in one transaction.
    </td>
    <td width="33%" valign="top">
      <strong>Dispute lock</strong><br />
      <code>raiseDispute()</code> immediately clears active listings and freezes transfers until dismissed or upheld.
    </td>
  </tr>
</table>

---

## How it works

```mermaid
flowchart LR
  UI["React + Vite<br/>(Port 3000)"]
  MM["MetaMask<br/>(ethers.js v6)"]
  API["Express API<br/>(Port 5000)"]
  IPFS["Pinata IPFS<br/>(+ local cache)"]
  DB["MongoDB<br/>(optional index)"]
  CHAIN["Ethereum / Hardhat<br/>(Port 8545 · Chain 31337)"]

  UI --> API
  API --> IPFS
  API -. "event sync" .-> DB
  UI --> MM --> CHAIN
  CHAIN -. "events" .-> API
```

### Parcel lifecycle

```mermaid
stateDiagram-v2
  [*] --> PENDING_VERIFICATION: registerLand()
  PENDING_VERIFICATION --> VERIFIED: verifyLand() + mint BLAND NFT
  PENDING_VERIFICATION --> REJECTED: rejectLand(reason)
  REJECTED --> VERIFIED: verifyLand()
  VERIFIED --> LISTED_FOR_SALE: listLandForSale(priceWei)
  LISTED_FOR_SALE --> VERIFIED: delistLand() / buyLand()
  VERIFIED --> DISPUTED: raiseDispute()
  LISTED_FOR_SALE --> DISPUTED: raiseDispute()
  DISPUTED --> VERIFIED: dismissDispute() / upholdDispute()
```

---

## Quick start

### One-command launch (Windows)

```bat
start.bat
```

`start.bat` clears ports `3000`, `5000`, and `8545`, boots a local Hardhat node, deploys all four contracts, exports ABIs and addresses to `frontend/src/contracts/contractsConfig.js`, and opens `http://localhost:3000`. Run `stop.bat` to shut everything down cleanly.

### Install dependencies

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### MetaMask network settings

| Field | Value |
| --- | --- |
| Network name | Hardhat Localhost |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency symbol | `ETH` |

`scripts/deploy.js` grants `REGISTRAR_ROLE` to `REGISTRAR_ADDRESS` from `.env` (defaults to Hardhat account `#1`) and `INSPECTOR_ROLE` to account `#2`.

<details>
  <summary><strong>Manual step-by-step setup &amp; environment config</strong></summary>

<br />

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

- `LOCAL_RPC_URL` defaults to `http://127.0.0.1:8545`.
- Leaving Pinata keys empty automatically enables a local SHA-256 IPFS emulator writing to `backend/uploads/`.
- If MongoDB is offline, user accounts fall back to `backend/data/users.json` and the frontend still reads parcels and disputes directly from the RPC node.

Run each service in its own terminal:

```bash
# 1. Local blockchain
npx hardhat node

# 2. Deploy contracts & export frontend config
npx hardhat run scripts/deploy.js --network localhost
node scripts/exportFrontendConfig.js

# 3. Express backend
npm run backend

# 4. React frontend
npm run frontend
```

</details>

---

## Smart contracts

All contracts compile with **Solidity `0.8.24`** (`cancun`, optimizer `200` runs) using **OpenZeppelin v5**.

| Contract | Key functions |
| --- | --- |
| [`LandAccessControl.sol`](contracts/LandAccessControl.sol) | `addRegistrar`, `removeRegistrar`, `addInspector`, `removeInspector`, `isAdmin`, `isRegistrar`, `isInspector` |
| [`OwnershipNFT.sol`](contracts/OwnershipNFT.sol) | `mintTitle`, `registryTransfer`, `titleExists`, `setLandRegistryContract` (`BLAND`, token ID = `parcelId`) |
| [`LandRegistry.sol`](contracts/LandRegistry.sol) | `registerLand`, `verifyLand`, `rejectLand`, `listLandForSale`, `delistLand`, `buyLand`, `transferLand`, `getOwnershipHistory` |
| [`DisputeResolution.sol`](contracts/DisputeResolution.sol) | `raiseDispute`, `markUnderInvestigation`, `dismissDispute`, `upholdDispute`, `getDispute`, `getAllDisputes` |

### Run tests & build

```bash
npm test                 # 19 passing tests in test/LandRegistry.test.js
npm run build:frontend   # production bundle into frontend/dist/
```

### Deploy to Sepolia

Set `SEPOLIA_RPC_URL` and `PRIVATE_KEY` in `.env`, then run:

```bash
npm run deploy:sepolia
node scripts/exportFrontendConfig.js
```

---

## Roles

The frontend adapts navigation and route guards to the signed-in role and active wallet permissions:

| Role | Workspace capabilities |
| --- | --- |
| **Citizen** | Dashboard metrics, 6-step KYC registration, register parcels with IPFS deeds, list/delist/transfer properties, browse & buy listed land with confirmation receipts, printable ERC-721 title folios with live contract verification, and raise disputes. |
| **Registrar** | Priority verification queue, two-column application review workbench (optional off-chain applicant profile, masked KYC fields, IPFS deed inspection), metadata upload + `verifyLand()` approval, rejection with reason, dispute investigation/adjudication, and CSV export reports. |
| **Surveyor** | Read-only pending parcel queue, document inspection, and draft IPFS site-photo uploads. Zero approval or dispute-resolution permissions. |

---

## Backend API

<details>
  <summary><strong>View all API endpoints</strong></summary>

<br />

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Server, MongoDB, and Pinata configuration status |
| `/api/auth/register` | `POST` | Register citizen, registrar, or surveyor profile |
| `/api/auth/login` | `POST` | Email or phone + password login |
| `/api/auth/wallet-login` | `POST` | Look up user profile by wallet address |
| `/api/auth/me/:identifier` | `GET` | Fetch profile by wallet address or email |
| `/api/ipfs/upload-file` | `POST` | Multipart deed/evidence upload (`document`, 25 MB max) |
| `/api/ipfs/upload-metadata` | `POST` | Pin ERC-721 title metadata JSON |
| `/api/ipfs/:cid` | `GET` | Resolve CID from local cache, Pinata gateway, or `ipfs.io` |
| `/api/lands` | `GET` | Filter indexed parcels (`status`, `owner`, `query`, `minArea`, `maxArea`) |
| `/api/lands/stats`, `/api/lands/:parcelId` | `GET` | Dashboard counts and single parcel lookup (requires MongoDB) |
| `/api/disputes`, `/api/disputes/:disputeId` | `GET` | Query indexed disputes (requires MongoDB) |

</details>

---

## Project structure

```text
.
├── contracts/          # Solidity smart contracts
├── scripts/            # deploy.js & exportFrontendConfig.js
├── test/               # Hardhat test suite (19 tests)
├── backend/
│   ├── models/         # Mongoose schemas (User, Land, Dispute)
│   ├── routes/         # auth, ipfs, lands, disputes
│   └── services/       # ipfsService.js & blockchainSync.js
├── frontend/
│   └── src/
│       ├── components/ # Sidebar shell, Footer, PropertyDetailsModal, UI primitives
│       ├── pages/      # Home, Login, Register, Dashboard, Marketplace, Seller, Titles, Registrar, Surveyor, Disputes, Profile
│       └── utils/      # web3.js & constants.js
├── docs/               # README visual assets
├── start.bat / stop.bat
└── hardhat.config.js
```

---

## Known limitations

> **Not production-hardened yet** — the items below are documented directly in the UI and tracked honestly here:

- **Surveyor assignment & reporting**: `INSPECTOR_ROLE` exists on-chain, but there is no assignment, `startInspection`, or persistent report API/contract method yet.
- **Auth layer**: demo passwords are stored in plaintext, `JWT_SECRET` is unused, and `/api/auth/wallet-login` matches by address without a signed challenge.
- **Account self-service**: password reset, profile editing, and password-change endpoints are not implemented.
- **On-chain metadata**: `registerLand()` stores `ipfsDocCID`, `propertyLocation`, and `areaSqFt` only (not `propertyType`, extra photos, or a pending-documents status).
- **Direct NFT transfer lock**: `OwnershipNFT` does not override standard ERC-721 `transferFrom`/`safeTransferFrom` to prevent out-of-band transfers.
- **Historical event backfill**: `blockchainSync.js` attaches live event listeners only and skips startup when MongoDB is offline.

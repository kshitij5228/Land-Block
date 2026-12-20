# LandBlock

A decentralized land registry built on Ethereum, IPFS, Express, and React. Owners register parcels with deeds stored on IPFS, government registrars verify submissions and mint ERC-721 title tokens, and ownership transfers or dispute freezes are enforced by smart contracts.

## Layout

```
contracts/   Solidity 0.8.24 smart contracts (Hardhat + OpenZeppelin v5)
scripts/     Deployment script and frontend config/ABI exporter
test/        Hardhat contract tests
backend/     Express API (auth, Pinata/local IPFS uploads, optional MongoDB event sync)
frontend/    React 18 + Vite 6 web app
```

## Smart contracts

| Contract | Purpose |
| --- | --- |
| `LandAccessControl.sol` | Role management for `DEFAULT_ADMIN_ROLE`, `REGISTRAR_ROLE`, and `INSPECTOR_ROLE`. |
| `OwnershipNFT.sol` | ERC-721 token (`BLAND`) representing verified title deeds. Token ID equals `parcelId`. |
| `LandRegistry.sol` | Core state machine: `registerLand`, `verifyLand`, `rejectLand`, `listLandForSale`, `delistLand`, `buyLand`, and `transferLand`. |
| `DisputeResolution.sol` | Lets claimants lock a parcel with evidence (`raiseDispute`). Registrars can call `markUnderInvestigation`, `dismissDispute`, or `upholdDispute`. |

`buyLand` uses OpenZeppelin `ReentrancyGuard` and updates ownership before transferring the title NFT, paying the seller, and refunding excess ETH.

## Requirements

- Node.js 18+
- MetaMask browser extension
- Optional: MongoDB (for off-chain indexing/search) and a Pinata account (for cloud IPFS pinning)

## Local setup

### Install dependencies

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### Environment variables

Copy `.env.example` to `.env` and fill in values as needed:

```bash
cp .env.example .env
```

- `LOCAL_RPC_URL` defaults to `http://127.0.0.1:8545`.
- Leaving Pinata variables blank switches uploads to a local SHA-256 fallback in `backend/uploads/`.
- If MongoDB is unreachable, user accounts fall back to `backend/data/users.json` and the frontend continues reading parcel and dispute state directly from the RPC node.

### Run everything (Windows)

```bat
start.bat
```

This starts a local Hardhat node on port `8545`, deploys the contracts, regenerates `frontend/src/contracts/contractsConfig.js`, starts the backend on port `5000`, and starts the frontend on port `3000`. Stop all services with `stop.bat`.

### Run manually

```bash
# Terminal 1: local chain
npx hardhat node

# Terminal 2: deploy contracts and export ABIs/addresses
npx hardhat run scripts/deploy.js --network localhost
node scripts/exportFrontendConfig.js

# Terminal 3: backend API
npm run backend

# Terminal 4: frontend dev server
npm run frontend
```

Open `http://localhost:3000`. To sign transactions, add Hardhat localhost to MetaMask:

- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency symbol: `ETH`

`scripts/deploy.js` assigns `REGISTRAR_ROLE` to `REGISTRAR_ADDRESS` from `.env` (or Hardhat account `#1` by default) and `INSPECTOR_ROLE` to account `#2`.

## Tests and build

```bash
npm test                 # runs 19 contract tests in test/LandRegistry.test.js
npm run build:frontend   # builds production frontend bundle into frontend/dist/
```

## Deploy to Sepolia

Set `SEPOLIA_RPC_URL` and `PRIVATE_KEY` in `.env`, then run:

```bash
npm run deploy:sepolia
node scripts/exportFrontendConfig.js
```

## Backend API

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Service, MongoDB, and Pinata configuration status |
| `/api/auth/register` | `POST` | Register citizen, registrar, or surveyor profile |
| `/api/auth/login` | `POST` | Email or phone + password login |
| `/api/auth/wallet-login` | `POST` | Look up profile by wallet address |
| `/api/auth/me/:identifier` | `GET` | Fetch profile by wallet address or email |
| `/api/ipfs/upload-file` | `POST` | Upload document (`document` multipart field, 25 MB limit) |
| `/api/ipfs/upload-metadata` | `POST` | Upload ERC-721 title metadata JSON |
| `/api/ipfs/:cid` | `GET` | Serve file from local cache, Pinata gateway, or public `ipfs.io` |
| `/api/lands`, `/api/lands/stats`, `/api/lands/:parcelId` | `GET` | Query indexed parcels (requires MongoDB) |
| `/api/disputes`, `/api/disputes/:disputeId` | `GET` | Query indexed disputes (requires MongoDB) |

## Frontend roles

- **Citizen**: register parcels with deed upload, track application status, list/delist/transfer properties, browse and buy listed plots, view printable ERC-721 title folios with live contract verification, and file disputes.
- **Registrar**: review pending filings, inspect applicant profiles (when registered in the backend) and IPFS deeds, publish metadata and approve (`verifyLand`), reject with a recorded reason, manage disputes, and export CSV reports.
- **Surveyor**: read-only view of pending parcels and document links, plus draft IPFS photo uploads. Surveyors have no approval or dispute-resolution permissions.

## Known limitations

- **Surveyor workflow**: `INSPECTOR_ROLE` exists on-chain, but there is no inspector assignment, `startInspection`, or report-storage endpoint/contract method yet.
- **Auth security**: demo passwords are stored in plaintext, `JWT_SECRET` is unused, and `/api/auth/wallet-login` does not verify a cryptographic signature. Do not deploy this auth layer to production as-is.
- **Account endpoints**: password reset, profile editing, and password change APIs are not implemented.
- **Contract schema**: `LandRegistry.registerLand` stores only `ipfsDocCID`, `propertyLocation`, and `areaSqFt` on-chain (not `propertyType`, extra photos, or a pending-documents status).
- **NFT transfer lock**: `OwnershipNFT` does not override standard ERC-721 `transferFrom`/`safeTransferFrom` to block direct out-of-band transfers.
- **Event sync**: `backend/services/blockchainSync.js` listens to live events only and skips startup when MongoDB is offline.

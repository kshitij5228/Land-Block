# 🗺️ Blockchain Land Registry System (LandBlock)
### *A Transparent, Secure, and Tamper-Proof Land Title Registry with ERC-721 Tokenization & IPFS*

[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)](https://soliditylang.org/)
[![Hardhat](https://img.shields.io/badge/Hardhat-2.29.1-yellow?logo=ethereum)](https://hardhat.org/)
[![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-5.6.1-4E5EE4?logo=openzeppelin)](https://openzeppelin.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev/)
[![IPFS](https://img.shields.io/badge/Storage-IPFS%20%2F%20Pinata-65C2CB?logo=ipfs)](https://pinata.cloud/)
[![Tests](https://img.shields.io/badge/Tests-19%20Passing-brightgreen)](#)

---

## 🎯 System Overview

LandBlock solves the friction, corruption, double-selling, and dispute bottlenecks of traditional land record offices by introducing an immutable, cryptographic registry built on Ethereum.

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│   PART 1              PART 2              PART 3      PART 4    │
│  Frontend            Backend               IPFS     Blockchain  │
│  (React + Vite) ──►  (Express API)  ──►  (Pinata) + (Hardhat /  │
│  • Buyer Portal      • Multer Upload     • PDFs       Sepolia)  │
│  • Seller Studio     • Mongoose Index    • Photos   • Contracts │
│  • Registrar Node    • Event Syncer      • Metadata • NFTs      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🧩 Smart Contract Architecture (`contracts/`)

1. **[`LandAccessControl.sol`](file:///d:/land%20block/land-registry/contracts/LandAccessControl.sol)**
   - Role-Based Access Control (RBAC).
   - Roles: `DEFAULT_ADMIN_ROLE`, `REGISTRAR_ROLE` (Government Registrar / TNCA node), `INSPECTOR_ROLE` (Surveyor).

2. **[`OwnershipNFT.sol`](file:///d:/land%20block/land-registry/contracts/OwnershipNFT.sol)**
   - OpenZeppelin **ERC-721** Token (`BLAND`) with token URI storage.
   - Synchronized with `LandRegistry` so title deeds cannot be out-of-band transferred or desynchronized from the official legal state.

3. **[`LandRegistry.sol`](file:///d:/land%20block/land-registry/contracts/LandRegistry.sol)**
   - Core state machine:
     - `registerLand(ipfsDocCID, propertyLocation, areaSqFt)`
     - `verifyLand(parcelId, tokenURI)` — mints ERC-721 deed NFT to owner.
     - `rejectLand(parcelId, reason)` — immutably records rejection grounds.
     - `listLandForSale(parcelId, priceWei)` & `delistLand(parcelId)`
     - `buyLand(parcelId)` — atomic non-reentrant ETH transfer to seller, excess refund, and NFT title handover.
     - `transferLand(parcelId, to)` — direct gift or inheritance transfer.

4. **[`DisputeResolution.sol`](file:///d:/land%20block/land-registry/contracts/DisputeResolution.sol)**
   - Allows claimants to contest fraudulent registrations with IPFS evidence.
   - Calls `lockParcelForDispute()` to halt sale listings and transfers.
   - Registrar can investigate, dismiss (unfreezes parcel), or uphold (awards ownership & NFT title to rightful heir).

---

## 🚀 Quickstart Guide

### 1. Run Automated Contract Tests (19 Passing)
```bash
npm test
```

### 2. Deploy Contracts Locally
```bash
npm run deploy:local
```
Outputs contract addresses to `deployed-addresses.json` and updates `frontend/src/contracts/contractsConfig.js`.

### 3. Deploy on Sepolia Testnet
Configure your `.env` (use `.env.example` as reference):
```env
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_INFURA_KEY
PRIVATE_KEY=your_private_key_without_0x
```
Then run:
```bash
npm run deploy:sepolia
```

### 4. Start Backend Server (Port 5000)
```bash
npm run backend
```
- IPFS Pinata file upload: `POST /api/ipfs/upload-file`
- IPFS metadata upload: `POST /api/ipfs/upload-metadata`
- Fast land search and query: `GET /api/lands`
- Blockchain live event synchronizer

### 5. Start React Frontend (Port 3000)
```bash
npm run frontend
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser with MetaMask.

---

## 👥 Role-Based Portal Capabilities

| Portal | Target User | Capabilities |
|--------|-------------|--------------|
| **Public & Marketplace** | 🌐 Guest / Buyer | Overview, search/filter/sort listed parcels, inspect deeds & provenance drawer, atomic ETH purchase with confirmation modal. |
| **Citizen Workspace** | 🧑 Land Owner | Dashboard KPIs, 6-step KYC registration, register land with IPFS deed upload, list/delist/transfer properties, printable ERC-721 title folios with live contract verification, file disputes. |
| **Registrar Console** | 🏛️ Govt. Officer | Two-column application review workbench, masked KYC lookup, ERC-721 metadata upload & `verifyLand` minting, reject with reason, investigate/dismiss/uphold disputes, CSV export reports. |
| **Surveyor Console** | 🧭 Field Inspector | Read-only pending parcel queue, document inspection, draft IPFS site-photo uploads (no approval/dispute permissions; report persistence API not yet implemented). |

---

## ℹ️ Known Limitations & Integration Notes
- Local read-only contract queries connect directly to `http://127.0.0.1:8545` when `deployed-addresses.json` targets chain `31337`; MetaMask must still be switched to Localhost `8545` (Chain ID `31337`) to sign transactions.
- Surveyor assignment & inspection-report storage, password reset, profile editing, and registrar "request additional documents" messaging are not yet implemented in the backend/contracts and are marked clearly in the UI.
- Backend auth demo stores plaintext passwords and looks up wallets by address without signature verification. Do not deploy directly to production without adding password hashing (e.g., bcrypt/argon2), signed wallet auth (SIWE), and JWT session enforcement.

---

## 🎓 Academic Contributions (Mapping to Literature)

1. **Tri-Layer Architecture**: SSI + IPFS + Smart Contracts (closing gaps identified in Paper 1 & 15).
2. **ERC-721 Tokenized Title Deeds**: 1:1 synchronization between on-chain legal registry and digital deed tokens.
3. **TNCA Trusted Node Model**: Government registrars act as authorized certification authorities (concept from Paper 5).
4. **On-Chain Legal Dispute Arbitration**: Guaranteed protection against unauthorized sales during active litigation.
5. **India-Specific Land Governance**: Compatible with Khasra/survey demarcations and Aadhaar/DID SSI credential structures.

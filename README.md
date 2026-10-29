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

## 👥 Dashboard Capabilities

| Dashboard | Target User | Capabilities |
|-----------|-------------|--------------|
| **Marketplace** | 🧑 Buyer | Search lands by location/area, inspect IPFS deeds, buy instantly with ETH, celebrate with NFT certificate. |
| **Seller Studio** | 🧑 Seller | Register land with deed upload, manage properties, list for sale, cancel listings, direct gift/transfer. |
| **Registrar Portal** | 🏛️ Govt. Officer | Review pending applications, view IPFS deeds, approve & mint title NFT, reject invalid submissions. |
| **My Digital Titles** | 📜 Citizen | View official ERC-721 tokenized land deed certificates with gold holographic styling and QR hashes. |
| **Dispute Center** | ⚖️ Claimant / Legal | Raise objections against fraudulent titles, freeze contested parcels, registrar judicial hearings. |

---

## 🎓 Academic Contributions (Mapping to Literature)

1. **Tri-Layer Architecture**: SSI + IPFS + Smart Contracts (closing gaps identified in Paper 1 & 15).
2. **ERC-721 Tokenized Title Deeds**: 1:1 synchronization between on-chain legal registry and digital deed tokens.
3. **TNCA Trusted Node Model**: Government registrars act as authorized certification authorities (concept from Paper 5).
4. **On-Chain Legal Dispute Arbitration**: Guaranteed protection against unauthorized sales during active litigation.
5. **India-Specific Land Governance**: Compatible with Khasra/survey demarcations and Aadhaar/DID SSI credential structures.

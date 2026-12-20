import { ethers } from "ethers";
import { DEPLOYED_CONFIG, CONTRACT_ABIS } from "../contracts/contractsConfig";
import { PARCEL_STATUS } from "./constants";

// Kept for compatibility — strictly empty, never uses fake parcels
export const MOCK_PARCELS = [];

export const STATUS_LABELS = {
  0: { label: PARCEL_STATUS[0].label, className: PARCEL_STATUS[0].badge },
  1: { label: PARCEL_STATUS[1].label, className: PARCEL_STATUS[1].badge },
  2: { label: PARCEL_STATUS[2].label, className: PARCEL_STATUS[2].badge },
  3: { label: PARCEL_STATUS[3].label, className: PARCEL_STATUS[3].badge },
  4: { label: PARCEL_STATUS[4].label, className: PARCEL_STATUS[4].badge },
};

/**
 * Connect to MetaMask Wallet and inspect real on-chain RBAC roles
 */
export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed. Please install MetaMask to interact with the blockchain.");
  }

  const provider = new ethers.BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const network = await provider.getNetwork();
  const address = await signer.getAddress();
  const balanceWei = await provider.getBalance(address);
  const balanceEth = Number(ethers.formatEther(balanceWei)).toFixed(4);

  let isRegistrar = false;
  let isInspector = false;
  let isAdmin = false;

  try {
    const accessControl = getAccessControlContract(provider);
    if (accessControl) {
      [isRegistrar, isInspector, isAdmin] = await Promise.all([
        accessControl.isRegistrar(address),
        accessControl.isInspector(address),
        accessControl.isAdmin(address),
      ]);
    }
  } catch {
    // Fallback only to check configured official addresses if contract unreachable on current chain
    const registrarOfficial = DEPLOYED_CONFIG?.officialAccounts?.registrar?.toLowerCase();
    const adminOfficial = DEPLOYED_CONFIG?.officialAccounts?.admin?.toLowerCase();
    isRegistrar = Boolean(registrarOfficial && address.toLowerCase() === registrarOfficial);
    isAdmin = Boolean(adminOfficial && address.toLowerCase() === adminOfficial);
  }

  return {
    provider,
    signer,
    address,
    chainId: Number(network.chainId),
    networkName: network.name === "unknown" ? `Localhost / Chain ${network.chainId}` : network.name,
    balanceEth,
    isRegistrar,
    isInspector,
    isAdmin,
  };
}

export function getReadProvider(preferred) {
  if (preferred) return preferred;
  const targetChainId = DEPLOYED_CONFIG?.chainId || 31337;
  if (targetChainId === 31337) {
    return new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  }
  if (typeof window !== "undefined" && window.ethereum) {
    return new ethers.BrowserProvider(window.ethereum);
  }
  return new ethers.JsonRpcProvider("http://127.0.0.1:8545");
}

export async function checkChainMatch(provider) {
  const expected = Number(DEPLOYED_CONFIG?.chainId || 31337);
  try {
    const net = await provider.getNetwork();
    return { matches: Number(net.chainId) === expected, actualChainId: Number(net.chainId), expectedChainId: expected };
  } catch {
    return { matches: false, actualChainId: null, expectedChainId: expected };
  }
}

/**
 * Contract Instance Helpers
 */
export function getLandRegistryContract(signerOrProvider) {
  const address = DEPLOYED_CONFIG?.contracts?.LandRegistry;
  const abi = CONTRACT_ABIS?.LandRegistry;
  if (!address || !abi) return null;
  return new ethers.Contract(address, abi, signerOrProvider);
}

export function getOwnershipNFTContract(signerOrProvider) {
  const address = DEPLOYED_CONFIG?.contracts?.OwnershipNFT;
  const abi = CONTRACT_ABIS?.OwnershipNFT;
  if (!address || !abi) return null;
  return new ethers.Contract(address, abi, signerOrProvider);
}

export function getAccessControlContract(signerOrProvider) {
  const address = DEPLOYED_CONFIG?.contracts?.LandAccessControl;
  const abi = CONTRACT_ABIS?.LandAccessControl;
  if (!address || !abi) return null;
  return new ethers.Contract(address, abi, signerOrProvider);
}

export function getDisputeContract(signerOrProvider) {
  const address = DEPLOYED_CONFIG?.contracts?.DisputeResolution;
  const abi = CONTRACT_ABIS?.DisputeResolution;
  if (!address || !abi) return null;
  return new ethers.Contract(address, abi, signerOrProvider);
}

/**
 * Live On-Chain Queries: Ownership History, TX Logs, Certificate Verification
 */
export async function fetchParcelHistory(parcelId, signerOrProvider) {
  const provider = getReadProvider(signerOrProvider);
  const registry = getLandRegistryContract(provider);
  if (!registry) return [];
  const rows = await registry.getOwnershipHistory(parcelId);
  return rows.map((r) => ({
    owner: r.owner,
    timestamp: Number(r.timestamp) * 1000,
    transactionPriceWei: r.transactionPrice.toString(),
    transactionPriceEth: formatEth(r.transactionPrice),
    transferType: r.transferType,
  }));
}

export async function fetchParcelTxLogs(parcelId, signerOrProvider) {
  const provider = getReadProvider(signerOrProvider);
  const registry = getLandRegistryContract(provider);
  if (!registry) return [];

  const events = [];
  const specs = [
    { filter: registry.filters.LandRegistered(parcelId), name: "LandRegistered", label: "Parcel Registered" },
    { filter: registry.filters.LandVerified(parcelId), name: "LandVerified", label: "Verified & Title NFT Minted" },
    { filter: registry.filters.LandRejected(parcelId), name: "LandRejected", label: "Application Rejected" },
    { filter: registry.filters.LandListedForSale(parcelId), name: "LandListedForSale", label: "Listed for Sale" },
    { filter: registry.filters.LandDelisted(parcelId), name: "LandDelisted", label: "Removed from Marketplace" },
    { filter: registry.filters.LandPurchased(parcelId), name: "LandPurchased", label: "Ownership Purchased" },
    { filter: registry.filters.LandTransferred(parcelId), name: "LandTransferred", label: "Direct Transfer" },
    { filter: registry.filters.ParcelLockedForDispute(parcelId), name: "ParcelLockedForDispute", label: "Locked for Dispute" },
    { filter: registry.filters.ParcelUnlockedAfterDispute(parcelId), name: "ParcelUnlockedAfterDispute", label: "Unlocked After Dispute" },
  ];

  const results = await Promise.allSettled(specs.map((s) => registry.queryFilter(s.filter, 0, "latest")));
  results.forEach((res, idx) => {
    if (res.status === "fulfilled" && Array.isArray(res.value)) {
      res.value.forEach((log) => {
        events.push({
          eventName: specs[idx].name,
          label: specs[idx].label,
          txHash: log.transactionHash,
          blockNumber: log.blockNumber,
          logIndex: log.index ?? 0,
        });
      });
    }
  });

  events.sort((a, b) => (a.blockNumber - b.blockNumber) || (a.logIndex - b.logIndex));
  return events;
}

export async function fetchDisputeTxLogs(disputeId, signerOrProvider) {
  const provider = getReadProvider(signerOrProvider);
  const disputeContract = getDisputeContract(provider);
  if (!disputeContract) return [];

  const events = [];
  const specs = [
    { filter: disputeContract.filters.DisputeRaised(disputeId), name: "DisputeRaised", label: "Dispute Raised" },
    { filter: disputeContract.filters.DisputeUnderInvestigation(disputeId), name: "DisputeUnderInvestigation", label: "Marked Under Investigation" },
    { filter: disputeContract.filters.DisputeDismissed(disputeId), name: "DisputeDismissed", label: "Dispute Dismissed" },
    { filter: disputeContract.filters.DisputeUpheld(disputeId), name: "DisputeUpheld", label: "Dispute Upheld" },
  ];

  const results = await Promise.allSettled(specs.map((s) => disputeContract.queryFilter(s.filter, 0, "latest")));
  results.forEach((res, idx) => {
    if (res.status === "fulfilled" && Array.isArray(res.value)) {
      res.value.forEach((log) => {
        events.push({
          eventName: specs[idx].name,
          label: specs[idx].label,
          txHash: log.transactionHash,
          blockNumber: log.blockNumber,
          logIndex: log.index ?? 0,
        });
      });
    }
  });

  events.sort((a, b) => (a.blockNumber - b.blockNumber) || (a.logIndex - b.logIndex));
  return events;
}

export async function verifyTitleOnChain(parcelId, signerOrProvider) {
  const provider = getReadProvider(signerOrProvider);
  const registry = getLandRegistryContract(provider);
  const nft = getOwnershipNFTContract(provider);
  if (!registry || !nft) {
    throw new Error("Smart contract configuration is not available.");
  }

  const [parcel, titleExists, logs] = await Promise.all([
    registry.getParcel(parcelId),
    nft.titleExists(parcelId),
    fetchParcelTxLogs(parcelId, provider).catch(() => []),
  ]);

  let nftOwner = null;
  let tokenURI = "";
  if (titleExists) {
    [nftOwner, tokenURI] = await Promise.all([nft.ownerOf(parcelId), nft.tokenURI(parcelId)]);
  }

  const verifiedLog = logs.find((l) => l.eventName === "LandVerified");
  const registeredLog = logs.find((l) => l.eventName === "LandRegistered");
  const ownersMatch = Boolean(nftOwner && nftOwner.toLowerCase() === parcel.currentOwner.toLowerCase());

  return {
    parcelId: Number(parcel.parcelId),
    registryOwner: parcel.currentOwner,
    registryStatus: Number(parcel.status),
    titleExists,
    nftOwner,
    tokenURI,
    ownersMatch,
    verifiedTxHash: verifiedLog?.txHash || "",
    verifiedBlock: verifiedLog?.blockNumber ?? null,
    registeredTxHash: registeredLog?.txHash || "",
    contractAddress: DEPLOYED_CONFIG?.contracts?.OwnershipNFT || "",
    registryAddress: DEPLOYED_CONFIG?.contracts?.LandRegistry || "",
    chainId: DEPLOYED_CONFIG?.chainId || null,
    checkedAt: Date.now(),
  };
}

/**
 * Formatting & Utility Helpers
 */
export function shortenAddress(addr) {
  if (!addr) return "";
  if (addr.length <= 12) return addr;
  return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
}

export function shortenHash(hash) {
  if (!hash) return "Unavailable";
  if (hash.length <= 18) return hash;
  return `${hash.substring(0, 10)}...${hash.substring(hash.length - 8)}`;
}

export function getIPFSGatewayUrl(cid) {
  if (!cid) return "#";
  if (cid.startsWith("http://") || cid.startsWith("https://")) return cid;
  const cleanCid = cid.replace(/^ipfs:\/\//, "").trim();
  if (cleanCid.startsWith("/api/ipfs") || cleanCid.startsWith("/uploads")) return cleanCid;
  return `/api/ipfs/${cleanCid}`;
}

export function formatEth(wei) {
  if (wei === undefined || wei === null || wei === "") return "0";
  try {
    return ethers.formatEther(wei);
  } catch {
    return "0";
  }
}

export function formatDate(timestamp) {
  if (!timestamp) return "—";
  const d = new Date(Number(timestamp));
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatTimestamp(timestamp) {
  if (!timestamp) return "—";
  const d = new Date(Number(timestamp));
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function extractSurveyNumber(location = "") {
  const m = String(location).match(/Survey\s*No\.?\s*:?\s*([^)]+)/i);
  return m ? m[1].trim() : "—";
}

export function cleanLocationText(location = "") {
  return String(location).replace(/\s*\(Survey\s*No\.?\s*:?\s*[^)]+\)/i, "").trim() || location;
}

export function maskSensitiveId(val = "", visibleEnd = 4) {
  const s = String(val || "").trim();
  if (!s) return "Not provided";
  if (s.length <= visibleEnd) return "••••";
  return `${"•".repeat(Math.max(4, s.length - visibleEnd))}${s.slice(-visibleEnd)}`;
}

export function isValidAddress(addr) {
  try {
    return ethers.isAddress(String(addr || "").trim());
  } catch {
    return false;
  }
}

// Properly parses both numeric IDs ("1") and formatted IDs ("LB-NFT-99201" -> 1, "APP-5501" -> 1)
export function resolveParcelId(rawInput) {
  const s = String(rawInput || "").trim().toUpperCase();
  if (!s) return null;
  if (s.startsWith("LB-NFT-")) {
    const n = Number(s.replace(/\D/g, ""));
    return n > 99200 ? n - 99200 : n > 0 ? n : null;
  }
  if (s.startsWith("APP-")) {
    const n = Number(s.replace(/\D/g, ""));
    return n > 5500 ? n - 5500 : n > 0 ? n : null;
  }
  const n = Number(s.replace(/\D/g, ""));
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function parseContractError(err) {
  if (!err) return "Transaction failed.";
  if (err.code === "ACTION_REJECTED" || err.code === 4001) {
    return "Transaction was rejected in MetaMask.";
  }
  if (err.reason) return err.reason;
  if (err.shortMessage) return err.shortMessage;
  if (err.info?.error?.message) return err.info.error.message;
  const msg = String(err.message || err);
  const revertMatch = msg.match(/reverted with reason string '([^']+)'/);
  if (revertMatch) return revertMatch[1];
  if (msg.length > 220) return `${msg.slice(0, 220)}...`;
  return msg;
}

export { DEPLOYED_CONFIG };

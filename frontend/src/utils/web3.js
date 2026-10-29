import { ethers } from "ethers";
import { DEPLOYED_CONFIG, CONTRACT_ABIS } from "../contracts/contractsConfig";

// No fake dummy parcels - fresh clean system
export const MOCK_PARCELS = [];

export const STATUS_LABELS = {
  0: { label: "Pending Verification", className: "badge-pending" },
  1: { label: "Verified", className: "badge-verified" },
  2: { label: "Rejected", className: "badge-rejected" },
  3: { label: "Listed For Sale", className: "badge-listed" },
  4: { label: "Disputed", className: "badge-disputed" },
};

/**
 * Connect to MetaMask Wallet
 */
export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed. Please install MetaMask to interact with the blockchain.");
  }

  const provider = new ethers.BrowserProvider(window.ethereum);
  const accounts = await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const network = await provider.getNetwork();
  const address = await signer.getAddress();
  const balanceWei = await provider.getBalance(address);
  const balanceEth = parseFloat(ethers.formatEther(balanceWei)).toFixed(4);

  // Check roles
  let isRegistrar = false;
  let isAdmin = false;

  try {
    const accessControl = getAccessControlContract(signer);
    if (accessControl) {
      isRegistrar = await accessControl.isRegistrar(address);
      isAdmin = await accessControl.isAdmin(address);
    }
  } catch (e) {
    // If not deployed on this network, compare with deployed config
    const registrarOfficial = DEPLOYED_CONFIG?.officialAccounts?.registrar?.toLowerCase();
    const adminOfficial = DEPLOYED_CONFIG?.officialAccounts?.admin?.toLowerCase();
    isRegistrar = address.toLowerCase() === registrarOfficial;
    isAdmin = address.toLowerCase() === adminOfficial;
  }

  return {
    provider,
    signer,
    address,
    chainId: Number(network.chainId),
    networkName: network.name === "unknown" ? `Chain ${network.chainId}` : network.name,
    balanceEth,
    isRegistrar,
    isAdmin,
  };
}

/**
 * Get Contract Instances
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
 * Format Helpers
 */
export function shortenAddress(addr) {
  if (!addr) return "";
  return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
}

export function getIPFSGatewayUrl(cid) {
  if (!cid) return "#";
  if (cid.startsWith("http")) return cid;
  const cleanCid = cid.replace("ipfs://", "");
  return `https://gateway.pinata.cloud/ipfs/${cleanCid}`;
}

export function formatEth(wei) {
  if (!wei) return "0";
  try {
    return ethers.formatEther(wei);
  } catch (e) {
    return "0";
  }
}

import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import MarketplacePage from "./pages/MarketplacePage";
import SellerPage from "./pages/SellerPage";
import RegistrarPage from "./pages/RegistrarPage";
import TitlesPage from "./pages/TitlesPage";
import DisputesPage from "./pages/DisputesPage";
import { 
  connectWallet, 
  getLandRegistryContract, 
  getDisputeContract, 
  formatEth 
} from "./utils/web3";

export default function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [wallet, setWallet] = useState(null);
  const [authNotice, setAuthNotice] = useState("");
  // Completely purge legacy login details and start in clean logged-out state
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem("landblock_user");
      if (saved) {
        const u = JSON.parse(saved);
        if (u?.email?.includes("nakod") || u?.fullName === "kjnvfd" || u?._id?.startsWith("usr_1792332575")) {
          localStorage.removeItem("landblock_user");
          return null;
        }
      }
      // Always start fresh / logged out unless explicitly signed in this session
      localStorage.removeItem("landblock_user");
    } catch (e) {
      try { localStorage.removeItem("landblock_user"); } catch (_) {}
    }
    return null;
  });

  // Route Guard for Protected Tabs
  const handleNavigate = (tab) => {
    const isAuthed = Boolean(currentUser);
    const protectedTabs = ["seller", "titles", "disputes", "registrar"];
    if (!isAuthed && protectedTabs.includes(tab)) {
      setAuthNotice("🔒 Authentication Required: Please sign in or connect your wallet to access this section.");
      setActiveTab("login");
      return;
    }
    setAuthNotice("");
    setActiveTab(tab);
  };

  // Start with completely empty real data
  const [parcels, setParcels] = useState([]);
  const [disputes, setDisputes] = useState([]);

  // Auto-connect wallet if authorized & listen for changes
  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts) => {
        if (accounts.length > 0) {
          handleAutoConnect();
        } else {
          setWallet(null);
        }
      });
      window.ethereum.on("chainChanged", () => {
        window.location.reload();
      });
    }

    // Attempt read-only on-chain load
    loadOnChainData();
  }, []);

  const handleAutoConnect = async () => {
    try {
      const walletData = await connectWallet();
      setWallet(walletData);
      await loadOnChainData(walletData.signer);
    } catch (e) {
      // ignore
    }
  };

  // Load On-Chain Data directly from Smart Contracts
  const loadOnChainData = async (signerOrProvider) => {
    try {
      let provider = signerOrProvider;
      if (!provider) {
        if (window.ethereum) {
          provider = new ethers.BrowserProvider(window.ethereum);
        } else {
          provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
        }
      }

      const registry = getLandRegistryContract(provider);
      if (!registry) return;

      // --- Load Parcels ---
      const total = await registry.totalParcels();
      const count = Number(total);

      if (count === 0) {
        setParcels([]);
      } else {
        const onChainParcels = [];
        for (let i = 1; i <= count; i++) {
          const p = await registry.getParcel(i);
          onChainParcels.push({
            parcelId: Number(p.parcelId),
            currentOwner: p.currentOwner,
            ipfsDocCID: p.ipfsDocCID,
            propertyLocation: p.propertyLocation,
            areaSqFt: Number(p.areaSqFt),
            priceWei: p.priceWei.toString(),
            priceEth: formatEth(p.priceWei),
            status: Number(p.status),
            registeredAt: Number(p.registeredAt) * 1000,
            verifiedAt: Number(p.verifiedAt) * 1000,
            rejectionReason: p.rejectionReason,
          });
        }
        setParcels(onChainParcels);
      }

      // --- Load Disputes from DisputeResolution contract ---
      try {
        const disputeContract = getDisputeContract(provider);
        if (disputeContract) {
          const totalDisputes = await disputeContract.totalDisputes();
          const dCount = Number(totalDisputes);
          if (dCount > 0) {
            const onChainDisputes = [];
            for (let i = 1; i <= dCount; i++) {
              try {
                const d = await disputeContract.getDispute(i);
                // Map numeric status to string
                const statusMap = {
                  0: "PENDING",
                  1: "UNDER_INVESTIGATION",
                  2: "RESOLVED_DISMISSED",
                  3: "RESOLVED_UPHELD",
                };
                onChainDisputes.push({
                  disputeId: Number(d.disputeId),
                  parcelId: Number(d.parcelId),
                  claimant: d.claimant,
                  respondent: d.respondent,
                  reason: d.reason,
                  evidenceCID: d.evidenceCID,
                  registrarNotes: d.registrarNotes,
                  status: statusMap[Number(d.status)] || "PENDING",
                  createdAt: Number(d.createdAt) * 1000,
                  resolvedAt: Number(d.resolvedAt) * 1000,
                });
              } catch (_) {
                // skip individual failed fetch
              }
            }
            setDisputes(onChainDisputes);
          }
        }
      } catch (dispErr) {
        console.warn("Could not load disputes from chain:", dispErr.message);
      }
    } catch (e) {
      console.warn("Could not query on-chain contracts directly:", e.message);
    }
  };

  // Auth Handlers
  const handleLoginSuccess = (user, walletData) => {
    setCurrentUser(user);
    try {
      localStorage.setItem("landblock_user", JSON.stringify(user));
    } catch (e) {}

    if (walletData) {
      setWallet(walletData);
    }

    if (user.role === "registrar") {
      setActiveTab("registrar");
    } else {
      setActiveTab("marketplace");
    }
  };

  const handleRegisterSuccess = (user) => {
    setCurrentUser(user);
    try {
      localStorage.setItem("landblock_user", JSON.stringify(user));
    } catch (e) {}
    if (user.role === "registrar") {
      setActiveTab("registrar");
    } else {
      setActiveTab("marketplace");
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setWallet(null);
    try {
      localStorage.removeItem("landblock_user");
    } catch (e) {}
    setActiveTab("home");
  };

  // Land Operations (Register, Verify, Buy, List)
  const handleRegisterLand = async ({ ipfsDocCID, propertyLocation, areaSqFt, propertyType }) => {
    if (!wallet && !currentUser) {
      alert("Authentication Required: You must be logged in to register or sell land.");
      handleNavigate("login");
      return;
    }
    const activeSigner = wallet?.signer;
    if (activeSigner) {
      try {
        const registry = getLandRegistryContract(activeSigner);
        if (registry) {
          const tx = await registry.registerLand(ipfsDocCID, propertyLocation, areaSqFt);
          await tx.wait();
          await loadOnChainData(activeSigner);
          return;
        }
      } catch (err) {
        console.warn("On-chain register failed, using local update:", err.message);
      }
    }

    // Local state fallback
    const newId = parcels.length + 1;
    const newParcel = {
      parcelId: newId,
      currentOwner: wallet?.address || currentUser?.walletAddress || "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
      ipfsDocCID,
      propertyLocation,
      areaSqFt,
      priceWei: "0",
      priceEth: "0",
      status: 0, // PENDING_VERIFICATION
      registeredAt: Date.now(),
      verifiedAt: 0,
      propertyType,
    };
    setParcels((prev) => [newParcel, ...prev]);
  };

  const handleVerifyLand = async (parcelId, tokenURI) => {
    if (wallet?.signer) {
      try {
        const registry = getLandRegistryContract(wallet.signer);
        if (registry) {
          const tx = await registry.verifyLand(parcelId, tokenURI);
          await tx.wait();
          await loadOnChainData(wallet.signer);
          return;
        }
      } catch (err) {
        console.warn("On-chain verify failed:", err.message);
      }
    }

    setParcels((prev) =>
      prev.map((p) =>
        p.parcelId === parcelId ? { ...p, status: 1, verifiedAt: Date.now() } : p
      )
    );
  };

  const handleRejectLand = async (parcelId, reason) => {
    if (wallet?.signer) {
      try {
        const registry = getLandRegistryContract(wallet.signer);
        if (registry) {
          const tx = await registry.rejectLand(parcelId, reason);
          await tx.wait();
          await loadOnChainData(wallet.signer);
          return;
        }
      } catch (err) {
        console.warn("On-chain reject failed:", err.message);
      }
    }

    setParcels((prev) =>
      prev.map((p) =>
        p.parcelId === parcelId ? { ...p, status: 2, rejectionReason: reason } : p
      )
    );
  };

  const handleListForSale = async (parcelId, priceEth) => {
    const priceWei = ethers.parseEther(String(priceEth));
    if (wallet?.signer) {
      try {
        const registry = getLandRegistryContract(wallet.signer);
        if (registry) {
          const tx = await registry.listLandForSale(parcelId, priceWei);
          await tx.wait();
          await loadOnChainData(wallet.signer);
          return;
        }
      } catch (err) {
        console.warn("On-chain list failed:", err.message);
      }
    }

    setParcels((prev) =>
      prev.map((p) =>
        p.parcelId === parcelId
          ? { ...p, status: 3, priceWei: priceWei.toString(), priceEth }
          : p
      )
    );
  };

  const handleDelistLand = async (parcelId) => {
    if (wallet?.signer) {
      try {
        const registry = getLandRegistryContract(wallet.signer);
        if (registry) {
          const tx = await registry.delistLand(parcelId);
          await tx.wait();
          await loadOnChainData(wallet.signer);
          return;
        }
      } catch (err) {
        console.warn("On-chain delist failed:", err.message);
      }
    }

    setParcels((prev) =>
      prev.map((p) => (p.parcelId === parcelId ? { ...p, status: 1, priceEth: "0" } : p))
    );
  };

  const handleBuyLand = async (parcelId, priceWei) => {
    let activeSigner = wallet?.signer;
    if (!activeSigner) {
      const w = await connectWallet();
      setWallet(w);
      activeSigner = w.signer;
    }
    const registry = getLandRegistryContract(activeSigner);
    if (registry) {
      const tx = await registry.buyLand(parcelId, { value: priceWei });
      await tx.wait();
      await loadOnChainData(activeSigner);
    }
  };

  const handleRaiseDispute = async (parcelId, reason, evidenceCID) => {
    if (wallet?.signer) {
      try {
        const dispute = getDisputeContract(wallet.signer);
        if (dispute) {
          const tx = await dispute.raiseDispute(parcelId, reason, evidenceCID);
          await tx.wait();
          await loadOnChainData(wallet.signer);
        }
      } catch (err) {
        console.warn("On-chain dispute raise notice:", err.message);
      }
    }

    const newDispute = {
      disputeId: disputes.length + 1,
      parcelId,
      claimant: wallet?.address || currentUser?.walletAddress || "0xClaimant",
      reason,
      evidenceCID,
      status: "OPEN",
    };
    setDisputes((prev) => [newDispute, ...prev]);

    setParcels((prev) =>
      prev.map((p) => (p.parcelId === parcelId ? { ...p, status: 4 } : p))
    );
  };

  const handleDismissDispute = async (disputeId, parcelId) => {
    if (wallet?.signer) {
      try {
        const dispute = getDisputeContract(wallet.signer);
        if (dispute) {
          const tx = await dispute.dismissDispute(disputeId, "Claim dismissed after investigation");
          await tx.wait();
          await loadOnChainData(wallet.signer);
        }
      } catch (err) {
        console.warn("On-chain dismiss dispute notice:", err.message);
      }
    }
    setDisputes((prev) => prev.filter((d) => d.disputeId !== disputeId));
    setParcels((prev) =>
      prev.map((p) => (p.parcelId === parcelId ? { ...p, status: 1 } : p))
    );
  };

  const handleUpholdDispute = async (disputeId, parcelId, rightfulClaimant) => {
    if (wallet?.signer) {
      try {
        const dispute = getDisputeContract(wallet.signer);
        if (dispute) {
          const tx = await dispute.upholdDispute(disputeId, rightfulClaimant, "Claim upheld by registrar");
          await tx.wait();
          await loadOnChainData(wallet.signer);
        }
      } catch (err) {
        console.warn("On-chain uphold dispute notice:", err.message);
      }
    }
    setDisputes((prev) => prev.filter((d) => d.disputeId !== disputeId));
    setParcels((prev) =>
      prev.map((p) =>
        p.parcelId === parcelId
          ? { ...p, status: 1, currentOwner: rightfulClaimant }
          : p
      )
    );
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: "#ffffff" }}>
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        wallet={wallet}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      {/* Main Pages */}
      <main style={{ flex: 1 }}>
        {activeTab === "home" && <HomePage onNavigate={handleNavigate} />}

        {activeTab === "marketplace" && (
          <MarketplacePage
            parcels={parcels}
            wallet={wallet}
            currentUser={currentUser}
            onBuyLand={handleBuyLand}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === "seller" && (
          <SellerPage
            parcels={parcels}
            wallet={wallet}
            currentUser={currentUser}
            onRegisterLand={handleRegisterLand}
            onListForSale={handleListForSale}
            onDelistLand={handleDelistLand}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === "titles" && (
          <TitlesPage
            parcels={parcels}
            wallet={wallet}
            currentUser={currentUser}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === "disputes" && (
          <DisputesPage
            disputes={disputes}
            wallet={wallet}
            currentUser={currentUser}
            onRaiseDispute={handleRaiseDispute}
            onDismissDispute={handleDismissDispute}
            onUpholdDispute={handleUpholdDispute}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === "registrar" && (
          <RegistrarPage
            parcels={parcels}
            wallet={wallet}
            onVerifyLand={handleVerifyLand}
            onRejectLand={handleRejectLand}
          />
        )}

        {activeTab === "login" && (
          <LoginPage
            authNotice={authNotice}
            onLoginSuccess={handleLoginSuccess}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === "register" && (
          <RegisterPage
            onRegisterSuccess={handleRegisterSuccess}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      {/* Footer */}
      <Footer onNavigate={handleNavigate} />
    </div>
  );
}

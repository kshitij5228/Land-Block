import React, { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { AccessGate } from "./components/ui/Primitives";
import { useToast } from "./components/ui/ToastProvider";

import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CitizenDashboardPage from "./pages/CitizenDashboardPage";
import MarketplacePage from "./pages/MarketplacePage";
import SellerPage from "./pages/SellerPage";
import RegistrarPage from "./pages/RegistrarPage";
import SurveyorPage from "./pages/SurveyorPage";
import TitlesPage from "./pages/TitlesPage";
import DisputesPage from "./pages/DisputesPage";
import ProfilePage from "./pages/ProfilePage";

import {
  connectWallet,
  getReadProvider,
  checkChainMatch,
  getLandRegistryContract,
  getDisputeContract,
  formatEth,
  parseContractError,
} from "./utils/web3";
import {
  ROLES,
  ROUTE_ACCESS,
  ROUTE_ALIASES,
  resolveEffectiveRole,
  getDefaultRouteForRole,
  parseRouteFromHash,
} from "./utils/constants";

const STORAGE_KEY = "landblock_user";

function restoreSavedUser() {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw);
    if (
      u?.email?.includes("nakod") ||
      u?.fullName === "kjnvfd" ||
      u?._id?.startsWith("usr_1792332575")
    ) {
      window.localStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return u;
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
    return null;
  }
}

export default function App() {
  const { showToast } = useToast();

  const [currentUser, setCurrentUser] = useState(restoreSavedUser);
  const [wallet, setWallet] = useState(null);
  const [activeTab, setActiveTab] = useState(() => parseRouteFromHash());
  const [authNotice, setAuthNotice] = useState("");
  const [parcels, setParcels] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [chainConnected, setChainConnected] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const effectiveRole = resolveEffectiveRole(currentUser, wallet);

  const setRoute = useCallback((rawTab) => {
    const tab = ROUTE_ALIASES[rawTab] || rawTab;
    const target = ROUTE_ACCESS[tab] ? tab : "home";
    setActiveTab(target);
    try {
      if (window.location.hash !== `#/${target}`) {
        window.location.hash = `#/${target}`;
      }
    } catch {}
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleNavigate = useCallback(
    (rawTab) => {
      const tab = ROUTE_ALIASES[rawTab] || rawTab;
      const rule = ROUTE_ACCESS[tab];
      if (!rule) {
        setRoute("home");
        return;
      }
      if (rule.auth && effectiveRole === ROLES.GUEST) {
        setAuthNotice("Sign in or connect your wallet to open that section.");
        setRoute("login");
        return;
      }
      setAuthNotice("");
      setRoute(tab);
    },
    [effectiveRole, setRoute]
  );

  useEffect(() => {
    const onHashChange = () => {
      const next = parseRouteFromHash();
      const rule = ROUTE_ACCESS[next];
      if (rule?.auth && resolveEffectiveRole(currentUser, wallet) === ROLES.GUEST) {
        setAuthNotice("Sign in or connect your wallet to open that section.");
        setActiveTab("login");
        return;
      }
      setActiveTab(next);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [currentUser, wallet]);

  useEffect(() => {
    const rule = ROUTE_ACCESS[activeTab];
    if (rule?.auth && effectiveRole === ROLES.GUEST) {
      setAuthNotice("Sign in or connect your wallet to open that section.");
      setRoute("login");
    }
  }, [activeTab, effectiveRole, setRoute]);

  const loadOnChainData = useCallback(async (signerOrProvider) => {
    setRefreshing(true);
    try {
      let provider = getReadProvider(signerOrProvider);
      const match = await checkChainMatch(provider);
      // If a connected MetaMask provider is on the wrong chain, fall back to local Hardhat RPC for read-only views
      if (!match.matches && signerOrProvider) {
        provider = getReadProvider(null);
      }
      const registry = getLandRegistryContract(provider);
      if (!registry) {
        setChainConnected(false);
        return;
      }

      const count = Number(await registry.totalParcels());
      setChainConnected(true);

      const nextParcels = [];
      for (let i = 1; i <= count; i++) {
        const p = await registry.getParcel(i);
        nextParcels.push({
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
      setParcels(nextParcels);

      const disputeContract = getDisputeContract(provider);
      if (disputeContract) {
        const dCount = Number(await disputeContract.totalDisputes());
        const statusMap = {
          0: "PENDING",
          1: "UNDER_INVESTIGATION",
          2: "RESOLVED_DISMISSED",
          3: "RESOLVED_UPHELD",
        };
        const nextDisputes = [];
        for (let i = 1; i <= dCount; i++) {
          const d = await disputeContract.getDispute(i);
          nextDisputes.push({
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
            resolvedBy: d.resolvedBy,
          });
        }
        setDisputes(nextDisputes);
      } else {
        setDisputes([]);
      }
    } catch {
      setChainConnected(false);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleConnectWallet = useCallback(async () => {
    try {
      const w = await connectWallet();
      setWallet(w);
      await loadOnChainData(w.provider);
      showToast(`Connected ${w.address.slice(0, 6)}...${w.address.slice(-4)} on chain ${w.chainId}.`, "success", "Wallet connected");
      return w;
    } catch (err) {
      showToast(parseContractError(err), "error", "Connection failed");
      throw err;
    }
  }, [loadOnChainData, showToast]);

  const ensureSigner = useCallback(async () => {
    if (wallet?.signer) return wallet;
    const w = await connectWallet();
    setWallet(w);
    return w;
  }, [wallet]);

  useEffect(() => {
    loadOnChainData();
    if (!window.ethereum) return;
    const onAccountsChanged = (accounts) => {
      if (accounts.length > 0) {
        connectWallet().then((w) => { setWallet(w); loadOnChainData(w.provider); }).catch(() => {});
      } else {
        setWallet(null);
      }
    };
    const onChainChanged = () => window.location.reload();
    window.ethereum.on("accountsChanged", onAccountsChanged);
    window.ethereum.on("chainChanged", onChainChanged);
    return () => {
      window.ethereum.removeListener?.("accountsChanged", onAccountsChanged);
      window.ethereum.removeListener?.("chainChanged", onChainChanged);
    };
  }, [loadOnChainData]);

  const persistUser = (user, rememberMe = true) => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(STORAGE_KEY);
      (rememberMe ? window.localStorage : window.sessionStorage).setItem(STORAGE_KEY, JSON.stringify(user));
    } catch {}
  };

  const handleLoginSuccess = (user, walletData, rememberMe = true) => {
    setCurrentUser(user);
    persistUser(user, rememberMe);
    if (walletData) {
      setWallet(walletData);
      loadOnChainData(walletData.provider);
    }
    const role = resolveEffectiveRole(user, walletData || wallet);
    setAuthNotice("");
    setRoute(getDefaultRouteForRole(role));
  };

  const handleRegisterSuccess = (user, walletData) => {
    setCurrentUser(user);
    persistUser(user, true);
    if (walletData) {
      setWallet(walletData);
      loadOnChainData(walletData.provider);
    }
    showToast("Account created.", "success");
    setRoute(getDefaultRouteForRole(resolveEffectiveRole(user, walletData || wallet)));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setWallet(null);
    setAuthNotice("");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
    showToast("Signed out.", "info");
    setRoute("home");
  };

  // Real Smart-Contract Write Operations (no fake local fallback)
  const handleRegisterLand = async ({ ipfsDocCID, propertyLocation, areaSqFt, onPending }) => {
    const w = await ensureSigner();
    const registry = getLandRegistryContract(w.signer);
    if (!registry) throw new Error("LandRegistry contract is not configured.");
    const tx = await registry.registerLand(ipfsDocCID, propertyLocation, areaSqFt);
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    let parcelId = null;
    for (const log of receipt.logs || []) {
      try {
        const parsed = registry.interface.parseLog(log);
        if (parsed?.name === "LandRegistered") { parcelId = Number(parsed.args.parcelId); break; }
      } catch {}
    }
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, parcelId, receipt };
  };

  const handleVerifyLand = async (parcelId, tokenURI, onPending) => {
    const w = await ensureSigner();
    const registry = getLandRegistryContract(w.signer);
    if (!registry) throw new Error("LandRegistry contract is not configured.");
    const tx = await registry.verifyLand(parcelId, tokenURI);
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const handleRejectLand = async (parcelId, reason, onPending) => {
    const w = await ensureSigner();
    const registry = getLandRegistryContract(w.signer);
    if (!registry) throw new Error("LandRegistry contract is not configured.");
    const tx = await registry.rejectLand(parcelId, reason);
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const handleListForSale = async (parcelId, priceEth, onPending) => {
    const w = await ensureSigner();
    const registry = getLandRegistryContract(w.signer);
    if (!registry) throw new Error("LandRegistry contract is not configured.");
    const tx = await registry.listLandForSale(parcelId, ethers.parseEther(String(priceEth)));
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const handleDelistLand = async (parcelId) => {
    const w = await ensureSigner();
    const registry = getLandRegistryContract(w.signer);
    if (!registry) throw new Error("LandRegistry contract is not configured.");
    const tx = await registry.delistLand(parcelId);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const handleBuyLand = async (parcelId, priceWei, onPending) => {
    const w = await ensureSigner();
    const registry = getLandRegistryContract(w.signer);
    if (!registry) throw new Error("LandRegistry contract is not configured.");
    const tx = await registry.buyLand(parcelId, { value: priceWei });
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, buyer: w.address, receipt };
  };

  const handleTransferLand = async (parcelId, to, onPending) => {
    const w = await ensureSigner();
    const registry = getLandRegistryContract(w.signer);
    if (!registry) throw new Error("LandRegistry contract is not configured.");
    const tx = await registry.transferLand(parcelId, to);
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const handleRaiseDispute = async (parcelId, reason, evidenceCID, onPending) => {
    const w = await ensureSigner();
    const dispute = getDisputeContract(w.signer);
    if (!dispute) throw new Error("DisputeResolution contract is not configured.");
    const tx = await dispute.raiseDispute(parcelId, reason, evidenceCID);
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const handleMarkUnderInvestigation = async (disputeId) => {
    const w = await ensureSigner();
    const dispute = getDisputeContract(w.signer);
    if (!dispute) throw new Error("DisputeResolution contract is not configured.");
    const tx = await dispute.markUnderInvestigation(disputeId);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const handleDismissDispute = async (disputeId, notes, onPending) => {
    const w = await ensureSigner();
    const dispute = getDisputeContract(w.signer);
    if (!dispute) throw new Error("DisputeResolution contract is not configured.");
    const tx = await dispute.dismissDispute(disputeId, notes);
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const handleUpholdDispute = async (disputeId, rightfulOwner, notes, onPending) => {
    const w = await ensureSigner();
    const dispute = getDisputeContract(w.signer);
    if (!dispute) throw new Error("DisputeResolution contract is not configured.");
    const tx = await dispute.upholdDispute(disputeId, rightfulOwner, notes);
    onPending?.(tx.hash);
    const receipt = await tx.wait();
    await loadOnChainData(w.provider);
    return { txHash: tx.hash, blockNumber: receipt.blockNumber, receipt };
  };

  const pendingCount = parcels.filter((p) => p.status === 0).length;
  const openDisputeCount = disputes.filter((d) => d.status === "PENDING" || d.status === "UNDER_INVESTIGATION").length;

  const renderPage = () => {
    const rule = ROUTE_ACCESS[activeTab] || { auth: false };
    if (rule.auth && effectiveRole === ROLES.GUEST) {
      return <LoginPage authNotice={authNotice || "Sign in to access this section."} onLoginSuccess={handleLoginSuccess} onNavigate={handleNavigate} />;
    }
    if (rule.roles && !rule.roles.includes(effectiveRole)) {
      return (
        <AccessGate
          mode="denied"
          title="Access restricted"
          description={`Your active role (${effectiveRole}) cannot open this section.`}
          primaryAction={<button type="button" className="btn btn-primary" onClick={() => setRoute(getDefaultRouteForRole(effectiveRole))}>Go to dashboard</button>}
          secondaryAction={<button type="button" className="btn btn-secondary" onClick={() => setRoute("home")}>Home</button>}
        />
      );
    }

    switch (activeTab) {
      case "home":
        return <HomePage onNavigate={handleNavigate} effectiveRole={effectiveRole} parcels={parcels} disputes={disputes} chainConnected={chainConnected} />;
      case "login":
        return <LoginPage authNotice={authNotice} onLoginSuccess={handleLoginSuccess} onNavigate={handleNavigate} />;
      case "register":
        return <RegisterPage onRegisterSuccess={handleRegisterSuccess} onNavigate={handleNavigate} />;
      case "marketplace":
        return <MarketplacePage parcels={parcels} wallet={wallet} currentUser={currentUser} onBuyLand={handleBuyLand} onConnectWallet={handleConnectWallet} onNavigate={handleNavigate} />;
      case "citizen-dashboard":
        return <CitizenDashboardPage parcels={parcels} disputes={disputes} wallet={wallet} currentUser={currentUser} onNavigate={handleNavigate} onConnectWallet={handleConnectWallet} />;
      case "register-land":
        return <SellerPage initialView="register" parcels={parcels} wallet={wallet} currentUser={currentUser} onRegisterLand={handleRegisterLand} onListForSale={handleListForSale} onDelistLand={handleDelistLand} onTransferLand={handleTransferLand} onConnectWallet={handleConnectWallet} onNavigate={handleNavigate} />;
      case "my-properties":
        return <SellerPage initialView="properties" parcels={parcels} wallet={wallet} currentUser={currentUser} onRegisterLand={handleRegisterLand} onListForSale={handleListForSale} onDelistLand={handleDelistLand} onTransferLand={handleTransferLand} onConnectWallet={handleConnectWallet} onNavigate={handleNavigate} />;
      case "titles":
        return <TitlesPage parcels={parcels} wallet={wallet} currentUser={currentUser} onNavigate={handleNavigate} />;
      case "registrar-dashboard":
      case "registrar-applications":
      case "registrar-verification":
      case "registrar-records":
      case "registrar-reports": {
        const map = {
          "registrar-dashboard": "dashboard",
          "registrar-applications": "applications",
          "registrar-verification": "verification",
          "registrar-records": "records",
          "registrar-reports": "reports",
        };
        return <RegistrarPage activeView={map[activeTab]} parcels={parcels} disputes={disputes} wallet={wallet} onVerifyLand={handleVerifyLand} onRejectLand={handleRejectLand} onConnectWallet={handleConnectWallet} onNavigate={handleNavigate} />;
      }
      case "surveyor-dashboard":
      case "surveyor-inspections":
      case "surveyor-details":
      case "surveyor-reports": {
        const map = {
          "surveyor-dashboard": "dashboard",
          "surveyor-inspections": "inspections",
          "surveyor-details": "details",
          "surveyor-reports": "reports",
        };
        return <SurveyorPage activeView={map[activeTab]} parcels={parcels} wallet={wallet} onNavigate={handleNavigate} />;
      }
      case "disputes":
        return <DisputesPage disputes={disputes} parcels={parcels} wallet={wallet} effectiveRole={effectiveRole} onRaiseDispute={handleRaiseDispute} onMarkUnderInvestigation={handleMarkUnderInvestigation} onDismissDispute={handleDismissDispute} onUpholdDispute={handleUpholdDispute} onConnectWallet={handleConnectWallet} />;
      case "profile":
        return <ProfilePage currentUser={currentUser} effectiveRole={effectiveRole} wallet={wallet} onConnectWallet={handleConnectWallet} onLogout={handleLogout} />;
      default:
        return <HomePage onNavigate={handleNavigate} effectiveRole={effectiveRole} parcels={parcels} disputes={disputes} chainConnected={chainConnected} />;
    }
  };

  const isAuthSplit = effectiveRole === ROLES.GUEST && (activeTab === "login" || activeTab === "register");

  return (
    <Navbar
      activeTab={activeTab}
      setActiveTab={handleNavigate}
      effectiveRole={effectiveRole}
      wallet={wallet}
      currentUser={currentUser}
      chainConnected={chainConnected}
      pendingCount={pendingCount}
      disputeCount={openDisputeCount}
      onConnectWallet={handleConnectWallet}
      onRefreshData={() => loadOnChainData(wallet?.provider)}
      refreshing={refreshing}
      onLogout={handleLogout}
    >
      {renderPage()}
      {!isAuthSplit && <Footer onNavigate={handleNavigate} compact={effectiveRole !== ROLES.GUEST} />}
    </Navbar>
  );
}

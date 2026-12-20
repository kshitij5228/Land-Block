import React, { useState } from "react";
import {
  Home,
  Store,
  LayoutDashboard,
  Building2,
  FilePlus2,
  Award,
  Scale,
  User,
  ShieldCheck,
  FolderOpen,
  BarChart3,
  Compass,
  ClipboardCheck,
  FileText,
  Menu,
  X,
  LogOut,
  Wallet,
  RefreshCw,
} from "lucide-react";
import { BrandMark } from "./ui/Primitives";
import { getNavForRole, ROLES } from "../utils/constants";
import { shortenAddress, DEPLOYED_CONFIG } from "../utils/web3";

const NAV_ICONS = {
  home: Home,
  marketplace: Store,
  "citizen-dashboard": LayoutDashboard,
  "my-properties": Building2,
  "register-land": FilePlus2,
  titles: Award,
  disputes: Scale,
  profile: User,
  "registrar-dashboard": LayoutDashboard,
  "registrar-applications": FileText,
  "registrar-verification": ShieldCheck,
  "registrar-records": FolderOpen,
  "registrar-reports": BarChart3,
  "surveyor-dashboard": LayoutDashboard,
  "surveyor-inspections": Compass,
  "surveyor-details": ClipboardCheck,
  "surveyor-reports": FileText,
};

export function PublicHeader({ activeTab, onNavigate }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (tab) => {
    onNavigate(tab);
    setMobileOpen(false);
  };

  return (
    <header className="pub-header">
      <div className="pub-header-inner">
        <button type="button" className="brand-mark-btn" onClick={() => go("home")}>
          <BrandMark size={24} />
          <span className="brand-wordmark">LandBlock</span>
        </button>

        <nav className="pub-nav" aria-label="Public navigation">
          <button type="button" className={`pub-nav-link ${activeTab === "home" ? "active" : ""}`} onClick={() => go("home")}>
            Overview
          </button>
          <button type="button" className={`pub-nav-link ${activeTab === "marketplace" ? "active" : ""}`} onClick={() => go("marketplace")}>
            Marketplace
          </button>
          <button type="button" className="pub-nav-link" onClick={() => { go("home"); setTimeout(() => document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" }), 60); }}>
            How it works
          </button>
          <button type="button" className="pub-nav-link" onClick={() => { go("home"); setTimeout(() => document.getElementById("trust-architecture")?.scrollIntoView({ behavior: "smooth" }), 60); }}>
            Verification
          </button>
        </nav>

        <div className="pub-actions">
          <div className="pub-desktop-actions" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <button type="button" className="btn btn-ghost" onClick={() => go("login")}>
              Sign in
            </button>
            <button type="button" className="btn btn-primary" onClick={() => go("register")}>
              Create account
            </button>
          </div>
          <button
            type="button"
            className="mobile-toggle"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          style={{
            position: "absolute",
            top: "var(--public-nav-h)",
            left: 0,
            right: 0,
            background: "var(--surface)",
            borderBottom: "1px solid var(--rule)",
            boxShadow: "var(--shadow-popover)",
            padding: "0.75rem 1.25rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.3rem",
          }}
        >
          <button type="button" className={`pub-nav-link ${activeTab === "home" ? "active" : ""}`} style={{ textAlign: "left" }} onClick={() => go("home")}>
            Overview
          </button>
          <button type="button" className={`pub-nav-link ${activeTab === "marketplace" ? "active" : ""}`} style={{ textAlign: "left" }} onClick={() => go("marketplace")}>
            Marketplace
          </button>
          <div style={{ borderTop: "1px solid var(--rule-subtle)", margin: "0.5rem 0", paddingTop: "0.6rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <button type="button" className="btn btn-secondary btn-block" onClick={() => go("login")}>
              Sign in
            </button>
            <button type="button" className="btn btn-primary btn-block" onClick={() => go("register")}>
              Create account
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

/* Default export kept as WorkspaceNavbar/Shell for compatibility with existing Navbar.jsx name */
export default function Navbar({
  activeTab,
  setActiveTab,
  effectiveRole,
  wallet,
  currentUser,
  chainConnected,
  pendingCount = 0,
  disputeCount = 0,
  onConnectWallet,
  onRefreshData,
  refreshing,
  onLogout,
  children,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  // When guest, render minimalist PublicHeader wrapping main content
  if (effectiveRole === ROLES.GUEST) {
    return (
      <div className="public-shell">
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <PublicHeader activeTab={activeTab} onNavigate={setActiveTab} />
        <main id="main-content" className="public-main">{children}</main>
      </div>
    );
  }

  const navItems = getNavForRole(effectiveRole);
  const currentLabel = navItems.find((n) => n.id === activeTab)?.label || "Registry";
  const roleTitle =
    effectiveRole === ROLES.REGISTRAR
      ? "Registrar console"
      : effectiveRole === ROLES.SURVEYOR
      ? "Surveyor console"
      : "Citizen workspace";

  const displayName =
    currentUser?.fullName ||
    (effectiveRole === ROLES.REGISTRAR
      ? "Registrar"
      : effectiveRole === ROLES.SURVEYOR
      ? "Surveyor"
      : "Citizen");

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "LB";

  const go = (id) => {
    setActiveTab(id);
    setDrawerOpen(false);
  };

  return (
    <div className="ws-shell">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <div
        className={`ws-backdrop ${drawerOpen ? "open" : ""}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      {/* Persistent Left Sidebar Rail */}
      <aside className={`ws-sidebar ${drawerOpen ? "open" : ""}`} aria-label="Workspace navigation">
        <div className="ws-sidebar-brand">
          <button type="button" className="brand-mark-btn" onClick={() => go(navItems[0].id)}>
            <BrandMark size={22} />
            <span className="brand-wordmark">LandBlock</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-toggle"
            style={{ width: 32, height: 32, border: "none" }}
            onClick={() => setDrawerOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={17} />
          </button>
        </div>

        <div className="ws-role-banner">{roleTitle}</div>

        <nav className="ws-nav">
          {navItems.map((item) => {
            const Icon = NAV_ICONS[item.id] || LayoutDashboard;
            const active = activeTab === item.id;
            const badge =
              item.id === "registrar-verification" && pendingCount > 0
                ? pendingCount
                : item.id === "disputes" && disputeCount > 0
                ? disputeCount
                : null;
            return (
              <button
                key={item.id}
                type="button"
                className={`ws-nav-item ${active ? "active" : ""}`}
                onClick={() => go(item.id)}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{item.label}</span>
                {badge !== null && <span className="ws-nav-count">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="ws-sidebar-foot">
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.76rem", color: "var(--ink-muted)", padding: "0 0.3rem" }}>
            <span className={`dot ${chainConnected ? "ok" : "warn"}`} aria-hidden="true" />
            <span>
              {chainConnected
                ? `Chain ${wallet?.chainId || DEPLOYED_CONFIG?.chainId || "—"} connected`
                : "RPC offline"}
            </span>
          </div>

          <div className="ws-user-summary">
            <span className="ws-avatar" aria-hidden="true">{initials}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {displayName}
              </div>
              <div className="hash" style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>
                {wallet?.address
                  ? shortenAddress(wallet.address)
                  : currentUser?.walletAddress
                  ? shortenAddress(currentUser.walletAddress)
                  : "No wallet"}
              </div>
            </div>
          </div>

          <button type="button" className="btn btn-secondary btn-sm btn-block" onClick={onLogout}>
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="ws-main-col">
        <header className="ws-topbar">
          <div className="ws-topbar-left">
            <button
              type="button"
              className="mobile-toggle"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={19} />
            </button>
            <span className="ws-topbar-title">{currentLabel}</span>
          </div>

          <div className="ws-topbar-right">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onRefreshData}
              disabled={refreshing}
              title="Re-read state from connected blockchain RPC"
            >
              <RefreshCw size={14} className={refreshing ? "spin" : ""} aria-hidden="true" />
              <span style={{ display: "inline" }}>Sync</span>
            </button>

            {wallet?.address ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => go("profile")}
                title={`Active wallet: ${wallet.address}`}
              >
                <span className="dot ok" aria-hidden="true" />
                <span className="hash" style={{ fontSize: "0.78rem" }}>{shortenAddress(wallet.address)}</span>
                {wallet.balanceEth !== undefined && (
                  <span className="tabular" style={{ color: "var(--ink-muted)", fontSize: "0.78rem" }}>
                    {wallet.balanceEth} ETH
                  </span>
                )}
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-sm" onClick={onConnectWallet}>
                <Wallet size={14} /> Connect wallet
              </button>
            )}
          </div>
        </header>

        <main id="main-content" className="ws-content">{children}</main>
      </div>
    </div>
  );
}

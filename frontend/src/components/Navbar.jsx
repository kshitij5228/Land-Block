import React from "react";
import { 
  Building2, 
  Store, 
  PlusCircle, 
  Award, 
  Scale, 
  Home, 
  LogOut, 
  User,
  ShieldCheck,
  Layers
} from "lucide-react";
import { shortenAddress } from "../utils/web3";

export default function Navbar({ 
  activeTab, 
  setActiveTab, 
  wallet, 
  currentUser, 
  onLogout 
}) {
  return (
    <header style={{
      position: "sticky",
      top: 0,
      zIndex: 100,
      backgroundColor: "#ffffff",
      borderBottom: "1px solid #e2e8f0",
      padding: "0.85rem 2rem",
      boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.04)"
    }}>
      <div style={{
        maxWidth: "1350px",
        margin: "0 auto",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "1.5rem",
      }}>
        {/* Logo (matching PDF) */}
        <div 
          onClick={() => setActiveTab("home")}
          style={{ display: "flex", alignItems: "center", gap: "0.65rem", cursor: "pointer" }}
        >
          <div style={{
            width: "36px",
            height: "36px",
            borderRadius: "8px",
            backgroundColor: "#0f172a",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ffffff"
          }}>
            <Building2 size={20} />
          </div>
          <span style={{
            fontFamily: "var(--font-heading)",
            fontSize: "1.3rem",
            fontWeight: 800,
            color: "#0f172a",
            letterSpacing: "-0.02em"
          }}>
            LandBlock
          </span>
        </div>

        {/* Navigation Links */}
        <nav style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
          <button
            onClick={() => setActiveTab("home")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.45rem",
              padding: "0.5rem 0.85rem",
              borderRadius: "6px",
              border: "none",
              backgroundColor: activeTab === "home" ? "#f1f5f9" : "transparent",
              color: activeTab === "home" ? "#0f172a" : "#64748b",
              fontWeight: 600,
              fontSize: "0.9rem",
              cursor: "pointer",
            }}
          >
            <Home size={17} />
            <span>Home</span>
          </button>

          <button
            onClick={() => setActiveTab("marketplace")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.45rem",
              padding: "0.5rem 0.85rem",
              borderRadius: "6px",
              border: "none",
              backgroundColor: activeTab === "marketplace" ? "#f1f5f9" : "transparent",
              color: activeTab === "marketplace" ? "#0f172a" : "#64748b",
              fontWeight: 600,
              fontSize: "0.9rem",
              cursor: "pointer",
            }}
          >
            <Store size={17} />
            <span>Marketplace</span>
          </button>

          {/* Protected Citizen / Seller / Legal Tabs (Visible Only When Logged In) */}
          {(currentUser || wallet) && (
            <>
              <button
                onClick={() => setActiveTab("seller")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.5rem 0.85rem",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: activeTab === "seller" ? "#f1f5f9" : "transparent",
                  color: activeTab === "seller" ? "#0f172a" : "#64748b",
                  fontWeight: 600,
                  fontSize: "0.9rem",
                  cursor: "pointer",
                }}
              >
                <PlusCircle size={17} />
                <span>Sell Land</span>
              </button>

              <button
                onClick={() => setActiveTab("titles")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.5rem 0.85rem",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: activeTab === "titles" ? "#f1f5f9" : "transparent",
                  color: activeTab === "titles" ? "#0f172a" : "#64748b",
                  fontWeight: 600,
                  fontSize: "0.9rem",
                  cursor: "pointer",
                }}
              >
                <Award size={17} />
                <span>Titles</span>
              </button>

              <button
                onClick={() => setActiveTab("disputes")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.5rem 0.85rem",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: activeTab === "disputes" ? "#f1f5f9" : "transparent",
                  color: activeTab === "disputes" ? "#0f172a" : "#64748b",
                  fontWeight: 600,
                  fontSize: "0.9rem",
                  cursor: "pointer",
                }}
              >
                <Scale size={17} />
                <span>Disputes</span>
              </button>
            </>
          )}

          {/* Show Registrar portal if registrar role or registrar wallet */}
          {(currentUser?.role === "registrar" || wallet?.isRegistrar) && (
            <button
              onClick={() => setActiveTab("registrar")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
                padding: "0.5rem 0.85rem",
                borderRadius: "6px",
                border: "none",
                backgroundColor: activeTab === "registrar" ? "#ecfdf5" : "transparent",
                color: activeTab === "registrar" ? "#059669" : "#047857",
                fontWeight: 700,
                fontSize: "0.9rem",
                cursor: "pointer",
              }}
            >
              <ShieldCheck size={17} />
              <span>Registrar Portal</span>
            </button>
          )}
        </nav>

        {/* Right Auth / Profile Section */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          {currentUser || wallet ? (
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <div style={{ textAlign: "right", lineHeight: 1.2 }}>
                <div style={{
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  letterSpacing: "0.05em",
                  color: "#0f172a",
                  textTransform: "uppercase"
                }}>
                  {currentUser?.role === "registrar" ? "REGISTRAR" : "CITIZEN"}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#64748b", fontFamily: "monospace" }}>
                  {currentUser?.walletAddress
                    ? shortenAddress(currentUser.walletAddress)
                    : (wallet?.address ? shortenAddress(wallet.address) : currentUser?.fullName || "User")}
                </div>
              </div>

              <div style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                backgroundColor: "#f1f5f9",
                border: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#334155"
              }}>
                <User size={18} />
              </div>

              <button
                onClick={onLogout}
                title="Log Out"
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "#94a3b8",
                  padding: "0.35rem",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
              <button
                onClick={() => setActiveTab("login")}
                style={{
                  background: "transparent",
                  border: "none",
                  fontWeight: 600,
                  fontSize: "0.92rem",
                  color: "#0f172a",
                  padding: "0.55rem 1rem",
                  cursor: "pointer"
                }}
              >
                Log In
              </button>
              <button
                onClick={() => setActiveTab("register")}
                className="btn-dark"
                style={{
                  padding: "0.55rem 1.25rem",
                  borderRadius: "6px"
                }}
              >
                Register
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

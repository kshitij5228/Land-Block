import React from "react";
import { Shield, Zap, Scale, Search, ArrowRight } from "lucide-react";

export default function HomePage({ onNavigate }) {
  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto", padding: "4rem 2rem 2rem" }}>
      {/* Hero Section */}
      <section style={{ maxWidth: "800px", marginBottom: "6rem", paddingTop: "2rem" }}>
        {/* Badge */}
        <div style={{
          display: "inline-block",
          backgroundColor: "#f1f5f9",
          border: "1px solid #e2e8f0",
          borderRadius: "9999px",
          padding: "0.3rem 0.85rem",
          fontSize: "0.8rem",
          fontWeight: 700,
          color: "#475569",
          marginBottom: "1.75rem",
          letterSpacing: "0.02em"
        }}>
          Next-Gen Civic Tech
        </div>

        {/* Title */}
        <h1 style={{
          fontSize: "3.75rem",
          fontWeight: 800,
          lineHeight: 1.1,
          color: "#0f172a",
          marginBottom: "1.5rem",
          letterSpacing: "-0.03em"
        }}>
          The Future of Land Ownership is on the Blockchain.
        </h1>

        {/* Subtitle */}
        <p style={{
          fontSize: "1.15rem",
          lineHeight: 1.6,
          color: "#64748b",
          marginBottom: "2.5rem",
          maxWidth: "680px"
        }}>
          LandBlock is a secure, government-grade registry for digital deed tokenization. Eliminate fraud, reduce paperwork, and trade property with absolute transparency.
        </p>

        {/* Action Buttons */}
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <button
            onClick={() => onNavigate("register")}
            className="btn-dark"
            style={{ padding: "0.85rem 1.8rem", borderRadius: "8px", fontSize: "0.95rem" }}
          >
            Get Started Now
          </button>
          <button
            onClick={() => onNavigate("marketplace")}
            className="btn-outline"
            style={{ padding: "0.85rem 1.8rem", borderRadius: "8px", fontSize: "0.95rem" }}
          >
            <Search size={18} color="#64748b" />
            <span>Browse Marketplace</span>
          </button>
        </div>
      </section>

      {/* Ecosystem Section */}
      <section style={{ marginBottom: "6rem", textAlign: "center" }}>
        <h2 style={{ fontSize: "2rem", fontWeight: 800, color: "#0f172a", marginBottom: "0.5rem" }}>
          A Complete Digital Ecosystem
        </h2>
        <p style={{ color: "#64748b", fontSize: "1rem", marginBottom: "3.5rem" }}>
          Powered by Ethereum and IPFS for unmatched security and transparency.
        </p>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "2rem",
          textAlign: "left"
        }}>
          {/* Card 1: Identity */}
          <div className="light-card" style={{ padding: "2.5rem 2rem", borderRadius: "16px" }}>
            <div style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "1.5rem",
              color: "#0f172a"
            }}>
              <Shield size={24} />
            </div>
            <h3 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.75rem" }}>
              Identity Verification
            </h3>
            <p style={{ color: "#64748b", lineHeight: 1.6, fontSize: "0.92rem" }}>
              Government-grade KYC process ensures every buyer, seller, and official is verified before accessing the registry.
            </p>
          </div>

          {/* Card 2: Tokenization */}
          <div className="light-card" style={{ padding: "2.5rem 2rem", borderRadius: "16px" }}>
            <div style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "1.5rem",
              color: "#0f172a"
            }}>
              <Zap size={24} />
            </div>
            <h3 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.75rem" }}>
              Digital Tokenization
            </h3>
            <p style={{ color: "#64748b", lineHeight: 1.6, fontSize: "0.92rem" }}>
              Land deeds are minted as ERC-721 NFTs, making ownership proof instant, immutable, and easily transferable.
            </p>
          </div>

          {/* Card 3: Dispute Resolution */}
          <div className="light-card" style={{ padding: "2.5rem 2rem", borderRadius: "16px" }}>
            <div style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "1.5rem",
              color: "#0f172a"
            }}>
              <Scale size={24} />
            </div>
            <h3 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.75rem" }}>
              Dispute Resolution
            </h3>
            <p style={{ color: "#64748b", lineHeight: 1.6, fontSize: "0.92rem" }}>
              On-chain legal hearing panel allows for transparent arbitration and immediate freezing of contested parcels.
            </p>
          </div>
        </div>
      </section>

      {/* Dark CTA Banner (Matching PDF Page 1) */}
      <section style={{
        backgroundColor: "#0f172a",
        borderRadius: "20px",
        padding: "4.5rem 2rem",
        textAlign: "center",
        color: "#ffffff"
      }}>
        <h2 style={{ fontSize: "2.4rem", fontWeight: 800, color: "#ffffff", marginBottom: "1.5rem" }}>
          Ready to digitize your assets?
        </h2>
        <button
          onClick={() => onNavigate("register")}
          style={{
            backgroundColor: "#ffffff",
            color: "#0f172a",
            fontWeight: 700,
            fontSize: "1rem",
            padding: "0.85rem 2.2rem",
            borderRadius: "8px",
            border: "none",
            cursor: "pointer",
            transition: "all 0.2s ease"
          }}
        >
          Register Now
        </button>
      </section>
    </div>
  );
}

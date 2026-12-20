import React from "react";
import { BrandMark } from "./ui/Primitives";
import { DEPLOYED_CONFIG, shortenAddress } from "../utils/web3";

export default function Footer({ onNavigate, compact = false }) {
  const year = new Date().getFullYear();

  if (compact) {
    return (
      <footer
        style={{
          borderTop: "1px solid var(--rule)",
          padding: "1rem 1.5rem",
          fontSize: "0.78rem",
          color: "var(--ink-faint)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
      >
        <span>© {year} LandBlock Registry</span>
        <span className="hash" style={{ fontSize: "0.74rem" }}>
          {DEPLOYED_CONFIG?.network || "localhost"} (chain {DEPLOYED_CONFIG?.chainId || "—"})
          {DEPLOYED_CONFIG?.contracts?.LandRegistry ? `  ${shortenAddress(DEPLOYED_CONFIG.contracts.LandRegistry)}` : ""}
        </span>
      </footer>
    );
  }

  return (
    <footer className="pub-footer">
      <div className="pub-footer-inner">
        <div className="pub-footer-cols">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", marginBottom: "0.75rem" }}>
              <BrandMark size={20} />
              <span className="brand-wordmark" style={{ fontSize: "1rem" }}>LandBlock</span>
            </div>
            <p style={{ lineHeight: 1.6, maxWidth: 320, fontSize: "0.84rem" }}>
              Verifiable land title registration, registrar approval, ERC-721 deed folios, and on-chain dispute arbitration backed by Ethereum and IPFS.
            </p>
          </div>

          <div>
            <h4>Registry</h4>
            <ul>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("home")}>Overview</button></li>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("marketplace")}>Marketplace</button></li>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("register-land")}>Register land</button></li>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("titles")}>Digital titles</button></li>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("disputes")}>Disputes</button></li>
            </ul>
          </div>

          <div>
            <h4>Portals</h4>
            <ul>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("login")}>Sign in</button></li>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("register")}>Create account</button></li>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("citizen-dashboard")}>Citizen workspace</button></li>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("registrar-dashboard")}>Registrar console</button></li>
              <li><button type="button" className="footer-nav-btn" onClick={() => onNavigate?.("surveyor-dashboard")}>Surveyor console</button></li>
            </ul>
          </div>

          <div>
            <h4>Deployment reference</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.38rem", fontSize: "0.81rem" }}>
              <div>Network: <strong style={{ color: "var(--ink)" }}>{DEPLOYED_CONFIG?.network || "unconfigured"}</strong></div>
              <div>Chain ID: <span className="tabular">{DEPLOYED_CONFIG?.chainId || "—"}</span></div>
              {DEPLOYED_CONFIG?.contracts?.LandRegistry && (
                <div className="hash" style={{ fontSize: "0.75rem" }}>
                  Registry {shortenAddress(DEPLOYED_CONFIG.contracts.LandRegistry)}
                </div>
              )}
              {DEPLOYED_CONFIG?.contracts?.OwnershipNFT && (
                <div className="hash" style={{ fontSize: "0.75rem" }}>
                  Title NFT {shortenAddress(DEPLOYED_CONFIG.contracts.OwnershipNFT)}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pub-footer-bottom">
          <span>© {year} LandBlock. All records queried directly from deployed contracts and IPFS.</span>
          <span>Ethereum smart contracts · OpenZeppelin access control</span>
        </div>
      </div>
    </footer>
  );
}

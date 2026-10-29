import React from "react";
import { Building2 } from "lucide-react";

export default function Footer({ onNavigate }) {
  return (
    <footer style={{
      backgroundColor: "#ffffff",
      borderTop: "1px solid #e2e8f0",
      padding: "4rem 2rem 2rem",
      marginTop: "5rem",
      color: "#64748b",
      fontSize: "0.88rem",
    }}>
      <div style={{ maxWidth: "1350px", margin: "0 auto" }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: "2fr 1fr 1fr",
          gap: "3rem",
          marginBottom: "3.5rem",
        }}>
          {/* Col 1: Brand Info */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", marginBottom: "1rem" }}>
              <div style={{
                width: "32px",
                height: "32px",
                borderRadius: "6px",
                backgroundColor: "#0f172a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ffffff"
              }}>
                <Building2 size={18} />
              </div>
              <span style={{
                fontFamily: "var(--font-heading)",
                fontSize: "1.2rem",
                fontWeight: 800,
                color: "#0f172a",
              }}>
                LandBlock
              </span>
            </div>
            <p style={{ lineHeight: 1.6, color: "#64748b", maxWidth: "380px" }}>
              The world's first decentralized land registry system designed for governments and citizens to trade property with absolute trust.
            </p>
          </div>

          {/* Col 2: Platform Links */}
          <div>
            <h4 style={{ color: "#0f172a", fontWeight: 700, marginBottom: "1rem", fontSize: "0.92rem" }}>
              Platform
            </h4>
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              <li>
                <button
                  onClick={() => onNavigate && onNavigate("marketplace")}
                  style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: "0.88rem" }}
                >
                  Marketplace
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate && onNavigate("seller")}
                  style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: "0.88rem" }}
                >
                  Sell Land
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate && onNavigate("titles")}
                  style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: "0.88rem" }}
                >
                  Digital Titles
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate && onNavigate("disputes")}
                  style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: "0.88rem" }}
                >
                  Disputes
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Company */}
          <div>
            <h4 style={{ color: "#0f172a", fontWeight: 700, marginBottom: "1rem", fontSize: "0.92rem" }}>
              Company
            </h4>
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              <li><span style={{ cursor: "pointer" }}>About Us</span></li>
              <li><span style={{ cursor: "pointer" }}>Legal</span></li>
              <li><span style={{ cursor: "pointer" }}>Privacy Policy</span></li>
              <li><span style={{ cursor: "pointer" }}>Contact</span></li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div style={{
          borderTop: "1px solid #e2e8f0",
          paddingTop: "1.5rem",
          textAlign: "center",
          fontSize: "0.82rem",
          color: "#94a3b8",
        }}>
          © 2024 LandBlock - Civic Blockchain Registry. All rights reserved.
        </div>
      </div>
    </footer>
  );
}

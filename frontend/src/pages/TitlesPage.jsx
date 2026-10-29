import React from "react";
import { Award, ShieldCheck, QrCode, Building2, ExternalLink, Lock } from "lucide-react";
import { shortenAddress, getIPFSGatewayUrl } from "../utils/web3";

export default function TitlesPage({ parcels, wallet, currentUser, onNavigate }) {
  const userAddress = (wallet?.address || currentUser?.walletAddress || "").toLowerCase();

  // Find verified or listed properties owned by current user (meaning an ERC-721 title deed has been minted)
  const myVerifiedParcels = parcels.filter(
    (p) => userAddress && p.currentOwner.toLowerCase() === userAddress && (p.status === 1 || p.status === 3)
  );

  if (!wallet && !currentUser) {
    return (
      <div style={{ maxWidth: "600px", margin: "4rem auto", textAlign: "center", padding: "4rem 2rem" }} className="light-card">
        <div style={{
          width: "56px",
          height: "56px",
          borderRadius: "16px",
          backgroundColor: "#f1f5f9",
          border: "1px solid #e2e8f0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          margin: "0 auto 1.5rem",
          color: "#0f172a"
        }}>
          <Lock size={28} />
        </div>
        <h2 style={{ fontSize: "1.75rem", fontWeight: 800, color: "#0f172a", marginBottom: "0.75rem" }}>
          Authentication Required
        </h2>
        <p style={{ color: "#64748b", fontSize: "0.95rem", lineHeight: 1.6, marginBottom: "2rem" }}>
          Please log in to view your verified <strong>ERC-721 Digital Land Title Certificates</strong> and ownership deeds.
        </p>
        <button onClick={() => onNavigate && onNavigate("login")} className="btn-dark" style={{ padding: "0.75rem 2rem" }}>
          Log In Now
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "950px", margin: "0 auto", padding: "3rem 2rem" }}>
      {/* Header (matching PDF page 8) */}
      <div style={{ textAlign: "center", marginBottom: "3rem" }}>
        <h1 style={{ fontSize: "2.4rem", fontWeight: 800, color: "#0f172a" }}>
          Digital Land Title Certificates
        </h1>
      </div>

      {myVerifiedParcels.length === 0 ? (
        <div className="light-card" style={{
          textAlign: "center",
          padding: "5rem 2rem",
          maxWidth: "600px",
          margin: "0 auto",
          borderRadius: "16px"
        }}>
          <Award size={48} color="#94a3b8" style={{ margin: "0 auto 1.25rem" }} />
          <h3 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.5rem" }}>
            No Digital Titles Found
          </h3>
          <p style={{ color: "#64748b", fontSize: "0.92rem", lineHeight: 1.6, marginBottom: "2rem" }}>
            You do not currently hold any verified land titles in your connected wallet. Register a land parcel or buy a listed property to receive an immutable ERC-721 Deed Certificate.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "1rem" }}>
            <button onClick={() => onNavigate("marketplace")} className="btn-outline">
              Browse Marketplace
            </button>
            <button onClick={() => onNavigate("seller")} className="btn-dark">
              Register Land
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "2.5rem" }}>
          {myVerifiedParcels.map((parcel) => (
            <div
              key={parcel.parcelId}
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                borderRadius: "16px",
                padding: "3.5rem 3rem",
                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.05)",
                position: "relative",
                overflow: "hidden"
              }}
            >
              {/* Background Watermark */}
              <div style={{
                position: "absolute",
                right: "15%",
                top: "50%",
                transform: "translateY(-50%)",
                opacity: 0.03,
                pointerEvents: "none"
              }}>
                <Building2 size={280} />
              </div>

              {/* Title Header (matching PDF page 8) */}
              <div style={{ textAlign: "center", marginBottom: "3rem" }}>
                <h2 style={{
                  fontSize: "1.3rem",
                  fontWeight: 800,
                  color: "#0f172a",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: "0.75rem"
                }}>
                  STATE REVENUE DEPARTMENT & CIVIC REGISTRY
                </h2>
                <div style={{
                  display: "inline-block",
                  backgroundColor: "#10b981",
                  color: "#ffffff",
                  fontSize: "0.75rem",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  padding: "0.35rem 1rem",
                  borderRadius: "9999px"
                }}>
                  OFFICIAL DIGITAL LAND TITLE DEED
                </div>
              </div>

              {/* Certificate Details & QR (matching PDF page 8) */}
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "2rem",
                paddingTop: "1rem"
              }}>
                <div>
                  <div style={{ marginBottom: "2rem" }}>
                    <div style={{
                      fontSize: "0.75rem",
                      fontWeight: 800,
                      color: "#64748b",
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      marginBottom: "0.3rem"
                    }}>
                      PARCEL ID
                    </div>
                    <div style={{ fontSize: "1.25rem", fontWeight: 800, color: "#0f172a" }}>
                      LB-NFT-{99200 + parcel.parcelId}
                    </div>
                  </div>

                  <div>
                    <div style={{
                      fontSize: "0.75rem",
                      fontWeight: 800,
                      color: "#64748b",
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      marginBottom: "0.3rem"
                    }}>
                      LOCATION
                    </div>
                    <div style={{ fontSize: "1.1rem", fontWeight: 600, color: "#0f172a", maxWidth: "450px" }}>
                      {parcel.propertyLocation}
                    </div>
                    <div style={{ fontSize: "0.85rem", color: "#64748b", marginTop: "0.25rem" }}>
                      Area: {Number(parcel.areaSqFt).toLocaleString()} sq. ft.
                    </div>
                  </div>
                </div>

                {/* QR Code Block (matching PDF page 8) */}
                <div style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  border: "1px solid #e2e8f0",
                  padding: "1rem",
                  borderRadius: "12px",
                  backgroundColor: "#f8fafc"
                }}>
                  <div style={{
                    width: "80px",
                    height: "80px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#0f172a",
                    marginBottom: "0.5rem"
                  }}>
                    <QrCode size={70} strokeWidth={1.5} />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.3rem", color: "#10b981", fontSize: "0.72rem", fontWeight: 700 }}>
                    <ShieldCheck size={14} />
                    <span>ON-CHAIN VERIFIED</span>
                  </div>
                </div>
              </div>

              {/* Bottom Deed Links */}
              <div style={{
                marginTop: "3rem",
                paddingTop: "1.5rem",
                borderTop: "1px solid #f1f5f9",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: "0.82rem",
                color: "#64748b"
              }}>
                <div>
                  Owner: <span style={{ fontFamily: "monospace", color: "#0f172a", fontWeight: 600 }}>{shortenAddress(parcel.currentOwner)}</span>
                </div>
                {parcel.ipfsDocCID && (
                  <a
                    href={getIPFSGatewayUrl(parcel.ipfsDocCID)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "#2563eb", fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                  >
                    <span>View Official Deed on IPFS</span>
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

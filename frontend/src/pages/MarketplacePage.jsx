import React, { useState } from "react";
import { 
  Search, 
  MapPin, 
  Maximize2, 
  ExternalLink, 
  FileText, 
  CheckCircle2, 
  Building2,
  Store,
  ArrowRight
} from "lucide-react";
import confetti from "canvas-confetti";
import { shortenAddress, getIPFSGatewayUrl } from "../utils/web3";

export default function MarketplacePage({ 
  parcels, 
  wallet, 
  onBuyLand, 
  onNavigate 
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [buyingId, setBuyingId] = useState(null);

  // Filter listed parcels
  const listedParcels = parcels.filter((p) => p.status === 3);

  const filteredParcels = listedParcels.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.propertyLocation.toLowerCase().includes(q) ||
      p.currentOwner.toLowerCase().includes(q) ||
      String(p.parcelId) === q
    );
  });

  const handleBuy = async (parcel) => {
    if (!wallet) {
      alert("Please connect your MetaMask wallet or log in to buy this land.");
      return;
    }
    setBuyingId(parcel.parcelId);
    try {
      await onBuyLand(parcel.parcelId, parcel.priceWei || "0");
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });
      alert(`🎉 Congratulations! You have successfully purchased Parcel #${parcel.parcelId}. The ERC-721 Digital Title Deed has been transferred to your wallet.`);
    } catch (err) {
      alert("Purchase failed: " + err.message);
    } finally {
      setBuyingId(null);
    }
  };

  // Sample realistic land images for display
  const sampleImages = [
    "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=700&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=700&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=700&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1524813686514-a57563d77d61?w=700&auto=format&fit=crop&q=80"
  ];

  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto", padding: "3rem 2rem" }}>
      {/* Header (matching PDF page 4) */}
      <div style={{ marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2.4rem", fontWeight: 800, color: "#0f172a", marginBottom: "0.5rem" }}>
          Property Marketplace
        </h1>
        <p style={{ color: "#64748b", fontSize: "1rem" }}>
          Securely browse and purchase verified land titles on the blockchain.
        </p>
      </div>

      {/* Guest Browsing Mode Alert */}
      {!currentUser && !wallet && (
        <div style={{
          backgroundColor: "#f8fafc",
          border: "1px solid #cbd5e1",
          borderRadius: "12px",
          padding: "1.1rem 1.5rem",
          marginBottom: "2.5rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "1rem",
          boxShadow: "0 1px 2px rgba(0,0,0,0.03)"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
            <div style={{
              width: "38px",
              height: "38px",
              borderRadius: "8px",
              backgroundColor: "#e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#0f172a"
            }}>
              <Lock size={19} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#0f172a" }}>
                Guest Browsing Mode
              </div>
              <div style={{ fontSize: "0.85rem", color: "#64748b" }}>
                You are viewing properties as a guest. Sign in to buy land or manage deeds.
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.6rem" }}>
            <button
              onClick={() => onNavigate && onNavigate("login")}
              className="btn-dark"
              style={{ padding: "0.55rem 1.25rem", fontSize: "0.85rem" }}
            >
              Log In
            </button>
            <button
              onClick={() => onNavigate && onNavigate("register")}
              className="btn-outline"
              style={{ padding: "0.55rem 1.25rem", fontSize: "0.85rem" }}
            >
              Register
            </button>
          </div>
        </div>
      )}

      {/* Search Bar (matching PDF page 4) */}
      <div style={{
        display: "flex",
        alignItems: "center",
        backgroundColor: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: "10px",
        padding: "0.4rem 0.5rem 0.4rem 1.25rem",
        marginBottom: "3rem",
        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)"
      }}>
        <Search size={18} color="#94a3b8" style={{ marginRight: "0.75rem" }} />
        <input
          type="text"
          placeholder="Search by Survey Number, Location..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            flex: 1,
            border: "none",
            outline: "none",
            fontSize: "0.95rem",
            color: "#0f172a",
            fontFamily: "var(--font-body)"
          }}
        />
        <button
          className="btn-dark"
          style={{ padding: "0.65rem 1.5rem", borderRadius: "8px" }}
        >
          Search
        </button>
      </div>

      {/* Parcels Grid or Empty State */}
      {filteredParcels.length === 0 ? (
        <div className="light-card" style={{
          textAlign: "center",
          padding: "5rem 2rem",
          maxWidth: "600px",
          margin: "0 auto",
          borderRadius: "16px"
        }}>
          <div style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            backgroundColor: "#f1f5f9",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#64748b",
            marginBottom: "1.25rem"
          }}>
            <Store size={26} />
          </div>
          <h3 style={{ fontSize: "1.3rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.5rem" }}>
            No Verified Properties Listed Yet
          </h3>
          <p style={{ color: "#64748b", fontSize: "0.92rem", lineHeight: 1.6, marginBottom: "2rem" }}>
            No lands have been registered or listed for sale on the blockchain yet. Be the first citizen to register a property or submit an application!
          </p>
          <button
            onClick={() => onNavigate && onNavigate("seller")}
            className="btn-dark"
            style={{ padding: "0.75rem 1.8rem", borderRadius: "8px" }}
          >
            Register Your First Land
          </button>
        </div>
      ) : (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
          gap: "2rem",
        }}>
          {filteredParcels.map((parcel, idx) => {
            const imgUrl = sampleImages[idx % sampleImages.length];
            return (
              <div
                key={parcel.parcelId}
                className="light-card"
                style={{
                  borderRadius: "16px",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {/* Image & Top Badges (matching PDF page 4) */}
                <div style={{ position: "relative", height: "190px", backgroundColor: "#e2e8f0" }}>
                  <img
                    src={imgUrl}
                    alt={parcel.propertyLocation}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <div style={{
                    position: "absolute",
                    top: "12px",
                    left: "12px",
                    display: "flex",
                    gap: "0.5rem"
                  }}>
                    <span style={{
                      backgroundColor: "rgba(255, 255, 255, 0.95)",
                      color: "#0f172a",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      padding: "0.25rem 0.65rem",
                      borderRadius: "9999px"
                    }}>
                      {parcel.propertyType || "Residential Plot"}
                    </span>
                    <span style={{
                      backgroundColor: "rgba(16, 185, 129, 0.95)",
                      color: "#ffffff",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      padding: "0.25rem 0.65rem",
                      borderRadius: "9999px",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem"
                    }}>
                      <CheckCircle2 size={12} />
                      <span>Verified</span>
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div style={{ padding: "1.5rem", display: "flex", flexDirection: "column", flex: 1 }}>
                  <h3 style={{
                    fontSize: "1.1rem",
                    fontWeight: 700,
                    color: "#0f172a",
                    marginBottom: "0.4rem",
                    lineHeight: 1.3
                  }}>
                    {parcel.propertyLocation}
                  </h3>

                  <div style={{
                    color: "#64748b",
                    fontSize: "0.85rem",
                    marginBottom: "1.25rem",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.35rem"
                  }}>
                    <Maximize2 size={14} />
                    <span>{Number(parcel.areaSqFt).toLocaleString()} sq. ft.</span>
                  </div>

                  {/* Price & View Deed */}
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    marginBottom: "1.25rem",
                    paddingTop: "0.75rem",
                    borderTop: "1px solid #f1f5f9"
                  }}>
                    <div>
                      <div style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        color: "#94a3b8",
                        letterSpacing: "0.05em",
                        textTransform: "uppercase"
                      }}>
                        CURRENT PRICE
                      </div>
                      <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#0f172a" }}>
                        {parcel.priceEth || "0"} ETH
                      </div>
                    </div>

                    {parcel.ipfsDocCID && (
                      <a
                        href={getIPFSGatewayUrl(parcel.ipfsDocCID)}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem",
                          fontSize: "0.82rem",
                          color: "#2563eb",
                          fontWeight: 600,
                          textDecoration: "none"
                        }}
                      >
                        <FileText size={15} />
                        <span>View Deed</span>
                      </a>
                    )}
                  </div>

                  {/* Buy Land Button */}
                  <button
                    onClick={() => handleBuy(parcel)}
                    disabled={buyingId === parcel.parcelId}
                    className="btn-dark"
                    style={{ width: "100%", padding: "0.75rem", borderRadius: "8px" }}
                  >
                    {buyingId === parcel.parcelId ? "Confirming in Wallet..." : "Buy Land"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import React, { useState } from "react";
import { 
  PlusCircle, 
  UploadCloud, 
  FileText, 
  Maximize2, 
  Tag, 
  ExternalLink, 
  Clock, 
  CheckCircle2, 
  XCircle,
  AlertTriangle,
  Building2,
  DollarSign
} from "lucide-react";
import { STATUS_LABELS, getIPFSGatewayUrl, shortenAddress } from "../utils/web3";

export default function SellerPage({ 
  parcels, 
  wallet, 
  currentUser,
  onRegisterLand, 
  onListForSale, 
  onDelistLand 
}) {
  const [activeTab, setActiveTab] = useState("register"); // "register" or "myProperties"

  // Form State
  const [propertyLocation, setPropertyLocation] = useState("");
  const [areaSqFt, setAreaSqFt] = useState("");
  const [surveyNo, setSurveyNo] = useState("");
  const [propertyType, setPropertyType] = useState("Residential Plot");
  const [uploadedFile, setUploadedFile] = useState(null);
  const [ipfsDocCID, setIpfsDocCID] = useState("");
  const [uploadingIPFS, setUploadingIPFS] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Listing Modal State
  const [listingParcel, setListingParcel] = useState(null);
  const [listingPriceEth, setListingPriceEth] = useState("");
  const [isListing, setIsListing] = useState(false);

  // Filter properties owned by user's wallet
  const userAddress = (wallet?.address || currentUser?.walletAddress || "").toLowerCase();
  const myProperties = parcels.filter(
    (p) => userAddress && p.currentOwner.toLowerCase() === userAddress
  );

  // Handle Document Upload
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadedFile(file);
    setUploadingIPFS(true);
    try {
      const formData = new FormData();
      formData.append("document", file);

      const res = await fetch("/api/ipfs/upload-file", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "IPFS Upload failed");
      }
      setIpfsDocCID(data.cid);
    } catch (err) {
      alert("Document upload failed: " + err.message);
    } finally {
      setUploadingIPFS(false);
    }
  };

  // Submit Application
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!propertyLocation || !areaSqFt) {
      alert("Please provide the complete address and area in sq. ft.");
      return;
    }
    if (!ipfsDocCID) {
      alert("Please upload the official title deed document.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onRegisterLand({
        ipfsDocCID,
        propertyLocation: `${propertyLocation}${surveyNo ? ` (Survey No: ${surveyNo})` : ""}`,
        areaSqFt: Number(areaSqFt),
        propertyType,
      });

      alert("✅ Land registration submitted successfully! It is now pending Government Registrar verification.");
      setPropertyLocation("");
      setAreaSqFt("");
      setSurveyNo("");
      setUploadedFile(null);
      setIpfsDocCID("");
      setActiveTab("myProperties");
    } catch (err) {
      alert("Registration failed: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm List
  const handleConfirmList = async () => {
    if (!listingPriceEth || Number(listingPriceEth) <= 0) {
      alert("Please enter a valid ETH price.");
      return;
    }
    setIsListing(true);
    try {
      await onListForSale(listingParcel.parcelId, listingPriceEth);
      alert(`✅ Parcel #${listingParcel.parcelId} is now LISTED FOR SALE on the marketplace!`);
      setListingParcel(null);
      setListingPriceEth("");
    } catch (err) {
      alert("Listing failed: " + err.message);
    } finally {
      setIsListing(false);
    }
  };

  // Auth Guard: If not signed in with verified account, block access
  if (!wallet && !currentUser) {
    return (
      <div style={{ maxWidth: "620px", margin: "4rem auto", textAlign: "center", padding: "4rem 2.5rem" }} className="light-card">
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
          You must be logged in with a verified <strong>Citizen or Land Owner</strong> account to register properties or list parcels for sale on the blockchain.
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: "1rem" }}>
          <button onClick={() => onNavigate && onNavigate("login")} className="btn-dark" style={{ padding: "0.75rem 1.8rem" }}>
            Log In to Continue
          </button>
          <button onClick={() => onNavigate && onNavigate("register")} className="btn-outline" style={{ padding: "0.75rem 1.8rem" }}>
            Register New Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "860px", margin: "0 auto", padding: "3rem 2rem" }}>
      {/* Header (matching PDF page 7) */}
      <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2.2rem", fontWeight: 800, color: "#0f172a", marginBottom: "1.25rem" }}>
          Seller Studio
        </h1>

        {/* Tabs */}
        <div className="tabs-pill">
          <button
            onClick={() => setActiveTab("register")}
            className={`tab-btn ${activeTab === "register" ? "active" : ""}`}
          >
            + Register New Land
          </button>
          <button
            onClick={() => setActiveTab("myProperties")}
            className={`tab-btn ${activeTab === "myProperties" ? "active" : ""}`}
          >
            My Properties {myProperties.length > 0 && `(${myProperties.length})`}
          </button>
        </div>
      </div>

      {/* Tab 1: Form (matching PDF page 7) */}
      {activeTab === "register" && (
        <div className="light-card" style={{ padding: "2.5rem 2rem", borderRadius: "16px" }}>
          <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "1.75rem" }}>
            Land Registration Application
          </h2>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.4rem" }}>
            {/* Property Location */}
            <div>
              <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                Property Location
              </label>
              <input
                type="text"
                placeholder="Complete Address"
                value={propertyLocation}
                onChange={(e) => setPropertyLocation(e.target.value)}
                className="input-field"
                required
              />
            </div>

            {/* Row: Area & Survey No */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.25rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                  Area (Sq. Ft.)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 2450"
                  value={areaSqFt}
                  onChange={(e) => setAreaSqFt(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                  Survey No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. 104/A"
                  value={surveyNo}
                  onChange={(e) => setSurveyNo(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            {/* Upload Box (matching PDF page 7) */}
            <div>
              <div style={{
                border: "2px dashed #cbd5e1",
                borderRadius: "12px",
                padding: "2.5rem 1.5rem",
                textAlign: "center",
                backgroundColor: "#f8fafc",
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}>
                <input
                  type="file"
                  id="deedUpload"
                  accept=".pdf,image/*"
                  onChange={handleFileUpload}
                  style={{ display: "none" }}
                />
                <label htmlFor="deedUpload" style={{ cursor: "pointer", display: "block" }}>
                  <div style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "10px",
                    backgroundColor: "#f1f5f9",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#0f172a",
                    marginBottom: "1rem"
                  }}>
                    <UploadCloud size={24} />
                  </div>
                  <div style={{ fontSize: "1rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
                    {uploadingIPFS ? "Uploading deed to IPFS..." : ipfsDocCID ? "Deed Attached Successfully ✓" : "Upload Official Title Deed"}
                  </div>
                  <div style={{ fontSize: "0.82rem", color: "#64748b" }}>
                    {ipfsDocCID ? `CID: ${ipfsDocCID.substring(0, 22)}...` : "PDF, JPEG, PNG deed scan up to 25MB"}
                  </div>
                </label>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || uploadingIPFS}
              className="btn-dark"
              style={{
                width: "100%",
                padding: "0.85rem",
                borderRadius: "8px",
                fontSize: "0.95rem",
                marginTop: "0.5rem"
              }}
            >
              {isSubmitting ? "Submitting Application..." : "Submit for Government Verification"}
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: My Properties */}
      {activeTab === "myProperties" && (
        <div>
          {myProperties.length === 0 ? (
            <div className="light-card" style={{ textAlign: "center", padding: "4rem 2rem", borderRadius: "16px" }}>
              <Building2 size={42} color="#94a3b8" style={{ margin: "0 auto 1rem" }} />
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.5rem" }}>
                No Properties In Your Portfolio
              </h3>
              <p style={{ color: "#64748b", fontSize: "0.9rem", marginBottom: "1.5rem" }}>
                You have not registered any land or received any title deeds yet.
              </p>
              <button onClick={() => setActiveTab("register")} className="btn-dark" style={{ padding: "0.65rem 1.4rem" }}>
                Register a Property
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              {myProperties.map((p) => (
                <div key={p.parcelId} className="light-card" style={{ padding: "1.5rem", borderRadius: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                        <span style={{ fontWeight: 800, color: "#0f172a" }}>Parcel #{p.parcelId}</span>
                        {p.status === 0 && <span className="badge-tag">Pending Verification</span>}
                        {p.status === 1 && <span className="badge-verified"><CheckCircle2 size={13} /> Verified</span>}
                        {p.status === 2 && <span style={{ color: "#ef4444", fontSize: "0.8rem", fontWeight: 700 }}>Rejected</span>}
                        {p.status === 3 && <span className="badge-verified" style={{ backgroundColor: "#eff6ff", color: "#1d4ed8" }}>Listed ({p.priceEth} ETH)</span>}
                        {p.status === 4 && <span style={{ color: "#b91c1c", fontSize: "0.8rem", fontWeight: 700 }}>Disputed</span>}
                      </div>
                      <div style={{ color: "#334155", fontSize: "0.95rem", fontWeight: 600 }}>{p.propertyLocation}</div>
                      <div style={{ color: "#64748b", fontSize: "0.85rem" }}>{Number(p.areaSqFt).toLocaleString()} sq. ft.</div>
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      {p.status === 1 && (
                        <button
                          onClick={() => setListingParcel(p)}
                          className="btn-dark"
                          style={{ padding: "0.45rem 0.9rem", fontSize: "0.85rem", borderRadius: "6px" }}
                        >
                          List for Sale
                        </button>
                      )}
                      {p.status === 3 && (
                        <button
                          onClick={() => onDelistLand(p.parcelId)}
                          className="btn-outline"
                          style={{ padding: "0.45rem 0.9rem", fontSize: "0.85rem", borderRadius: "6px" }}
                        >
                          Delist
                        </button>
                      )}
                      {p.ipfsDocCID && (
                        <a
                          href={getIPFSGatewayUrl(p.ipfsDocCID)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-outline"
                          style={{ padding: "0.45rem 0.75rem", fontSize: "0.85rem", borderRadius: "6px" }}
                        >
                          <FileText size={15} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Listing Modal */}
      {listingParcel && (
        <div style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(0, 0, 0, 0.4)",
          backdropFilter: "blur(4px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 200,
          padding: "1rem"
        }}>
          <div className="light-card" style={{ maxWidth: "440px", width: "100%", padding: "2rem", borderRadius: "16px" }}>
            <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.4rem" }}>
              List Parcel #{listingParcel.parcelId} for Sale
            </h3>
            <p style={{ color: "#64748b", fontSize: "0.85rem", marginBottom: "1.5rem" }}>
              Set your asking price in ETH for the public marketplace.
            </p>

            <div style={{ marginBottom: "1.5rem" }}>
              <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                Price in ETH
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 5.5"
                value={listingPriceEth}
                onChange={(e) => setListingPriceEth(e.target.value)}
                className="input-field"
              />
            </div>

            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button onClick={() => setListingParcel(null)} className="btn-outline" style={{ flex: 1 }}>
                Cancel
              </button>
              <button onClick={handleConfirmList} disabled={isListing} className="btn-dark" style={{ flex: 1 }}>
                {isListing ? "Listing..." : "Confirm Listing"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

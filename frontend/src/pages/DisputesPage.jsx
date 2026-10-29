import React, { useState } from "react";
import { 
  Lock,
  Scale, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  FileText, 
  ExternalLink,
  UploadCloud
} from "lucide-react";
import { shortenAddress, getIPFSGatewayUrl } from "../utils/web3";

export default function DisputesPage({ 
  disputes = [], 
  wallet, 
  currentUser,
  onNavigate,
  onRaiseDispute, 
  onDismissDispute, 
  onUpholdDispute 
}) {
  const [activeTab, setActiveTab] = useState("file"); // "file" or "hearing"
  const [targetParcelId, setTargetParcelId] = useState("");
  const [legalReason, setLegalReason] = useState("");
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [evidenceCID, setEvidenceCID] = useState("");
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegistrar = currentUser?.role === "registrar" || wallet?.isRegistrar;

  // Handle Evidence File Upload to IPFS
  const handleEvidenceUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setEvidenceFile(file);
    setUploadingEvidence(true);
    try {
      const formData = new FormData();
      formData.append("document", file);

      const res = await fetch("/api/ipfs/upload-file", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Evidence upload failed");
      }
      setEvidenceCID(data.cid);
    } catch (err) {
      alert("Evidence upload failed: " + err.message);
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!targetParcelId || !legalReason) {
      alert("Please provide the Target Parcel ID and your legal reason.");
      return;
    }

    // Extract numerical ID if entered as LB-NFT-XXXXX
    const numId = targetParcelId.replace(/\D/g, "");
    if (!numId) {
      alert("Please enter a valid numeric Parcel ID.");
      return;
    }

    // Use uploaded CID or a placeholder if no evidence uploaded
    const finalEvidenceCID = evidenceCID || "QmNoEvidenceProvided";

    setIsSubmitting(true);
    try {
      await onRaiseDispute(Number(numId), legalReason, finalEvidenceCID);
      alert(`⚠️ Dispute raised successfully! Parcel #${numId} is now FROZEN on-chain.`);
      setTargetParcelId("");
      setLegalReason("");
      setEvidenceFile(null);
      setEvidenceCID("");
      setActiveTab("hearing");
    } catch (err) {
      alert("Dispute submission failed: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Active disputes (PENDING or UNDER_INVESTIGATION)
  const activeDisputes = disputes.filter(
    (d) => d.status === "PENDING" || d.status === "UNDER_INVESTIGATION" || d.status === "OPEN"
  );

  // Auth Guard: Only authenticated users can file/view legal disputes
  if (!wallet && !currentUser) {
    return (
      <div style={{ maxWidth: "620px", margin: "4rem auto", textAlign: "center", padding: "4rem 2.5rem" }} className="light-card">
        <div style={{
          width: "56px",
          height: "56px",
          borderRadius: "16px",
          backgroundColor: "#fef2f2",
          border: "1px solid #fee2e2",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          margin: "0 auto 1.5rem",
          color: "#ef4444"
        }}>
          <Lock size={28} />
        </div>
        <h2 style={{ fontSize: "1.75rem", fontWeight: 800, color: "#0f172a", marginBottom: "0.75rem" }}>
          Authentication Required
        </h2>
        <p style={{ color: "#64748b", fontSize: "0.95rem", lineHeight: 1.6, marginBottom: "2rem" }}>
          You must be logged in with a verified account to file an on-chain property dispute or access legal arbitration hearings.
        </p>
        <button onClick={() => onNavigate && onNavigate("login")} className="btn-dark" style={{ padding: "0.75rem 2rem" }}>
          Log In to Access
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "860px", margin: "0 auto", padding: "3rem 2rem" }}>
      {/* Title (matching PDF page 2) */}
      <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem", marginBottom: "1.25rem" }}>
          <Scale size={28} color="#ef4444" />
          <h1 style={{ fontSize: "2.2rem", fontWeight: 800, color: "#0f172a" }}>
            Disputes & Arbitration Center
          </h1>
        </div>

        {/* Tabs (matching PDF page 2) */}
        <div className="tabs-pill">
          <button
            onClick={() => setActiveTab("file")}
            className={`tab-btn ${activeTab === "file" ? "active" : ""}`}
          >
            File a Dispute
          </button>
          <button
            onClick={() => setActiveTab("hearing")}
            className={`tab-btn ${activeTab === "hearing" ? "active" : ""}`}
          >
            Hearing Panel {activeDisputes.length > 0 && `(${activeDisputes.length})`}
          </button>
        </div>
      </div>

      {/* Tab 1: Form (matching PDF page 2) */}
      {activeTab === "file" && (
        <div className="light-card" style={{
          padding: "2.5rem 2rem",
          borderRadius: "16px",
          borderTop: "3px solid #ef4444"
        }}>
          <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#b91c1c", marginBottom: "1.75rem" }}>
            Contest a Property Registration
          </h2>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.4rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                Target Parcel ID
              </label>
              <input
                type="text"
                placeholder="LB-NFT-XXXXX (e.g. 1)"
                value={targetParcelId}
                onChange={(e) => setTargetParcelId(e.target.value)}
                className="input-field"
                required
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                Legal Reason / Claim Statement
              </label>
              <textarea
                placeholder="Detail your claim with legal grounds and supporting facts..."
                value={legalReason}
                onChange={(e) => setLegalReason(e.target.value)}
                className="input-field"
                rows={5}
                required
              />
            </div>

            {/* Evidence Upload */}
            <div>
              <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                Upload Evidence Document <span style={{ color: "#94a3b8", fontWeight: 400 }}>(Optional — Court order, prior deed, etc.)</span>
              </label>
              <div style={{
                border: "2px dashed #fca5a5",
                borderRadius: "12px",
                padding: "1.5rem 1rem",
                textAlign: "center",
                backgroundColor: "#fff7f7",
                cursor: "pointer",
              }}>
                <input
                  type="file"
                  id="evidenceUpload"
                  accept=".pdf,image/*"
                  onChange={handleEvidenceUpload}
                  style={{ display: "none" }}
                />
                <label htmlFor="evidenceUpload" style={{ cursor: "pointer", display: "block" }}>
                  <UploadCloud size={28} color={evidenceCID ? "#10b981" : "#ef4444"} style={{ margin: "0 auto 0.5rem" }} />
                  <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "#0f172a" }}>
                    {uploadingEvidence
                      ? "Uploading evidence to IPFS..."
                      : evidenceCID
                      ? `✓ Evidence uploaded (CID: ${evidenceCID.substring(0, 16)}...)`
                      : "Click to upload evidence (PDF, JPG, PNG)"}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "0.25rem" }}>
                    {evidenceFile ? evidenceFile.name : "Court orders, deeds, heirship docs up to 25MB"}
                  </div>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || uploadingEvidence}
              className="btn-danger"
              style={{
                width: "100%",
                padding: "0.85rem",
                borderRadius: "8px",
                fontSize: "0.95rem",
                marginTop: "0.5rem"
              }}
            >
              <Scale size={18} />
              <span>{isSubmitting ? "Freezing Parcel on Blockchain..." : "File Legal Dispute & Freeze Parcel"}</span>
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: Hearing Panel */}
      {activeTab === "hearing" && (
        <div>
          {activeDisputes.length === 0 ? (
            <div className="light-card" style={{ textAlign: "center", padding: "4rem 2rem", borderRadius: "16px" }}>
              <CheckCircle2 size={40} color="#10b981" style={{ margin: "0 auto 1rem" }} />
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.4rem" }}>
                No Active Property Disputes
              </h3>
              <p style={{ color: "#64748b", fontSize: "0.88rem" }}>
                All registered parcels have clear titles without contested claims.
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              {activeDisputes.map((d) => (
                <div key={d.disputeId} className="light-card" style={{ padding: "1.5rem", borderRadius: "12px", borderLeft: "3px solid #ef4444" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.3rem" }}>
                        <span style={{ fontWeight: 800, color: "#0f172a" }}>Dispute #{d.disputeId}</span>
                        <span style={{ color: "#b91c1c", fontSize: "0.8rem", fontWeight: 700, backgroundColor: "#fef2f2", padding: "0.2rem 0.5rem", borderRadius: "9999px" }}>
                          Frozen Parcel #{d.parcelId}
                        </span>
                        {d.status === "UNDER_INVESTIGATION" && (
                          <span style={{ color: "#92400e", fontSize: "0.78rem", fontWeight: 700, backgroundColor: "#fef3c7", padding: "0.2rem 0.5rem", borderRadius: "9999px" }}>
                            Under Investigation
                          </span>
                        )}
                      </div>
                      <div style={{ color: "#334155", fontSize: "0.92rem", lineHeight: 1.5, marginBottom: "0.5rem" }}>
                        "{d.reason}"
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "#64748b", display: "flex", gap: "1rem" }}>
                        <span>Claimant: {shortenAddress(d.claimant)}</span>
                        {d.evidenceCID && d.evidenceCID !== "QmNoEvidenceProvided" && (
                          <a
                            href={getIPFSGatewayUrl(d.evidenceCID)}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "#2563eb", fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                          >
                            <FileText size={13} />
                            <span>View Evidence</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Official Actions */}
                    {isRegistrar && (
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button
                          onClick={() => onDismissDispute(d.disputeId, d.parcelId)}
                          className="btn-outline"
                          style={{ padding: "0.4rem 0.8rem", fontSize: "0.82rem", borderRadius: "6px" }}
                        >
                          Dismiss (Unfreeze)
                        </button>
                        <button
                          onClick={() => {
                            const rightful = prompt("Enter rightful owner wallet address to reassign title:");
                            if (rightful) onUpholdDispute(d.disputeId, d.parcelId, rightful);
                          }}
                          className="btn-danger"
                          style={{ padding: "0.4rem 0.8rem", fontSize: "0.82rem", borderRadius: "6px" }}
                        >
                          Uphold (Reassign)
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

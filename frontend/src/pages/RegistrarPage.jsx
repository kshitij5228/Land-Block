import React, { useState } from "react";
import { 
  ShieldCheck, 
  Check, 
  X, 
  FileText, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle 
} from "lucide-react";
import { getIPFSGatewayUrl, shortenAddress } from "../utils/web3";

export default function RegistrarPage({ 
  parcels, 
  wallet, 
  onVerifyLand, 
  onRejectLand 
}) {
  const [rejectingParcel, setRejectingParcel] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [processingId, setProcessingId] = useState(null);

  // Filter pending parcels (status 0)
  const pendingParcels = parcels.filter((p) => p.status === 0);

  const handleApprove = async (parcel) => {
    if (!confirm(`Are you sure you want to approve Parcel #${parcel.parcelId} and issue an official ERC-721 Digital Title Deed NFT?`)) {
      return;
    }
    setProcessingId(parcel.parcelId);
    try {
      const metadataURI = `ipfs://${parcel.ipfsDocCID}`;
      await onVerifyLand(parcel.parcelId, metadataURI);
      alert(`✅ Parcel #${parcel.parcelId} approved! Official ERC-721 title deed minted.`);
    } catch (err) {
      alert("Approval failed: " + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectReason) {
      alert("Please provide the legal ground for rejection.");
      return;
    }
    setProcessingId(rejectingParcel.parcelId);
    try {
      await onRejectLand(rejectingParcel.parcelId, rejectReason);
      alert(`❌ Parcel #${rejectingParcel.parcelId} rejected.`);
      setRejectingParcel(null);
      setRejectReason("");
    } catch (err) {
      alert("Rejection failed: " + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div style={{ maxWidth: "1150px", margin: "0 auto", padding: "3rem 2rem" }}>
      {/* Title (matching PDF page 6) */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "2.5rem" }}>
        <div style={{
          width: "42px",
          height: "42px",
          borderRadius: "10px",
          backgroundColor: "#f8fafc",
          border: "1px solid #e2e8f0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#0f172a"
        }}>
          <ShieldCheck size={24} />
        </div>
        <h1 style={{ fontSize: "2rem", fontWeight: 800, color: "#0f172a" }}>
          Registrar Verification Portal
        </h1>
      </div>

      {/* Table Card (matching PDF page 6) */}
      <div className="light-card" style={{ borderRadius: "16px", overflow: "hidden" }}>
        <div style={{ padding: "1.5rem 1.75rem", borderBottom: "1px solid #e2e8f0" }}>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 700, color: "#0f172a" }}>
            Pending Applications
          </h2>
        </div>

        {pendingParcels.length === 0 ? (
          <div style={{ textAlign: "center", padding: "4rem 2rem", color: "#64748b" }}>
            <CheckCircle2 size={36} color="#10b981" style={{ margin: "0 auto 0.75rem" }} />
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
              All Applications Cleared
            </h3>
            <p style={{ fontSize: "0.88rem" }}>
              There are currently no pending land registration submissions waiting for verification.
            </p>
          </div>
        ) : (
          <table className="light-table">
            <thead>
              <tr>
                <th>App ID</th>
                <th>Applicant</th>
                <th>Location</th>
                <th>Deed Document</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingParcels.map((parcel) => (
                <tr key={parcel.parcelId}>
                  <td style={{ fontWeight: 700, color: "#0f172a" }}>
                    APP-{5500 + parcel.parcelId}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{shortenAddress(parcel.currentOwner)}</div>
                    <div style={{ fontSize: "0.78rem", color: "#64748b" }}>Citizen</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{parcel.propertyLocation}</div>
                    <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{Number(parcel.areaSqFt).toLocaleString()} sq. ft.</div>
                  </td>
                  <td>
                    {parcel.ipfsDocCID ? (
                      <a
                        href={getIPFSGatewayUrl(parcel.ipfsDocCID)}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem",
                          color: "#2563eb",
                          fontSize: "0.85rem",
                          fontWeight: 600,
                          textDecoration: "none"
                        }}
                      >
                        <FileText size={15} />
                        <span>Inspect IPFS Deed</span>
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span style={{ color: "#94a3b8" }}>No document</span>
                    )}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "0.5rem" }}>
                      <button
                        onClick={() => handleApprove(parcel)}
                        disabled={processingId === parcel.parcelId}
                        className="btn-success"
                        style={{ padding: "0.45rem 1rem", borderRadius: "6px" }}
                      >
                        <Check size={15} />
                        <span>Approve</span>
                      </button>
                      <button
                        onClick={() => setRejectingParcel(parcel)}
                        disabled={processingId === parcel.parcelId}
                        className="btn-danger"
                        style={{ padding: "0.45rem 1rem", borderRadius: "6px" }}
                      >
                        <X size={15} />
                        <span>Reject</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Reject Modal */}
      {rejectingParcel && (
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
              Reject Parcel #{rejectingParcel.parcelId}
            </h3>
            <p style={{ color: "#64748b", fontSize: "0.85rem", marginBottom: "1.5rem" }}>
              Specify the legal ground or missing documentation for official records.
            </p>

            <textarea
              placeholder="e.g. Mismatched survey numbers or illegible deed scan..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="input-field"
              rows={4}
              style={{ marginBottom: "1.5rem" }}
            />

            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button onClick={() => setRejectingParcel(null)} className="btn-outline" style={{ flex: 1 }}>
                Cancel
              </button>
              <button onClick={handleConfirmReject} className="btn-danger" style={{ flex: 1 }}>
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

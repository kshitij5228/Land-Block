import React, { useState, useEffect } from "react";
import { Compass, FileText, ExternalLink, UploadCloud, Loader2, Trash2 } from "lucide-react";
import { MetricStrip, StatusTag, EmptyBlock, Notice } from "../components/ui/Primitives";
import {
  shortenAddress,
  cleanLocationText,
  extractSurveyNumber,
  formatDate,
  getIPFSGatewayUrl,
  shortenHash,
} from "../utils/web3";
import { formatApplicationId } from "../utils/constants";
import { useToast } from "../components/ui/ToastProvider";

export default function SurveyorPage({ activeView = "dashboard", parcels, wallet, onNavigate }) {
  const { showToast } = useToast();
  const [selected, setSelected] = useState(null);
  const [applicant, setApplicant] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState("");

  const pending = parcels.filter((p) => p.status === 0);

  useEffect(() => {
    if (activeView === "details" && !selected && pending.length > 0) setSelected(pending[0]);
  }, [activeView, pending, selected]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setApplicant(null);
    fetch(`/api/auth/me/${encodeURIComponent(selected.currentOwner)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d?.success) setApplicant(d.user); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [selected]);

  const uploadSitePhotos = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (!files.length) return;
    setUploading(true);
    try {
      const added = [];
      for (const file of files) {
        if (!file.type.startsWith("image/")) continue;
        const fd = new FormData();
        fd.append("document", file);
        const res = await fetch("/api/ipfs/upload-file", { method: "POST", body: fd });
        const data = await res.json();
        if (res.ok && data.success) added.push({ name: file.name, cid: data.cid, previewUrl: URL.createObjectURL(file) });
      }
      setPhotos((p) => [...p, ...added].slice(0, 4));
      if (added.length) showToast("Site photo uploaded to IPFS (report persistence API not implemented).", "info");
    } catch (err) {
      showToast(`Upload failed: ${err.message}`, "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const gapNotice = (
    <Notice tone="warn" style={{ marginBottom: "1.35rem" }}>
      <span>
        <strong>Integration scope:</strong> LandAccessControl defines INSPECTOR_ROLE, but assignment, start-inspection, and inspection-report persistence APIs are not implemented in the backend or smart contracts. This view shows live pending parcels read-only without registrar approval rights.
      </span>
    </Notice>
  );

  if (activeView === "reports") {
    return (
      <div>
        <div className="pg-head">
          <div>
            <h1 className="pg-title">Inspection reports</h1>
            <p className="pg-desc">Field survey findings attached to parcel filings.</p>
          </div>
        </div>
        {gapNotice}
        <div className="panel">
          <EmptyBlock
            icon={<FileText size={24} />}
            title="Report storage is unavailable"
            description="Submitted inspection reports require a backend persistence endpoint or smart contract mapping that is not yet implemented."
            action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate("surveyor-inspections")}>Open pending queue</button>}
          />
        </div>
      </div>
    );
  }

  if (activeView === "details") {
    return (
      <div>
        <div className="pg-head">
          <div>
            <h1 className="pg-title">Inspection details</h1>
            <p className="pg-desc">Read-only parcel dossier and draft field notes workspace.</p>
          </div>
          <select
            className="select"
            style={{ width: "auto", minWidth: 230 }}
            value={selected?.parcelId || ""}
            onChange={(e) => setSelected(parcels.find((p) => String(p.parcelId) === e.target.value) || null)}
            aria-label="Select parcel to inspect"
          >
            <option value="">Select a parcel</option>
            {parcels.map((p) => <option key={p.parcelId} value={p.parcelId}>#{p.parcelId} — {cleanLocationText(p.propertyLocation)}</option>)}
          </select>
        </div>

        {gapNotice}

        {!selected ? (
          <div className="panel">
            <EmptyBlock icon={<Compass size={24} />} title="Select a parcel" description="Choose a parcel from the selector above or from the pending inspection queue." />
          </div>
        ) : (
          <div className="split-main-rail">
            <section>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, paddingBottom: "0.75rem", borderBottom: "1px solid var(--rule)" }}>
                <h2 style={{ fontSize: "1.08rem", fontWeight: 600 }}>
                  {formatApplicationId(selected.parcelId)} — {cleanLocationText(selected.propertyLocation)}
                </h2>
                <StatusTag status={selected.status} />
              </div>
              <dl className="dl-rows">
                <div className="dl-row"><dt>Survey number</dt><dd>{extractSurveyNumber(selected.propertyLocation)}</dd></div>
                <div className="dl-row"><dt>Land area</dt><dd className="tabular">{Number(selected.areaSqFt).toLocaleString()} sq. ft.</dd></div>
                <div className="dl-row"><dt>Applicant name</dt><dd>{applicant?.fullName || "No off-chain profile"}</dd></div>
                <div className="dl-row"><dt>Applicant wallet</dt><dd className="hash">{shortenAddress(selected.currentOwner)}</dd></div>
                <div className="dl-row"><dt>Submitted date</dt><dd>{formatDate(selected.registeredAt)}</dd></div>
                {selected.ipfsDocCID && (
                  <div className="dl-row">
                    <dt>Submitted deed</dt>
                    <dd><a href={getIPFSGatewayUrl(selected.ipfsDocCID)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Open deed <ExternalLink size={12} /></a></dd>
                  </div>
                )}
              </dl>
            </section>

            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">Field draft</h2>
                  <div className="panel-sub">Photos upload to IPFS; report saving unavailable</div>
                </div>
              </div>
              <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div className="field">
                  <label className="field-label">Site photographs</label>
                  <label htmlFor="sv-photos" className="btn btn-secondary btn-sm" style={{ width: "fit-content", cursor: "pointer" }}>
                    <input id="sv-photos" type="file" accept="image/*" multiple onChange={uploadSitePhotos} className="sr-only" />
                    {uploading ? <Loader2 size={14} className="spin" /> : <UploadCloud size={14} />}
                    <span>{uploading ? "Uploading..." : "Upload photos"}</span>
                  </label>
                  {photos.length > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", marginTop: "0.5rem" }}>
                      {photos.map((ph, i) => (
                        <div key={ph.cid + i} style={{ position: "relative", border: "1px solid var(--rule)", borderRadius: 4, overflow: "hidden" }}>
                          <img src={ph.previewUrl} alt={ph.name} style={{ width: "100%", height: 74, objectFit: "cover", display: "block" }} />
                          <div className="hash" style={{ fontSize: "0.66rem", padding: "3px 5px", color: "var(--ink-muted)" }}>{shortenHash(ph.cid)}</div>
                          <button type="button" aria-label={`Remove ${ph.name}`} onClick={() => { URL.revokeObjectURL(ph.previewUrl); setPhotos((p) => p.filter((_, idx) => idx !== i)); }} style={{ position: "absolute", top: 3, right: 3, width: 20, height: 20, border: "none", borderRadius: 3, background: "rgba(17,24,39,0.75)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="sv-notes" className="field-label">Inspection notes (local draft)</label>
                  <textarea id="sv-notes" className="textarea" placeholder="Boundary and measurement observations..." value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <button type="button" className="btn btn-secondary btn-block" disabled title="Inspection assignment endpoint unavailable">Start inspection (unavailable)</button>
                  <button type="button" className="btn btn-ink btn-block" disabled title="Report persistence endpoint unavailable">Submit report (unavailable)</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="pg-head">
        <div>
          <h1 className="pg-title">{activeView === "dashboard" ? "Surveyor dashboard" : "Assigned inspections"}</h1>
          <p className="pg-desc">Read-only registry queue for field verification. Approval permissions remain restricted to registrars.</p>
        </div>
        {wallet?.address && (
          <span className={`status-tag ${wallet.isInspector ? "ok" : "warn"}`}>
            <span className={`dot ${wallet.isInspector ? "ok" : "warn"}`} />
            {wallet.isInspector ? "INSPECTOR_ROLE active" : "Wallet lacks INSPECTOR_ROLE"}
          </span>
        )}
      </div>

      {gapNotice}

      {activeView === "dashboard" && (
        <MetricStrip
          items={[
            { label: "Assigned inspections", value: "N/A", note: "Assignment API unavailable" },
            { label: "Pending queue", value: pending.length, tone: pending.length > 0 ? "warn" : "" },
            { label: "Completed", value: "N/A", note: "Persistence unavailable" },
            { label: "Submitted reports", value: "N/A", note: "Persistence unavailable" },
          ]}
        />
      )}

      <div className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Pending parcels (unassigned read-only queue)</h2>
          </div>
        </div>
        {pending.length === 0 ? (
          <EmptyBlock icon={<Compass size={24} />} title="No pending parcels" description="Pending land submissions will appear here once recorded on-chain." />
        ) : (
          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Application ID</th>
                  <th>Applicant</th>
                  <th>Location &amp; survey</th>
                  <th>Area</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((p) => (
                  <tr key={p.parcelId}>
                    <td className="tabular" style={{ fontWeight: 600 }}>{formatApplicationId(p.parcelId)}</td>
                    <td className="hash" style={{ fontSize: "0.78rem" }}>{shortenAddress(p.currentOwner)}</td>
                    <td>
                      <div className="cell-main">{cleanLocationText(p.propertyLocation)}</div>
                      <div className="cell-sub">Survey {extractSurveyNumber(p.propertyLocation)}</div>
                    </td>
                    <td className="tabular">{Number(p.areaSqFt).toLocaleString()} sf</td>
                    <td><StatusTag status={p.status} /></td>
                    <td style={{ textAlign: "right" }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSelected(p); onNavigate("surveyor-details"); }}>
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useMemo, useState, useEffect } from "react";
import { Search, UploadCloud, Check, FileText, ExternalLink, Loader2, CheckCircle2 } from "lucide-react";
import {
  StatusTag,
  EmptyBlock,
  Drawer,
  Dialog,
  TxBanner,
  Timeline,
  Pager,
  Spinner,
  Notice,
} from "../components/ui/Primitives";
import {
  shortenAddress,
  getIPFSGatewayUrl,
  formatDate,
  cleanLocationText,
  resolveParcelId,
  isValidAddress,
  fetchDisputeTxLogs,
  parseContractError,
} from "../utils/web3";
import { ROLES, formatCertificateId } from "../utils/constants";
import { useToast } from "../components/ui/ToastProvider";

const PAGE_SIZE = 10;

export default function DisputesPage({
  disputes = [],
  parcels = [],
  wallet,
  effectiveRole,
  onRaiseDispute,
  onMarkUnderInvestigation,
  onDismissDispute,
  onUpholdDispute,
  onConnectWallet,
}) {
  const { showToast } = useToast();
  const isRegistrar = effectiveRole === ROLES.REGISTRAR;

  const [tab, setTab] = useState(isRegistrar ? "all" : "file");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState("");
  const [manualId, setManualId] = useState("");
  const [reason, setReason] = useState("");
  const [evidenceCID, setEvidenceCID] = useState("");
  const [evidencePreview, setEvidencePreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitTx, setSubmitTx] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [detail, setDetail] = useState(null);
  const [detailLogs, setDetailLogs] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [resolveState, setResolveState] = useState({ open: false, mode: "", dispute: null });
  const [resolveNotes, setResolveNotes] = useState("");
  const [rightfulOwner, setRightfulOwner] = useState("");
  const [resolveTx, setResolveTx] = useState(null);
  const [resolving, setResolving] = useState(false);

  useEffect(() => { setTab(isRegistrar ? "all" : "file"); }, [isRegistrar]);

  useEffect(() => {
    if (!detail) return;
    let cancelled = false;
    setDetailLoading(true);
    setDetailLogs([]);
    fetchDisputeTxLogs(detail.disputeId, wallet?.provider || wallet?.signer)
      .then((l) => { if (!cancelled) setDetailLogs(l); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setDetailLoading(false); });
    return () => { cancelled = true; };
  }, [detail, wallet]);

  const myAddr = (wallet?.address || "").toLowerCase();
  const disputable = parcels.filter((p) => (!myAddr || p.currentOwner.toLowerCase() !== myAddr) && p.status !== 4);
  const resolvedId = resolveParcelId(selectedId || manualId);
  const targetParcel = parcels.find((p) => p.parcelId === resolvedId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...disputes]
      .filter((d) => {
        if (statusFilter !== "all" && d.status !== statusFilter) return false;
        if (!q) return true;
        return (
          String(d.disputeId) === q ||
          String(d.parcelId) === q ||
          d.reason.toLowerCase().includes(q) ||
          d.claimant.toLowerCase().includes(q) ||
          d.respondent.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.disputeId - a.disputeId);
  }, [disputes, search, statusFilter]);

  useEffect(() => { setPage(1); }, [search, statusFilter]);
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const uploadEvidence = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    try {
      const fd = new FormData();
      fd.append("document", file);
      const res = await fetch("/api/ipfs/upload-file", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Upload failed");
      setEvidenceCID(data.cid);
      setEvidencePreview(preview);
      showToast("Evidence uploaded to IPFS.", "success");
    } catch (err) {
      if (preview) URL.revokeObjectURL(preview);
      showToast(err.message || "Evidence upload failed.", "error");
    } finally {
      setUploading(false);
    }
  };

  const openReview = (e) => {
    e.preventDefault();
    if (!resolvedId) return showToast("Select or enter a valid parcel ID.", "warning");
    if (!reason.trim()) return showToast("Enter the legal reason for the dispute.", "warning");
    setSubmitTx(null);
    setReviewOpen(true);
  };

  const confirmRaise = async () => {
    setSubmitting(true);
    setSubmitTx({ phase: "signing", message: "Approve raiseDispute transaction in MetaMask." });
    try {
      const r = await onRaiseDispute(resolvedId, reason.trim(), evidenceCID || "QmNoEvidenceProvided", (hash) =>
        setSubmitTx({ phase: "pending", message: "Freezing parcel on-chain.", txHash: hash })
      );
      setSubmitTx({ phase: "confirmed", message: `Dispute filed; parcel #${resolvedId} frozen.`, txHash: r.txHash });
      showToast(`Dispute filed on parcel #${resolvedId}.`, "success");
      setSelectedId("");
      setManualId("");
      setReason("");
      setEvidenceCID("");
      setEvidencePreview(null);
      setTimeout(() => { setReviewOpen(false); setTab("all"); }, 800);
    } catch (err) {
      setSubmitTx({ phase: "error", message: parseContractError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const markInvestigating = async (d) => {
    try {
      await onMarkUnderInvestigation(d.disputeId);
      showToast(`Dispute #${d.disputeId} marked under investigation.`, "success");
      if (detail?.disputeId === d.disputeId) setDetail({ ...detail, status: "UNDER_INVESTIGATION" });
    } catch (err) {
      showToast(parseContractError(err), "error");
    }
  };

  const openResolve = (mode, dispute) => {
    setResolveNotes("");
    setRightfulOwner(mode === "uphold" ? dispute.claimant : "");
    setResolveTx(null);
    setResolveState({ open: true, mode, dispute });
  };

  const confirmResolve = async () => {
    const { mode, dispute } = resolveState;
    if (!dispute) return;
    if (mode === "uphold" && !isValidAddress(rightfulOwner)) {
      setResolveTx({ phase: "error", message: "Enter a valid recipient address (0x...)." });
      return;
    }
    setResolving(true);
    setResolveTx({ phase: "signing", message: "Approve adjudication in MetaMask." });
    try {
      const r = mode === "dismiss"
        ? await onDismissDispute(dispute.disputeId, resolveNotes.trim() || "Dismissed after registrar review.", (hash) => setResolveTx({ phase: "pending", message: "Unfreezing parcel on-chain.", txHash: hash }))
        : await onUpholdDispute(dispute.disputeId, rightfulOwner.trim(), resolveNotes.trim() || "Upheld by registrar.", (hash) => setResolveTx({ phase: "pending", message: "Reassigning ownership on-chain.", txHash: hash }));
      setResolveTx({ phase: "confirmed", message: "Verdict recorded on-chain.", txHash: r.txHash });
      showToast(`Dispute #${dispute.disputeId} resolved.`, "success");
      setTimeout(() => { setResolveState({ open: false, mode: "", dispute: null }); setDetail(null); }, 800);
    } catch (err) {
      setResolveTx({ phase: "error", message: parseContractError(err) });
    } finally {
      setResolving(false);
    }
  };

  const timelineFor = (d) => {
    if (!d) return [];
    if (detailLogs.length) {
      return detailLogs.map((l, i) => ({
        id: `${l.txHash}-${i}`,
        title: l.label,
        detail: `Block ${l.blockNumber}`,
        txHash: l.txHash,
        tone: l.eventName === "DisputeUpheld" ? "ok" : l.eventName === "DisputeUnderInvestigation" ? "info" : l.eventName === "DisputeRaised" ? "err" : "warn",
      }));
    }
    const items = [{ id: "r", title: "Dispute raised and parcel frozen", detail: shortenAddress(d.claimant), timestamp: d.createdAt, tone: "err" }];
    if (d.status === "UNDER_INVESTIGATION") items.push({ id: "i", title: "Under investigation", tone: "info" });
    if (d.status === "RESOLVED_DISMISSED" || d.status === "RESOLVED_UPHELD") {
      items.push({ id: "d", title: d.status === "RESOLVED_UPHELD" ? "Resolved — Upheld" : "Resolved — Dismissed", detail: d.registrarNotes, timestamp: d.resolvedAt, tone: d.status === "RESOLVED_UPHELD" ? "ok" : "" });
    }
    return items;
  };

  return (
    <div>
      <div className="pg-head">
        <div>
          <h1 className="pg-title">Dispute resolution</h1>
          <p className="pg-desc">
            {isRegistrar
              ? "Review contested claims, inspect evidence, investigate, and adjudicate ownership on-chain."
              : "Contest a parcel registration with supporting evidence to freeze listings and transfers pending review."}
          </p>
        </div>
      </div>

      {!wallet?.address && (
        <Notice tone="warn" style={{ marginBottom: "1.25rem" }} action={<button type="button" className="btn btn-primary btn-sm" onClick={onConnectWallet}>Connect wallet</button>}>
          <span>Connect MetaMask to submit or adjudicate disputes.</span>
        </Notice>
      )}

      <div className="tabs-bar" role="tablist">
        {!isRegistrar && (
          <button type="button" role="tab" aria-selected={tab === "file"} className={`tab-link ${tab === "file" ? "active" : ""}`} onClick={() => setTab("file")}>
            File dispute
          </button>
        )}
        <button type="button" role="tab" aria-selected={tab === "all"} className={`tab-link ${tab === "all" ? "active" : ""}`} onClick={() => setTab("all")}>
          All disputes ({disputes.length})
        </button>
      </div>

      {tab === "file" && !isRegistrar && (
        <form className="panel" style={{ maxWidth: 680 }} onSubmit={openReview}>
          <div className="panel-head"><h2 className="panel-title">Raise a claim against a parcel</h2></div>
          <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="dp-select" className="field-label">Select parcel</label>
                <select id="dp-select" className="select" value={selectedId} onChange={(e) => { setSelectedId(e.target.value); if (e.target.value) setManualId(""); }}>
                  <option value="">Choose a parcel</option>
                  {disputable.map((p) => (
                    <option key={p.parcelId} value={p.parcelId}>#{p.parcelId} ({formatCertificateId(p.parcelId)}) — {cleanLocationText(p.propertyLocation)}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="dp-manual" className="field-label">Or enter parcel / certificate ID</label>
                <input id="dp-manual" type="text" className="control tabular" placeholder="1 or LB-NFT-99201" value={manualId} onChange={(e) => { setManualId(e.target.value); if (e.target.value) setSelectedId(""); }} />
                {resolvedId && <span className="field-hint tabular">Resolved numeric parcel ID: #{resolvedId}</span>}
              </div>
            </div>

            <div className="field">
              <label htmlFor="dp-reason" className="field-label">Legal reason <span className="field-req">*</span></label>
              <textarea id="dp-reason" className="textarea" placeholder="Describe your objection, prior deed reference, or heirship claim." value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>

            <div className="field">
              <label className="field-label">Supporting evidence (optional, PDF/JPG/PNG)</label>
              <label htmlFor="dp-ev" className={`dropzone ${evidenceCID ? "done" : ""}`}>
                <input id="dp-ev" type="file" accept=".pdf,image/*" onChange={uploadEvidence} className="sr-only" />
                {uploading ? (
                  <><Loader2 size={20} className="spin" color="#0b5d4b" /><strong>Uploading evidence...</strong></>
                ) : evidenceCID ? (
                  <><Check size={20} color="#0b5d4b" /><strong style={{ color: "var(--ok-fg)" }}>Evidence uploaded</strong><span className="hash" style={{ fontSize: "0.74rem" }}>{evidenceCID}</span></>
                ) : (
                  <><UploadCloud size={20} color="#5b6572" /><strong style={{ fontSize: "0.9rem" }}>Attach supporting document</strong><span className="field-hint">Court order, inheritance record, or prior deed</span></>
                )}
              </label>
              {evidencePreview && <img src={evidencePreview} alt="Dispute evidence preview" style={{ marginTop: "0.55rem", maxHeight: 130, borderRadius: 4, border: "1px solid var(--rule)" }} />}
            </div>

            <div>
              <button type="submit" className="btn btn-danger btn-lg" disabled={uploading}>Review &amp; file dispute</button>
            </div>
          </div>
        </form>
      )}

      {tab === "all" && (
        <>
          <div className="toolbar">
            <div className="control-wrap" style={{ flex: 1, minWidth: 220 }}>
              <Search size={15} className="c-left" />
              <input type="text" className="control has-left" placeholder="Search dispute ID, parcel ID, reason, or wallet" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search disputes" />
            </div>
            <select className="select" style={{ width: "auto", minWidth: 205 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter disputes by status">
              <option value="all">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="UNDER_INVESTIGATION">Under investigation</option>
              <option value="RESOLVED_DISMISSED">Resolved — Dismissed</option>
              <option value="RESOLVED_UPHELD">Resolved — Upheld</option>
            </select>
          </div>

          <div className="panel">
            {pageRows.length === 0 ? (
              <EmptyBlock icon={<CheckCircle2 size={24} color="#0b5d4b" />} title="No disputes recorded" description="Active and resolved land claims will appear in this ledger." />
            ) : (
              <>
                <div className="table-scroll">
                  <table className="ledger-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Parcel</th>
                        <th>Claimant</th>
                        <th>Reason</th>
                        <th>Filed</th>
                        <th>Status</th>
                        <th style={{ textAlign: "right" }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((d) => (
                        <tr key={d.disputeId} className="clickable" onClick={() => setDetail(d)}>
                          <td className="tabular" style={{ fontWeight: 600 }}>#{d.disputeId}</td>
                          <td className="tabular">Parcel #{d.parcelId}</td>
                          <td className="hash" style={{ fontSize: "0.78rem" }}>{shortenAddress(d.claimant)}</td>
                          <td style={{ maxWidth: 260 }}><div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.reason}</div></td>
                          <td style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>{formatDate(d.createdAt)}</td>
                          <td><StatusTag status={d.status} type="dispute" /></td>
                          <td style={{ textAlign: "right" }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setDetail(d); }}>
                              Open
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
              </>
            )}
          </div>
        </>
      )}

      {/* Right Slide-Over Dispute Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Dispute #${detail.disputeId}` : ""}
        subtitle={detail ? `Parcel #${detail.parcelId} · Filed ${formatDate(detail.createdAt)}` : ""}
        footer={
          detail && (
            <>
              {detail.evidenceCID && detail.evidenceCID !== "QmNoEvidenceProvided" && (
                <a href={getIPFSGatewayUrl(detail.evidenceCID)} target="_blank" rel="noreferrer" className="btn btn-secondary">
                  <FileText size={14} /> Evidence <ExternalLink size={12} />
                </a>
              )}
              {isRegistrar && detail.status === "PENDING" && (
                <button type="button" className="btn btn-secondary" onClick={() => markInvestigating(detail)}>Mark investigating</button>
              )}
              {isRegistrar && (detail.status === "PENDING" || detail.status === "UNDER_INVESTIGATION") && (
                <>
                  <button type="button" className="btn btn-danger-outline" onClick={() => openResolve("dismiss", detail)}>Dismiss</button>
                  <button type="button" className="btn btn-primary" onClick={() => openResolve("uphold", detail)}>Uphold &amp; transfer</button>
                </>
              )}
            </>
          )
        }
      >
        {detail && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.4rem" }}>
            <StatusTag status={detail.status} type="dispute" />
            <dl className="dl-rows" style={{ borderTop: "1px solid var(--rule)" }}>
              <div className="dl-row"><dt>Claimant</dt><dd className="hash">{detail.claimant}</dd></div>
              <div className="dl-row"><dt>Respondent</dt><dd className="hash">{detail.respondent}</dd></div>
              <div className="dl-row"><dt>Claim reason</dt><dd>{detail.reason}</dd></div>
              {detail.registrarNotes && <div className="dl-row"><dt>Registrar notes</dt><dd>{detail.registrarNotes}</dd></div>}
              {detail.resolvedBy && detail.resolvedBy !== "0x0000000000000000000000000000000000000000" && (
                <div className="dl-row"><dt>Resolved by</dt><dd className="hash">{detail.resolvedBy}</dd></div>
              )}
            </dl>
            <section className="section-plain">
              <h3 style={{ fontSize: "0.9rem", fontWeight: 600, marginBottom: "0.75rem" }}>Dispute timeline</h3>
              {detailLoading ? <Spinner label="Loading dispute events..." /> : <Timeline items={timelineFor(detail)} />}
            </section>
          </div>
        )}
      </Drawer>

      {/* Pre-Submit Review Dialog */}
      <Dialog
        open={reviewOpen}
        onClose={submitting ? undefined : () => setReviewOpen(false)}
        title="Confirm dispute submission"
        subtitle={`Parcel #${resolvedId} will be frozen against listings and transfers`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setReviewOpen(false)} disabled={submitting}>Edit</button>
            <button type="button" className="btn btn-danger" onClick={confirmRaise} disabled={submitting}>
              {submitting && <Loader2 size={14} className="spin" />}
              <span>{submitting ? "Submitting..." : "File dispute & freeze parcel"}</span>
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <dl className="dl-rows" style={{ borderTop: "1px solid var(--rule)", borderBottom: "1px solid var(--rule)" }}>
            <div className="dl-row"><dt>Target parcel</dt><dd>#{resolvedId}{targetParcel ? ` — ${cleanLocationText(targetParcel.propertyLocation)}` : ""}</dd></div>
            <div className="dl-row"><dt>Reason</dt><dd>{reason}</dd></div>
            <div className="dl-row"><dt>Evidence CID</dt><dd className="hash">{evidenceCID || "None provided"}</dd></div>
          </dl>
          {submitTx && <TxBanner state={submitTx} />}
        </div>
      </Dialog>

      {/* Registrar Resolution Dialog */}
      <Dialog
        open={resolveState.open}
        onClose={resolving ? undefined : () => setResolveState({ open: false, mode: "", dispute: null })}
        title={resolveState.mode === "uphold" ? `Uphold dispute #${resolveState.dispute?.disputeId}` : `Dismiss dispute #${resolveState.dispute?.disputeId}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setResolveState({ open: false, mode: "", dispute: null })} disabled={resolving}>Cancel</button>
            <button type="button" className={resolveState.mode === "uphold" ? "btn btn-primary" : "btn btn-ink"} onClick={confirmResolve} disabled={resolving}>
              {resolving && <Loader2 size={14} className="spin" />}
              <span>{resolving ? "Confirming..." : resolveState.mode === "uphold" ? "Uphold & transfer" : "Dismiss & unfreeze"}</span>
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
          {resolveState.mode === "uphold" && (
            <div className="field">
              <label htmlFor="res-owner" className="field-label">Rightful owner wallet address <span className="field-req">*</span></label>
              <input id="res-owner" type="text" className="control hash" placeholder="0x..." value={rightfulOwner} onChange={(e) => setRightfulOwner(e.target.value)} />
            </div>
          )}
          <div className="field">
            <label htmlFor="res-notes" className="field-label">Registrar notes</label>
            <textarea id="res-notes" className="textarea" placeholder="Record hearing summary or decree reference." value={resolveNotes} onChange={(e) => setResolveNotes(e.target.value)} />
          </div>
          {resolveTx && <TxBanner state={resolveTx} />}
        </div>
      </Dialog>
    </div>
  );
}

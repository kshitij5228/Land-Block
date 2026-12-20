import React, { useMemo, useState, useEffect } from "react";
import {
  Search,
  ArrowLeft,
  Download,
  FileText,
  ExternalLink,
  CheckCircle2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import {
  MetricStrip,
  StatusTag,
  EmptyBlock,
  Pager,
  Dialog,
  TxBanner,
  Timeline,
  Spinner,
  Notice,
} from "../components/ui/Primitives";
import PropertyDetailsModal from "../components/PropertyDetailsModal";
import {
  shortenAddress,
  formatDate,
  extractSurveyNumber,
  cleanLocationText,
  getIPFSGatewayUrl,
  maskSensitiveId,
  fetchParcelTxLogs,
  fetchParcelHistory,
  parseContractError,
} from "../utils/web3";
import { formatApplicationId, formatCertificateId } from "../utils/constants";
import { useToast } from "../components/ui/ToastProvider";

const PAGE_SIZE = 10;

export default function RegistrarPage({
  activeView = "dashboard",
  parcels,
  disputes,
  wallet,
  onVerifyLand,
  onRejectLand,
  onConnectWallet,
  onNavigate,
}) {
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(activeView === "verification" ? "0" : "all");
  const [page, setPage] = useState(1);

  const [reviewParcel, setReviewParcel] = useState(null);
  const [profile, setProfile] = useState(null);
  const [logs, setLogs] = useState([]);
  const [history, setHistory] = useState([]);
  const [reviewLoading, setReviewLoading] = useState(false);

  const [actionTx, setActionTx] = useState(null);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [reqDocsOpen, setReqDocsOpen] = useState(false);

  const [detailsParcel, setDetailsParcel] = useState(null);

  useEffect(() => {
    setStatusFilter(activeView === "verification" ? "0" : "all");
    setPage(1);
    setReviewParcel(null);
  }, [activeView]);

  useEffect(() => {
    if (!reviewParcel) return;
    let cancelled = false;
    setReviewLoading(true);
    setProfile(null);
    setLogs([]);
    setHistory([]);
    setActionTx(null);

    const provider = wallet?.provider || wallet?.signer;
    Promise.all([
      fetch(`/api/auth/me/${encodeURIComponent(reviewParcel.currentOwner)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => (d?.success ? d.user : null))
        .catch(() => null),
      fetchParcelTxLogs(reviewParcel.parcelId, provider).catch(() => []),
      fetchParcelHistory(reviewParcel.parcelId, provider).catch(() => []),
    ])
      .then(([p, l, h]) => {
        if (cancelled) return;
        setProfile(p);
        setLogs(l);
        setHistory(h);
      })
      .finally(() => {
        if (!cancelled) setReviewLoading(false);
      });
    return () => { cancelled = true; };
  }, [reviewParcel, wallet]);

  const stats = useMemo(() => {
    const pending = parcels.filter((p) => p.status === 0).length;
    const verified = parcels.filter((p) => p.status === 1 || p.status === 3).length;
    const rejected = parcels.filter((p) => p.status === 2).length;
    const listed = parcels.filter((p) => p.status === 3).length;
    const disputed = parcels.filter((p) => p.status === 4).length;
    const activeDisputes = disputes.filter((d) => d.status === "PENDING" || d.status === "UNDER_INVESTIGATION").length;
    const verifiedArea = parcels.filter((p) => p.status === 1 || p.status === 3).reduce((s, p) => s + Number(p.areaSqFt || 0), 0);
    const listedVolume = parcels.filter((p) => p.status === 3).reduce((s, p) => s + Number(p.priceEth || 0), 0);
    return { total: parcels.length, pending, verified, rejected, listed, disputed, activeDisputes, verifiedArea, listedVolume };
  }, [parcels, disputes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parcels
      .filter((p) => {
        if (statusFilter !== "all" && String(p.status) !== statusFilter) return false;
        if (!q) return true;
        return (
          p.propertyLocation.toLowerCase().includes(q) ||
          p.currentOwner.toLowerCase().includes(q) ||
          String(p.parcelId) === q ||
          formatApplicationId(p.parcelId).toLowerCase().includes(q) ||
          extractSurveyNumber(p.propertyLocation).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.registeredAt || b.parcelId) - (a.registeredAt || a.parcelId));
  }, [parcels, search, statusFilter]);

  useEffect(() => { setPage(1); }, [search, statusFilter]);
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const activities = useMemo(() => {
    const list = [];
    parcels.forEach((p) => {
      if (p.verifiedAt) {
        list.push({ id: `v-${p.parcelId}`, title: `Approved ${formatApplicationId(p.parcelId)}`, detail: cleanLocationText(p.propertyLocation), timestamp: p.verifiedAt, tone: "ok" });
      } else if (p.status === 2) {
        list.push({ id: `r-${p.parcelId}`, title: `Rejected ${formatApplicationId(p.parcelId)}`, detail: p.rejectionReason || "", timestamp: p.registeredAt, tone: "err" });
      }
    });
    disputes.forEach((d) => {
      if (d.resolvedAt) {
        list.push({ id: `d-${d.disputeId}`, title: `Resolved dispute #${d.disputeId}`, detail: `Parcel #${d.parcelId}`, timestamp: d.resolvedAt, tone: d.status === "RESOLVED_UPHELD" ? "ok" : "info" });
      }
    });
    return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 6);
  }, [parcels, disputes]);

  const approve = async () => {
    if (!reviewParcel) return;
    setBusy(true);
    setActionTx({ phase: "signing", message: "Publishing ERC-721 title metadata to IPFS." });
    let tokenURI = `ipfs://${reviewParcel.ipfsDocCID}`;
    try {
      const res = await fetch("/api/ipfs/upload-metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parcelId: reviewParcel.parcelId,
          name: `LandBlock Title Deed #${reviewParcel.parcelId}`,
          description: `Verified title for ${reviewParcel.propertyLocation}`,
          location: reviewParcel.propertyLocation,
          areaSqFt: reviewParcel.areaSqFt,
          owner: reviewParcel.currentOwner,
          deedCID: reviewParcel.ipfsDocCID,
          verifiedAt: new Date().toISOString(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.tokenURI) tokenURI = data.tokenURI;
    } catch {
      // Fallback transparently to document CID URI
    }
    setActionTx({ phase: "signing", message: "Approve verifyLand transaction in MetaMask." });
    try {
      const r = await onVerifyLand(reviewParcel.parcelId, tokenURI, (hash) =>
        setActionTx({ phase: "pending", message: "Minting title NFT and verifying parcel.", txHash: hash })
      );
      setActionTx({ phase: "confirmed", message: `Verified and minted token #${reviewParcel.parcelId}.`, txHash: r.txHash });
      showToast(`Approved ${formatApplicationId(reviewParcel.parcelId)}.`, "success");
      setReviewParcel((p) => (p ? { ...p, status: 1, verifiedAt: Date.now(), rejectionReason: "" } : null));
    } catch (err) {
      const msg = parseContractError(err);
      setActionTx({ phase: "error", message: msg });
      showToast(msg, "error");
    } finally {
      setBusy(false);
    }
  };

  const confirmReject = async () => {
    if (!rejectReason.trim()) {
      showToast("Enter a legal rejection reason.", "warning");
      return;
    }
    setRejectOpen(false);
    setBusy(true);
    setActionTx({ phase: "signing", message: "Approve rejectLand transaction in MetaMask." });
    try {
      const r = await onRejectLand(reviewParcel.parcelId, rejectReason.trim(), (hash) =>
        setActionTx({ phase: "pending", message: "Recording rejection on-chain.", txHash: hash })
      );
      setActionTx({ phase: "confirmed", message: "Rejection recorded on-chain.", txHash: r.txHash });
      showToast(`Rejected ${formatApplicationId(reviewParcel.parcelId)}.`, "success");
      setReviewParcel((p) => (p ? { ...p, status: 2, rejectionReason: rejectReason.trim() } : null));
      setRejectReason("");
    } catch (err) {
      const msg = parseContractError(err);
      setActionTx({ phase: "error", message: msg });
      showToast(msg, "error");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const header = ["ParcelID", "ApplicationID", "Owner", "Location", "SurveyNo", "AreaSqFt", "PriceETH", "Status", "RegisteredAt", "VerifiedAt", "DeedCID"];
    const names = ["PENDING_VERIFICATION", "VERIFIED", "REJECTED", "LISTED_FOR_SALE", "DISPUTED"];
    const rows = parcels.map((p) => [
      p.parcelId, formatApplicationId(p.parcelId), p.currentOwner,
      `"${cleanLocationText(p.propertyLocation).replace(/"/g, '""')}"`,
      `"${extractSurveyNumber(p.propertyLocation).replace(/"/g, '""')}"`,
      p.areaSqFt, p.priceEth || "0", names[p.status] || p.status,
      p.registeredAt ? new Date(p.registeredAt).toISOString() : "",
      p.verifiedAt ? new Date(p.verifiedAt).toISOString() : "",
      p.ipfsDocCID || "",
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `landblock-records-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV exported from live on-chain records.", "success");
  };

  // ────────── TWO-COLUMN REVIEW WORKBENCH ──────────
  if (reviewParcel) {
    const canVerify = reviewParcel.status === 0 || reviewParcel.status === 2;
    const tlItems = logs.length
      ? logs.map((l, i) => ({
          id: `${l.txHash}-${i}`,
          title: l.label,
          detail: `Block ${l.blockNumber}`,
          txHash: l.txHash,
          tone: l.eventName === "LandVerified" ? "ok" : l.eventName === "LandRejected" || l.eventName === "ParcelLockedForDispute" ? "err" : "info",
        }))
      : history.map((h, i) => ({ id: `h-${i}`, title: h.transferType, detail: shortenAddress(h.owner), timestamp: h.timestamp, tone: "info" }));

    return (
      <div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReviewParcel(null)} style={{ marginBottom: "0.75rem", marginLeft: "-0.5rem" }}>
          <ArrowLeft size={15} /> Back to queue
        </button>

        <div className="pg-head">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1 className="pg-title">{formatApplicationId(reviewParcel.parcelId)}</h1>
              <StatusTag status={reviewParcel.status} />
            </div>
            <p className="pg-desc">{cleanLocationText(reviewParcel.propertyLocation)} · Parcel #{reviewParcel.parcelId}</p>
          </div>
        </div>

        {!wallet?.isRegistrar && (
          <Notice tone="warn" style={{ marginBottom: "1.25rem" }} action={<button type="button" className="btn btn-primary btn-sm" onClick={onConnectWallet}>Switch wallet</button>}>
            <span>Active wallet lacks REGISTRAR_ROLE on-chain. Approval and rejection transactions will revert until signed by an authorized registrar wallet.</span>
          </Notice>
        )}

        {actionTx && <div style={{ marginBottom: "1.25rem" }}><TxBanner state={actionTx} /></div>}
        {reviewLoading && <div style={{ marginBottom: "1rem" }}><Spinner label="Loading applicant profile and contract logs..." /></div>}

        <div className="split-main-rail">
          {/* Left: Structured Dossier */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>
            <section className="section-plain" style={{ borderTop: "none", paddingTop: 0 }}>
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.65rem" }}>Applicant and identity</h2>
              {profile ? (
                <dl className="dl-rows" style={{ borderTop: "1px solid var(--rule)" }}>
                  <div className="dl-row"><dt>Full name</dt><dd>{profile.fullName}</dd></div>
                  <div className="dl-row"><dt>Email &amp; phone</dt><dd>{profile.email}{profile.phone ? `, ${profile.phone}` : ""}</dd></div>
                  <div className="dl-row"><dt>Account role</dt><dd style={{ textTransform: "capitalize" }}>{profile.role}</dd></div>
                  <div className="dl-row"><dt>Aadhaar / national ID</dt><dd className="hash">{maskSensitiveId(profile.aadhaarNumber)}</dd></div>
                  <div className="dl-row"><dt>PAN / tax ID</dt><dd className="hash">{maskSensitiveId(profile.panNumber)}</dd></div>
                  {profile.kycDocCID && (
                    <div className="dl-row">
                      <dt>Identity proof</dt>
                      <dd><a href={getIPFSGatewayUrl(profile.kycDocCID)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Open KYC document <ExternalLink size={12} /></a></dd>
                    </div>
                  )}
                </dl>
              ) : (
                <p style={{ fontSize: "0.875rem", color: "var(--ink-muted)" }}>
                  No off-chain KYC profile found for <span className="hash">{shortenAddress(reviewParcel.currentOwner)}</span>.
                </p>
              )}
            </section>

            <section className="section-plain">
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.65rem" }}>Property filing</h2>
              <dl className="dl-rows" style={{ borderTop: "1px solid var(--rule)" }}>
                <div className="dl-row"><dt>Parcel &amp; certificate</dt><dd className="tabular">Parcel #{reviewParcel.parcelId} / {formatCertificateId(reviewParcel.parcelId)}</dd></div>
                <div className="dl-row"><dt>Location</dt><dd>{cleanLocationText(reviewParcel.propertyLocation)}</dd></div>
                <div className="dl-row"><dt>Survey number</dt><dd>{extractSurveyNumber(reviewParcel.propertyLocation)}</dd></div>
                <div className="dl-row"><dt>Land area</dt><dd className="tabular">{Number(reviewParcel.areaSqFt).toLocaleString()} sq. ft.</dd></div>
                <div className="dl-row"><dt>Submitted date</dt><dd>{formatDate(reviewParcel.registeredAt)}</dd></div>
                <div className="dl-row"><dt>Verified date</dt><dd>{reviewParcel.verifiedAt ? formatDate(reviewParcel.verifiedAt) : "Not verified"}</dd></div>
                {reviewParcel.rejectionReason && (
                  <div className="dl-row"><dt>Rejection reason</dt><dd style={{ color: "var(--err-fg)" }}>{reviewParcel.rejectionReason}</dd></div>
                )}
              </dl>
            </section>

            <section className="section-plain">
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.65rem" }}>Submitted ownership deed</h2>
              {reviewParcel.ipfsDocCID ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap", padding: "0.95rem 1.1rem", border: "1px solid var(--rule)", borderRadius: "var(--r-sm)", background: "var(--surface)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <FileText size={20} color="#0b5d4b" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>IPFS deed document</div>
                      <div className="hash" style={{ fontSize: "0.76rem", color: "var(--ink-muted)" }}>{reviewParcel.ipfsDocCID}</div>
                    </div>
                  </div>
                  <a href={getIPFSGatewayUrl(reviewParcel.ipfsDocCID)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                    Inspect deed <ExternalLink size={12} />
                  </a>
                </div>
              ) : (
                <p style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>No deed CID attached.</p>
              )}
            </section>
          </div>

          {/* Right Sticky Decision Rail */}
          <aside style={{ display: "flex", flexDirection: "column", gap: "1.25rem", position: "sticky", top: 76 }}>
            <div className="panel">
              <div className="panel-head"><h2 className="panel-title">Decision controls</h2></div>
              <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                <div style={{ marginBottom: "0.35rem" }}>
                  <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>Applicant wallet</div>
                  <div className="hash" style={{ fontSize: "0.78rem", wordBreak: "break-all" }}>{reviewParcel.currentOwner}</div>
                </div>
                {canVerify && (
                  <button type="button" className="btn btn-primary btn-block" onClick={approve} disabled={busy}>
                    {busy ? <Loader2 size={14} className="spin" /> : null}
                    <span>{reviewParcel.status === 2 ? "Re-verify & mint title" : "Approve & mint title"}</span>
                  </button>
                )}
                {reviewParcel.status === 0 && (
                  <button type="button" className="btn btn-danger-outline btn-block" onClick={() => setRejectOpen(true)} disabled={busy}>
                    Reject with reason
                  </button>
                )}
                <button type="button" className="btn btn-secondary btn-block" onClick={() => setReqDocsOpen(true)} disabled={busy}>
                  Request additional documents
                </button>
              </div>
            </div>

            <div className="panel">
              <div className="panel-head"><h2 className="panel-title">Application timeline</h2></div>
              <div className="panel-body"><Timeline items={tlItems} /></div>
            </div>
          </aside>
        </div>

        <Dialog
          open={rejectOpen}
          onClose={() => setRejectOpen(false)}
          title={`Reject ${formatApplicationId(reviewParcel.parcelId)}`}
          subtitle="Reason is recorded immutably on LandRegistry"
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setRejectOpen(false)}>Cancel</button>
              <button type="button" className="btn btn-danger" onClick={confirmReject}>Confirm rejection</button>
            </>
          }
        >
          <div className="field">
            <label htmlFor="rej-reason" className="field-label">Rejection reason <span className="field-req">*</span></label>
            <textarea id="rej-reason" className="textarea" placeholder="State the missing document or boundary mismatch." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          </div>
        </Dialog>

        <Dialog
          open={reqDocsOpen}
          onClose={() => setReqDocsOpen(false)}
          title="Request additional documents"
          footer={<button type="button" className="btn btn-ink" onClick={() => setReqDocsOpen(false)}>Close</button>}
        >
          <Notice tone="warn">
            <span>
              Neither LandRegistry.sol nor the backend API supports a pending-documents status or messaging channel. Reject with clear instructions so the applicant can resubmit or be re-verified later.
            </span>
          </Notice>
        </Dialog>
      </div>
    );
  }

  // ────────── REGISTRAR DASHBOARD ──────────
  if (activeView === "dashboard") {
    const queue = parcels.filter((p) => p.status === 0).slice(0, 8);
    return (
      <div>
        <div className="pg-head">
          <div>
            <h1 className="pg-title">Registrar dashboard</h1>
            <p className="pg-desc">Pending verification queue, live title statistics, and recent adjudications.</p>
          </div>
          <div className="pg-actions">
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate("registrar-records")}>Property records</button>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate("registrar-verification")}>Review queue ({stats.pending})</button>
          </div>
        </div>

        <MetricStrip
          items={[
            { label: "Total applications", value: stats.total },
            { label: "Pending review", value: stats.pending, tone: stats.pending > 0 ? "warn" : "" },
            { label: "Verified titles", value: stats.verified, tone: "spruce" },
            { label: "Rejected", value: stats.rejected },
            { label: "Active disputes", value: stats.activeDisputes, tone: stats.activeDisputes > 0 ? "err" : "" },
          ]}
        />

        <div className="split-main-rail">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Pending verification queue</h2>
                <div className="panel-sub">Select a row to open the review workbench</div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate("registrar-applications")}>View all</button>
            </div>
            {queue.length === 0 ? (
              <EmptyBlock icon={<CheckCircle2 size={24} color="#0b5d4b" />} title="Queue is clear" description="No land applications are waiting for verification." />
            ) : (
              <div className="table-scroll">
                <table className="ledger-table" style={{ minWidth: 500 }}>
                  <thead>
                    <tr>
                      <th>App ID</th>
                      <th>Applicant</th>
                      <th>Location</th>
                      <th>Submitted</th>
                      <th style={{ textAlign: "right" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.map((p) => (
                      <tr key={p.parcelId}>
                        <td className="tabular" style={{ fontWeight: 600 }}>{formatApplicationId(p.parcelId)}</td>
                        <td className="hash" style={{ fontSize: "0.78rem" }}>{shortenAddress(p.currentOwner)}</td>
                        <td>{cleanLocationText(p.propertyLocation)}</td>
                        <td style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>{formatDate(p.registeredAt)}</td>
                        <td style={{ textAlign: "right" }}>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setReviewParcel(p)}>Review</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <section>
            <h2 style={{ fontSize: "0.92rem", fontWeight: 600, paddingBottom: "0.6rem", marginBottom: "0.9rem", borderBottom: "1px solid var(--rule)" }}>
              Recent decisions
            </h2>
            <Timeline items={activities} />
          </section>
        </div>
      </div>
    );
  }

  // ────────── REPORTS ──────────
  if (activeView === "reports") {
    const dist = [
      { label: "Pending verification", count: stats.pending, color: "#b46a10" },
      { label: "Verified (unlisted)", count: Math.max(0, stats.verified - stats.listed), color: "#0b5d4b" },
      { label: "Listed for sale", count: stats.listed, color: "#1b4b82" },
      { label: "Rejected", count: stats.rejected, color: "#9f2222" },
      { label: "Disputed", count: stats.disputed, color: "#681717" },
    ];
    const max = Math.max(1, ...dist.map((d) => d.count));
    return (
      <div>
        <div className="pg-head">
          <div>
            <h1 className="pg-title">Registry reports</h1>
            <p className="pg-desc">Computed directly from live LandRegistry and DisputeResolution contract reads.</p>
          </div>
          <button type="button" className="btn btn-ink" onClick={exportCsv} disabled={parcels.length === 0}>
            <Download size={14} /> Export CSV
          </button>
        </div>

        <MetricStrip
          items={[
            { label: "Total parcels", value: stats.total },
            { label: "Verified area", value: `${stats.verifiedArea.toLocaleString()} sf`, tone: "spruce" },
            { label: "Listed volume", value: `${stats.listedVolume.toFixed(2)} ETH` },
            { label: "Total disputes", value: disputes.length, note: `${stats.activeDisputes} active` },
          ]}
        />

        <div className="panel">
          <div className="panel-head"><h2 className="panel-title">Status breakdown</h2></div>
          <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {dist.map((d) => (
              <div key={d.label}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem", marginBottom: 5 }}>
                  <span>{d.label}</span>
                  <strong className="tabular">{d.count}</strong>
                </div>
                <div style={{ height: 8, background: "var(--surface-subtle)", borderRadius: 2, overflow: "hidden" }}>
                  <div style={{ width: `${(d.count / max) * 100}%`, height: "100%", background: d.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ────────── APPLICATIONS / VERIFICATION / RECORDS TABLE ──────────
  const meta =
    activeView === "verification"
      ? { title: "Land verification", desc: "Inspect deed documents and decide pending parcel submissions." }
      : activeView === "records"
      ? { title: "Property records", desc: "Searchable registry ledger across every recorded parcel." }
      : { title: "Applications", desc: "Filter, search, and open detailed application dossiers." };

  return (
    <div>
      <div className="pg-head">
        <div>
          <h1 className="pg-title">{meta.title}</h1>
          <p className="pg-desc">{meta.desc}</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="control-wrap" style={{ flex: 1, minWidth: 230 }}>
          <Search size={15} className="c-left" />
          <input type="text" className="control has-left" placeholder="Search application ID, wallet, survey number, or location" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search applications" />
        </div>
        <select className="select" style={{ width: "auto", minWidth: 185 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="0">Pending verification</option>
          <option value="1">Verified</option>
          <option value="2">Rejected</option>
          <option value="3">Listed for sale</option>
          <option value="4">Disputed</option>
        </select>
      </div>

      <div className="panel">
        {pageRows.length === 0 ? (
          <EmptyBlock icon={<ShieldCheck size={24} />} title="No matching records" description="Citizen submissions recorded on-chain will populate this ledger." />
        ) : (
          <>
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Application ID</th>
                    <th>Applicant</th>
                    <th>Location &amp; area</th>
                    <th>Survey</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((p) => (
                    <tr key={p.parcelId}>
                      <td className="tabular" style={{ fontWeight: 600 }}>{formatApplicationId(p.parcelId)}</td>
                      <td className="hash" style={{ fontSize: "0.78rem" }}>{shortenAddress(p.currentOwner)}</td>
                      <td>
                        <div className="cell-main">{cleanLocationText(p.propertyLocation)}</div>
                        <div className="cell-sub tabular">{Number(p.areaSqFt).toLocaleString()} sf</div>
                      </td>
                      <td>{extractSurveyNumber(p.propertyLocation)}</td>
                      <td style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>{formatDate(p.registeredAt)}</td>
                      <td><StatusTag status={p.status} /></td>
                      <td style={{ textAlign: "right" }}>
                        {activeView === "records" ? (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailsParcel(p)}>View</button>
                        ) : (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setReviewParcel(p)}>
                            {p.status === 0 ? "Review" : "Open"}
                          </button>
                        )}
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

      <PropertyDetailsModal open={Boolean(detailsParcel)} parcel={detailsParcel} onClose={() => setDetailsParcel(null)} wallet={wallet} />
    </div>
  );
}

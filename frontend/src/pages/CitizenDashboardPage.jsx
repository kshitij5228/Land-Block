import React, { useMemo, useState } from "react";
import { Plus, ArrowUpRight, Building2 } from "lucide-react";
import { MetricStrip, StatusTag, EmptyBlock, Timeline } from "../components/ui/Primitives";
import PropertyDetailsModal from "../components/PropertyDetailsModal";
import { shortenAddress, formatDate, cleanLocationText, extractSurveyNumber } from "../utils/web3";
import { formatApplicationId } from "../utils/constants";

export default function CitizenDashboardPage({
  parcels,
  disputes,
  wallet,
  currentUser,
  onNavigate,
  onConnectWallet,
}) {
  const [filterTab, setFilterTab] = useState("all");
  const [selectedParcel, setSelectedParcel] = useState(null);

  const userAddr = (wallet?.address || currentUser?.walletAddress || "").toLowerCase();
  const myParcels = useMemo(
    () => (userAddr ? parcels.filter((p) => p.currentOwner.toLowerCase() === userAddr) : []),
    [parcels, userAddr]
  );

  const verifiedCount = myParcels.filter((p) => p.status === 1 || p.status === 3).length;
  const pendingCount = myParcels.filter((p) => p.status === 0).length;
  const listedCount = myParcels.filter((p) => p.status === 3).length;
  const myIds = new Set(myParcels.map((p) => p.parcelId));
  const myActiveDisputes = disputes.filter(
    (d) =>
      (d.status === "PENDING" || d.status === "UNDER_INVESTIGATION") &&
      ((userAddr && d.claimant.toLowerCase() === userAddr) ||
        (userAddr && d.respondent.toLowerCase() === userAddr) ||
        myIds.has(d.parcelId))
  );

  const visibleRows = useMemo(() => {
    const base = [...myParcels].sort((a, b) => (b.registeredAt || b.parcelId) - (a.registeredAt || a.parcelId));
    if (filterTab === "pending") return base.filter((p) => p.status === 0);
    if (filterTab === "verified") return base.filter((p) => p.status === 1 || p.status === 3);
    if (filterTab === "listed") return base.filter((p) => p.status === 3);
    return base.slice(0, 8);
  }, [myParcels, filterTab]);

  const activities = useMemo(() => {
    const list = [];
    myParcels.forEach((p) => {
      list.push({
        id: `reg-${p.parcelId}`,
        title: `Registered parcel #${p.parcelId}`,
        detail: cleanLocationText(p.propertyLocation),
        timestamp: p.registeredAt,
        tone: "info",
      });
      if (p.verifiedAt) {
        list.push({
          id: `ver-${p.parcelId}`,
          title: `Title verified for #${p.parcelId}`,
          detail: `${Number(p.areaSqFt).toLocaleString()} sq. ft.`,
          timestamp: p.verifiedAt,
          tone: "ok",
        });
      }
      if (p.status === 3) {
        list.push({
          id: `lst-${p.parcelId}`,
          title: `Listed #${p.parcelId} for sale`,
          detail: `${p.priceEth} ETH`,
          timestamp: p.verifiedAt || p.registeredAt,
          tone: "warn",
        });
      }
    });
    myActiveDisputes.forEach((d) => {
      list.push({
        id: `d-${d.disputeId}`,
        title: `Dispute #${d.disputeId} on parcel #${d.parcelId}`,
        detail: d.reason,
        timestamp: d.createdAt,
        tone: "err",
      });
    });
    return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 6);
  }, [myParcels, myActiveDisputes]);

  return (
    <div>
      <div className="pg-head">
        <div>
          <h1 className="pg-title">Welcome, {currentUser?.fullName || "Citizen"}</h1>
          <p className="pg-desc">
            {currentUser?.email ? `${currentUser.email}` : "Web3 wallet session"}
            {userAddr ? (
              <span className="hash" style={{ marginLeft: 10 }}>{shortenAddress(userAddr)}</span>
            ) : null}
          </p>
        </div>
        <div className="pg-actions">
          {!wallet?.address && (
            <button type="button" className="btn btn-secondary" onClick={onConnectWallet}>
              Connect wallet
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => onNavigate("register-land")}>
            <Plus size={16} /> Register land
          </button>
        </div>
      </div>

      {/* Single flat hairline-divided KPI strip */}
      <MetricStrip
        items={[
          { label: "Total properties", value: myParcels.length },
          { label: "Verified titles", value: verifiedCount, tone: "spruce" },
          { label: "Pending review", value: pendingCount, tone: pendingCount > 0 ? "warn" : "" },
          { label: "Listed for sale", value: listedCount },
          { label: "Active disputes", value: myActiveDisputes.length, tone: myActiveDisputes.length > 0 ? "err" : "" },
        ]}
      />

      {/* Asymmetric Main Ledger + Right Quiet Action Rail */}
      <div className="split-main-rail">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Property &amp; application ledger</h2>
              <div className="panel-sub">Select any row to inspect verification status and provenance</div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate("my-properties")}>
              Open all
            </button>
          </div>

          <div style={{ padding: "0 1.25rem" }}>
            <div className="tabs-bar" style={{ marginBottom: 0 }}>
              {[
                { id: "all", label: `All (${myParcels.length})` },
                { id: "pending", label: `Pending (${pendingCount})` },
                { id: "verified", label: `Verified (${verifiedCount})` },
                { id: "listed", label: `Listed (${listedCount})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`tab-link ${filterTab === t.id ? "active" : ""}`}
                  onClick={() => setFilterTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {visibleRows.length === 0 ? (
            <EmptyBlock
              icon={<Building2 size={24} />}
              title="No parcels match this view"
              description="Submit a land registration or purchase a verified listing from the marketplace."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate("register-land")}>
                  Register land
                </button>
              }
            />
          ) : (
            <div className="table-scroll">
              <table className="ledger-table" style={{ minWidth: 520 }}>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Location</th>
                    <th>Area</th>
                    <th>Submitted</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((p) => (
                    <tr key={p.parcelId} className="clickable" onClick={() => setSelectedParcel(p)}>
                      <td>
                        <div className="cell-main tabular">{formatApplicationId(p.parcelId)}</div>
                        <div className="cell-sub tabular">Parcel #{p.parcelId}</div>
                      </td>
                      <td>
                        <div className="cell-main">{cleanLocationText(p.propertyLocation)}</div>
                        <div className="cell-sub">Survey {extractSurveyNumber(p.propertyLocation)}</div>
                      </td>
                      <td className="tabular">{Number(p.areaSqFt).toLocaleString()} sf</td>
                      <td style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>{formatDate(p.registeredAt)}</td>
                      <td><StatusTag status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Plain Quick Actions + Activity Feed */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>
          <section>
            <h2 style={{ fontSize: "0.92rem", fontWeight: 600, paddingBottom: "0.6rem", borderBottom: "1px solid var(--rule)" }}>
              Quick actions
            </h2>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {[
                { label: "Register new land", target: "register-land" },
                { label: "Manage my properties", target: "my-properties" },
                { label: "Explore marketplace", target: "marketplace" },
                { label: "View digital titles", target: "titles" },
                { label: "File a dispute", target: "disputes" },
              ].map((a) => (
                <button
                  key={a.target}
                  type="button"
                  onClick={() => onNavigate(a.target)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.7rem 0.15rem",
                    background: "none",
                    border: "none",
                    borderBottom: "1px solid var(--rule-subtle)",
                    fontSize: "0.875rem",
                    fontWeight: 500,
                    color: "var(--ink)",
                    textAlign: "left",
                  }}
                >
                  <span>{a.label}</span>
                  <ArrowUpRight size={15} color="#84909c" />
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 style={{ fontSize: "0.92rem", fontWeight: 600, paddingBottom: "0.6rem", marginBottom: "0.9rem", borderBottom: "1px solid var(--rule)" }}>
              Recent activity
            </h2>
            <Timeline items={activities} />
          </section>
        </div>
      </div>

      <PropertyDetailsModal
        open={Boolean(selectedParcel)}
        parcel={selectedParcel}
        onClose={() => setSelectedParcel(null)}
        wallet={wallet}
      />
    </div>
  );
}

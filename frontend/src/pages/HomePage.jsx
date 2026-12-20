import React, { useState } from "react";
import { ShieldCheck, FileCheck2, Lock, Scale } from "lucide-react";
import { ROLES } from "../utils/constants";

const ROLE_DETAILS = {
  citizen: {
    label: "Citizen / Land owner",
    summary: "Individuals and property holders registering land, transacting verified plots, and safeguarding title rights.",
    rows: [
      { action: "Register a parcel", detail: "Upload deed PDF or image to IPFS and submit location, survey number, and area on-chain." },
      { action: "Track application status", detail: "Monitor pending, verified, rejected, listed, or disputed states directly from LandRegistry." },
      { action: "List, delist, or transfer", detail: "Set an asking price in ETH for atomic marketplace settlement, or transfer directly with zero ETH." },
      { action: "Inspect digital title folio", detail: "View printable ERC-721 title records and verify ownership sync against the smart contract." },
      { action: "Raise a property dispute", detail: "Attach supporting evidence CIDs to freeze contested parcels during registrar review." },
    ],
  },
  registrar: {
    label: "Government registrar",
    summary: "Authorized certification officers holding the on-chain REGISTRAR_ROLE responsible for title integrity.",
    rows: [
      { action: "Review pending filings", detail: "Inspect applicant profiles (when registered), masked identity fields, and IPFS deeds." },
      { action: "Approve and mint title NFT", detail: "Publish ERC-721 metadata and execute verifyLand to mint the 1:1 BLAND ownership token." },
      { action: "Reject invalid submissions", detail: "Record a mandatory legal reason on-chain so applicants understand what must be corrected." },
      { action: "Adjudicate active disputes", detail: "Mark claims under investigation, dismiss to unfreeze, or uphold to reassign title ownership." },
      { action: "Audit and export records", detail: "Review parcel distribution metrics and download live registry state as CSV." },
    ],
  },
  surveyor: {
    label: "Surveyor / Inspector",
    summary: "Field personnel verifying physical boundaries without approval or ownership-transfer authority.",
    rows: [
      { action: "View pending parcel queue", detail: "Access read-only land submissions including location, survey number, area, and deed CIDs." },
      { action: "Prepare site photo uploads", detail: "Upload field photographs to IPFS to obtain verifiable content identifiers." },
      { action: "Role boundary enforcement", detail: "Cannot approve deeds, mint title NFTs, reject filings, or resolve disputes." },
      { action: "Current integration scope", detail: "Assignment queues and persistent inspection reports await backend and contract endpoints." },
    ],
  },
};

export default function HomePage({ onNavigate, effectiveRole, parcels = [], disputes = [], chainConnected = false }) {
  const [roleTab, setRoleTab] = useState("citizen");

  const verifiedCount = parcels.filter((p) => p.status === 1 || p.status === 3).length;
  const listedCount = parcels.filter((p) => p.status === 3).length;
  const activeDisputes = disputes.filter((d) => d.status === "PENDING" || d.status === "UNDER_INVESTIGATION").length;

  const primaryCtaTarget =
    effectiveRole === ROLES.REGISTRAR
      ? "registrar-applications"
      : effectiveRole === ROLES.SURVEYOR
      ? "surveyor-dashboard"
      : "register-land";

  const activeRole = ROLE_DETAILS[roleTab];

  return (
    <div>
      {/* Hero — Asymmetric editorial 7/5 layout */}
      <section style={{ background: "var(--surface)", borderBottom: "1px solid var(--rule)" }}>
        <div
          className="home-hero-grid"
          style={{
            maxWidth: "var(--content-max)",
            margin: "0 auto",
            padding: "4.5rem 1.5rem 4rem",
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 0.9fr)",
            gap: "3.5rem",
            alignItems: "center",
          }}
        >
          <div>
            <h1
              style={{
                fontSize: "clamp(2.15rem, 4.1vw, 3.25rem)",
                fontWeight: 700,
                lineHeight: 1.09,
                letterSpacing: "-0.032em",
                color: "var(--ink)",
                marginBottom: "1.25rem",
                maxWidth: "16ch",
              }}
            >
              Land titles verified once, trusted permanently.
            </h1>

            <p style={{ fontSize: "1.0625rem", color: "var(--ink-secondary)", lineHeight: 1.6, maxWidth: "52ch", marginBottom: "2rem" }}>
              LandBlock is a civic digital land registry where deeds live on IPFS, approvals require registrar signatures, and every ownership transfer settles atomically on Ethereum.
            </p>

            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginBottom: "2.25rem" }}>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => onNavigate(primaryCtaTarget)}>
                Register land
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => onNavigate("marketplace")}>
                Explore marketplace
              </button>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "1.75rem",
                paddingTop: "1.25rem",
                borderTop: "1px solid var(--rule-subtle)",
                fontSize: "0.84rem",
                color: "var(--ink-muted)",
              }}
            >
              <span>Solidity 0.8.24 smart contracts</span>
              <span>ERC-721 BLAND title tokens</span>
              <span>IPFS content-addressed deeds</span>
            </div>
          </div>

          {/* Right: Cadastral Survey Schematic + Live On-Chain Ledger Snapshot */}
          <div style={{ border: "1px solid var(--rule)", borderRadius: "var(--r-md)", overflow: "hidden", background: "var(--paper)" }}>
            <svg viewBox="0 0 420 215" style={{ width: "100%", display: "block", background: "#f2f5f6", borderBottom: "1px solid var(--rule)" }} aria-hidden="true">
              <defs>
                <pattern id="hero-cad-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#dce2e6" strokeWidth="0.8" />
                </pattern>
              </defs>
              <rect width="420" height="215" fill="url(#hero-cad-grid)" />
              {/* Parcel boundary map */}
              <path d="M 0 156 L 420 118" stroke="#c0cbd2" strokeWidth="1.2" strokeDasharray="5 4" />
              <path d="M 122 0 L 166 215" stroke="#c0cbd2" strokeWidth="1.2" strokeDasharray="5 4" />
              <polygon points="140,48 286,34 316,130 162,150" fill="rgba(11,93,75,0.12)" stroke="#0b5d4b" strokeWidth="2" />
              <polygon points="56,74 134,54 152,144 68,154" fill="rgba(17,24,39,0.03)" stroke="#84909c" strokeWidth="1" />
              <polygon points="294,38 380,46 392,118 320,126" fill="rgba(17,24,39,0.03)" stroke="#84909c" strokeWidth="1" />
              <circle cx="140" cy="48" r="3.5" fill="#0b5d4b" />
              <circle cx="286" cy="34" r="3.5" fill="#0b5d4b" />
              <circle cx="316" cy="130" r="3.5" fill="#0b5d4b" />
              <circle cx="162" cy="150" r="3.5" fill="#0b5d4b" />
              <text x="192" y="96" fontSize="12" fontWeight="600" fill="#0d2b24" fontFamily="IBM Plex Sans, sans-serif">
                Verified parcel
              </text>
              <text x="192" y="114" fontSize="10" fill="#5b6572" fontFamily="IBM Plex Mono, monospace">
                ERC-721 1:1 title
              </text>
              <text x="20" y="196" fontSize="10" fill="#5b6572" fontFamily="IBM Plex Mono, monospace">
                Cadastral ledger schematic
              </text>
            </svg>

            <div style={{ padding: "1.1rem 1.25rem", background: "var(--surface)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.8rem" }}>
                <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--ink)" }}>Live registry snapshot</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.76rem", color: chainConnected ? "var(--ok-fg)" : "var(--warn-fg)" }}>
                  <span className={`dot ${chainConnected ? "ok" : "warn"}`} aria-hidden="true" />
                  {chainConnected ? "RPC connected" : "RPC offline"}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid var(--rule-subtle)" }}>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>Verified titles</div>
                  <div className="tabular" style={{ fontSize: "1.35rem", fontWeight: 600, color: "var(--ink)" }}>
                    {chainConnected ? verifiedCount : "—"}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>Listed plots</div>
                  <div className="tabular" style={{ fontSize: "1.35rem", fontWeight: 600, color: "var(--ink)" }}>
                    {chainConnected ? listedCount : "—"}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>Open disputes</div>
                  <div className="tabular" style={{ fontSize: "1.35rem", fontWeight: 600, color: activeDisputes > 0 ? "var(--err-fg)" : "var(--ink)" }}>
                    {chainConnected ? activeDisputes : "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — Genuine 4-step sequence */}
      <section id="how-it-works" style={{ maxWidth: "var(--content-max)", margin: "0 auto", padding: "4.5rem 1.5rem" }}>
        <div style={{ marginBottom: "2.5rem", maxWidth: "56ch" }}>
          <h2 style={{ fontSize: "1.75rem", fontWeight: 700, marginBottom: "0.5rem" }}>
            How the registry records ownership
          </h2>
          <p style={{ color: "var(--ink-muted)", fontSize: "0.95rem" }}>
            Every parcel moves through a fixed smart-contract state machine requiring signed authorization at each legal milestone.
          </p>
        </div>

        <ol
          style={{
            listStyle: "none",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: "2rem",
            borderTop: "1px solid var(--rule)",
            paddingTop: "1.75rem",
          }}
        >
          {[
            { n: "1", title: "Verify identity & wallet", desc: "Complete the six-step KYC form and bind your Ethereum wallet address." },
            { n: "2", title: "Submit parcel & deed", desc: "Upload your ownership deed to IPFS and record location, survey number, and area." },
            { n: "3", title: "Registrar approval", desc: "An authorized registrar inspects documents and mints the 1:1 ERC-721 title folio." },
            { n: "4", title: "Hold, sell, or contest", desc: "List verified plots for atomic ETH settlement, transfer directly, or lock via dispute." },
          ].map((s) => (
            <li key={s.n}>
              <div className="tabular" style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--spruce)", marginBottom: "0.45rem" }}>
                Step {s.n}
              </div>
              <h3 style={{ fontSize: "1.02rem", fontWeight: 600, marginBottom: "0.35rem" }}>{s.title}</h3>
              <p style={{ fontSize: "0.875rem", color: "var(--ink-muted)", lineHeight: 1.55 }}>{s.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Interactive Three-Role Ledger Section */}
      <section style={{ background: "var(--surface)", borderTop: "1px solid var(--rule)", borderBottom: "1px solid var(--rule)" }}>
        <div style={{ maxWidth: "var(--content-max)", margin: "0 auto", padding: "4.5rem 1.5rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "1rem", flexWrap: "wrap", marginBottom: "1.5rem" }}>
            <div>
              <h2 style={{ fontSize: "1.75rem", fontWeight: 700, marginBottom: "0.4rem" }}>
                Separated duties by registry role
              </h2>
              <p style={{ fontSize: "0.95rem", color: "var(--ink-muted)" }}>
                Each workspace surfaces only the actions authorized for that account type.
              </p>
            </div>
          </div>

          <div className="tabs-bar" role="tablist" aria-label="Registry roles">
            {Object.entries(ROLE_DETAILS).map(([key, val]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={roleTab === key}
                className={`tab-link ${roleTab === key ? "active" : ""}`}
                onClick={() => setRoleTab(key)}
              >
                {val.label}
              </button>
            ))}
          </div>

          <div
            className="home-role-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 0.8fr) minmax(0, 1.4fr)",
              gap: "2.5rem",
              alignItems: "start",
            }}
          >
            <div>
              <h3 style={{ fontSize: "1.2rem", fontWeight: 600, marginBottom: "0.5rem" }}>{activeRole.label}</h3>
              <p style={{ fontSize: "0.92rem", color: "var(--ink-secondary)", lineHeight: 1.6, marginBottom: "1.35rem" }}>
                {activeRole.summary}
              </p>
              <button type="button" className="btn btn-secondary" onClick={() => onNavigate("register")}>
                Create {roleTab} account
              </button>
            </div>

            <div className="dl-rows" style={{ borderTop: "1px solid var(--rule)" }}>
              {activeRole.rows.map((r) => (
                <div key={r.action} className="dl-row" style={{ gridTemplateColumns: "190px minmax(0, 1fr)" }}>
                  <dt style={{ color: "var(--ink)", fontWeight: 600 }}>{r.action}</dt>
                  <dd style={{ fontSize: "0.875rem", color: "var(--ink-muted)" }}>{r.detail}</dd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Verification & Security Guarantees — Open Hairline Ledger */}
      <section id="trust-architecture" style={{ maxWidth: "var(--content-max)", margin: "0 auto", padding: "4.5rem 1.5rem" }}>
        <div style={{ marginBottom: "2rem", maxWidth: "56ch" }}>
          <h2 style={{ fontSize: "1.75rem", fontWeight: 700, marginBottom: "0.45rem" }}>
            Designed for auditability
          </h2>
          <p style={{ fontSize: "0.95rem", color: "var(--ink-muted)" }}>
            Sensitive identity records stay off-chain. Only immutable hashes, deed references, and signed ownership transitions are written to Ethereum.
          </p>
        </div>

        <div
          className="home-sec-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            borderTop: "1px solid var(--rule)",
          }}
        >
          {[
            {
              icon: <Lock size={19} />,
              title: "Atomic purchase settlement",
              desc: "buyLand executes under OpenZeppelin ReentrancyGuard: state updates first, then NFT handover, exact ETH payout, and excess refund.",
            },
            {
              icon: <ShieldCheck size={19} />,
              title: "Role-based smart contract control",
              desc: "Approvals, rejections, and dispute verdicts require cryptographic signatures from wallets granted REGISTRAR_ROLE.",
            },
            {
              icon: <FileCheck2 size={19} />,
              title: "Content-addressed deeds on IPFS",
              desc: "Documents are hashed via Pinata IPFS (with local SHA-256 fallback) so tampering with any file changes its identifier.",
            },
            {
              icon: <Scale size={19} />,
              title: "Immediate transfer freeze on disputes",
              desc: "Raising a contested claim locks the parcel, clears active sale listings, and blocks transfers until a registrar adjudicates.",
            },
          ].map((g) => (
            <div
              key={g.title}
              style={{
                padding: "1.75rem 1.5rem 1.75rem 0",
                borderBottom: "1px solid var(--rule)",
                display: "flex",
                gap: "1rem",
              }}
            >
              <span style={{ color: "var(--spruce)", flexShrink: 0, marginTop: 2 }}>{g.icon}</span>
              <div>
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.3rem" }}>{g.title}</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--ink-muted)", lineHeight: 1.58 }}>{g.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quiet Closing Band */}
      <section style={{ background: "var(--spruce-deep)", color: "#ffffff" }}>
        <div
          style={{
            maxWidth: "var(--content-max)",
            margin: "0 auto",
            padding: "3.25rem 1.5rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "1.5rem",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.55rem", fontWeight: 600, color: "#ffffff", marginBottom: "0.3rem" }}>
              Open your registry workspace
            </h2>
            <p style={{ fontSize: "0.92rem", color: "#c2dbd3" }}>
              Register a property, browse verified plots, or sign in with your connected wallet.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.7rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-lg"
              style={{ background: "#ffffff", color: "var(--spruce-deep)" }}
              onClick={() => onNavigate("register")}
            >
              Create account
            </button>
            <button
              type="button"
              className="btn btn-lg"
              style={{ background: "transparent", color: "#ffffff", borderColor: "rgba(255,255,255,0.32)" }}
              onClick={() => onNavigate("login")}
            >
              Sign in
            </button>
          </div>
        </div>
      </section>

      <style>{`
        @media (max-width: 920px) {
          .home-hero-grid, .home-role-grid, .home-sec-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

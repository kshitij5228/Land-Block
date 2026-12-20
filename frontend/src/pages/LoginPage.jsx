import React, { useState } from "react";
import { Eye, EyeOff, Wallet, Loader2, ShieldCheck, Info } from "lucide-react";
import { connectWallet } from "../utils/web3";
import { Dialog, Notice, ErrorSummary } from "../components/ui/Primitives";

export default function LoginPage({ authNotice, onLoginSuccess, onNavigate }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [walletLoading, setWalletLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);

  const validateField = (name, value) => {
    if (name === "identifier" && !String(value).trim()) return "Enter your email address or phone number.";
    if (name === "password" && !value) return "Enter your password.";
    return "";
  };

  const handleBlur = (name, value) => {
    if (!value) return; // Don't scold empty untouched fields on blur
    setFieldErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  };

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
    setSuccessMsg("");

    const errs = {
      identifier: validateField("identifier", identifier),
      password: validateField("password", password),
    };
    const activeErrs = Object.fromEntries(Object.entries(errs).filter(([, v]) => v));
    setFieldErrors(activeErrs);
    if (Object.keys(activeErrs).length > 0) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Sign-in failed. Check your email/phone and password.");
      }
      setSuccessMsg("Signed in. Opening your workspace...");
      setTimeout(() => onLoginSuccess(data.user, null, rememberMe), 260);
    } catch (err) {
      setServerError(err.message || "Could not reach the authentication server.");
    } finally {
      setLoading(false);
    }
  };

  const handleMetaMaskLogin = async () => {
    setServerError("");
    setSuccessMsg("");
    setWalletLoading(true);
    try {
      const walletData = await connectWallet();
      let backendUser = null;
      let lookupFailed = false;
      try {
        const res = await fetch("/api/auth/wallet-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ walletAddress: walletData.address }),
        });
        const data = await res.json();
        if (res.ok && data.success && data.user) backendUser = data.user;
      } catch {
        lookupFailed = true;
      }

      if (backendUser) {
        setSuccessMsg("Wallet verified. Loading your workspace...");
        setTimeout(() => onLoginSuccess(backendUser, walletData, rememberMe), 240);
        return;
      }

      const web3Role = walletData.isRegistrar ? "registrar" : walletData.isInspector ? "surveyor" : "citizen";
      const sessionUser = {
        fullName:
          web3Role === "registrar"
            ? "On-chain registrar"
            : web3Role === "surveyor"
            ? "On-chain surveyor"
            : "Web3 citizen",
        walletAddress: walletData.address,
        role: web3Role,
        email: "",
        web3Only: true,
      };
      setSuccessMsg(
        lookupFailed
          ? "Wallet connected in Web3-only mode (backend unreachable)."
          : "Wallet connected. No off-chain profile found — opening wallet role workspace."
      );
      setTimeout(() => onLoginSuccess(sessionUser, walletData, rememberMe), 320);
    } catch (err) {
      setServerError(err.message || "MetaMask connection failed.");
    } finally {
      setWalletLoading(false);
    }
  };

  const errorList = Object.entries(fieldErrors).map(([k, msg]) => ({
    id: k === "identifier" ? "login-identifier" : "login-password",
    message: msg,
  }));

  return (
    <div className="split-auth">
      {/* Left Sovereign Brand Column */}
      <aside className="auth-aside" aria-label="Registry security information">
        <div>
          <h2 style={{ fontSize: "1.85rem", fontWeight: 600, color: "#ffffff", lineHeight: 1.2, maxWidth: "18ch", marginBottom: "1rem" }}>
            Controlled access to official land records.
          </h2>
          <p style={{ color: "#bfd4cd", fontSize: "0.9375rem", lineHeight: 1.6, maxWidth: "38ch" }}>
            Your workspace adapts automatically to your Citizen, Registrar, or Surveyor permissions verified against the smart contract.
          </p>
        </div>

        <svg viewBox="0 0 320 120" style={{ width: "100%", maxWidth: 320, opacity: 0.72 }} aria-hidden="true">
          <path d="M0 90 L320 55" stroke="#5b9687" strokeWidth="1" strokeDasharray="4 4" />
          <path d="M84 0 L110 120" stroke="#5b9687" strokeWidth="1" strokeDasharray="4 4" />
          <polygon points="104,24 236,16 254,84 116,96" fill="rgba(143,211,194,0.14)" stroke="#8fd3c2" strokeWidth="1.6" />
          <circle cx="104" cy="24" r="3" fill="#8fd3c2" />
          <circle cx="236" cy="16" r="3" fill="#8fd3c2" />
          <circle cx="254" cy="84" r="3" fill="#8fd3c2" />
          <circle cx="116" cy="96" r="3" fill="#8fd3c2" />
        </svg>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem", fontSize: "0.84rem", color: "#cfe0da" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={16} color="#8fd3c2" />
            <span>On-chain roles enforced by LandAccessControl</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Info size={16} color="#8fd3c2" />
            <span>Sensitive identity fields stay masked after login</span>
          </div>
        </div>
      </aside>

      {/* Right Clean Auth Form */}
      <div className="auth-main">
        <div style={{ width: "100%", maxWidth: 420 }}>
          <h1 style={{ fontSize: "1.65rem", fontWeight: 700, marginBottom: "0.35rem" }}>Sign in</h1>
          <p style={{ color: "var(--ink-muted)", fontSize: "0.9rem", marginBottom: "1.75rem" }}>
            Use your registered credentials or connect your Ethereum wallet.
          </p>

          {authNotice && (
            <Notice tone="info" style={{ marginBottom: "1.1rem" }}>
              <span>{authNotice}</span>
            </Notice>
          )}

          <ErrorSummary errors={errorList} />

          {serverError && (
            <Notice tone="err" style={{ marginBottom: "1.1rem" }}>
              <span>{serverError}</span>
            </Notice>
          )}

          {successMsg && (
            <Notice tone="ok" style={{ marginBottom: "1.1rem" }}>
              <span>{successMsg}</span>
            </Notice>
          )}

          <form onSubmit={handleCredentialsSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "1.05rem" }}>
            <div className="field">
              <label htmlFor="login-identifier" className="field-label">Email or phone number</label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                className={`control ${fieldErrors.identifier ? "invalid" : ""}`}
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (fieldErrors.identifier) setFieldErrors((p) => ({ ...p, identifier: "" }));
                }}
                onBlur={() => handleBlur("identifier", identifier)}
                aria-invalid={Boolean(fieldErrors.identifier)}
                aria-describedby={fieldErrors.identifier ? "login-identifier-err" : undefined}
              />
              {fieldErrors.identifier && <span id="login-identifier-err" className="field-err">{fieldErrors.identifier}</span>}
            </div>

            <div className="field">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label htmlFor="login-password" className="field-label">Password</label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  style={{ background: "none", border: "none", fontSize: "0.8rem", fontWeight: 500, color: "var(--spruce)" }}
                >
                  Forgot password?
                </button>
              </div>
              <div className="control-wrap">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className={`control ${fieldErrors.password ? "invalid" : ""}`}
                  style={{ paddingRight: "2.5rem" }}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: "" }));
                  }}
                  onBlur={() => handleBlur("password", password)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "login-password-err" : undefined}
                />
                <button
                  type="button"
                  className="c-right"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.password && <span id="login-password-err" className="field-err">{fieldErrors.password}</span>}
            </div>

            <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", color: "var(--ink-secondary)", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ accentColor: "var(--spruce)", width: 15, height: 15 }}
              />
              <span>Keep me signed in on this browser</span>
            </label>

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading || walletLoading}>
              {loading && <Loader2 size={16} className="spin" />}
              <span>{loading ? "Signing in..." : "Sign in"}</span>
            </button>
          </form>

          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", margin: "1.4rem 0", color: "var(--ink-faint)", fontSize: "0.8rem" }}>
            <span style={{ flex: 1, height: 1, background: "var(--rule)" }} />
            <span>or</span>
            <span style={{ flex: 1, height: 1, background: "var(--rule)" }} />
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-lg btn-block"
            onClick={handleMetaMaskLogin}
            disabled={loading || walletLoading}
          >
            {walletLoading ? <Loader2 size={16} className="spin" /> : <Wallet size={16} />}
            <span>{walletLoading ? "Connecting wallet..." : "Connect wallet"}</span>
          </button>

          <p style={{ fontSize: "0.78rem", color: "var(--ink-muted)", marginTop: "0.75rem", lineHeight: 1.5 }}>
            Backend wallet sign-in looks up your address without requiring a signed challenge; smart-contract transactions still require MetaMask approval.
          </p>

          <div style={{ marginTop: "1.75rem", paddingTop: "1.25rem", borderTop: "1px solid var(--rule-subtle)", fontSize: "0.875rem", color: "var(--ink-muted)" }}>
            Need an account?{" "}
            <button
              type="button"
              onClick={() => onNavigate("register")}
              style={{ background: "none", border: "none", color: "var(--spruce)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 2 }}
            >
              Create account
            </button>
          </div>
        </div>
      </div>

      <Dialog
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password recovery"
        footer={<button type="button" className="btn btn-ink" onClick={() => setForgotOpen(false)}>Close</button>}
      >
        <Notice tone="warn" style={{ marginBottom: "0.9rem" }}>
          <span>Password reset via email or SMS is not implemented in the current backend API.</span>
        </Notice>
        <p style={{ fontSize: "0.88rem", color: "var(--ink-secondary)" }}>
          If your Ethereum wallet is linked to your profile, sign in with <strong>Connect wallet</strong> instead.
        </p>
      </Dialog>
    </div>
  );
}

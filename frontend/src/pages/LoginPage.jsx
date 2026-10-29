import React, { useState } from "react";
import { Building2, Mail, Lock, ArrowRight } from "lucide-react";
import { connectWallet } from "../utils/web3";

export default function LoginPage({ authNotice, onLoginSuccess, onNavigate }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Handle standard credentials login
  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    if (!identifier || !password) {
      setError("Please enter your email/phone and password.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Login failed");
      }

      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle 1-Click MetaMask Web3 login
  const handleMetaMaskLogin = async () => {
    setLoading(true);
    setError("");

    try {
      const walletData = await connectWallet();
      
      // Try backend check
      try {
        const res = await fetch("/api/auth/wallet-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ walletAddress: walletData.address }),
        });
        const data = await res.json();
        if (data.success && data.user) {
          onLoginSuccess(data.user, walletData);
          return;
        }
      } catch (e) {
        // Fallback: direct wallet login
      }

      // If unregistered wallet, create basic session
      const fallbackUser = {
        fullName: walletData.isRegistrar ? "Government Land Registrar" : "Citizen Investor",
        walletAddress: walletData.address,
        role: walletData.isRegistrar ? "registrar" : "citizen",
        email: `${walletData.address.substring(0, 8)}@web3.eth`,
      };
      onLoginSuccess(fallbackUser, walletData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Quick Demo Citizen Login
  const handleDemoCitizen = () => {
    const demoCitizen = {
      fullName: "Rajesh Kumar (Citizen)",
      role: "citizen",
      email: "rajesh.kumar@example.com",
      walletAddress: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    };
    onLoginSuccess(demoCitizen);
  };

  // Quick Demo Registrar Login
  const handleDemoRegistrar = () => {
    const demoRegistrar = {
      fullName: "Official Land Revenue Officer",
      role: "registrar",
      officerId: "TNCA-REG-2024-09",
      email: "registrar.state@landblock.gov.in",
      walletAddress: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    };
    onLoginSuccess(demoRegistrar);
  };

  return (
    <div style={{ maxWidth: "520px", margin: "3rem auto", padding: "0 1.5rem" }}>
      {/* Top Branding (matching PDF page 3) */}
      <div style={{ textAlign: "center", marginBottom: "2rem" }}>
        <div style={{
          width: "48px",
          height: "48px",
          borderRadius: "12px",
          backgroundColor: "#0f172a",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#ffffff",
          marginBottom: "1.25rem"
        }}>
          <Building2 size={26} />
        </div>
        <h1 style={{ fontSize: "2rem", fontWeight: 800, color: "#0f172a", marginBottom: "0.4rem" }}>
          Welcome Back
        </h1>
        <p style={{ color: "#64748b", fontSize: "0.95rem" }}>
          Access your secure LandBlock portal
        </p>
      </div>

      {/* Login Card */}
      <div className="light-card" style={{ padding: "2.5rem 2.25rem", borderRadius: "16px" }}>
        <div style={{ marginBottom: "1.75rem" }}>
          <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
            Sign In
          </h2>
          <p style={{ color: "#64748b", fontSize: "0.85rem" }}>
            Choose your preferred authentication method
          </p>
        </div>

        {authNotice && (
          <div style={{
            backgroundColor: "#eff6ff",
            border: "1px solid #bfdbfe",
            color: "#1e40af",
            borderRadius: "8px",
            padding: "0.85rem 1rem",
            fontSize: "0.88rem",
            fontWeight: 600,
            marginBottom: "1.25rem",
            lineHeight: 1.4
          }}>
            {authNotice}
          </div>
        )}

        {error && (
          <div style={{
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            borderRadius: "8px",
            padding: "0.75rem 1rem",
            fontSize: "0.85rem",
            marginBottom: "1.25rem"
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleCredentialsSubmit}>
          {/* Email or Phone */}
          <div style={{ marginBottom: "1.25rem" }}>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
              Email or Phone Number
            </label>
            <div style={{ position: "relative" }}>
              <Mail size={16} color="#94a3b8" style={{ position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)" }} />
              <input
                type="text"
                placeholder="name@example.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="input-field"
                style={{ paddingLeft: "2.5rem" }}
              />
            </div>
          </div>

          {/* Password */}
          <div style={{ marginBottom: "1.25rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 600, color: "#334155" }}>
                Password
              </label>
              <span style={{ fontSize: "0.78rem", color: "#64748b", cursor: "pointer" }}>
                Forgot password?
              </span>
            </div>
            <div style={{ position: "relative" }}>
              <Lock size={16} color="#94a3b8" style={{ position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)" }} />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                style={{ paddingLeft: "2.5rem" }}
              />
            </div>
          </div>

          {/* Remember Me */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.5rem" }}>
            <input
              type="checkbox"
              id="rememberMe"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              style={{ accentColor: "#0f172a", cursor: "pointer" }}
            />
            <label htmlFor="rememberMe" style={{ fontSize: "0.82rem", color: "#64748b", cursor: "pointer" }}>
              Remember me on this device
            </label>
          </div>

          {/* Sign In Button */}
          <button
            type="submit"
            disabled={loading}
            className="btn-dark"
            style={{ width: "100%", padding: "0.75rem", borderRadius: "8px", marginBottom: "1.5rem" }}
          >
            {loading ? "Signing in..." : "Sign In with Credentials"}
          </button>
        </form>

        {/* Divider */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "1rem",
          margin: "1.5rem 0",
          color: "#94a3b8",
          fontSize: "0.75rem",
          fontWeight: 700,
          letterSpacing: "0.06em",
          textTransform: "uppercase"
        }}>
          <div style={{ flex: 1, height: "1px", backgroundColor: "#e2e8f0" }}></div>
          <span>OR CONTINUE WITH WEB3</span>
          <div style={{ flex: 1, height: "1px", backgroundColor: "#e2e8f0" }}></div>
        </div>

        {/* MetaMask Button (matching PDF page 3) */}
        <button
          onClick={handleMetaMaskLogin}
          disabled={loading}
          className="btn-outline"
          style={{
            width: "100%",
            padding: "0.75rem",
            borderRadius: "8px",
            marginBottom: "1.5rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.6rem"
          }}
        >
          <span style={{ fontSize: "1.2rem" }}>🦊</span>
          <span>Sign In with MetaMask Wallet</span>
        </button>

        {/* Demo Link */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", alignItems: "center", marginTop: "1rem" }}>
          <button
            onClick={handleDemoCitizen}
            type="button"
            style={{
              background: "none",
              border: "none",
              color: "#0f172a",
              fontSize: "0.82rem",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem"
            }}
          >
            <span>Demo 1: Sign In as Citizen (Land Owner)</span>
            <ArrowRight size={14} />
          </button>

          <button
            onClick={handleDemoRegistrar}
            type="button"
            style={{
              background: "none",
              border: "none",
              color: "#64748b",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem"
            }}
          >
            <span>Demo 2: Sign In as Government Registrar</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Bottom Link */}
      <div style={{ textAlign: "center", marginTop: "2rem", fontSize: "0.88rem", color: "#64748b" }}>
        New citizen or officer?{" "}
        <button
          onClick={() => onNavigate("register")}
          style={{
            background: "none",
            border: "none",
            fontWeight: 700,
            color: "#0f172a",
            cursor: "pointer",
            textDecoration: "underline"
          }}
        >
          Create an account here.
        </button>
      </div>
    </div>
  );
}

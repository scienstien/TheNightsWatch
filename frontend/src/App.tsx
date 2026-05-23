import React, { useState, useEffect, useMemo, type FormEvent } from "react";
import "./index.css";

/* ─── Types ─── */
interface Dependency {
  name: string;
  version: string;
  type: string;
  language: string;
  licenses: string[];
  purl: string;
}

interface ScanSummary {
  total_packages: number;
  languages: string[];
  package_types: string[];
}

interface RepoData {
  owner: string;
  repo: string;
  full_name: string;
  html_url: string;
  scan_summary: ScanSummary;
  dependencies: Dependency[];
}

interface AnalyzeResponse {
  status: string;
  message: string;
  data: RepoData;
}

/* ─── Snowfall generator ─── */
function Snowfall() {
  const flakes = useMemo(() => {
    return Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      size: Math.random() * 3 + 1,
      duration: Math.random() * 8 + 6,
      delay: Math.random() * 10,
      opacity: Math.random() * 0.4 + 0.1,
    }));
  }, []);

  return (
    <div className="snowfall" aria-hidden="true">
      {flakes.map((f) => (
        <div
          key={f.id}
          className="snowflake"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            opacity: f.opacity,
          }}
        />
      ))}
    </div>
  );
}

/* ─── Sword SVG Icon ─── */
function SwordIcon({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Blade */}
      <line x1="18" y1="2" x2="6" y2="14" />
      {/* Cross-guard */}
      <line x1="4" y1="12" x2="8" y2="16" />
      <line x1="3" y1="15" x2="9" y2="13" />
      {/* Grip & pommel */}
      <line x1="6" y1="14" x2="2" y2="22" />
      <circle cx="2" cy="22" r="0.5" fill="currentColor" />
      {/* Blade detail */}
      <line x1="17" y1="3" x2="12" y2="8" opacity="0.4" />
    </svg>
  );
}

/* ─── GitHub Icon ─── */
function GitHubIcon({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      className={className}
      style={style}
      fill="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.483 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.464-1.11-1.464-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.579.688.481C19.137 20.162 22 16.418 22 12c0-5.523-4.477-10-10-10z"
      />
    </svg>
  );
}

/* ─── Search Icon ─── */
function SearchIcon({ style }: { style?: React.CSSProperties }) {
  return (
    <svg style={style} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
      <circle cx="11" cy="11" r="8" />
      <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
    </svg>
  );
}

/* ─── Package Icon ─── */
function PackageIcon({ style }: { style?: React.CSSProperties }) {
  return (
    <svg style={style} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16.5 9.4l-9-5.19M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  );
}

/* ─── Dependency Results Panel ─── */
function DependencyResults({
  data,
  onReset,
}: {
  data: RepoData;
  onReset: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");

  const filteredDeps = useMemo(() => {
    let deps = data.dependencies;

    if (filterType !== "all") {
      deps = deps.filter((d) => d.type === filterType);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      deps = deps.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.version.toLowerCase().includes(q) ||
          d.language.toLowerCase().includes(q) ||
          d.licenses.some((l) => l.toLowerCase().includes(q))
      );
    }

    return deps;
  }, [data.dependencies, search, filterType]);

  const summary = data.scan_summary;

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* ── Success header ── */}
      <div style={{ textAlign: "center" }}>
        <div className="success-icon" style={{ margin: "0 auto 0.75rem" }}>
          <svg style={{ width: "1.5rem", height: "1.5rem" }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3
          style={{
            fontFamily: "var(--font-heading)",
            fontSize: "1.15rem",
            fontWeight: 700,
            color: "var(--nw-text-primary)",
            margin: "0 0 0.2rem 0",
          }}
        >
          The Watch Begins
        </h3>
        <p style={{ fontSize: "0.75rem", color: "var(--nw-text-muted)", margin: 0 }}>
          {data.full_name} — dependency scan complete
        </p>
      </div>

      {/* ── Summary stats ── */}
      <div className="dep-summary-grid">
        <div className="dep-stat-card">
          <span className="dep-stat-value">{summary.total_packages}</span>
          <span className="dep-stat-label">Packages</span>
        </div>
        <div className="dep-stat-card">
          <span className="dep-stat-value">{summary.languages.length}</span>
          <span className="dep-stat-label">Languages</span>
        </div>
        <div className="dep-stat-card">
          <span className="dep-stat-value">{summary.package_types.length}</span>
          <span className="dep-stat-label">Types</span>
        </div>
      </div>

      {/* ── Language & type badges ── */}
      {summary.languages.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", justifyContent: "center" }}>
          {summary.languages.map((lang) => (
            <span key={lang} className="dep-badge dep-badge-lang">{lang}</span>
          ))}
          {summary.package_types.map((t) => (
            <span key={t} className="dep-badge dep-badge-type">{t}</span>
          ))}
        </div>
      )}

      {/* ── Search & filter ── */}
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1 }}>
          <SearchIcon
            style={{
              position: "absolute",
              left: "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              width: "1rem",
              height: "1rem",
              color: "var(--nw-text-dim)",
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dependencies..."
            className="nw-input dep-search-input"
          />
        </div>
        {summary.package_types.length > 1 && (
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="dep-filter-select"
          >
            <option value="all">All types</option>
            {summary.package_types.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        )}
      </div>

      {/* ── Dependency table ── */}
      <div className="dep-table-wrapper">
        <div className="dep-table-header">
          <span style={{ flex: 2 }}>Package</span>
          <span style={{ flex: 1 }}>Version</span>
          <span style={{ flex: 1 }}>Type</span>
          <span style={{ flex: 1 }}>License</span>
        </div>

        <div className="dep-table-body">
          {filteredDeps.length === 0 ? (
            <div className="dep-table-empty">
              <PackageIcon style={{ width: "2rem", height: "2rem", color: "var(--nw-text-dim)", marginBottom: "0.5rem" }} />
              <span>No dependencies found{search ? " matching your search" : ""}</span>
            </div>
          ) : (
            filteredDeps.map((dep, i) => (
              <div key={`${dep.name}-${dep.version}-${i}`} className="dep-table-row">
                <div style={{ flex: 2, minWidth: 0 }}>
                  <span className="dep-name">{dep.name}</span>
                  {dep.language && <span className="dep-lang-hint">{dep.language}</span>}
                </div>
                <span style={{ flex: 1 }} className="dep-version">
                  {dep.version || "—"}
                </span>
                <span style={{ flex: 1 }}>
                  <span className="dep-type-pill">{dep.type}</span>
                </span>
                <span style={{ flex: 1, color: "var(--nw-text-muted)", fontSize: "0.72rem" }}>
                  {dep.licenses.length > 0 ? dep.licenses.join(", ") : "—"}
                </span>
              </div>
            ))
          )}
        </div>

        {filteredDeps.length > 0 && (
          <div className="dep-table-footer">
            Showing {filteredDeps.length} of {data.dependencies.length} packages
          </div>
        )}
      </div>

      {/* ── Actions ── */}
      <div style={{ display: "flex", gap: "0.75rem", flexDirection: "column", alignItems: "center" }}>
        <a
          href={data.html_url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-link"
          style={{ width: "100%" }}
        >
          <span>View on GitHub</span>
          <svg style={{ width: "0.875rem", height: "0.875rem" }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>

        <button
          onClick={onReset}
          style={{
            fontSize: "0.8rem",
            color: "var(--nw-text-dim)",
            background: "none",
            border: "none",
            cursor: "pointer",
            textDecoration: "underline",
            textUnderlineOffset: "4px",
            fontFamily: "var(--font-heading)",
            letterSpacing: "0.05em",
            transition: "color 0.2s ease",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--nw-text-secondary)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--nw-text-dim)")}
        >
          Add Another to the Watch
        </button>
      </div>
    </div>
  );
}

/* ─── Main App ─── */
export function App() {
  const [repoUrl, setRepoUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RepoData | null>(null);

  // Client-side helper check for warning indication
  const isUrlDirty = repoUrl.length > 0;
  const isUrlValid =
    !isUrlDirty ||
    repoUrl.startsWith("https://github.com/") ||
    repoUrl.startsWith("git@github.com:");

  // Animate loading phases
  useEffect(() => {
    if (!loading) {
      setLoadingPhase("");
      return;
    }

    const phases = [
      "Swearing the oath...",
      "Cloning the repository...",
      "Scanning for dependencies...",
      "Building the manifest...",
      "The watch is almost complete...",
    ];
    let idx = 0;
    setLoadingPhase(phases[0]!);

    const interval = setInterval(() => {
      idx++;
      if (idx < phases.length) {
        setLoadingPhase(phases[idx]!);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [loading]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!repoUrl.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("http://localhost:8000/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ repo_url: repoUrl }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to analyze repository");
      }

      setResult(data.data);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setRepoUrl("");
    setResult(null);
    setError(null);
  };

  return (
    <>
      {/* Snowfall layer */}
      <Snowfall />

      {/* Main content */}
      <div
        style={{
          width: "100%",
          maxWidth: result ? "48rem" : "28rem",
          padding: "3rem 1.5rem",
          position: "relative",
          zIndex: 10,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transition: "max-width 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        {/* Brand Pill */}
        <div className="brand-pill animate-float-up" style={{ marginBottom: "1.5rem" }}>
          <span className="brand-dot" />
          <SwordIcon className="" style={{ width: "12px", height: "12px" }} />
          The Night's Watch
        </div>

        {/* Main Header */}
        <div
          className="animate-float-up delay-100"
          style={{ textAlign: "center", marginBottom: "1rem" }}
        >
          <h1
            className="shimmer-text"
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "2.5rem",
              fontWeight: 800,
              letterSpacing: "0.02em",
              lineHeight: 1.1,
              margin: "0 0 0.5rem 0",
            }}
          >
            The Wall
          </h1>
          <p
            style={{
              fontSize: "0.85rem",
              color: "var(--nw-text-secondary)",
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            Every repository needs a watcher. Take the oath.
          </p>
        </div>

        {/* Oath quote */}
        <p className="oath-text animate-float-up delay-200" style={{ marginBottom: "2rem" }}>
          "Night gathers, and now my watch begins. I am the sword in the darkness,
          the watcher on the walls."
        </p>

        {/* Glassmorphic Container Card */}
        <div
          className="glass-card animate-float-up delay-300"
          style={{ width: "100%", padding: "2rem" }}
        >
          {!result && !loading ? (
            <form
              onSubmit={handleSubmit}
              style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}
            >
              {/* Label */}
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                <label
                  htmlFor="repoUrl"
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.12em",
                    color: "var(--nw-text-muted)",
                    fontFamily: "var(--font-heading)",
                  }}
                >
                  Repository to Guard
                </label>

                {/* Input field with icon */}
                <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <GitHubIcon
                    className=""
                    style={{
                      position: "absolute",
                      left: "0.875rem",
                      width: "1.25rem",
                      height: "1.25rem",
                      color: "var(--nw-text-dim)",
                      pointerEvents: "none",
                    }}
                  />
                  <input
                    id="repoUrl"
                    type="text"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    disabled={loading}
                    className={`nw-input ${!isUrlValid ? "error" : ""}`}
                  />
                </div>

                {/* URL validation warning */}
                {isUrlDirty && !isUrlValid && (
                  <span
                    className="animate-fade-in"
                    style={{
                      fontSize: "0.75rem",
                      color: "#fca5a5",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem",
                    }}
                  >
                    ⚠️ URL should start with https://github.com/
                  </span>
                )}
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={loading || !repoUrl.trim() || !isUrlValid}
                className="btn-oath"
              >
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "0.5rem",
                  }}
                >
                  <SwordIcon style={{ width: "1rem", height: "1rem" }} />
                  Take the Black
                </span>
              </button>

              {/* Error message */}
              {error && (
                <div className="error-box">
                  <span style={{ fontWeight: 600, display: "block", marginBottom: "0.25rem" }}>
                    The oath could not be sworn
                  </span>
                  {error}
                </div>
              )}
            </form>
          ) : loading ? (
            /* ── Loading state ── */
            <div
              className="animate-fade-in"
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                padding: "2rem 0",
                gap: "1.25rem",
              }}
            >
              <div className="scan-spinner">
                <div className="scan-spinner-ring" />
                <SwordIcon style={{ width: "1.25rem", height: "1.25rem", color: "var(--nw-ice-300)" }} />
              </div>
              <div>
                <p
                  className="loading-phase-text"
                  style={{
                    fontFamily: "var(--font-heading)",
                    fontSize: "0.9rem",
                    fontWeight: 600,
                    color: "var(--nw-ice-200)",
                    margin: "0 0 0.35rem 0",
                    letterSpacing: "0.04em",
                  }}
                >
                  {loadingPhase}
                </p>
                <p style={{ fontSize: "0.75rem", color: "var(--nw-text-dim)", margin: 0 }}>
                  This may take a minute for large repositories
                </p>
              </div>
              <div className="scan-progress-bar">
                <div className="scan-progress-fill" />
              </div>
            </div>
          ) : (
            /* ── Results state ── */
            <DependencyResults data={result!} onReset={handleReset} />
          )}
        </div>

        {/* Footer — The oath never ends */}
        <p
          className="animate-float-up delay-400"
          style={{
            marginTop: "2rem",
            fontSize: "0.65rem",
            color: "var(--nw-text-dim)",
            letterSpacing: "0.15em",
            textTransform: "uppercase",
            fontFamily: "var(--font-heading)",
            opacity: 0.5,
          }}
        >
          And now my watch begins
        </p>
      </div>
    </>
  );
}

export default App;

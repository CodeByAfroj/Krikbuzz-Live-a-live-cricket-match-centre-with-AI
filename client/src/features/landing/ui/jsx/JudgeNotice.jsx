import { useState } from "react";
import { Link } from "react-router-dom";
import { Info, X } from "lucide-react";

export default function JudgeNotice() {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <aside
      role="note"
      aria-label="Judge notice"
      style={{
        marginTop: "72px",
        background: "#ecfdf5",
        borderBottom: "1px solid #a7f3d0",
        color: "#065f46",
        padding: "10px 20px",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          fontSize: "0.9rem",
          lineHeight: 1.45,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1, minWidth: "240px" }}>
          <Info size={18} style={{ flexShrink: 0 }} />
          <span>
            <strong>Note for Judges:</strong> The backend is hosted on <strong>Render&apos;s free tier</strong> and
            may take a few seconds to wake up on the first request. Use{" "}
            <Link to="/login" style={{ color: "#047857", fontWeight: 700, textDecoration: "underline" }}>
              demo credentials on Login
            </Link>{" "}
            (Fan: <code>fan@krikbuzz.live</code> / <code>Fan@123</code>, Scorer: <code>scorer@krikbuzz.live</code> /{" "}
            <code>Scorer@123</code>, Admin: <code>admin@krikbuzz.live</code> / <code>Admin@123</code>) or jump straight
            to{" "}
            <Link to="/matches/demo" style={{ color: "#047857", fontWeight: 700, textDecoration: "underline" }}>
              Live Demo
            </Link>
            .
          </span>
        </div>
        <button
          type="button"
          aria-label="Dismiss notice"
          onClick={() => setVisible(false)}
          style={{
            background: "transparent",
            border: "none",
            color: "#065f46",
            cursor: "pointer",
            padding: "4px",
            display: "inline-flex",
            alignItems: "center",
          }}
        >
          <X size={18} />
        </button>
      </div>
    </aside>
  );
}


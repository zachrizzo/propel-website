import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Propel Job Agent: job applications in Chrome";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const logoDataUrl = `data:image/png;base64,${readFileSync(
    join(process.cwd(), "public", "propel-logo.png"),
  ).toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#ffffff",
          backgroundImage: "linear-gradient(115deg, #f4f9ff, #c4e0ff)",
          color: "#0e1622",
          padding: "64px 72px",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <img src={logoDataUrl} width={58} height={58} alt="" />

          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 30, fontWeight: 800 }}>Propel</span>
            <span style={{ color: "#2386e7", fontSize: 17, fontWeight: 700, letterSpacing: 1.4 }}>
              AI JOB APPLICATION ASSISTANT FOR CHROME
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 990 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 78,
              fontWeight: 800,
              letterSpacing: -2.8,
              lineHeight: 1.04,
            }}
          >
            <span>Apply to jobs.</span>
            <span style={{ color: "#2386e7" }}>Skip the retyping.</span>
          </div>
          <div style={{ marginTop: 26, color: "#4f6070", fontSize: 25, lineHeight: 1.35 }}>
            Propel fills out multi-page forms, attaches your resume, and asks when it needs an answer from you.
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {[
            "Reuse saved answers",
            "Review before sending",
            "Free plan available",
          ].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                border: "1px solid rgba(35, 134, 231, 0.35)",
                borderRadius: 999,
                background: "rgba(35, 134, 231, 0.08)",
                color: "#1d6bbf",
                padding: "10px 17px",
                fontSize: 17,
                fontWeight: 700,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}

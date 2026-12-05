import { ImageResponse } from "next/og";

export const alt = "Ripasso — Prepara l'esame con chi l'ha appena passato";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#faf7f0",
          color: "#171c3a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "#1f2a6b",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 48,
              fontWeight: 800,
              borderBottom: "10px solid #ffd84d",
            }}
          >
            R
          </div>
          <div style={{ fontSize: 44, fontWeight: 800 }}>Ripasso</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
            Prepara l&apos;esame con chi
          </div>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
            l&apos;ha&nbsp;
            <span style={{ background: "#ffd84d", padding: "0 14px" }}>appena passato.</span>
          </div>
        </div>
        <div style={{ fontSize: 32, color: "#555a75" }}>
          Tutoring tra studenti universitari · Prenoti e paghi in un minuto
        </div>
      </div>
    ),
    size,
  );
}

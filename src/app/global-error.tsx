"use client";

/** Last resort, when even the layout failed: no styles, fonts or translations. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0284c7",
          color: "#111",
          font: "400 17px/1.5 Tahoma, sans-serif",
        }}
      >
        <div style={{ background: "#dbe7ef", border: "3px solid #111", padding: 24, maxWidth: 440 }}>
          <p style={{ marginTop: 0 }}>
            Le site ne répond pas. Tes données déjà enregistrées sont en sécurité.
            <br />
            <span lang="en">The site isn&apos;t responding. Anything already saved is safe.</span>
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ font: "inherit", padding: "10px 18px", border: "3px solid #111", cursor: "pointer" }}
          >
            Réessayer / <span lang="en">Try again</span>
          </button>
        </div>
      </body>
    </html>
  );
}

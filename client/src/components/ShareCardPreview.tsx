import { useEffect, useState } from "react";

export interface ShareCardPreviewProps {
  siteName: string;
  tagline: string;
  logoUrl: string;
}

export function ShareCardPreview({
  siteName,
  tagline,
  logoUrl,
}: ShareCardPreviewProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const hasLogo = Boolean(logoUrl.trim()) && !imageFailed;

  useEffect(() => {
    setImageFailed(false);
  }, [logoUrl]);

  return (
    <section className="share-preview" aria-label="Share card preview">
      <style>{`
        .share-preview {
          --share-ink: #183a32;
          --share-paper: #f4f0e4;
          --share-citrus: #d7e58a;
          width: 100%;
          color: var(--share-ink);
        }
        .share-preview__heading {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          margin: 0 0 10px;
        }
        .share-preview__title {
          margin: 0;
          font-size: 0.875rem;
          font-weight: 650;
          letter-spacing: 0.01em;
        }
        .share-preview__dimensions {
          color: #6c7b70;
          font-size: 0.7rem;
          font-variant-numeric: tabular-nums;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .share-preview__canvas {
          position: relative;
          display: grid;
          grid-template-columns: minmax(0, 1.13fr) minmax(0, 0.87fr);
          width: 100%;
          aspect-ratio: 1200 / 630;
          min-height: 0;
          overflow: hidden;
          isolation: isolate;
          border: 1px solid rgba(24, 58, 50, 0.13);
          border-radius: 14px;
          background: var(--share-paper);
          box-shadow: 0 16px 36px rgba(32, 57, 43, 0.10), 0 2px 7px rgba(32, 57, 43, 0.06);
        }
        .share-preview__copy {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: center;
          min-width: 0;
          padding: clamp(18px, 5.2%, 64px);
        }
        .share-preview__eyebrow {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: clamp(12px, 3.4%, 28px);
          color: #5b7567;
          font-size: clamp(7px, 0.85vw, 11px);
          font-weight: 700;
          letter-spacing: 0.2em;
          line-height: 1;
          text-transform: uppercase;
        }
        .share-preview__eyebrow::before {
          width: 20px;
          height: 1px;
          background: #9cac6d;
          content: "";
        }
        .share-preview__name {
          max-width: 100%;
          margin: 0;
          overflow-wrap: anywhere;
          color: var(--share-ink);
          font-family: Georgia, "Times New Roman", serif;
          font-size: clamp(20px, 5.2vw, 66px);
          font-weight: 500;
          letter-spacing: -0.055em;
          line-height: 0.98;
        }
        .share-preview__tagline {
          max-width: 34ch;
          margin: clamp(8px, 2.1%, 20px) 0 0;
          overflow-wrap: anywhere;
          color: #53675d;
          font-size: clamp(9px, 1.45vw, 18px);
          font-weight: 450;
          letter-spacing: 0.005em;
          line-height: 1.45;
        }
        .share-preview__rule {
          width: clamp(24px, 4vw, 48px);
          height: 3px;
          margin-top: clamp(14px, 4%, 34px);
          border-radius: 3px;
          background: #c0ce79;
        }
        .share-preview__art {
          position: relative;
          display: grid;
          place-items: center;
          min-width: 0;
          overflow: hidden;
          background: #254a3d;
        }
        .share-preview__art::before,
        .share-preview__art::after {
          position: absolute;
          z-index: 0;
          border: 1px solid rgba(226, 235, 179, 0.28);
          border-radius: 50%;
          content: "";
          pointer-events: none;
        }
        .share-preview__art::before {
          width: 86%;
          aspect-ratio: 1;
          transform: translate(17%, -13%);
        }
        .share-preview__art::after {
          width: 60%;
          aspect-ratio: 1;
          transform: translate(17%, -13%);
        }
        .share-preview__sun {
          position: absolute;
          top: -25%;
          right: -18%;
          width: 76%;
          aspect-ratio: 1;
          border-radius: 50%;
          background: #d7e58a;
          opacity: 0.94;
        }
        .share-preview__image-wrap {
          position: relative;
          z-index: 1;
          display: grid;
          place-items: center;
          width: 67%;
          height: 61%;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.36);
          border-radius: 10px;
          background: rgba(245, 242, 226, 0.96);
          box-shadow: 0 14px 34px rgba(10, 30, 23, 0.2);
        }
        .share-preview__image {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          padding: 9%;
        }
        .share-preview__fallback {
          display: grid;
          place-items: center;
          width: 100%;
          height: 100%;
          padding: 10%;
          color: var(--share-ink);
          font-family: Georgia, "Times New Roman", serif;
          font-size: clamp(16px, 3vw, 38px);
          letter-spacing: -0.06em;
          line-height: 1;
          text-align: center;
          overflow-wrap: anywhere;
        }
        .share-preview__site-mark {
          position: absolute;
          right: clamp(10px, 2.8%, 28px);
          bottom: clamp(10px, 2.8%, 28px);
          z-index: 1;
          color: rgba(244, 240, 228, 0.77);
          font-size: clamp(6px, 0.72vw, 9px);
          font-weight: 650;
          letter-spacing: 0.16em;
          text-transform: uppercase;
        }
        @media (max-width: 480px) {
          .share-preview__canvas { grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr); border-radius: 10px; }
          .share-preview__copy { padding: 7% 6%; }
          .share-preview__name { font-size: clamp(18px, 6vw, 28px); }
          .share-preview__tagline { font-size: clamp(8px, 2.55vw, 12px); }
          .share-preview__eyebrow { font-size: 6px; letter-spacing: 0.12em; }
        }
      `}</style>

      <div className="share-preview__heading">
        <h3 className="share-preview__title">Share card preview</h3>
        <span className="share-preview__dimensions">1200 × 630</span>
      </div>

      <div
        className="share-preview__canvas"
        role="img"
        aria-label={`Share card preview for ${siteName}${tagline ? `: ${tagline}` : ""}`}
      >
        <div className="share-preview__copy">
          <div className="share-preview__eyebrow">Product collection</div>
          <h2 className="share-preview__name">{siteName}</h2>
          {tagline.trim() && <p className="share-preview__tagline">{tagline}</p>}
          <span className="share-preview__rule" aria-hidden="true" />
        </div>
        <div className="share-preview__art" aria-hidden="true">
          <span className="share-preview__sun" />
          <div className="share-preview__image-wrap">
            {hasLogo ? (
              <img
                className="share-preview__image"
                src={logoUrl}
                alt=""
                onError={() => setImageFailed(true)}
              />
            ) : (
              <span className="share-preview__fallback">{siteName}</span>
            )}
          </div>
          <span className="share-preview__site-mark">Explore · Connect · Order</span>
        </div>
      </div>
    </section>
  );
}

import { memo } from "react";
import { Z } from "@/lib/zIndex";

interface LoadingScreenProps {
  message?: string;
}

/** Shares the inline boot styles in index.html to keep the first paint and React handoff stable. */
function LoadingScreenComponent({ message = "Opening your portal…" }: LoadingScreenProps) {
  return (
    <div className="boot portal-loading" style={{ zIndex: Z.modal }} aria-busy="true" aria-label="Employee portal loading">
      <style>{`
        .portal-loading .boot-track {
          position: relative;
          height: 3px;
          overflow: hidden;
          border-radius: 0;
          background: var(--line-dark, rgba(224,222,215,0.14));
          animation: none;
        }
        .portal-loading .boot-track::before,
        .portal-loading .boot-track::after { content: none; animation: none; }
        .portal-loading .boot-progress {
          position: absolute;
          top: 0;
          left: 0;
          width: 36%;
          height: 1px;
          background: #FF3D00;
        }
        .portal-loading .boot-sweep {
          position: absolute;
          bottom: 0;
          left: 0;
          width: 25%;
          height: 1px;
          background: var(--blueprint, #00A1FF);
        }
        @media (prefers-reduced-motion: no-preference) {
          .portal-loading .boot-sweep { animation: loading-sweep 1.8s var(--ease-cinematic) 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .portal-loading *, .portal-loading *::before, .portal-loading *::after {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
      <div className="boot-content">
        <div className="boot-corners" aria-hidden="true"><i /><i /><i /><i /></div>
        <p className="boot-eyebrow">ATTS / PORTAL</p>
        <p className="boot-name">All <em>Terrain</em></p>
        <p className="boot-sub">Tree Service · Employee Portal</p>
        <div className="boot-loading">
          <p className="boot-status" role="status" aria-live="polite">{message}</p>
          <div className="boot-track" aria-hidden="true"><span className="boot-progress" /><span className="boot-sweep" /></div>
          <p className="boot-help">
            <span>Taking longer than usual.<br />If this continues, check your connection.</span>
          </p>
        </div>
      </div>
    </div>
  );
}

const LoadingScreen = memo(LoadingScreenComponent);
export default LoadingScreen;

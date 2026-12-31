import { memo } from "react";
import { Z } from "@/lib/zIndex";

interface LoadingScreenProps {
  message?: string;
}

/** Shares the inline boot styles in index.html to keep the first paint and React handoff stable. */
function LoadingScreenComponent({ message = "Opening your portal…" }: LoadingScreenProps) {
  return (
    <div className="boot" style={{ zIndex: Z.modal }}>
      <div className="boot-content">
        <div className="boot-corners" aria-hidden="true"><i /><i /><i /><i /></div>
        <p className="boot-eyebrow">ATTS / PORTAL</p>
        <p className="boot-name">All <em>Terrain</em></p>
        <p className="boot-sub">Tree Service · Employee Portal</p>
        <div className="boot-loading">
          <p className="boot-status" role="status" aria-live="polite">{message}</p>
          <div className="boot-track" aria-hidden="true" />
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

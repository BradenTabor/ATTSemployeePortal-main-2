import type { SiteInfo } from '../../config/emergency/types';
import type { LiveLocation } from '../../hooks/emergency/useCurrentLocation';

const FOCUS_RING =
  'focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';
const FOCUS_RING_ALT =
  'focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface PanicPathProps {
  site: SiteInfo;
  /** Site directions are shown only once confirmed real. */
  siteDataVerified?: boolean;
  liveLocation?: LiveLocation | null;
  locationStatus?: 'idle' | 'loading' | 'success' | 'error' | 'denied' | 'unsupported';
  onShowTriage: () => void;
  onShowSupervisor?: () => void;
  onRetryLocation?: () => void;
}

export default function PanicPath({
  site,
  siteDataVerified = false,
  liveLocation,
  locationStatus = 'idle',
  onShowTriage,
  onShowSupervisor,
  onRetryLocation,
}: PanicPathProps) {
  const isLive = liveLocation && locationStatus === 'success';
  const hasLocation = isLive && liveLocation.address;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 text-bone sm:px-8 [overflow-wrap:anywhere]" role="region" aria-label="Emergency quick actions">
      {/* ── 911 BUTTON ── */}
      <a
        href="tel:911"
        className={`cta-ember cta-shape-leaf block min-h-[80px] w-full border px-5 py-7 text-center type-novel text-[clamp(1.5rem,5vw,2.25rem)] font-extrabold leading-tight transition-colors duration-150 motion-reduce:transition-none ${FOCUS_RING}`}
        aria-label="Call 911 emergency services immediately"
      >
        <span aria-hidden="true" className="mr-2 text-2xl align-middle">☎️</span>
        CALL 911 NOW
      </a>

      {/* ── LOCATION CARD ── */}
      <div
        className="relative border border-line-dark bg-surface-1 text-bone"
        role="region"
        aria-label="Your location for 911 dispatch"
      >
        <FrameTicks />
        <div className="border-b border-line-dark px-5 py-3">
          <p className="font-mono text-[11px] tracking-[0.12em] text-bone-2 uppercase">
            Tell 911 you are at:
          </p>
        </div>

        <div className="m-1 space-y-3 bg-paper px-4 py-5 text-left text-ink sm:px-5">
          {hasLocation ? (
            <>
              <p className="text-ink text-xl sm:text-2xl font-bold leading-snug">
                {liveLocation.address}
              </p>
              <p className="text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em]">
                <span aria-hidden="true" className="inline-block w-2 h-2 bg-verdant-500 rounded-full mr-1.5 align-middle" />
                Live GPS location
              </p>
              {liveLocation.crossStreets && (
                <p className="text-ink text-sm">Near {liveLocation.crossStreets}</p>
              )}
            </>
          ) : (
            <>
              {locationStatus === 'loading' && (
                <div className="py-2" aria-live="polite">
                  <div className="flex items-center justify-center gap-2 text-ink-2 text-sm">
                    <span aria-hidden="true" className="inline-block h-4 w-8 shrink-0 border border-line-light bg-paper-3" />
                    Getting your location…
                  </div>
                </div>
              )}
              {(locationStatus === 'idle' || locationStatus === 'loading') ? null : (
                <div className="py-2">
                  <p className="mb-2 border-l border-danger pl-3 text-sm text-ink">
                    Unable to determine your location.
                  </p>
                  {(locationStatus === 'error' || locationStatus === 'denied') && onRetryLocation && (
                    <button
                      type="button"
                      onClick={onRetryLocation}
                      className="tap-44 relative inline-flex min-h-11 items-center border border-line-light px-3 text-sm font-medium text-ink underline underline-offset-2 hover:bg-paper-3 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                    >
                      Try GPS again
                    </button>
                  )}
                  {locationStatus === 'denied' && (
                    <p className="text-ink-2 text-xs mt-2">
                      Location permission was denied. Enable location access in your browser settings.
                    </p>
                  )}
                  {locationStatus === 'unsupported' && (
                    <p className="text-ink-2 text-xs mt-2">
                      GPS is not available on this device. Tell 911 your location verbally.
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          <div className="bg-paper-2 border border-line-light px-4 py-3 mt-2">
            <p className="text-ink text-sm font-medium leading-relaxed">
              {siteDataVerified
                ? `"${site.emergencyAccess.instructions}"`
                : 'Give the road name and nearest cross street, mile marker or landmark. Send someone to the road to flag down the ambulance.'}
            </p>
          </div>
        </div>

        {siteDataVerified && site.text911Available && (
          <div className="bg-surface-1 border-t border-line-dark px-5 py-3">
            <p className="text-bone-2 text-xs leading-relaxed">
              <span aria-hidden="true" className="mr-1.5">💬</span>
              Text-to-911 is available in this area.{' '}
              {hasLocation ? (
                <span className="text-bone font-medium">
                  Text &quot;911&quot; with your emergency and location: {liveLocation.address}
                </span>
              ) : (
                <span className="text-bone font-medium">
                  Text &quot;911&quot; with your emergency and your current location.
                </span>
              )}
            </p>
          </div>
        )}
      </div>

      {/* ── ACTION BUTTONS ── */}
      <div className="space-y-3">
        <p className="text-bone-2 text-sm text-center font-medium">
          Need specific emergency procedures?
        </p>
        <button
          type="button"
          onClick={onShowTriage}
          className={`relative block min-h-[52px] w-full border border-line-dark bg-surface-1 px-5 py-4 text-center text-base font-medium text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-2 motion-reduce:transition-none ${FOCUS_RING_ALT}`}
        >
          <span aria-hidden="true" className="mr-2 text-lg">🆘</span>
          I&apos;m helping someone — what do I do?
        </button>
        {onShowSupervisor && (
          <button
            type="button"
            onClick={onShowSupervisor}
            className={`relative block min-h-[52px] w-full border border-line-dark bg-surface-1 px-5 py-4 text-center text-base font-medium text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-2 motion-reduce:transition-none ${FOCUS_RING_ALT}`}
          >
            <span aria-hidden="true" className="mr-2 text-lg">📋</span>
            I&apos;m managing the scene — coordination tools
          </button>
        )}
      </div>
    </div>
  );
}

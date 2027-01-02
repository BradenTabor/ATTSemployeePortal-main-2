import { memo } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useModalOverlay } from "../../hooks/useModalOverlay";
import {
  AlertTriangle,
  Clock,
  Fuel,
  Truck,
  Images,
  FileSignature,
  Copy,
  X,
  ChevronDown,
} from "lucide-react";

export interface MediaEntry {
  label: string;
  url: string;
}

export interface SignatureEntry {
  label: string;
  url?: string;
  text?: string;
}

export interface DvirDetailModalProps {
  truckNumber: string | null;
  submittedAt: string;
  status: "failed" | "passed";
  failCount: number;
  hasMechanicUpdate: boolean;
  vehicleFails: string[];
  aerialFails: string[];
  chipperNumber: string | null;
  trailerNumber: string | null;
  mileage: number | null;
  truckGvwr: string | null;
  driversName: string | null;
  driversLicenseNumber: string | null;
  driversLicenseClass: string | null;
  medicalCardExp: string | null;
  notes: string | null;
  aerialNotes: string | null;
  mediaEntries: MediaEntry[];
  signatureEntries: SignatureEntry[];
  onClose: () => void;
  onUseAsTemplate?: () => void;
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown date";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const sectionCard = "min-w-0 border border-line-light bg-paper p-4 text-ink [overflow-wrap:anywhere]";
const primaryAction = "cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border border-ember bg-ember px-4 py-2 text-sm font-semibold text-void transition-colors hover:border-ember hover:bg-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-3 motion-reduce:transition-none";

function FrameTicks() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  label,
  accent = "text-ink-2",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  accent?: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-line-light">
      <Icon className={`w-4 h-4 ${accent}`} />
      <h3 className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
        {label}
      </h3>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-baseline gap-3 py-2">
      <span className="font-mono text-[11px] text-ink-2">{label}</span>
      <span className="min-w-0 break-words text-right text-sm font-medium tabular-nums text-ink">
        {value}
      </span>
    </div>
  );
}

export const DvirDetailModal = memo(function DvirDetailModal({
  truckNumber,
  submittedAt,
  status,
  failCount,
  hasMechanicUpdate,
  vehicleFails,
  aerialFails,
  chipperNumber,
  trailerNumber,
  mileage,
  truckGvwr,
  driversName,
  driversLicenseNumber,
  driversLicenseClass,
  medicalCardExp,
  notes,
  aerialNotes,
  mediaEntries,
  signatureEntries,
  onClose,
  onUseAsTemplate,
}: DvirDetailModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const allFails = [...vehicleFails, ...aerialFails];
  const { modalRef, zIndex } = useModalOverlay({
    isOpen: true,
    onClose,
    zIndex: 100,
  });

  const content = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.15 : 0.45 }}
      className="fixed inset-0 flex items-center justify-center px-5 py-5 sm:px-8 sm:py-8"
      style={{ zIndex }}
      aria-hidden
    >
      <motion.div
        className="absolute inset-0 bg-void/[0.72]"
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dvir-detail-modal-title"
        initial={{
          opacity: 0,
          y: prefersReducedMotion ? 0 : 24,
          scale: prefersReducedMotion ? 1 : 0.97,
        }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={
          prefersReducedMotion
            ? { duration: 0.15 }
            : { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }
        }
        className="relative z-10 flex max-h-[calc(100dvh-2.5rem)] w-full min-w-0 max-w-[1320px] flex-col overflow-hidden rounded-none border border-line-dark bg-void text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)] sm:max-h-[calc(100dvh-4rem)]"
      >
        <FrameTicks />
        {/* Sticky header */}
        <div className="relative z-10 shrink-0 border-b border-line-dark bg-surface-1 px-5 py-5 [overflow-wrap:anywhere] sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 basis-36">
              <div className="flex items-center gap-2 mb-1">
                <div className="hidden shrink-0 border border-line-dark bg-surface-2 p-2 sm:block">
                  <Truck className="w-4 h-4 text-bone-2" aria-hidden />
                </div>
                <h2
                  id="dvir-detail-modal-title"
                  className="type-novel min-w-0 break-words text-[clamp(1.25rem,3vw,2rem)] leading-tight text-bone"
                >
                  Truck <span className="font-editorial italic">{truckNumber || "N/A"}</span>
                </h2>
              </div>
              <p className="mt-2 font-mono text-[11px] leading-relaxed text-bone-2">
                {formatDateTime(submittedAt)}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <span
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-none border px-2 py-1 font-mono text-[11px] ${
                  status === "failed"
                    ? "border-danger/60 text-bone"
                    : "border-line-dark text-bone"
                }`}
              >
                {status === "failed" ? (
                  <>
                    <AlertTriangle className="w-3 h-3 text-danger" aria-hidden />
                    {failCount} Fail{failCount !== 1 ? "s" : ""}
                  </>
                ) : (
                  <>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" aria-hidden />
                    Passed
                  </>
                )}
              </span>
              {hasMechanicUpdate && (
                <span className="hidden min-h-8 items-center gap-1 rounded-none border border-line-dark px-2 py-1 font-mono text-[11px] text-bone-2 sm:inline-flex">
                  <Clock className="w-3 h-3" aria-hidden />
                  Mechanic
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark text-bone-2 transition-colors hover:border-bone hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-paper-2 px-5 py-5 text-ink [overflow-wrap:anywhere] sm:px-8">
          {/* Action bar */}
          {onUseAsTemplate && (
            <div className="flex flex-wrap items-center gap-3 border-b border-line-light pb-5">
              <button
                type="button"
                onClick={onUseAsTemplate}
                className={primaryAction}
              >
                <Copy className="w-3.5 h-3.5" aria-hidden />
                Use as Template
              </button>
            </div>
          )}

          {/* Vehicle & Driver cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={sectionCard}>
              <SectionHeader icon={Truck} label="Vehicle" />
              <div className="divide-y divide-line-light">
                <DetailRow
                  label="Chipper"
                  value={chipperNumber ? `#${chipperNumber}` : "—"}
                />
                <DetailRow
                  label="Trailer"
                  value={trailerNumber ? `#${trailerNumber}` : "—"}
                />
                <DetailRow
                  label="Mileage"
                  value={mileage?.toLocaleString() ?? "—"}
                />
                <DetailRow label="GVWR" value={truckGvwr || "—"} />
              </div>
            </div>
            <div className={sectionCard}>
              <SectionHeader icon={Fuel} label="Driver & Compliance" />
              <div className="divide-y divide-line-light">
                <DetailRow label="Driver" value={driversName ?? "—"} />
                <DetailRow
                  label="License"
                  value={driversLicenseNumber || "—"}
                />
                <DetailRow label="Class" value={driversLicenseClass || "—"} />
                <DetailRow
                  label="Med Card Exp"
                  value={medicalCardExp || "—"}
                />
              </div>
            </div>
          </div>

          {/* Checklist results */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <ChevronDown className="w-4 h-4 text-ink-2" aria-hidden />
              <h3 className="text-sm font-semibold text-ink">
                Checklist Results
              </h3>
            </div>
            {allFails.length === 0 ? (
              <div className="flex items-center gap-2 rounded-none border border-line-light bg-paper px-4 py-4 text-sm text-ink">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" aria-hidden />
                All inspection items passed.
              </div>
            ) : (
              <div className="max-h-56 space-y-3 overflow-y-auto rounded-none border border-line-light border-l-danger bg-paper px-4 py-4 text-sm">
                {vehicleFails.length > 0 && (
                  <div>
                    <p className="text-[11px] uppercase text-ink-2 mb-1.5 font-mono font-medium tracking-[0.14em]">
                      Vehicle / Trailer
                    </p>
                    <ul className="space-y-1">
                      {vehicleFails.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-ink"
                        >
                          <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0 text-danger" aria-hidden />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {aerialFails.length > 0 && (
                  <div
                    className={
                      vehicleFails.length > 0
                        ? "pt-2 border-t border-danger/40"
                        : ""
                    }
                  >
                    <p className="text-[11px] uppercase text-ink-2 mb-1.5 font-mono font-medium tracking-[0.14em]">
                      Aerial Lift
                    </p>
                    <ul className="space-y-1">
                      {aerialFails.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-ink"
                        >
                          <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0 text-danger" aria-hidden />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={sectionCard}>
              <p className="text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">
                Driver Notes
              </p>
              <p className="text-sm text-ink leading-relaxed min-h-[40px]">
                {notes?.trim() || (
                  <span className="italic text-ink-2">No notes provided</span>
                )}
              </p>
            </div>
            <div className={sectionCard}>
              <p className="text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">
                Aerial Notes
              </p>
              <p className="text-sm text-ink leading-relaxed min-h-[40px]">
                {aerialNotes?.trim() || (
                  <span className="italic text-ink-2">No aerial notes provided</span>
                )}
              </p>
            </div>
          </div>

          {/* Photos */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Images className="w-4 h-4 text-ink-2" aria-hidden />
              <h3 className="text-sm font-semibold text-ink">
                Inspection Photos
              </h3>
              {mediaEntries.length > 0 && (
                <span className="border border-line-light px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink-2">
                  {mediaEntries.length}
                </span>
              )}
            </div>
            {mediaEntries.length === 0 ? (
              <p className="text-sm text-ink-2 italic">
                No photos uploaded for this inspection.
              </p>
            ) : (
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
                {mediaEntries.map((media) => (
                  <a
                    key={media.label}
                    href={media.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block min-h-11 min-w-0 overflow-hidden rounded-none border border-line-light bg-paper transition-colors hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                  >
                    <img
                      src={media.url}
                      alt={media.label}
                      className="h-32 w-full object-cover"
                    />
                    <div className="break-words border-t border-line-light px-2.5 py-2 font-mono text-[11px] text-ink-2">
                      {media.label}
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Signatures */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <FileSignature className="w-4 h-4 text-ink-2" aria-hidden />
              <h3 className="text-sm font-semibold text-ink">Signatures</h3>
            </div>
            {signatureEntries.length === 0 ? (
              <p className="text-sm text-ink-2 italic">
                No signatures attached.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {signatureEntries.map((sig) =>
                  sig.url ? (
                    <a
                      key={sig.label}
                      href={sig.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${sectionCard} flex min-h-11 flex-col gap-2 transition-colors hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none`}
                    >
                      <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                        {sig.label}
                      </p>
                      <img
                        src={sig.url}
                        alt={sig.label}
                        className="h-24 w-full rounded-none border border-line-light bg-paper-3 object-contain"
                      />
                    </a>
                  ) : (
                    <div
                      key={sig.label}
                      className={`${sectionCard} flex flex-col gap-2`}
                    >
                      <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                        {sig.label}
                      </p>
                      <p className="text-sm text-ink">{sig.text ?? "—"}</p>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : null;
});

export default DvirDetailModal;

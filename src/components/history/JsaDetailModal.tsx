import { memo, useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useModalOverlay } from "../../hooks/useModalOverlay";
import {
  AlertTriangle,
  Edit3,
  Users,
  CloudRain,
  Navigation,
  Clock,
  Calendar,
  Building2,
  FileText,
  Shield,
  X,
  AlertCircle,
  CheckCircle,
  Activity,
  MapPin,
  Copy,
  ImageIcon,
  Loader2,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import type {
  DailyJsaRecord,
  ObserverSignature,
  JsaSpan,
} from "../../pages/forms/DailyJSAForm";
import { SIGNED_URL_EXPIRY } from "../../hooks/jsa/useJSAPhotoUpload";
import { Z } from "@/lib/zIndex";

const PPE_ITEMS = [
  { key: "hard_hats", label: "Hard hats" },
  { key: "safety_glasses", label: "Safety glasses" },
  { key: "ear_plugs", label: "Ear plugs" },
  { key: "reflective_vest", label: "Reflective vest" },
  { key: "fall_protection", label: "Fall protection" },
  { key: "gloves", label: "Gloves" },
  { key: "chaps", label: "Chaps" },
];

const HAZARD_ITEMS = [
  { key: "lines_energized", label: "Are lines energized?" },
  { key: "secondary_voltage", label: "Secondary voltage?" },
  { key: "open_wire_secondary", label: "Open-wire secondary?" },
  { key: "guy_wire_present", label: "Guy wire present?" },
  { key: "rotten_poles", label: "Rotten poles?" },
  { key: "broken_poles", label: "Broken / damaged poles?" },
  { key: "line_clearances_signed", label: "Line clearances needed & signed?" },
  { key: "voltages_grounded", label: "Voltages grounded?" },
  { key: "voltages_verified", label: "Grounds verified?" },
];

const TRAFFIC_HAZARDS = [
  { key: "hills", label: "Hills" },
  { key: "curves", label: "Curves" },
  { key: "heavy_traffic", label: "Heavy traffic" },
  { key: "construction_zone", label: "Construction zone" },
  { key: "school_zone", label: "School zone" },
  { key: "closing_lane", label: "Closing a lane?" },
  { key: "flagger_needed", label: "Flagger needed?" },
  { key: "flagger_trained", label: "Flagger trained?" },
  { key: "has_stop_paddles", label: "Stop/Slow paddles ready?" },
  { key: "has_radios", label: "Required radios ready?" },
];

function getStatus(record: DailyJsaRecord): "draft" | "completed" {
  return (record.status as "draft" | "completed") || "draft";
}

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "Unknown date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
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
  count,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  accent?: string;
  count?: number;
}) {
  return (
    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-line-light">
      <Icon className={`w-4 h-4 ${accent}`} />
      <h3 className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
        {label}
      </h3>
      {count != null && (
        <span className="border border-line-light px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink-2">
          {count}
        </span>
      )}
    </div>
  );
}

export function JsaPhotoSection({ paths }: { paths: string[] }) {
  const [urlState, setUrlState] = useState<{
    pathsKey: string;
    urls: Map<string, string>;
  } | null>(null);
  const [expandedUrl, setExpandedUrl] = useState<string | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement>(null);
  const lightboxPrevActive = useRef<HTMLElement | null>(null);

  const pathsKey = paths.join(",");

  useEffect(() => {
    let cancelled = false;
    supabase.storage
      .from("jsa-photos")
      .createSignedUrls(paths, SIGNED_URL_EXPIRY.display)
      .then(({ data }) => {
        if (cancelled) return;
        const map = new Map<string, string>();
        data?.forEach((item) => {
          if (item.signedUrl && item.path) map.set(item.path, item.signedUrl);
        });
        setUrlState({ pathsKey, urls: map });
      })
      .catch(() => {
        if (!cancelled) setUrlState({ pathsKey, urls: new Map() });
      });
    return () => {
      cancelled = true;
    };
  }, [pathsKey, paths]);

  const loading = !urlState || urlState.pathsKey !== pathsKey;
  const urls = urlState?.urls ?? new Map<string, string>();

  const closeLightbox = useCallback(() => {
    lightboxPrevActive.current?.focus?.();
    lightboxPrevActive.current = null;
    setExpandedUrl(null);
  }, []);

  const openLightbox = useCallback((url: string) => {
    lightboxPrevActive.current = document.activeElement as HTMLElement | null;
    setExpandedUrl(url);
  }, []);

  useEffect(() => {
    if (!expandedUrl) return;
    lightboxCloseRef.current?.focus();
  }, [expandedUrl]);

  useEffect(() => {
    if (!expandedUrl || paths.length === 0) return;
    const urlsMap = urlState?.urls ?? new Map<string, string>();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
        return;
      }
      if (paths.length <= 1) return;
      const currentPath = Array.from(urlsMap.entries()).find(
        ([, u]) => u === expandedUrl
      )?.[0];
      if (!currentPath) return;
      const idx = paths.indexOf(currentPath);
      if (idx === -1) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prevIdx = (idx - 1 + paths.length) % paths.length;
        setExpandedUrl(urlsMap.get(paths[prevIdx]) ?? null);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const nextIdx = (idx + 1) % paths.length;
        setExpandedUrl(urlsMap.get(paths[nextIdx]) ?? null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [expandedUrl, paths, urlState?.urls, closeLightbox]);

  return (
    <>
      <div className={sectionCard}>
        <SectionHeader
          icon={ImageIcon}
          label="Paper JSA Photos"
          accent="text-ink-2"
          count={paths.length}
        />
        {loading ? (
          <div className="flex min-h-20 items-center gap-2 border border-line-light bg-paper-3 p-4 text-sm text-ink-2">
            <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
            Loading photos...
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {paths.map((path) => {
              const url = urls.get(path);
              return (
                <button
                  key={path}
                  type="button"
                  onClick={() => url && openLightbox(url)}
                  disabled={!url}
                  className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-none border border-line-light bg-paper-3 transition-colors hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transition-none sm:h-24 sm:w-24"
                >
                  {url ? (
                    <img
                      src={url}
                      alt="Paper JSA page"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-1">
                      <ImageIcon className="w-5 h-5 text-ink-2" aria-hidden />
                      <span className="font-mono text-[11px] text-ink-2">Unavailable</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {expandedUrl && createPortal(
        <div style={{ zIndex: Z.modalNested }}
          role="dialog"
          aria-modal="true"
          aria-label="Paper JSA photo (full size)"
          className="fixed inset-0 flex items-center justify-center bg-void/[0.96] px-5 py-20 sm:px-8"
          onClick={(e) => e.target === e.currentTarget && closeLightbox()}
          onKeyDown={(e) => {
            if (e.key !== "Tab") return;
            const focusable = e.currentTarget.querySelectorAll<HTMLElement>(
              'button, [href], input, [tabindex]:not([tabindex="-1"])'
            );
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (focusable.length <= 1) return;
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }}
        >
          <FrameTicks />
          <button
            ref={lightboxCloseRef}
            type="button"
            onClick={closeLightbox}
            className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-none border border-line-dark bg-surface-1 text-bone-2 transition-colors hover:border-bone hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none sm:right-8"
            aria-label="Close photo"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={expandedUrl}
            alt="Paper JSA page (full size)"
            tabIndex={0}
            className="max-h-full max-w-full rounded-none border border-line-dark bg-paper object-contain focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            onClick={(e) => e.stopPropagation()}
          />
        </div>, document.body
      )}
    </>
  );
}

export interface JsaDetailModalProps {
  jsa: DailyJsaRecord;
  onClose: () => void;
  onEdit: (record: DailyJsaRecord) => void;
  onDuplicate?: () => void;
}

export const JsaDetailModal = memo(function JsaDetailModal({
  jsa,
  onClose,
  onEdit,
  onDuplicate,
}: JsaDetailModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const status = getStatus(jsa);
  const siteHazards = jsa.hazards_present
    ? Object.keys(jsa.hazards_present).filter(
        (k) => (jsa.hazards_present as Record<string, boolean>)[k]
      )
    : [];
  const trafficHazards = jsa.traffic_hazards
    ? Object.keys(jsa.traffic_hazards).filter(
        (k) => (jsa.traffic_hazards as Record<string, boolean>)[k]
      )
    : [];
  const hasHazards = siteHazards.length > 0 || trafficHazards.length > 0;
  const wc = jsa.weather_conditions as
    | { conditions?: Record<string, boolean> }
    | undefined;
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
        aria-labelledby="jsa-detail-modal-title"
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
        onClick={(e) => e.stopPropagation()}
      >
        <FrameTicks />
        {/* Sticky header */}
        <div className="relative z-10 shrink-0 border-b border-line-dark bg-surface-1 px-5 py-5 [overflow-wrap:anywhere] sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 basis-36">
              <div className="flex items-center gap-2 mb-1">
                <div className="hidden shrink-0 border border-line-dark bg-surface-2 p-2 sm:block">
                  <FileText className="w-4 h-4 text-bone-2" aria-hidden />
                </div>
                <div className="min-w-0">
                  <h2
                    id="jsa-detail-modal-title"
                    className="type-novel break-words text-[clamp(1.25rem,3vw,2rem)] leading-tight text-bone"
                  >
                    <span className="font-editorial italic">{jsa.work_location || "N/A"}</span>
                  </h2>
                </div>
              </div>
              <p className="mt-2 font-mono text-[11px] leading-relaxed text-bone-2">
                {formatDateTime(jsa.created_at)}
                {jsa.circuit_number && (
                  <span className="text-bone-2">
                    {" "}
                    · Circuit {jsa.circuit_number}
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <span
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-none border px-2 py-1 font-mono text-[11px] ${
                  status === "draft"
                    ? "border-dashed border-line-dark text-bone-2"
                    : "border-line-dark text-bone"
                }`}
              >
                {status === "draft" ? (
                  <Edit3 className="w-3 h-3" aria-hidden />
                ) : (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" aria-hidden />
                )}
                {status === "draft" ? "Draft" : "Complete"}
              </span>
              {jsa.submission_type === "paper" && (
                <span className="hidden min-h-8 items-center rounded-none border border-line-dark px-2 py-1 font-mono text-[11px] text-bone-2 sm:inline-flex">
                  Paper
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
          <div className="flex flex-wrap items-center gap-3 border-b border-line-light pb-5">
            <button
              type="button"
              onClick={() => onEdit(jsa)}
              className={primaryAction}
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden />
              Edit
            </button>
            {onDuplicate && (
              <button
                type="button"
                onClick={onDuplicate}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-light bg-paper px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden />
                Duplicate
              </button>
            )}
          </div>

          {/* Job details, emergency, location */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className={sectionCard}>
              <SectionHeader icon={Calendar} label="Job Details" />
              <p className="text-[11px] font-mono uppercase text-ink-2 mb-1">
                Job Date
              </p>
              <p className="text-sm font-medium text-ink mb-3">
                {jsa.job_date
                  ? new Date(jsa.job_date).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "—"}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line-light">
                <div>
                  <p className="text-[11px] font-mono text-ink-2 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Call In
                  </p>
                  <p className="text-sm font-medium text-ink">
                    {jsa.call_in_time || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-mono text-ink-2 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Call Out
                  </p>
                  <p className="text-sm font-medium text-ink">
                    {jsa.call_out_time || "—"}
                  </p>
                </div>
              </div>
            </div>

            <div
              className={`${sectionCard} border-l-danger`}
            >
              <SectionHeader
                icon={AlertCircle}
                label="Emergency Contacts"
                accent="text-danger"
              />
              <p className="text-[11px] font-mono text-ink-2 mb-1 flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Nearest Hospital
              </p>
              <p className="text-sm font-semibold text-ink mb-3">
                {jsa.nearest_hospital || (
                  <span className="text-ink-2 italic font-normal">
                    Not specified
                  </span>
                )}
              </p>
              <p className="text-[11px] font-mono text-ink-2 mb-1 flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Nearest Clinic
              </p>
              <p className="text-sm font-semibold text-ink">
                {jsa.nearest_clinic || (
                  <span className="text-ink-2 italic font-normal">
                    Not specified
                  </span>
                )}
              </p>
            </div>

            {jsa.circuit_number && (
              <div className={sectionCard}>
                <SectionHeader
                  icon={MapPin}
                  label="Location"
                  accent="text-ink-2"
                />
                <p className="text-[11px] font-mono text-ink-2 mb-1">Circuit</p>
                <p className="text-lg font-bold text-ink">
                  {jsa.circuit_number}
                </p>
              </div>
            )}
          </div>

          {jsa.submission_type !== "paper" && (
            <>
              {/* Jobs & PPE */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className={sectionCard}>
                  <SectionHeader icon={Activity} label="Jobs Performed" />
                  {Array.isArray(jsa.jobs_performed) &&
                  jsa.jobs_performed.length > 0 ? (
                    <ul className="space-y-1.5">
                      {jsa.jobs_performed.map(
                        (
                          job: { label?: string; key?: string },
                          idx: number
                        ) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-sm text-ink"
                          >
                            <CheckCircle className="w-4 h-4 text-ink-2 mt-0.5 flex-shrink-0" />
                            <span>{job.label || job.key || "Unknown job"}</span>
                          </li>
                        )
                      )}
                    </ul>
                  ) : (
                    <p className="text-sm text-ink-2 italic">
                      No jobs recorded
                    </p>
                  )}
                </div>
                <div className={sectionCard}>
                  <SectionHeader
                    icon={Shield}
                    label="PPE Required"
                    accent="text-ink-2"
                  />
                  {jsa.ppe &&
                  Object.values(jsa.ppe).some(
                    (item: { required?: boolean }) => item?.required
                  ) ? (
                    <ul className="space-y-1.5">
                      {Object.entries(jsa.ppe).map(
                        ([key, value]: [
                          string,
                          { required?: boolean; condition?: string },
                        ]) => {
                          if (!value?.required) return null;
                          const item = PPE_ITEMS.find((p) => p.key === key);
                          return (
                            <li
                              key={key}
                              className="flex items-start gap-2 text-sm text-ink"
                            >
                              <CheckCircle className="w-4 h-4 text-ink-2 mt-0.5 flex-shrink-0" />
                              <span>
                                {item?.label || key}
                                {value.condition === "needs_replaced" && (
                                  <span className="text-ink-2 text-xs ml-2">
                                    (Needs replaced)
                                  </span>
                                )}
                              </span>
                            </li>
                          );
                        }
                      )}
                    </ul>
                  ) : (
                    <p className="text-sm text-ink-2 italic">
                      No PPE recorded
                    </p>
                  )}
                </div>
              </div>

              {/* Weather */}
              <div className={sectionCard}>
                <SectionHeader
                  icon={CloudRain}
                  label="Weather"
                  accent="text-ink-2"
                />
                {wc?.conditions ? (
                  <p className="text-sm text-ink">
                    {Object.keys(wc.conditions)
                      .filter((k) => wc.conditions?.[k])
                      .join(", ") || "None"}
                  </p>
                ) : (
                  <p className="text-sm text-ink-2 italic">
                    No weather recorded
                  </p>
                )}
                {jsa.weather_hazards && (
                  <p className="text-sm text-ink mt-2 pt-2 border-t border-line-light">
                    {jsa.weather_hazards}
                  </p>
                )}
              </div>

              {/* Hazards */}
              <div
                className={`${sectionCard} border-l-danger`}
              >
                <SectionHeader
                  icon={AlertTriangle}
                  label="Identified Hazards"
                  accent="text-danger"
                />
                {!hasHazards ? (
                  <div className="flex items-center gap-2 text-sm text-ink">
                    <CheckCircle className="w-4 h-4" />
                    No hazards recorded.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-52 overflow-y-auto">
                    {siteHazards.length > 0 && (
                      <div>
                        <p className="text-[11px] uppercase text-ink-2 mb-1.5 font-mono font-medium tracking-[0.14em]">
                          Site ({siteHazards.length})
                        </p>
                        <ul className="space-y-1">
                          {siteHazards.map((key) => {
                            const item = HAZARD_ITEMS.find(
                              (h) => h.key === key
                            );
                            return (
                              <li
                                key={key}
                                className="flex items-start gap-2 text-sm text-ink"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 text-danger mt-0.5 flex-shrink-0" />
                                <span>{item?.label || key}</span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                    {trafficHazards.length > 0 && (
                      <div
                        className={
                          siteHazards.length > 0
                            ? "pt-2 border-t border-danger/40"
                            : ""
                        }
                      >
                        <p className="text-[11px] uppercase text-ink-2 mb-1.5 font-mono font-medium tracking-[0.14em]">
                          Traffic ({trafficHazards.length})
                        </p>
                        <ul className="space-y-1">
                          {trafficHazards.map((key) => {
                            const item = TRAFFIC_HAZARDS.find(
                              (h) => h.key === key
                            );
                            return (
                              <li
                                key={key}
                                className="flex items-start gap-2 text-sm text-ink"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 text-danger mt-0.5 flex-shrink-0" />
                                <span>{item?.label || key}</span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Spans */}
              {Array.isArray(jsa.spans) && jsa.spans.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Navigation className="w-4 h-4 text-ink-2" />
                    <h3 className="text-sm font-semibold text-ink">
                      Spans ({jsa.spans.length})
                    </h3>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 max-h-80 overflow-y-auto">
                    {jsa.spans.map((span: JsaSpan, idx: number) => (
                      <div key={idx} className={`${sectionCard} space-y-2`}>
                        <div className="flex justify-between pb-2 border-b border-line-light">
                          <h4 className="text-xs font-semibold text-ink-2 uppercase">
                            Span {span.spanNumber}
                          </h4>
                          {span.initials && (
                            <span className="font-mono text-[11px] text-ink-2">
                              {span.initials}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-ink-2 uppercase">
                          Location
                        </p>
                        <p className="text-sm text-ink">
                          {span.location || "—"}
                        </p>
                        {span.hazards && (
                          <>
                            <p className="text-[11px] font-mono text-ink-2 uppercase">
                              Hazards
                            </p>
                            <p className="text-sm text-ink">
                              {span.hazards}
                            </p>
                          </>
                        )}
                        {span.mitigation && (
                          <>
                            <p className="text-[11px] font-mono text-ink-2 uppercase">
                              Mitigation
                            </p>
                            <p className="text-sm text-ink">
                              {span.mitigation}
                            </p>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Paper JSA Photos */}
          {jsa.jsa_photo_paths &&
            Array.isArray(jsa.jsa_photo_paths) &&
            jsa.jsa_photo_paths.length > 0 && (
              <JsaPhotoSection paths={jsa.jsa_photo_paths} />
            )}

          {/* Notes */}
          {jsa.notes?.trim() && (
            <div className={sectionCard}>
              <SectionHeader
                icon={FileText}
                label="Notes"
                accent="text-ink-2"
              />
              <p className="text-sm text-ink whitespace-pre-wrap leading-relaxed">
                {jsa.notes.trim()}
              </p>
            </div>
          )}

          {/* Signatures */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-ink-2" />
              <h3 className="text-sm font-semibold text-ink">Signatures</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className={sectionCard}>
                <h4 className="text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">
                  Employee
                </h4>
                {jsa.employee_signature_path ? (
                  <>
                    <div className="rounded-none border border-line-light bg-paper-3 p-2 flex justify-center">
                      <img
                        src={
                          supabase.storage
                            .from("signatures")
                            .getPublicUrl(jsa.employee_signature_path).data
                            .publicUrl
                        }
                        alt="Employee signature"
                        className="max-h-20 object-contain"
                      />
                    </div>
                    <p className="text-[11px] font-mono text-ink-2 text-center mt-2">
                      Verified
                    </p>
                  </>
                ) : jsa.employee_signature?.trim() ? (
                  <>
                    <div className="rounded-none border border-line-light bg-paper-3 px-3 py-3">
                      <p
                        className="text-2xl text-ink break-words"
                        style={{ fontFamily: "var(--font-editorial)" }}
                      >
                        {jsa.employee_signature.trim()}
                      </p>
                    </div>
                    <p className="text-[11px] font-mono text-ink-2 text-center mt-2">
                      Verified
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-ink-2 italic">None</p>
                )}
              </div>
              {Array.isArray(jsa.observer_signatures) &&
                jsa.observer_signatures.length > 0 && (
                  <div className={sectionCard}>
                    <h4 className="text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">
                      Observers ({jsa.observer_signatures.length})
                    </h4>
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {jsa.observer_signatures.map(
                        (obs: ObserverSignature, idx: number) => (
                          <div
                            key={idx}
                            className="rounded-none border border-line-light bg-paper-3 p-2.5 space-y-2"
                          >
                            <div className="flex justify-between items-center gap-2">
                              <p className="min-w-0 break-words text-sm font-semibold text-ink">
                                {obs.name}
                              </p>
                              <p className="text-[11px] font-mono text-ink-2 shrink-0">
                                {new Date(obs.timestamp).toLocaleDateString()}
                              </p>
                            </div>
                            {obs.role && (
                              <p className="text-xs text-ink-2">{obs.role}</p>
                            )}
                            <div className="rounded-none border border-line-light bg-paper-3 px-3 py-2">
                              <p
                                className="text-xl text-ink break-words"
                                style={{ fontFamily: "var(--font-editorial)" }}
                              >
                                {obs.signature_data}
                              </p>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : null;
});

export default JsaDetailModal;

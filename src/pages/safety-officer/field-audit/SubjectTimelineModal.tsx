/**
 * SubjectTimelineModal — one subject's interleaved history (Chunk 6).
 *
 * The "Chad's hard hat history" view, opened from a subject row in the audit
 * detail modal. Mirrors JsaDetailModal's portal + overlay pattern (createPortal
 * to document.body, useModalOverlay focus-trap) but renders at a higher z-index
 * so it stacks above the detail modal it was opened from. Reads
 * useFieldSubjectTimeline (findings + field_notes, newest-first) and resolves
 * checklist labels + work-site names via the app-wide cached config hooks.
 */

import { useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ImageIcon,
  Loader2,
  ShieldCheck,
  StickyNote,
  User,
  Wrench,
  X,
} from "lucide-react";
import { useModalOverlay } from "../../../hooks/useModalOverlay";
import {
  useAuditChecklistItems,
  useFieldSubjectTimeline,
} from "../../../hooks/fieldAudit";
import { useWorkSitesQuery } from "../../../hooks/queries/useWorkSites";
import {
  FIELD_NOTE_KINDS,
  type TimelineSubjectIdentity,
} from "../fieldAuditConstants";

interface SubjectTimelineModalProps {
  identity: TimelineSubjectIdentity;
  displayName: string;
  subtitle: string;
  onClose: () => void;
}

const NOTE_KIND_LABEL = new Map(FIELD_NOTE_KINDS.map((k) => [k.value, k.label]));

function formatAuditDate(d: string): string {
  const dt = new Date(`${d}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function SubjectTimelineModal({
  identity,
  displayName,
  subtitle,
  onClose,
}: SubjectTimelineModalProps) {
  const prefersReducedMotion = useReducedMotion();
  // Nested above the detail modal (which uses the default 100).
  const { modalRef, zIndex } = useModalOverlay({ isOpen: true, onClose, zIndex: 110 });

  const { data: timeline, isLoading, isError } = useFieldSubjectTimeline(identity);
  const { data: configItems = [] } = useAuditChecklistItems();
  const { data: workSites = [] } = useWorkSitesQuery();

  const labelById = useMemo(
    () => new Map(configItems.map((c) => [c.id, c.label])),
    [configItems],
  );
  const siteNameById = useMemo(
    () => new Map(workSites.map((s) => [s.id, s.name])),
    [workSites],
  );

  const SubjectIcon = identity.subjectType === "person" ? User : Wrench;
  const entries = timeline?.entries ?? [];

  const content = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.15 : 0.2 }}
      className="fixed inset-0 flex items-center justify-center px-5 py-5 sm:px-8"
      style={{ zIndex }}
      aria-hidden
    >
      <motion.div
        className="absolute inset-0 bg-[rgba(4,6,5,0.72)]"
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fa-timeline-title"
        data-testid="field-audit-subject-timeline"
        initial={{
          opacity: 0,
          y: prefersReducedMotion ? 0 : 24,
          scale: prefersReducedMotion ? 1 : 0.97,
        }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={
          prefersReducedMotion
            ? { duration: 0.15 }
            : { type: "spring", damping: 28, stiffness: 300 }
        }
        className="relative z-10 flex max-h-[calc(100dvh-2.5rem)] w-full min-w-0 max-w-2xl flex-col overflow-hidden rounded-none border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)] sm:max-h-[85dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky header */}
        <FrameTicks />
        <div className="sticky top-0 z-10 shrink-0 border-b border-line-dark bg-surface-1 px-5 py-5 sm:px-8">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark bg-void sm:flex">
                <SubjectIcon className="h-5 w-5 text-bone-2" aria-hidden />
              </div>
              <div className="min-w-0">
                <h2 id="fa-timeline-title" className="type-novel break-words text-[clamp(1.4rem,4vw,2rem)] text-bone [overflow-wrap:anywhere]">
                  {displayName}
                </h2>
                <p className="type-editorial-alt mt-2 break-words text-base text-bone-2 [overflow-wrap:anywhere]">{subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark bg-void text-bone-2 transition-colors hover:border-bone-3 hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              aria-label="Close timeline"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {timeline && (
            <div className="type-instrument mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 rounded-none border border-danger/50 bg-void px-2 py-1 text-bone">
                {timeline.findingCount} finding{timeline.findingCount === 1 ? "" : "s"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-none border border-line-dark bg-void px-2 py-1 text-bone-2">
                {timeline.noteCount} note{timeline.noteCount === 1 ? "" : "s"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-none border border-line-dark bg-void px-2 py-1 text-bone-2">
                {timeline.auditCount} audit{timeline.auditCount === 1 ? "" : "s"}
              </span>
            </div>
          )}
        </div>

        {/* Scrollable timeline */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-paper px-5 py-5 text-ink [overflow-wrap:anywhere] sm:px-8">
          {isLoading ? (
            <div className="space-y-4 py-4">
              <div className="flex items-center justify-center gap-2 py-3 text-sm text-ink-2">
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
                Loading history…
              </div>
              <div aria-hidden className="space-y-3">
                <div className="h-24 border border-line-light bg-paper-3" />
                <div className="h-24 border border-line-light bg-paper-3" />
              </div>
            </div>
          ) : isError ? (
            <div className="rounded-none border border-danger/50 bg-paper px-4 py-4 text-sm text-[#A32126]">
              Could not load this subject&apos;s history.
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-start justify-center gap-3 border border-dashed border-line-light px-4 py-8 text-left">
              <ShieldCheck className="h-8 w-8 text-ink-2" aria-hidden />
              <p className="type-novel text-xl text-ink">No findings or notes yet.</p>
              <p className="max-w-xs text-sm leading-relaxed text-ink-2">
                This subject has a clean record — failed checklist items and field
                notes will appear here as they&apos;re logged.
              </p>
            </div>
          ) : (
            <ol className="relative space-y-4 border-l border-line-light pl-4">
              {entries.map((entry) =>
                entry.kind === "finding" ? (
                  <li key={`finding-${entry.id}`} className="relative" data-testid="field-audit-timeline-finding">
                    <span className="absolute -left-[1.30rem] top-4 h-2.5 w-2.5 border border-danger bg-paper" aria-hidden />
                    <div className="rounded-none border border-line-light border-t-danger bg-paper p-4">
                      <div className="flex flex-col items-start justify-between gap-2 sm:flex-row">
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-[#A32126]" aria-hidden />
                          <span className="min-w-0 text-sm font-semibold text-ink">
                            {entry.checklistItemId
                              ? labelById.get(entry.checklistItemId) ?? "Checklist item"
                              : entry.customLabel || "Ad-hoc finding"}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-ink-2">
                          {formatAuditDate(entry.auditDate)}
                        </span>
                      </div>
                      <p className="mt-2 font-mono text-[11px] text-ink-2">
                        {entry.workSiteId
                          ? siteNameById.get(entry.workSiteId) ?? "Work site"
                          : entry.locationText || "Location not recorded"}
                      </p>
                      {entry.note && (
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                          {entry.note}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="type-instrument inline-flex items-center gap-1 rounded-none border border-danger/50 px-2 py-1 text-[#A32126]">
                          Fail
                        </span>
                        {entry.escalated && (
                          <span className="type-instrument inline-flex items-center gap-1 rounded-none border border-ink-2 px-2 py-1 text-ink">
                            Escalated
                          </span>
                        )}
                        {entry.photoPath && (
                          <span className="type-instrument inline-flex items-center gap-1 rounded-none border border-line-light px-2 py-1 text-ink-2">
                            <ImageIcon className="w-3 h-3" aria-hidden />
                            Photo
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                ) : (
                  <li key={`note-${entry.id}`} className="relative" data-testid="field-audit-timeline-note">
                    <span className="absolute -left-[1.30rem] top-4 h-2.5 w-2.5 border border-ink-2 bg-paper" aria-hidden />
                    <div className="rounded-none border border-line-light bg-paper p-4">
                      <div className="flex flex-col items-start justify-between gap-2 sm:flex-row">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <StickyNote className="h-4 w-4 shrink-0 text-ink-2" aria-hidden />
                          <span className="type-instrument inline-flex items-center rounded-none border border-line-light px-2 py-1 text-ink">
                            {NOTE_KIND_LABEL.get(entry.noteKind) ?? "Note"}
                          </span>
                          {entry.itemTag && (
                            <span className="min-w-0 break-words font-mono text-[11px] text-ink-2">
                              {entry.itemTag}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-ink-2">
                          {formatTimestamp(entry.sortAt)}
                        </span>
                      </div>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                        {entry.body}
                      </p>
                    </div>
                  </li>
                ),
              )}
            </ol>
          )}
        </div>
      </motion.div>
    </motion.div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-20 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current text-ink-2" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current text-ink-2" />
    </span>
  );
}

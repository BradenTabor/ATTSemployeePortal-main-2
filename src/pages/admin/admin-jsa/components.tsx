/**
 * Extracted UI components for AdminJSA page
 */

import React from "react";
import { JsaPhotoSection } from "../../../components/history/JsaDetailModal";
import { PPE_ITEMS } from "../../forms/dailyJSAFormState";
import {
  User,
  Users,
  UserPlus,
  Clock,
  ChevronRight,
  Shield,
  Thermometer,
  Wind,
  AlertTriangle,
  AlignLeft,
  X,
  Maximize2,
  Minimize2,
  CheckCircle2,
  FileEdit,
  Info,
} from "lucide-react";
import type { JsaSpan, ObserverSignature, SharedUser } from "../../forms/DailyJSAForm";
import type { AdminJsaRow, JobSelection, WeatherPayload } from "./types";
import {
  WEATHER_CONDITIONS,
  WEATHER_MODIFIERS,
  HAZARD_ITEMS,
  TRAFFIC_HAZARDS,
  TRAFFIC_SETUP,
} from "./constants";
import { formatDate, formatDateTime, getActiveLabels } from "./helpers";

export function JsaFrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-current opacity-40">
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export function JsaStatusBadge({ status }: { status?: string | null }) {
  return (
    <span className="inline-flex items-center gap-2 border border-line-light bg-paper px-2.5 py-1 font-mono text-[11px] font-medium capitalize leading-5 text-ink">
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${status === "completed" ? "bg-verdant-500" : "bg-ember"}`} />
      {status === "completed" ? <CheckCircle2 className="h-3 w-3" /> : <FileEdit className="h-3 w-3" />}
      {status || "draft"}
    </span>
  );
}

// =============================================================================
// STAT CARD
// =============================================================================

export function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: "gold" | "amber" | "emerald" | "blue" | "purple";
}) {
  return (
    <div className="anim-lift relative flex min-h-[72px] min-w-0 items-center gap-2 border border-line-dark bg-surface-1 p-3 text-bone sm:items-start sm:gap-4 sm:p-5 lg:flex-col">
      <JsaFrameTicks />
      <div aria-hidden="true" className="flex shrink-0 items-center gap-2 text-bone-2 [&>svg]:h-4 [&>svg]:w-4">
        {icon}
        {color === "emerald" && <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="type-numeric break-all text-[22px] text-bone sm:text-[clamp(1.75rem,3vw,2.5rem)]">{value.toLocaleString()}</p>
        <p className="mt-1 font-mono text-[10px] uppercase leading-4 tracking-[0.08em] text-bone-2 sm:mt-2 sm:text-[11px] sm:leading-5 sm:tracking-[0.12em]">{label}</p>
      </div>
    </div>
  );
}

// =============================================================================
// DETAIL ROW
// =============================================================================

export function DetailRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-b border-line-light py-2 text-sm text-ink-2 last:border-0">
      <span className="font-mono text-[11px] uppercase leading-5 tracking-[0.12em]">{label}</span>
      <span className="min-w-0 max-w-[60%] break-words text-right font-medium text-ink [overflow-wrap:anywhere]">{value || "—"}</span>
    </div>
  );
}

// =============================================================================
// DETAIL CARD
// =============================================================================

export function DetailCard({
  title,
  icon,
  children,
  className = "",
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`relative min-w-0 border border-line-light bg-paper p-4 text-ink sm:p-5 space-y-4 ${className}`}>
      <JsaFrameTicks />
      <div className="flex items-start gap-2 border-b border-line-light pb-3 font-mono text-[11px] uppercase leading-5 tracking-[0.12em] text-ink [&>svg]:shrink-0">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

// =============================================================================
// CHIP SECTION
// =============================================================================

export function ChipSection({
  title,
  chips,
  emptyText = "No data provided.",
}: {
  title: string;
  chips: string[];
  emptyText?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="font-mono text-[11px] uppercase leading-5 tracking-[0.12em] text-ink-2">{title}</p>
      {chips.length === 0 ? (
        <p className="text-sm text-ink-2">{emptyText}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <span
              key={chip}
              className="inline-flex max-w-full items-center gap-1 border border-line-light bg-paper-2 px-2.5 py-1 text-xs leading-5 text-ink [overflow-wrap:anywhere]"
            >
              {chip}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// MOBILE JSA CARD
// =============================================================================

export function MobileJsaCard({
  record,
  onSelect,
  isSelected,
}: {
  record: AdminJsaRow;
  onSelect: () => void;
  isSelected: boolean;
}) {
  return (
    <div
      onClick={onSelect}
      className={`anim-lift relative min-w-0 cursor-pointer border bg-paper p-4 text-ink transition-colors motion-reduce:transition-none ${
        isSelected ? "border-ember shadow-[inset_3px_0_0_#FF3D00]" : "border-line-light hover:border-ink/40 active:bg-paper-2"
      }`}
    >
      <JsaFrameTicks />
      <div className="space-y-3 border-b border-line-light pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[11px] uppercase leading-5 tracking-[0.12em] text-ink-2">{formatDate(record.job_date)}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <JsaStatusBadge status={record.status} />
            {record.submission_type === "paper" && (
              <span className="inline-flex border border-line-light px-2 py-1 font-mono text-[11px] leading-5 text-ink">Paper</span>
            )}
          </div>
        </div>
        <div className="min-w-0">
          <p className="break-words font-display text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{record.work_location || "Untitled location"}</p>
          <p className="mt-1 break-words text-sm text-ink-2">{record.circuit_number || "Circuit pending"}</p>
        </div>
      </div>

      <div className="mt-3 space-y-2 text-sm text-ink-2">
        <div className="flex items-center gap-2">
          <User className="h-3.5 w-3.5 shrink-0" />
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-ink">{record.user_name || "Unknown User"}</span>
            {(!record.user_name || record.user_name === "Unknown User") && record.user_id && (
              <Info
                className="h-3 w-3 shrink-0 cursor-help text-ink-2"
                aria-label={`User ID: ${record.user_id}`}
              />
            )}
          </div>
        </div>
        <div className="flex items-start gap-2">
          <User className="mt-1 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 break-words text-ink [overflow-wrap:anywhere]">Signer: {record.employee_signature?.trim() || "—"}</span>
        </div>
        <div className="flex items-start gap-2">
          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 text-xs leading-5">{formatDateTime(record.updated_at || record.created_at)}</span>
        </div>
      </div>

      <div className="mt-3 flex min-h-11 items-center justify-end border-t border-line-light pt-3">
        <span className={`inline-flex items-center gap-2 text-sm font-semibold ${isSelected ? "text-ember" : "text-ink"}`}>
          {isSelected ? "Selected" : "View"}
          <ChevronRight className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

// =============================================================================
// SELECTED JSA DETAIL PANEL
// =============================================================================

export function SelectedJsaDetail({
  record,
  onClose,
  isFullscreen,
  onToggleFullscreen,
}: {
  record: AdminJsaRow;
  onClose: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const ownerName = record.user_name || "Unknown User";
  const ownerEmail = record.user_email || "Not available";
  const ownerRole = record.user_role || "—";
  const isUnknownUser = ownerName === "Unknown User";

  // Parse job selections
  const jobsPerformed = (record.jobs_performed || []) as JobSelection[];
  const jobs = jobsPerformed.length > 0 ? jobsPerformed : [];

  // Parse weather
  const weatherData = (record.weather_conditions || {}) as WeatherPayload;
  const weatherConditions = getActiveLabels(weatherData.conditions, WEATHER_CONDITIONS);
  const weatherModifiers = getActiveLabels(weatherData.modifiers, WEATHER_MODIFIERS);

  // Parse hazards
  const hazardsPresent = (record.hazards_present || {}) as Record<string, boolean>;
  const hazardLabels = getActiveLabels(hazardsPresent, HAZARD_ITEMS);

  // Parse traffic
  const trafficHazardsData = (record.traffic_hazards || {}) as Record<string, boolean>;
  const trafficSetupData = (record.traffic_setup || {}) as Record<string, boolean>;
  const trafficHazards = getActiveLabels(trafficHazardsData, TRAFFIC_HAZARDS);
  const trafficSetup = getActiveLabels(trafficSetupData, TRAFFIC_SETUP);

  // Parse spans
  const spanEntries = (record.spans || []) as JsaSpan[];

  // Parse observers and shared users
  const observers = (Array.isArray(record.observer_signatures) ? record.observer_signatures : []) as ObserverSignature[];
  const sharedUsers = (Array.isArray(record.shared_with_users) ? record.shared_with_users : []) as SharedUser[];

  return (
    <div className="flex h-full min-w-0 flex-col bg-paper text-ink">
      {/* Header */}
      <div className="relative flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-line-dark bg-surface-1 p-4 text-bone sm:p-6">
        <JsaFrameTicks />
        <div className="min-w-0 flex-1">
          <p className="mb-2 font-mono text-[11px] uppercase leading-5 tracking-[0.12em] text-bone-2">
            {formatDate(record.job_date)}
          </p>
          <h3 className="type-novel break-words text-[clamp(1.25rem,3vw,2rem)] text-bone [overflow-wrap:anywhere]">{record.work_location || "Location Pending"}</h3>
          <p className="mt-2 break-words text-sm text-bone-2">Circuit: {record.circuit_number || "—"}</p>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 ml-2 flex-shrink-0">
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="tap-44 relative flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark bg-surface-1 p-3 text-bone transition-colors hover:bg-surface-3 active:bg-void focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="tap-44 relative flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark bg-surface-1 p-3 text-bone transition-colors hover:bg-surface-3 active:bg-void focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            aria-label="Close detail panel"
          >
            <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 [overflow-wrap:anywhere] ${isFullscreen ? "grid content-start md:grid-cols-2 gap-4 md:space-y-0" : ""}`}>
        <DetailCard title="Owner & Job" icon={<User className="w-4 h-4" />}>
          <div className="grid grid-cols-1 gap-1 text-sm text-ink">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-b border-line-light py-2 text-sm text-ink-2 last:border-0">
              <span className="font-mono text-[11px] uppercase leading-5 tracking-[0.12em]">Owner</span>
              <div className="flex items-center gap-1.5 min-w-0 max-w-[60%] break-words text-right font-medium text-ink">
                <span className="truncate">{ownerName}</span>
                {isUnknownUser && record.user_id && (
                  <Info
                    className="w-3 h-3 text-ink-2 flex-shrink-0 cursor-help"
                    aria-label={`User ID: ${record.user_id}`}
                  />
                )}
              </div>
            </div>
            <DetailRow label="Email" value={ownerEmail} />
            <DetailRow label="Role" value={ownerRole} />
            <DetailRow label="Job Date" value={formatDate(record.job_date)} />
            <DetailRow label="Call Times" value={`${record.call_in_time || "—"} → ${record.call_out_time || "—"}`} />
            <DetailRow label="Status" value={record.status} />
            <DetailRow label="Type" value={record.submission_type === "paper" ? "Paper" : "Digital"} />
            <DetailRow label="Updated" value={formatDateTime(record.updated_at)} />
            <DetailRow label="Driver Signature" value={record.employee_signature?.trim() || "—"} />
          </div>
        </DetailCard>

        <DetailCard title="Observers" icon={<Users className="w-4 h-4" />}>
          {observers.length === 0 ? (
            <p className="text-sm text-ink-2">No observers for this JSA.</p>
          ) : (
            <div className="space-y-3 max-h-48 overflow-y-auto">
              {observers.map((obs, idx) => (
                <div
                  key={idx}
                  className="min-w-0 border border-line-light bg-paper-2 p-3 space-y-1.5 text-xs"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-semibold text-ink truncate">{obs.name}</span>
                    <span className="font-mono text-[11px] leading-5 text-ink-2 shrink-0">
                      {obs.timestamp ? new Date(obs.timestamp).toLocaleDateString() : "—"}
                    </span>
                  </div>
                  {obs.role && <p className="text-ink-2">{obs.role}</p>}
                  {obs.signature_data && (
                    <p
                      className="text-base text-ink break-words pt-1"
                      style={{ fontFamily: "Caveat, cursive" }}
                    >
                      {obs.signature_data}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </DetailCard>

        <DetailCard title="Shared with" icon={<UserPlus className="w-4 h-4" />}>
          {sharedUsers.length === 0 ? (
            <p className="text-sm text-ink-2">Not shared with any users.</p>
          ) : (
            <div className="space-y-2">
              {sharedUsers.map((u) => (
                <div
                  key={u.id}
                  className="min-w-0 border border-line-light bg-paper-2 p-2.5 space-y-1 text-sm text-ink"
                >
                  <div className="font-semibold text-ink truncate">{u.full_name || "Unknown"}</div>
                  <div className="text-ink-2 truncate">{u.email || "—"}</div>
                  {u.role ? <div className="text-ink-2">{u.role}</div> : null}
                </div>
              ))}
            </div>
          )}
        </DetailCard>

        <DetailCard title="Emergency & Supervisors" icon={<Shield className="w-4 h-4" />}>
          <div className="grid grid-cols-1 gap-1 text-sm text-ink">
            <DetailRow label="Nearest Hospital" value={record.nearest_hospital || "—"} />
            <DetailRow label="Nearest Clinic" value={record.nearest_clinic || "—"} />
            <DetailRow label="OC Contact" value={record.oc_contact || "—"} />
            <DetailRow label="DOC Contact" value={record.doc_contact || "—"} />
            <DetailRow label="GF Contact" value={record.gf_contact || "—"} />
            <DetailRow label="Safety Contact" value={record.safety_contact || "—"} />
          </div>
        </DetailCard>

        {record.submission_type !== "paper" && (
        <>
        <DetailCard title="Personal protective equipment" icon={<Shield className="w-4 h-4" />}>
          {PPE_ITEMS.map(({ key, label }) => (
            <DetailRow key={key} label={label} value={record.ppe?.[key]?.required
              ? `Required · ${record.ppe[key].condition || "Condition not recorded"}`
              : "Not required"} />
          ))}
        </DetailCard>
        <DetailCard title="Jobs & Weather" icon={<Thermometer className="w-4 h-4" />}>
          <ChipSection title="Jobs Performed" chips={jobs.map((job) => job.label ?? job.key)} emptyText="No jobs selected." />
          <ChipSection title="Conditions" chips={weatherConditions} />
          <ChipSection title="Surface" chips={weatherModifiers} />
          <p className="text-sm text-ink pt-2">
            <span className="font-semibold text-ink">Weather hazards: </span>
            {record.weather_hazards?.trim() || "None provided."}
          </p>
        </DetailCard>

        <DetailCard title="Hazards & Traffic" icon={<AlertTriangle className="w-4 h-4" />}>
          <ChipSection title="Electrical / Structural" chips={hazardLabels} emptyText="No hazards flagged." />
          <ChipSection title="Traffic Hazards" chips={trafficHazards} emptyText="No traffic hazards flagged." />
          <ChipSection title="Work Zone Setup" chips={trafficSetup} emptyText="No setup details flagged." />
        </DetailCard>

        <DetailCard title="Span Walk-through" icon={<Wind className="w-4 h-4" />} className={isFullscreen ? "md:col-span-2" : ""}>
          {spanEntries.length === 0 ? (
            <p className="text-sm text-ink-2">No spans documented.</p>
          ) : (
            <div className={`grid gap-3 ${isFullscreen ? "md:grid-cols-2 lg:grid-cols-3" : ""}`}>
              {spanEntries.map((span) => (
                <div
                  key={span.spanNumber}
                  className="min-w-0 border border-line-light bg-paper-2 p-3 text-sm text-ink space-y-1"
                >
                  <div className="flex items-center justify-between text-ink">
                    <span className="font-semibold text-ink">Span #{span.spanNumber}</span>
                    <span className="text-ink-2">{span.location || "No location"}</span>
                  </div>
                  <p>
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Hazards:</span> {span.hazards?.trim() || "None"}
                  </p>
                  <p>
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Mitigation:</span>{" "}
                    {span.mitigation?.trim() || "None"}
                  </p>
                  {span.initials && (
                    <p className="text-ink-2">
                      Initials: <span className="text-ink">{span.initials}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </DetailCard>
        </>
        )}

        {Array.isArray(record.jsa_photo_paths) && record.jsa_photo_paths.length > 0 && (
          <JsaPhotoSection key={record.id} paths={record.jsa_photo_paths} />
        )}

        <DetailCard title="Notes & Signature" icon={<AlignLeft className="w-4 h-4" />} className={isFullscreen ? "md:col-span-2" : ""}>
          <p className="text-sm text-ink">
            <span className="font-semibold text-ink">Signature:</span> {record.employee_signature || "Not captured"}
          </p>
          <p className="text-sm text-ink-2 mt-2">
            <span className="font-semibold text-ink">Notes:</span>{" "}
            {record.notes?.trim() || "No notes provided for this JSA."}
          </p>
        </DetailCard>
      </div>
    </div>
  );
}

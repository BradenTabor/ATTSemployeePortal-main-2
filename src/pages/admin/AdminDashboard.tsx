import { useMemo, useState, useRef, FormEvent, useEffect, useCallback, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion, type Variants } from "framer-motion";
import { useModalOverlay } from "../../hooks/useModalOverlay";
import { Shield, Megaphone, Inbox, X, Filter, Pencil, Bell, ChevronDown, ArrowUpRight } from "lucide-react";
import IncidentLoggingModal from "../../components/admin/IncidentLoggingModal";
import SafetyIncidentsList from "../../components/admin/SafetyIncidentsList";
import DashboardLayout from "../../layouts/DashboardLayout";
import { ADMIN_CORE_NAV_CARDS, ADMIN_ROLE_DASHBOARDS_NAV_CARDS } from "../../components/admin/adminNavConfig";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { AdminManualNotifications } from "../../components/admin/AdminManualNotifications";
import { EnableNotificationsButton } from "../../components/notifications";
import type BrandedNavCard from "../../components/BrandedNavCard";
import { AvatarDropdownPortal } from "../../components/dashboard/AvatarDropdownPortal";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { subscribeToTableChanges } from "../../lib/realtime";
import { logger } from "../../lib/logger";
import { useNetworkStore } from "../../lib/networkStatus";
import { DateField } from "../../components/forms/GlassyPickers";
import AdminKpiBand from "../../components/dashboard/AdminKpiBand";
import AdminQuickAccess from "../../components/dashboard/AdminQuickAccess";
import AdminMonitorAccess from "../../components/dashboard/AdminMonitorAccess";
import { SectionRail } from "../../components/canopy/SectionRail";
import { useActiveSection } from "../../components/canopy/useActiveSection";
import { EASE_CANOPY } from "../../motion/presets";

const PANEL =
  "relative rounded-none border border-bone/25 border-t-bone/35 bg-[#1a221d]";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const PRIMARY_BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-ember bg-ember px-5 py-3 font-semibold text-void " +
  "transition-colors duration-150 hover:border-bone hover:bg-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember " +
  "disabled:cursor-not-allowed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 motion-reduce:transition-none";
const SECONDARY_BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-1 px-5 py-3 font-medium text-bone " +
  "transition-colors duration-150 hover:border-ember hover:bg-surface-3 hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none";

// Compact this hero's shared KPI band; keep its queries, links and loading states intact.
const HERO_KPIS =
  "[&_[aria-busy]]:min-h-[132px] [&_[aria-busy]]:justify-start [&_[aria-busy]]:gap-2 [&_[aria-busy]]:p-3 sm:[&_[aria-busy]]:p-4 " +
  "[&_[aria-busy]>div:last-child]:mt-0 [&_[aria-busy]>div:last-child]:flex [&_[aria-busy]>div:last-child]:flex-1 [&_[aria-busy]>div:last-child]:flex-col [&_[aria-busy]>div:last-child]:justify-between " +
  "[&_[aria-busy]>div:last-child>div:last-child]:mt-2 [&_[aria-busy]>div:last-child>div:last-child]:min-h-0 [&_[aria-busy]>div:last-child>div:last-child]:items-end " +
  "[&_[aria-busy]>div:last-child>div:last-child>p]:text-sm [&_[aria-busy]>div:last-child>div:last-child>p]:leading-5 [&_[aria-busy]>div:last-child>div:last-child>p]:tracking-normal";

// Scope legacy shared control styling to their dashboard hosts.
const EMBEDDED_SURFACE =
  "[&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!backdrop-blur-none [&_*]:!bg-none " +
  "[&_[class*='border-']]:!border-line-dark [&_[class*='bg-']]:!bg-surface-1 " +
  "[&_[class*='text-bone-']]:!text-bone-2 [&_[class*='text-gray-']]:!text-bone-2 " +
  "[&_.text-xs]:!text-sm [&_.type-instrument]:!text-[11px] " +
  "[&_button]:min-h-11 [&_button]:!text-bone [&_a]:!text-bone [&_input]:!text-bone [&_textarea]:!text-bone " +
  "[&_button]:focus-visible:!outline-ember [&_a]:focus-visible:!outline-ember [&_input]:focus-visible:!outline-ember " +
  "[&_button]:focus-visible:!ring-ember [&_a]:focus-visible:!ring-ember [&_input]:focus-visible:!ring-ember " +
  "[&_input]:placeholder:!text-bone-2 [&_p]:!text-sm [&_p]:!text-bone-2 " +
  "[&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none";

const orbitalItem: Variants = {
  hidden: { opacity: 1, y: 16 },
  visible: (staggerIndex: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.2, 0.7, 0.2, 1], delay: staggerIndex * 0.07 },
  }),
  exit: { opacity: 0, transition: { duration: 0.15 } },
};
const orbitalContainer: Variants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
};

/** Entrance for control-panel cards revealed by "+N more" (staggered via `custom` index). */
const revealedNavCard: Variants = {
  hidden: orbitalItem.hidden,
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.2, 0.7, 0.2, 1], delay: i * 0.07 },
  }),
  exit: orbitalItem.exit,
};
import {
  useAnnouncementsQuery,
  useCreateAnnouncement,
  useUpdateAnnouncement,
  type Announcement,
} from "../../hooks/queries/useAnnouncementsQuery";

// ---------------------------------------------------------------------------
// Sections of the Command Canopy (one scroll, one rail)
// ---------------------------------------------------------------------------
const SECTION_IDS = {
  glance: "cc-glance",
  quick: "cc-quick",
  navigate: "cc-navigate",
  control: "cc-control",
  broadcast: "cc-broadcast",
  inbox: "cc-inbox",
  push: "cc-push",
  incidents: "cc-incidents",
} as const;

const RAIL_IDS = [
  SECTION_IDS.glance,
  SECTION_IDS.quick,
  SECTION_IDS.navigate,
  SECTION_IDS.control,
  SECTION_IDS.broadcast,
  SECTION_IDS.inbox,
  SECTION_IDS.push,
  SECTION_IDS.incidents,
];

type ContactRequest = {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  submitted_at: string;
};

const CONTACT_TOPIC_LABELS: Record<string, string> = {
  general: "General",
  hr: "HR",
  safety: "Safety",
  payroll: "Payroll",
};

const FIELD =
  "min-h-[44px] w-full rounded-none border border-line-dark bg-void px-3.5 py-3 text-sm text-bone placeholder:text-bone-2 " +
  "outline-none transition-colors duration-150 focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none";

function formatDisplayName(name: string) {
  return name.trim().replace(/\p{L}[\p{L}\p{M}]*/gu, (word) => word.charAt(0).toLocaleUpperCase("en-US") + word.slice(1));
}

/** Presentation only: keep the original announcement title available to the editor. */
function briefingDisplay(title: string) {
  const match = /^Safety Briefing\s*-\s*(.+?)\s*\((\d{1,2}:\d{2}\s*[AP]M)\)$/i.exec(title);
  if (!match) return null;

  // The title contains a calendar date, not an instant: UTC prevents device-zone shifts.
  const date = new Date(`${match[1]} UTC`);
  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).formatToParts(date);
  const datePart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";

  return {
    headline: "Safety Briefing",
    meta: `${datePart("weekday")} · ${datePart("month")} ${datePart("day")} · ${match[2].replace(/\s*([AP]M)$/i, " $1")}`.toUpperCase(),
  };
}

/** One blueprint: cropped below the phone copy, full trunk/base in desktop flow. */
function CanopyBlueprint({ reduce }: { reduce: boolean }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 440 340" fill="none"
      className="pointer-events-none mx-auto block h-auto w-full max-w-[320px] text-blueprint">
      <defs>
        <radialGradient id="admin-canopy-halo">
          <stop stopColor="var(--blueprint)" stopOpacity="0.12" />
          <stop offset="0.5" stopColor="var(--blueprint)" stopOpacity="0.04" />
          <stop offset="1" stopColor="var(--blueprint)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="admin-canopy-node-glow">
          <stop stopColor="var(--bone)" stopOpacity="0.5" />
          <stop offset="0.25" stopColor="var(--blueprint)" stopOpacity="0.2" />
          <stop offset="1" stopColor="var(--blueprint)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="admin-canopy-edge" x1="155" y1="44" x2="294" y2="294" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--bone)" stopOpacity="0.9" />
          <stop offset="0.48" stopColor="var(--blueprint)" />
          <stop offset="1" stopColor="var(--blueprint)" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="admin-canopy-volume" x1="165" y1="94" x2="280" y2="266" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--blueprint)" stopOpacity="0.09" />
          <stop offset="0.55" stopColor="var(--blueprint)" stopOpacity="0.02" />
          <stop offset="1" stopColor="var(--blueprint)" stopOpacity="0.07" />
        </linearGradient>
        <pattern id="admin-canopy-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.8" fill="currentColor" opacity="0.22" />
        </pattern>
        <pattern id="admin-canopy-points" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="3" r="0.7" fill="currentColor" opacity="0.55" />
          <circle cx="8" cy="9" r="0.5" fill="var(--bone)" opacity="0.3" />
        </pattern>
      </defs>
      <ellipse cx="224" cy="164" rx="190" ry="160" fill="url(#admin-canopy-halo)" />
      <ellipse cx="220" cy="279" rx="170" ry="46" fill="url(#admin-canopy-halo)" />
      <path fill="url(#admin-canopy-grid)" d="M0 0H440V340H0z" />
      {/* Receding terrain and rear boughs stay lighter than the front edges. */}
      <g stroke="currentColor" strokeWidth="0.55" opacity="0.24">
        <path d="M12 286 62 272 98 281 137 265 177 279 220 269 263 280 311 266 350 278 387 269 428 285" />
        <path d="M24 310 98 281 171 297 220 283 269 297 350 278 416 309M62 272 80 313M137 265 148 320M311 266 296 320M387 269 368 313" />
        <path d="M48 319Q220 292 392 319M80 328Q220 308 360 328" strokeDasharray="2 6" />
        <path d="M180 103 220 87 260 103M159 151 220 130 281 151M135 210 220 182 305 210M114 266 220 231 326 266" />
        <path d="M220 44 220 87 198 103M220 87 242 103M220 130 184 151M220 130 256 151M220 182 164 210M220 182 276 210M220 231 194 266M220 231 246 266" />
      </g>
      <path d="M220 44 180 103 198 103 159 151 184 151 135 210 164 210 114 266 220 294 326 266 276 210H305L256 151H281L242 103H260Z" fill="url(#admin-canopy-volume)" />
      <path d="M220 44 180 103 198 103 159 151 184 151 135 210 164 210 114 266 220 294 326 266 276 210H305L256 151H281L242 103H260Z" fill="url(#admin-canopy-points)" opacity="0.65" />
      <path d="M220 44 242 103H260L242 110 256 151H281L256 160 276 210H305L276 220 326 266 220 294Z" fill="url(#admin-canopy-volume)" />
      <g stroke="currentColor" strokeWidth="0.8">
        <ellipse cx="220" cy="220" rx="174" ry="65" opacity="0.35" />
        <ellipse cx="220" cy="220" rx="142" ry="42" strokeDasharray="3 7" opacity="0.3" />
        <ellipse cx="220" cy="190" rx="90" ry="136" transform="rotate(42 220 190)" opacity="0.25">
          {!reduce && <animateTransform attributeName="transform" type="rotate" from="42 220 190" to="402 220 190" dur="24s" repeatCount="indefinite" />}
        </ellipse>
        <path d="M38 283H402M220 26V312M72 50V310M368 50V310" strokeDasharray="2 8" opacity="0.3" />
        <motion.path
          d="M220 44 180 103 198 103 159 151 184 151 135 210 164 210 114 266H326L276 210H305L256 151H281L242 103H260Z"
          stroke="url(#admin-canopy-edge)"
          strokeWidth="1.6"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduce ? 0 : 0.9, ease: "easeInOut" }}
        />
        <path d="M220 44 201 103 210 103 191 151 203 151 180 210 194 210 171 266H269L246 210H260L237 151H249L230 103H239Z" strokeWidth="0.55" opacity="0.35" />
        <path d="M180 103 220 117 260 103M159 151 220 172 281 151M135 210 220 238 305 210M114 266 220 294 326 266" strokeWidth="5" opacity="0.05" />
        <path d="M180 103 220 117 260 103M159 151 220 172 281 151M135 210 220 238 305 210M114 266 220 294 326 266" strokeWidth="1.1" opacity="0.8" />
        <path d="M220 44V294M208 274V307H232V274M184 151 220 136 256 151M164 210 220 188 276 210" stroke="url(#admin-canopy-edge)" strokeWidth="1.2" opacity="0.75" />
        <path d="M171 266 220 281 269 266M208 307 220 311 232 307M220 294V311" strokeWidth="0.6" opacity="0.6" />
        <path d="M88 86H151L174 110M293 159H346V126M285 281H372" opacity="0.7" />
        <path d="M78 82V90M74 86H82M350 122H358M354 118V126" opacity="0.8" />
      </g>
      <g fill="currentColor">
        {[[201, 103], [239, 103], [191, 151], [249, 151], [180, 210], [260, 210], [171, 266], [269, 266], [220, 117], [220, 172], [220, 238], [220, 294], [98, 281], [350, 278]].map(([cx, cy], index) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={index < 8 ? 0.9 : 1.3} opacity={index < 8 ? 0.45 : 0.75} />
        ))}
      </g>
      <g fill="url(#admin-canopy-node-glow)">
        <circle cx="220" cy="44" r="14" />
        <circle cx="135" cy="210" r="10" />
        <circle cx="326" cy="266" r="12" />
        <circle cx="220" cy="294" r="14" />
      </g>
      <g fill="currentColor">
        <circle cx="220" cy="44" r="2.5" /><circle cx="135" cy="210" r="2" />
        <circle cx="326" cy="266" r="2" /><circle cx="46" cy="220" r="2" />
      </g>
      <path d="M349 259h5v5h-5z" fill="currentColor" />
      <path d="M174 108h4v4h-4z" fill="currentColor" />
      <circle cx={reduce ? 46 : undefined} cy={reduce ? 220 : undefined} r="3.5" fill="currentColor">
        {!reduce && <animateMotion path="M46 220a174 65 0 1 0 348 0a174 65 0 1 0-348 0" dur="20s" repeatCount="indefinite" />}
      </circle>
    </svg>
  );
}

function DashboardNavCard({ title, description, icon, to, compact }: ComponentProps<typeof BrandedNavCard>) {
  return (
    <Link to={to} className={`${PANEL} group flex h-full gap-4 p-5 transition-colors duration-150 hover:border-ember hover:bg-surface-3 active:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${compact ? "flex-col items-start" : "items-center"}`}>
      <FrameTicks />
      <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center text-bone-2 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:text-bone-2 group-hover:[&_svg]:text-ember">{icon}</span>
      <div className="min-w-0 flex-1">
        <h3 className={`font-display font-semibold leading-tight tracking-tight text-bone group-hover:text-ember ${compact ? "text-base" : "text-xl"}`}>{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-bone-2">{description}</p>
      </div>
      <ArrowUpRight className={`h-4 w-4 shrink-0 text-bone-2 transition-transform duration-150 group-hover:translate-x-1 group-hover:text-ember motion-reduce:transform-none motion-reduce:transition-none ${compact ? "absolute right-5 top-5" : ""}`} aria-hidden />
    </Link>
  );
}

function ContactRequestModalContent({ request, onClose }: { request: ContactRequest; onClose: () => void }) {
  const { modalRef, zIndex } = useModalOverlay({ isOpen: true, onClose, zIndex: 100 });
  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 flex items-center justify-center px-4 py-8"
        style={{ zIndex }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        aria-hidden
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div className="absolute inset-0 bg-void/80" onClick={onClose} />
        <motion.div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-request-title"
          className={`${PANEL} relative w-full max-w-lg space-y-4 p-6 text-bone-100`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: EASE_CANOPY }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p id="contact-request-title" className="type-instrument text-bone-2">
                Contact message
              </p>
              <p className="type-display mt-1 text-2xl text-bone-50">{formatDisplayName(request.name)}</p>
              <a href={`mailto:${request.email}`} className="text-sm text-bone-2 transition-colors hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none">
                {request.email}
              </a>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-11 rounded-none border border-line-dark bg-surface-2 p-2 text-bone-2 transition-colors duration-150 hover:border-ember hover:bg-surface-3 hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              aria-label="Close full message"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="space-y-2.5 border-t border-line-dark py-4">
            <div className="type-instrument flex flex-wrap items-center justify-between gap-2 text-bone-2">
              <span>{CONTACT_TOPIC_LABELS[request.topic] ?? request.topic}</span>
              <span>{new Date(request.submitted_at).toLocaleString()}</span>
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-bone-200">{request.message}</p>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className={`${PRIMARY_BUTTON} px-5 py-2.5 text-sm`}>
              Close
            </button>
          </div>
          <FrameTicks />
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function SectionShell({
  id,
  index,
  label,
  action,
  children,
  reduce,
}: {
  id: string;
  index: number;
  label: string;
  action?: ReactNode;
  children: ReactNode;
  reduce: boolean;
}) {
  return (
    <motion.section
      id={id}
      className={`scroll-mt-[calc(var(--app-header-h)_+_24px)] last:pb-6 sm:space-y-4 sm:last:pb-8 ${index === 1 ? "space-y-0" : "space-y-3"}`}
      aria-label={label}
      variants={reduce ? undefined : orbitalItem}
      initial={reduce ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.05 }}
      custom={reduce ? 0 : (index - 1) % 3}
    >
      {/* The phone rail already names the opening section; retain its heading for assistive technology. */}
      <div className={index === 1 ? "sr-only sm:not-sr-only sm:flex sm:items-center sm:gap-3" : "flex items-center gap-3"}>
        <h2 className="type-instrument flex min-w-0 flex-1 items-center gap-3 text-bone-2">
          <span className="shrink-0 tabular-nums">{String(index).padStart(2, "0")} /</span>
          <span>{label}</span>
          <span aria-hidden className="h-px min-w-3 flex-1 bg-line-dark" />
        </h2>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { session, role, signOut, setSession, avatarUrl, fullName } = useAuth();
  const isOnline = useNetworkStore((state) => state.isOnline);
  const isAdmin = role === "admin";

  const handleSignOut = useCallback(async () => {
    try {
      setSession(null);
      await signOut();
      navigate("/", { replace: true });
    } catch (error) {
      logger.error("[AdminDashboard] Sign out failed:", error);
    }
  }, [navigate, setSession, signOut]);

  // Announcement form state
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [scheduleLater, setScheduleLater] = useState(false);
  const [publishDate, setPublishDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Contact requests state
  const [contactRequests, setContactRequests] = useState<ContactRequest[]>([]);
  const [contactLoading, setContactLoading] = useState(true);
  const [contactError, setContactError] = useState<string | null>(null);
  const [expandedRequest, setExpandedRequest] = useState<ContactRequest | null>(null);
  const [contactTopicFilter, setContactTopicFilter] = useState<string>("all");
  const inboxFiltersRef = useRef<HTMLDivElement>(null);
  const [filterEdges, setFilterEdges] = useState({ left: false, right: false });
  const updateFilterEdges = useCallback(() => {
    const row = inboxFiltersRef.current;
    if (!row) return;
    const left = row.scrollLeft > 1;
    const right = row.scrollWidth - row.clientWidth - row.scrollLeft > 1;
    setFilterEdges((previous) => previous.left === left && previous.right === right ? previous : { left, right });
  }, []);

  useEffect(() => {
    const row = inboxFiltersRef.current;
    if (!row) return;
    updateFilterEdges();
    const observer = new ResizeObserver(updateFilterEdges);
    observer.observe(row);
    if (row.firstElementChild) observer.observe(row.firstElementChild);
    return () => observer.disconnect();
  }, [contactRequests.length, contactTopicFilter, updateFilterEdges]);

  const [isEditMode, setIsEditMode] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [showAllNavCards, setShowAllNavCards] = useState(false);
  const VISIBLE_NAV_CARD_COUNT = 6;

  const { data: announcements, isLoading: announcementsLoading } = useAnnouncementsQuery(10);
  const createAnnouncement = useCreateAnnouncement();
  const updateAnnouncement = useUpdateAnnouncement();

  const caps = useMemo(() => getDeviceCapabilities(), []);
  const prefersReducedMotion = useReducedMotion();
  const reduce = (prefersReducedMotion ?? caps.prefersReducedMotion) || caps.isLowEnd;

  const displayName = useMemo(
    () => formatDisplayName(fullName?.trim() || session?.user?.email?.split("@")[0] || "Admin"),
    [fullName, session?.user?.email]
  );

  const [activeSection, jumpTo] = useActiveSection(RAIL_IDS);

  const railSections = useMemo(
    () => [
      { id: SECTION_IDS.glance, label: "At a glance" },
      { id: SECTION_IDS.quick, label: "Quick access" },
      { id: SECTION_IDS.navigate, label: "Navigate" },
      { id: SECTION_IDS.control, label: "Control panel" },
      { id: SECTION_IDS.broadcast, label: "Broadcast" },
      { id: SECTION_IDS.inbox, label: "Inbox", count: contactRequests.length },
      { id: SECTION_IDS.push, label: "Push" },
      { id: SECTION_IDS.incidents, label: "Incidents" },
    ],
    [contactRequests.length]
  );

  // Fetch contact requests + realtime
  useEffect(() => {
    if (!isAdmin) return;
    let isMounted = true;

    const fetchContactRequests = async () => {
      try {
        const { data, error } = await supabase
          .from("contact_requests")
          .select("id,name,email,topic,message,submitted_at")
          .order("submitted_at", { ascending: false })
          .limit(6);

        if (!isMounted) return;

        if (error) {
          logger.error("Failed to load contact requests:", error);
          setContactError("Unable to load recent contact requests.");
          setContactRequests([]);
        } else {
          setContactRequests(data || []);
          setContactError(null);
        }
      } catch (err) {
        if (!isMounted) return;
        logger.error("Unexpected contact request error:", err);
        setContactError("Something went wrong while fetching contact requests.");
        setContactRequests([]);
      } finally {
        if (isMounted) setContactLoading(false);
      }
    };

    fetchContactRequests();

    const unsubscribe = subscribeToTableChanges({
      channelName: "admin-contact-requests",
      table: "contact_requests",
      onInsert: () => isMounted && fetchContactRequests(),
      onUpdate: () => isMounted && fetchContactRequests(),
      onDelete: () => isMounted && fetchContactRequests(),
      onError: (err) => logger.error("Contact requests realtime error:", err),
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [isAdmin]);

  const isValid = title.trim().length > 0 && message.trim().length > 0;

  const resetToCreateMode = () => {
    setIsEditMode(false);
    setEditingAnnouncement(null);
    setTitle("");
    setMessage("");
    setScheduleLater(false);
    setPublishDate("");
    setFeedback(null);
  };

  const handleEditAnnouncement = (announcement: Announcement) => {
    setComposerOpen(true);
    setIsEditMode(true);
    setEditingAnnouncement(announcement);
    setTitle(announcement.title);
    setMessage(announcement.message);
    const today = new Date().toISOString().slice(0, 10);
    if (announcement.date !== today) {
      setScheduleLater(true);
      setPublishDate(announcement.date);
    } else {
      setScheduleLater(false);
      setPublishDate("");
    }
    setFeedback(null);
  };

  const handleCreateAnnouncement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid) {
      setFeedback({ type: "error", message: "Title and message are required." });
      return;
    }

    const payload = {
      title: title.trim(),
      message: message.trim(),
      author: session?.user?.email ?? "Admin Team",
      date: scheduleLater && publishDate ? publishDate : new Date().toISOString().slice(0, 10),
    };

    try {
      setSubmitting(true);
      setFeedback(null);

      if (isEditMode && editingAnnouncement) {
        await updateAnnouncement.mutateAsync({ id: editingAnnouncement.id, ...payload });
        setFeedback({ type: "success", message: "Announcement updated successfully." });
        resetToCreateMode();
      } else {
        await createAnnouncement.mutateAsync(payload);
        setFeedback({ type: "success", message: "Announcement published successfully." });
        setTitle("");
        setMessage("");
        setScheduleLater(false);
        setPublishDate("");
      }
    } catch (err) {
      logger.error("Failed to save announcement:", err);
      setFeedback({ type: "error", message: "Something went wrong. Please try again shortly." });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredContactRequests = useMemo(() => {
    if (contactTopicFilter === "all") return contactRequests;
    return contactRequests.filter((request) => request.topic === contactTopicFilter);
  }, [contactRequests, contactTopicFilter]);

  const visibleCards = showAllNavCards ? ADMIN_CORE_NAV_CARDS : ADMIN_CORE_NAV_CARDS.slice(0, VISIBLE_NAV_CARD_COUNT);
  const hiddenCount = ADMIN_CORE_NAV_CARDS.length - VISIBLE_NAV_CARD_COUNT;
  const isSaving = submitting || (isEditMode && updateAnnouncement.isPending);

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-950">
        <div className="text-center">
          <Shield className="mx-auto mb-4 h-16 w-16 text-danger" aria-hidden />
          <h2 className="type-display mb-2 text-3xl text-bone-50">Access Denied</h2>
          <p className="text-bone-2">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout title="Admin Panel" pageHeading>
      <>
        <div data-admin-orbital className="relative mx-auto w-full max-w-[1400px] bg-void pb-[calc(var(--canopy-dock-clearance)+2rem)] lg:pb-[calc(7rem+env(safe-area-inset-bottom))]">
          <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
            {/* Section rail */}
            <aside className="relative z-40 -ml-[max(1.25rem,env(safe-area-inset-left))] -mr-[max(1.25rem,env(safe-area-inset-right))] mb-3 border-y border-line-dark bg-void sm:mb-4 sm:py-2 lg:sticky lg:top-[calc(var(--app-header-h)_+_16px)] lg:mx-0 lg:mb-0 lg:self-start lg:border-y-0 lg:border-r lg:pl-0 lg:pr-5 lg:pt-0">
              <div>
                <p className="type-instrument mb-5 hidden text-bone-2 lg:block">Command Canopy</p>
                <div className="lg:[&_button]:text-sm lg:[&_a]:text-sm">
                  <SectionRail
                    sections={railSections}
                    active={activeSection}
                    onJump={jumpTo}
                    className="[&>div]:scroll-px-5 [&>div]:overscroll-x-contain [&>div]:pl-[max(1.25rem,env(safe-area-inset-left))] [&>div]:pr-[max(1.25rem,env(safe-area-inset-right))] [&>div>button]:px-2.5 [&_button[aria-current=true]]:border-ember [&_button[aria-current=true]]:bg-ember/10 [&_button[aria-current=true]]:text-ember"
                  />
                </div>
              </div>
              <nav aria-label="Field resources" className="relative mt-6 hidden border border-bone/25 border-t-bone/35 bg-[#121814] p-3 lg:block">
                <FrameTicks />
                <p className="type-instrument mb-2 text-bone-2">Field resources</p>
                <Link to="/forms" className="flex min-h-11 items-center justify-between gap-2 border-b border-line-dark text-sm text-bone-2 transition-colors hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none">
                  Forms <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />
                </Link>
                <Link to="/announcements" className="flex min-h-11 items-center justify-between gap-2 text-sm text-bone-2 transition-colors hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none">
                  Announcements <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />
                </Link>
              </nav>
            </aside>

            <div className="min-w-0 space-y-16 md:space-y-20">
              {/* ------------------------------------------------------------ */}
              {/* 01 · Hero + At a glance                                        */}
              {/* ------------------------------------------------------------ */}
              <SectionShell id={SECTION_IDS.glance} index={1} label="At a glance" reduce={reduce}>
                <motion.div
                  className={`${PANEL} isolate overflow-hidden !bg-void p-3 sm:p-8 lg:p-10`}
                  style={{ backgroundImage: "radial-gradient(ellipse at 80% 30%, rgba(0,161,255,0.07), transparent 48%)" }}
                  initial={reduce ? false : { opacity: 1, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduce ? 0.15 : 0.45, ease: EASE_CANOPY }}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-[0.08]"
                    style={{
                      backgroundImage: "radial-gradient(circle, var(--blueprint) 0.7px, transparent 1px), linear-gradient(var(--blueprint) 1px, transparent 1px), linear-gradient(90deg, var(--blueprint) 1px, transparent 1px)",
                      backgroundSize: "29px 29px, 116px 116px, 116px 116px",
                      maskImage: "radial-gradient(ellipse at 80% 30%, black, transparent 75%)",
                      WebkitMaskImage: "radial-gradient(ellipse at 80% 30%, black, transparent 75%)",
                    }}
                  />
                  <FrameTicks />
                  <div className="relative">
                    <div className="flex items-start justify-between gap-4">
                      <p className="type-instrument flex max-w-[70%] items-start gap-2.5 leading-relaxed text-bone-2">
                        <span aria-hidden className="mt-1 h-2 w-2 shrink-0 bg-bone-2" />
                        Command Canopy / {role}
                      </p>
                      <div className="shrink-0">
                        <AvatarDropdownPortal
                          email={session?.user?.email}
                          role={role}
                          fullName={displayName}
                          avatarUrl={avatarUrl}
                          theme="ember"
                          onSignOut={handleSignOut}
                        />
                      </div>
                    </div>
                    <div className="relative mt-2 grid items-center sm:mt-4 md:mt-7 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-6">
                      <div className="relative z-10 min-w-0">
                        <h1 className="type-display text-[clamp(2rem,8.2vw,2.25rem)] text-bone sm:text-[clamp(2.25rem,5vw,4rem)]">
                          Welcome back,<br />
                          <span className="type-editorial block break-words">{displayName}</span>
                        </h1>
                        <p className="mt-2 max-w-lg text-pretty text-sm leading-relaxed text-bone-2 sm:mt-3 md:mt-5 md:text-base">
                          Every instrument of the operation on one surface — people, broadcasts, requests and safety.
                        </p>
                      </div>
                      <div className="pointer-events-none relative -mr-3 mt-3 h-28 overflow-hidden sm:-mr-8 sm:h-32 md:m-0 md:h-auto md:w-full md:overflow-visible md:pb-4">
                        <div className="absolute -right-12 -top-5 w-64 sm:w-72 md:static md:w-full">
                          <CanopyBlueprint reduce={reduce} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="relative mt-3 border-t border-line-dark pt-3 sm:mt-4 sm:pt-4 md:mt-8 md:pt-8">
                    <div role="status" aria-live="polite" aria-atomic="true">
                      {!isOnline && (
                        <span className="mb-3 inline-block max-w-full rounded-none border border-line-dark px-3 py-2 font-mono text-sm leading-relaxed text-bone-2">
                          OFFLINE · values may be out of date
                        </span>
                      )}
                    </div>
                    <div className={HERO_KPIS}>
                      <AdminKpiBand pendingRequests={contactRequests.length} pendingRequestsLoading={contactLoading} onShowRequests={() => jumpTo(SECTION_IDS.inbox)} />
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-bone-2">Team count: portal users. Directory count: contact entries.</p>
                  </div>
                </motion.div>
              </SectionShell>

              {/* 02 · Quick access */}
              <SectionShell id={SECTION_IDS.quick} index={2} label="Quick access" reduce={reduce}>
                <AdminMonitorAccess key={session?.user.id} />
                <AdminQuickAccess />
              </SectionShell>

              {/* 03 · Navigate */}
              <SectionShell id={SECTION_IDS.navigate} index={3} label="Navigate the app" reduce={reduce}>
                <motion.div
                  className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden"
                  variants={reduce ? undefined : orbitalContainer}
                  initial={reduce ? false : "hidden"}
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.2 }}
                >
                  {ADMIN_ROLE_DASHBOARDS_NAV_CARDS.map((card) => (
                    <motion.div key={card.to} variants={reduce ? undefined : orbitalItem} className="w-[68%] flex-none snap-center sm:w-auto">
                      <DashboardNavCard
                        title={card.title.replace(/ Dashboard$/, "")}
                        description={card.description}
                        icon={card.icon}
                        to={card.to}
                        variant={card.variant ?? "gold"}
                        compact
                      />
                    </motion.div>
                  ))}
                </motion.div>
              </SectionShell>

              {/* 04 · Control panel */}
              <SectionShell
                id={SECTION_IDS.control}
                index={4}
                label="Control panel"
                reduce={reduce}
                action={
                  hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllNavCards((p) => !p)}
                      className="relative inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-none border border-line-dark px-3 py-1.5 text-sm text-bone-2 transition-colors duration-150 hover:border-ember hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                    >
                      {showAllNavCards ? "Show less" : `+${hiddenCount} more`}
                      <motion.span animate={{ rotate: reduce ? 0 : showAllNavCards ? 180 : 0 }} transition={{ duration: 0.4, ease: EASE_CANOPY }}>
                        <ChevronDown className="h-3 w-3" aria-hidden />
                      </motion.span>
                    </button>
                  )
                }
              >
                <motion.div
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                  variants={reduce ? undefined : orbitalContainer}
                  initial={reduce ? false : "hidden"}
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.1 }}
                >
                  <AnimatePresence initial={false}>
                    {visibleCards.map((card, index) => {
                      // Cards revealed via "+N more" mount after the container's
                      // whileInView (once) has fired, so the "visible" variant never
                      // propagates to them. Drive their entrance explicitly.
                      const revealedLater = index >= VISIBLE_NAV_CARD_COUNT;
                      return (
                        <motion.div
                          key={card.to}
                          variants={reduce ? undefined : revealedLater ? revealedNavCard : orbitalItem}
                          {...(revealedLater
                            ? { initial: reduce ? false : "hidden", animate: "visible", custom: index - VISIBLE_NAV_CARD_COUNT }
                            : {})}
                          layout={!reduce}
                          exit={{ opacity: 0, transition: { duration: 0.15 } }}
                        >
                          <DashboardNavCard title={card.title} description={card.description} icon={card.icon} to={card.to} variant={card.variant ?? "gold"} />
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              </SectionShell>

              {/* 05 · Broadcast */}
              <SectionShell
                id={SECTION_IDS.broadcast}
                index={5}
                label="Broadcast"
                reduce={reduce}
                action={
                  <button
                    type="button"
                    onClick={() => setComposerOpen(true)}
                    disabled={composerOpen}
                    aria-expanded={composerOpen}
                    className={`${PRIMARY_BUTTON} px-4 py-2 text-sm`}
                  >
                    <Megaphone className="h-3.5 w-3.5" aria-hidden />
                    <span className="sm:hidden">New</span>
                    <span className="hidden sm:inline">New announcement</span>
                  </button>
                }
              >
                <div className="grid items-start gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                  {/* Composer */}
                  <div className={`${PANEL} flex h-auto min-w-0 flex-col self-start p-5 sm:p-6`}>
                    <FrameTicks />
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className={`type-instrument ${isEditMode ? "text-ember" : "text-bone-2"}`}>{isEditMode ? "Edit" : "Publish"}</p>
                        <h3 className="type-display mt-1 text-2xl text-bone-50 sm:text-3xl">{isEditMode ? "Edit announcement" : "Create announcement"}</h3>
                        <p className="mt-2 max-w-md text-sm text-bone-2">
                          {isEditMode ? "Update the details below and save your changes." : "Publish news that appears instantly on the announcements page."}
                        </p>
                      </div>
                    </div>

                    <AnimatePresence initial={false} mode="wait">
                      {composerOpen ? (
                        <motion.div
                          key="composer"
                          initial={false}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: reduce ? 0.15 : 0.45, ease: EASE_CANOPY }}
                          className="flex flex-col"
                        >
                          <div className="mt-5 flex flex-col gap-4">
                            {feedback && (
                              <div
                                role={feedback.type === "error" ? "alert" : "status"}
                                className={`rounded-none border px-3.5 py-2.5 text-sm ${
                                  feedback.type === "success"
                                    ? "border-line-dark bg-surface-2 text-bone"
                                    : "border-danger/40 bg-danger/10 text-bone"
                                }`}
                              >
                                {feedback.message}
                              </div>
                            )}

                            <form aria-label={isEditMode ? "Edit announcement form" : "Create announcement form"} className="flex flex-col gap-4" onSubmit={handleCreateAnnouncement}>
                              {isEditMode && editingAnnouncement && (
                                <div className="type-instrument flex items-center gap-2 border-b border-line-dark pb-2 text-ember">
                                  <Pencil className="h-3 w-3" aria-hidden />
                                  <span className="truncate">
                                    Editing: <strong className="text-bone-50">{editingAnnouncement.title}</strong>
                                  </span>
                                </div>
                              )}
                              <div className="space-y-2">
                                <label htmlFor="ann-title" className="block text-sm text-bone-2">
                                  Title
                                </label>
                                <input id="ann-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. New safety protocols" className={FIELD} />
                              </div>
                              <div className="flex flex-col gap-2">
                                <label htmlFor="ann-message" className="block text-sm text-bone-2">
                                  Message
                                </label>
                                <textarea
                                  id="ann-message"
                                  value={message}
                                  onChange={(e) => setMessage(e.target.value)}
                                  placeholder="Share the details your team should know..."
                                  rows={4}
                                  className={`${FIELD} min-h-[160px] resize-y`}
                                />
                              </div>

                              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                <label className="inline-flex items-center gap-2 text-sm text-bone-2">
                                  <input type="checkbox" checked={scheduleLater} onChange={(e) => setScheduleLater(e.target.checked)} className="h-4 w-4 accent-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember" />
                                  Schedule publish date
                                </label>
                                {scheduleLater && (
                                  <div className="max-w-xs flex-1">
                                    <DateField
                                      label="Publish Date"
                                      value={publishDate}
                                      onChange={(e) => setPublishDate(e.target.value)}
                                      helperText="Goes live at 12:01 AM"
                                      containerClassName={`text-bone ${EMBEDDED_SURFACE}`}
                                      labelClassName="text-sm text-bone-2"
                                      variant="gold"
                                    />
                                  </div>
                                )}
                              </div>

                              <div className="flex gap-2 pt-1">
                                <button type="submit" disabled={!isValid || isSaving} className={`${PRIMARY_BUTTON} flex-1 text-sm`}>
                                  {isSaving ? (isEditMode ? "Updating..." : "Publishing...") : isEditMode ? "Update" : "Publish"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setComposerOpen(false);
                                    if (isEditMode) resetToCreateMode();
                                  }}
                                  className={`${SECONDARY_BUTTON} text-sm`}
                                >
                                  {isEditMode ? "Cancel" : "Hide"}
                                </button>
                              </div>
                              {isSaving && <div className="h-px bg-ember" />}
                            </form>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.p key="closed" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0.15 : 0.45, ease: EASE_CANOPY }} className="mt-5 border-t border-line-dark pt-5 text-sm leading-relaxed text-bone-2">
                          Open the composer to publish an update.
                        </motion.p>
                      )}
                    </AnimatePresence>
                    <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line-dark pt-5">
                      <div>
                        <dt className="text-sm text-bone-2">Recent broadcasts</dt>
                        <dd className="mt-2 font-mono text-xl tabular-nums text-bone">{announcementsLoading ? "—" : announcements?.length ?? 0}</dd>
                      </div>
                      <div>
                        <dt className="text-sm text-bone-2">Delivery</dt>
                        <dd className="mt-2 text-sm leading-relaxed text-bone-2">Announcements page</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Recent */}
                  <div className={`${PANEL} flex h-auto min-w-0 flex-col self-start p-5 sm:p-6`}>
                    <FrameTicks />
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="type-instrument text-bone-2">Recent</p>
                        <h3 className="type-display mt-1 text-2xl text-bone-50">Broadcast log</h3>
                      </div>
                      <Megaphone className="h-4 w-4 text-bone-2" aria-hidden />
                    </div>
                    <div className="mt-4">
                      {announcementsLoading ? (
                        <div className="space-y-2">
                          {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="h-14 rounded-none bg-bone-50/5" />
                          ))}
                        </div>
                      ) : !announcements || announcements.length === 0 ? (
                        <p className="text-sm text-bone-2">No announcements yet.</p>
                      ) : (
                        <ul className="grid gap-1.5">
                          {announcements.map((announcement, i) => {
                            const isEditing = editingAnnouncement?.id === announcement.id;
                            const authorDisplay = formatDisplayName(announcement.author.includes("@") ? announcement.author.split("@")[0] : announcement.author);
                            const briefing = briefingDisplay(announcement.title);
                            return (
                              <li
                                key={announcement.id}
                                className={`group relative flex items-center gap-3 rounded-none border px-3 py-2.5 transition-colors duration-150 motion-reduce:transition-none ${
                                  isEditing ? "border-ember bg-ember/10" : "border-line-dark bg-void hover:border-ember hover:bg-surface-3"
                                }`}
                              >
                                <FrameTicks />
                                <span className="type-instrument w-5 text-bone-2">{String(i + 1).padStart(2, "0")}</span>
                                <div className="min-w-0 flex-1">
                                  <p className={briefing ? "type-display break-words text-xl text-bone" : "line-clamp-2 break-words text-sm font-medium text-bone-50"}>{briefing?.headline ?? announcement.title}</p>
                                  {briefing && <p className="type-instrument mt-1 leading-relaxed text-bone-2">{briefing.meta}</p>}
                                  <p className="mt-1 flex min-w-0 flex-wrap gap-x-1 font-mono text-sm text-bone-2">
                                    {!briefing && <span className="shrink-0">{announcement.date}</span>}
                                    <span className="min-w-0 truncate">{!briefing && "· "}{authorDisplay}</span>
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleEditAnnouncement(announcement)}
                                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-none border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${
                                    isEditing ? "border-ember bg-ember/10 text-ember" : "border-line-dark text-bone-2 hover:border-ember hover:bg-surface-3 hover:text-ember"
                                  }`}
                                  aria-label={`Edit announcement: ${announcement.title}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </SectionShell>

              {/* 06 · Inbox */}
              <SectionShell
                id={SECTION_IDS.inbox}
                index={6}
                label="Inbox"
                reduce={reduce}
                action={
                  <span className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-3 py-2 text-bone-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
                    <span className="type-instrument">{contactRequests.length} live</span>
                  </span>
                }
              >
                <div className={`${PANEL} space-y-4 p-5 sm:p-6`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="type-instrument text-bone-2">Contact requests</p>
                      <h3 className="type-display mt-1 text-2xl text-bone-50 sm:text-3xl">Messages from the field</h3>
                      <p className="mt-2 max-w-lg text-sm text-bone-2">Routed here from the Contact page for follow-up.</p>
                    </div>
                    <Inbox className="hidden h-5 w-5 text-bone-2 sm:block" aria-hidden />
                  </div>

                  {contactRequests.length > 0 && (
                    <div className="relative min-w-0">
                      <div ref={inboxFiltersRef} onScroll={updateFilterEdges} role="group" aria-label="Filter contact requests" className="overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        <div className="flex w-max min-w-full items-center gap-2">
                          <Filter className="h-3 w-3 shrink-0 text-bone-2" aria-hidden />
                          <div className="flex gap-1.5">
                            {["all", "general", "hr", "safety", "payroll"].map((topic) => {
                              const active = contactTopicFilter === topic;
                              return (
                                <button
                                  key={topic}
                                  type="button"
                                  onClick={() => setContactTopicFilter(topic)}
                                  aria-pressed={active}
                                  className={`tap-44 relative whitespace-nowrap min-h-11 rounded-none border px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${
                                    active ? "border-ember bg-ember/10 text-ember" : "border-line-dark text-bone-2 hover:border-ember hover:bg-surface-3 hover:text-bone-50"
                                  }`}
                                >
                                  {topic === "all" ? "All" : CONTACT_TOPIC_LABELS[topic] ?? topic}
                                </button>
                              );
                            })}
                          </div>
                          {contactTopicFilter !== "all" && (
                            <button type="button" onClick={() => setContactTopicFilter("all")} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm text-bone-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember">
                              <X className="h-3 w-3" aria-hidden />
                              Reset
                            </button>
                          )}
                        </div>
                      </div>
                      {filterEdges.left && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#1a221d] to-transparent" />}
                      {filterEdges.right && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-[#1a221d] to-transparent" />}
                    </div>
                  )}

                  {contactError && (
                    <div role="alert" className="rounded-none border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-bone">
                      {contactError}
                    </div>
                  )}

                  {contactLoading ? (
                    <div className="grid gap-2.5 pb-4 sm:grid-cols-2">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-28 rounded-none bg-bone-50/5" />
                      ))}
                    </div>
                  ) : filteredContactRequests.length === 0 ? (
                    <p className="py-2 text-sm text-bone-2">{contactRequests.length === 0 ? "No contact requests yet." : "No requests match this filter."}</p>
                  ) : (
                    <div className="grid gap-2.5 pb-4 sm:grid-cols-2">
                      {filteredContactRequests.map((request, index) => (
                        <motion.article
                          key={request.id}
                          initial={reduce ? false : { opacity: 1, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: reduce ? 0.15 : 0.55, ease: [0.2, 0.7, 0.2, 1], delay: reduce ? 0 : index * 0.07 }}
                          whileTap={reduce ? undefined : { scale: 0.985 }}
                          onClick={() => setExpandedRequest(request)}
                          className="group relative cursor-pointer space-y-2 rounded-none border border-line-dark bg-void p-4 transition-colors duration-150 hover:border-ember hover:bg-surface-2 motion-reduce:transition-none sm:last:odd:col-span-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-bone-50">{formatDisplayName(request.name)}</p>
                              <a href={`mailto:${request.email}`} onClick={(e) => e.stopPropagation()} className="block truncate text-sm text-bone-2 transition-colors hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none">
                                {request.email}
                              </a>
                            </div>
                            <span className="type-instrument shrink-0 rounded-none border border-line-dark px-2 py-0.5 text-bone-2">
                              {CONTACT_TOPIC_LABELS[request.topic] ?? request.topic}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-sm leading-relaxed text-bone-2">{request.message}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-sm">
                            <span className="text-bone-2">{new Date(request.submitted_at).toLocaleString()}</span>
                            <span className="text-bone-2 transition-colors duration-150 group-hover:text-ember motion-reduce:transition-none">Open ↗</span>
                          </div>
                          <FrameTicks />
                        </motion.article>
                      ))}
                    </div>
                  )}
                  <FrameTicks />
                </div>
              </SectionShell>

              {/* 07 · Push */}
              <SectionShell id={SECTION_IDS.push} index={7} label="Push notifications" reduce={reduce}>
                <div className={`${PANEL} space-y-5 p-5 sm:p-6`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="type-instrument text-bone-2">Push</p>
                      <h3 className="type-display mt-1 text-2xl text-bone-50 sm:text-3xl">Send a push notification</h3>
                      <p className="mt-2 max-w-lg text-sm text-bone-2">Broadcast directly to users' devices. Target everyone, specific roles, or job crews.</p>
                    </div>
                    <Bell className="hidden h-5 w-5 text-bone-2 sm:block" aria-hidden />
                  </div>
                  <div className="border-t border-line-dark pt-5">
                    <AdminManualNotifications />
                  </div>
                  <FrameTicks />
                </div>
                <div className={`flex justify-center ${EMBEDDED_SURFACE}`}>
                  <EnableNotificationsButton variant="gold" />
                </div>
              </SectionShell>

              {/* 08 · Incidents */}
              <SectionShell id={SECTION_IDS.incidents} index={8} label="Safety incidents" reduce={reduce}>
                <SafetyIncidentsList onLogIncident={() => setShowIncidentModal(true)} />
              </SectionShell>
            </div>
          </div>
        </div>

        {createPortal(<IncidentLoggingModal isOpen={showIncidentModal} onClose={() => setShowIncidentModal(false)} />, document.body)}

        {expandedRequest && createPortal(<ContactRequestModalContent request={expandedRequest} onClose={() => setExpandedRequest(null)} />, document.body)}
      </>
    </DashboardLayout>
  );
}

import { useEffect, useState, useCallback, useMemo, memo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  Users,
  Clock,
  Wifi,
  WifiOff,
  Moon,
  Search,
  Filter,
  RefreshCw,
  Sparkles,
  Shield,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  MapPin,
  TrendingUp,
  Eye,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { subscribeToTableChanges } from "../../lib/realtime";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { UserAvatar } from "../../components/ui/UserAvatar";
import { logger } from "../../lib/logger";
import { cn } from "../../lib/utils";

// Types
interface UserActivitySession {
  id: string;
  user_id: string;
  session_id: string;
  status: "active" | "idle" | "offline";
  last_seen_at: string;
  started_at: string;
  ended_at: string | null;
  current_page: string | null;
  device_info: {
    browser?: string;
    os?: string;
    device_type?: "desktop" | "mobile" | "tablet";
    screen_width?: number;
  };
  email: string | null;
  full_name: string | null;
  role: string | null;
  avatar_url: string | null;
  session_duration?: string;
  time_since_last_seen?: string;
}

interface ActivityStats {
  totalActive: number;
  totalIdle: number;
  totalOffline: number;
  totalToday: number;
  peakHour: string;
}

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const PANEL = "relative min-w-0 rounded-none border border-line-dark bg-surface-1";

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-px !m-0", paper ? "text-ink/40" : "text-bone/50")}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// Color is carried by status dots; labels remain legible ink on paper.
const StatusBadge = memo(({ status }: { status: "active" | "idle" | "offline" }) => {
  const config = {
    active: { dot: "bg-verdant-500", label: "Active", icon: <Wifi className="h-3 w-3" aria-hidden /> },
    idle: { dot: "bg-ink-2", label: "Idle", icon: <Moon className="h-3 w-3" aria-hidden /> },
    offline: { dot: "bg-ink-3", label: "Offline", icon: <WifiOff className="h-3 w-3" aria-hidden /> },
  };
  const c = config[status];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 border border-line-light bg-paper-2 px-2 py-1 font-mono text-[11px] text-ink">
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", c.dot)} />
      {c.icon}
      <span>{c.label}</span>
    </span>
  );
});
StatusBadge.displayName = "StatusBadge";

const DeviceIcon = memo(({ deviceType }: { deviceType?: string }) => {
  switch (deviceType) {
    case "mobile":
      return <Smartphone className="h-4 w-4 text-ink-2" aria-hidden />;
    case "tablet":
      return <Tablet className="h-4 w-4 text-ink-2" aria-hidden />;
    default:
      return <Monitor className="h-4 w-4 text-ink-2" aria-hidden />;
  }
});
DeviceIcon.displayName = "DeviceIcon";

// Format relative time
const formatRelativeTime = (dateStr: string): string => {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 30) return "Just now";
  if (diffSecs < 60) return `${diffSecs}s ago`;
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
};

// Format duration
const formatDuration = (startStr: string, endStr?: string | null): string => {
  const start = new Date(startStr);
  const end = endStr ? new Date(endStr) : new Date();
  const diffMs = end.getTime() - start.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  if (diffSecs < 30) return "Just now";
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;

  if (diffHours > 0) return `${diffHours}h ${mins}m`;
  return `${diffMins}m`;
};

// Page name formatter
const formatPageName = (path: string | null): string => {
  if (!path) return "Unknown";
  const routes: Record<string, string> = {
    "/dashboard": "Dashboard",
    "/forms": "Forms Hub",
    "/forms/jsa": "Daily JSA",
    "/announcements": "Announcements",
    "/resources": "Resources",
    "/contact": "Contact",
    "/profile": "Profile",
    "/admin": "Admin Panel",
    "/admin/users": "Users & Activity",
    "/admin/requests-oversight": "Requests & Oversight",
    "/admin/rto": "RTO Requests",
    "/admin/jsa": "JSA Oversight",
    "/mechanic-dashboard": "Mechanic Dashboard",
    "/foreman-dashboard": "Foreman Dashboard",
    "/assigned-jobs": "Assigned Jobs",
  };
  return routes[path] || path.split("/").pop()?.replace(/-/g, " ") || path;
};

// Roles share a neutral document label treatment.
const ROLE_BADGE = "border border-line-light bg-paper-2 text-ink-2";

const CompactStatsStrip = memo(({ stats }: { stats: ActivityStats }) => (
  <div className={cn(PANEL, "grid grid-cols-3 divide-x divide-line-dark sm:hidden")}>
    <FrameTicks />
    {[
      { label: "Active", value: stats.totalActive, dot: "bg-verdant-500" },
      { label: "Idle", value: stats.totalIdle, dot: "bg-bone-3" },
      { label: "Today", value: stats.totalToday, dot: "bg-bone" },
    ].map(({ label, value, dot }) => (
      <div key={label} className="min-w-0 px-3 py-3">
        <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-bone-2">
          <span aria-hidden="true" className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dot)} />{label}
        </p>
        <p className="type-numeric mt-2 text-xl text-bone">{value}</p>
      </div>
    ))}
  </div>
));
CompactStatsStrip.displayName = "CompactStatsStrip";

const StatsCard = memo(
  ({ icon, label, value, subValue, color, delay = 0 }: {
    icon: React.ReactNode;
    label: string;
    value: number | string;
    subValue?: string;
    color: "emerald" | "amber" | "gray" | "gold";
    delay?: number;
  }) => (
    <div className={cn(PANEL, "anim-lift p-4 motion-reduce:transform-none")} style={{ animationDelay: `${delay}s` }}>
      <FrameTicks />
      <div className="flex items-start justify-between gap-3">
        <p className="type-instrument flex items-center gap-2 text-bone-2">
          {color === "emerald" && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />}
          {label}
        </p>
        <span aria-hidden="true" className="shrink-0 text-bone-3">{icon}</span>
      </div>
      <p className={cn("type-numeric mt-4 break-words text-bone", typeof value === "number" ? "text-3xl" : "text-[clamp(1rem,1.6vw,1.4rem)]")}>
        {value}
      </p>
      {subValue && <p className="mt-2 text-xs text-bone-2">{subValue}</p>}
    </div>
  )
);
StatsCard.displayName = "StatsCard";

const UserActivityCard = memo(
  ({ session, index, isExpanded, onToggle }: {
    session: UserActivitySession;
    index: number;
    isExpanded: boolean;
    onToggle: () => void;
  }) => {
    const isActive = session.status === "active";
    const isIdle = session.status === "idle";
    return (
      <motion.article
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15, delay: Math.min(index * 0.02, 0.1) }}
        className={cn(
          "relative min-w-0 border bg-paper text-ink transition-colors motion-reduce:transition-none",
          isExpanded ? "border-ember" : "border-line-light hover:border-ink/40"
        )}
      >
        <FrameTicks paper />
        <div className="space-y-3 p-3 sm:p-4">
          <div className="flex items-start gap-2.5">
            <div className="relative shrink-0 rounded-full border border-line-light bg-paper-2 p-1">
              <UserAvatar avatarUrl={session.avatar_url} name={session.full_name} email={session.email} size="sm" />
              <span aria-hidden="true" className={cn(
                "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-paper",
                isActive ? "bg-verdant-500" : isIdle ? "bg-ink-2" : "bg-ink-3"
              )} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {session.full_name?.trim() || session.email?.split("@")[0] || "Team member"}
              </p>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
                <StatusBadge status={session.status} />
                {session.role && (
                  <span className={cn("max-w-full break-words px-1.5 py-1 font-mono text-[11px]", ROLE_BADGE)}>
                    {session.role.charAt(0).toUpperCase() + session.role.slice(1).replace("_", " ")}
                  </span>
                )}
              </div>
              <span className="mt-1 hidden truncate text-xs text-ink-2 sm:block">{session.email}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="hidden text-[11px] text-ink-2 xl:inline">{formatRelativeTime(session.last_seen_at)}</span>
              <button
                type="button"
                onClick={onToggle}
                className={cn(
                  "rounded-none flex min-h-11 min-w-11 items-center justify-center border transition-colors motion-reduce:transition-none",
                  isExpanded ? "border-ember bg-ember/10 text-ember" : "border-line-light bg-paper-2 text-ink hover:bg-paper-3 active:bg-paper",
                  FOCUS
                )}
                aria-label={isExpanded ? "Collapse details" : "Expand details"}
              >
                {isExpanded ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
              </button>
            </div>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-line-light pt-2 font-mono text-[11px] text-ink-2">
            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden />{formatRelativeTime(session.last_seen_at)}</span>
            <span
              className="inline-flex flex-wrap items-center gap-1"
              title={session.status === "offline"
                ? "Time since account creation; no active session is recorded."
                : "Elapsed time from this session's start to its end, or now for an open session. Includes idle time; this is not hours worked."}
            >
              <Activity className="h-3 w-3" aria-hidden />
              {session.status === "offline" ? "Account age:" : "Session elapsed:"} {formatDuration(session.started_at, session.ended_at)}
            </span>
            {session.current_page && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-ink">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden /><span className="truncate">{formatPageName(session.current_page)}</span>
              </span>
            )}
          </div>
          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.div key="session-details" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                <div className="space-y-3 border-t border-line-light pt-3">
                  <p className="break-all text-xs text-ink-2 sm:hidden">{session.email}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex min-w-0 items-center gap-1.5 border border-line-light bg-paper-2 px-2 py-1">
                      <DeviceIcon deviceType={session.device_info?.device_type} />
                      <span className="break-words text-[11px] text-ink-2">{session.device_info?.device_type || "Desktop"}</span>
                    </div>
                    {session.device_info?.browser && (
                      <div className="flex min-w-0 items-center gap-1.5 border border-line-light bg-paper-2 px-2 py-1">
                        <Globe className="h-3 w-3 shrink-0 text-ink-2" aria-hidden /><span className="break-all text-[11px] text-ink-2">{session.device_info.browser}</span>
                      </div>
                    )}
                    {session.device_info?.os && (
                      <div className="flex min-w-0 items-center gap-1.5 border border-line-light bg-paper-2 px-2 py-1">
                        <Monitor className="h-3 w-3 shrink-0 text-ink-2" aria-hidden /><span className="break-all text-[11px] text-ink-2">{session.device_info.os}</span>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="border border-line-light bg-paper-2 px-2 py-2">
                      <p className="type-instrument text-ink-2">Started</p>
                      <p className="mt-1 text-xs text-ink">{new Date(session.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <div className="border border-line-light bg-paper-2 px-2 py-2">
                      <p className="type-instrument text-ink-2">Last Active</p>
                      <p className="mt-1 text-xs text-ink">{new Date(session.last_seen_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.article>
    );
  }
);
UserActivityCard.displayName = "UserActivityCard";

// Main Component
interface AdminUserActivityProps {
  /** When true, render only inner content (no layout). Used by AdminUsersHub. */
  embedded?: boolean;
}

function AdminUserActivity({ embedded = false }: AdminUserActivityProps) {
  const { role: currentUserRole } = useAuth();
  const [sessions, setSessions] = useState<UserActivitySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  // Calculate stats
  const stats: ActivityStats = useMemo(() => {
    const active = sessions.filter((s) => s.status === "active").length;
    const idle = sessions.filter((s) => s.status === "idle").length;
    const offline = sessions.filter((s) => s.status === "offline").length;

    // Count unique users who were active today (had activity today)
    const today = new Date().toDateString();
    const todayUsers = new Set(
      sessions
        .filter((s) => s.status !== "offline" && new Date(s.last_seen_at).toDateString() === today)
        .map((s) => s.user_id)
    );

    return {
      totalActive: active,
      totalIdle: idle,
      totalOffline: offline,
      totalToday: todayUsers.size,
      peakHour: "9 AM - 10 AM", // Could be calculated from data
    };
  }, [sessions]);

  // Helper to convert avatar storage path to public URL
  const getAvatarPublicUrl = useCallback((avatarPath: string | null): string | null => {
    if (!avatarPath) return null;
    const { data } = supabase.storage.from('avatars').getPublicUrl(avatarPath);
    return data.publicUrl ?? null;
  }, []);

  // Track last cleanup time to avoid calling too frequently
  const lastCleanupRef = useRef<number>(0);
  
  // Fetch sessions - includes ALL users, marking those without sessions as offline
  const fetchSessions = useCallback(async () => {
    try {
      // Only run cleanup/idle marking every 2 minutes to avoid race conditions
      // This prevents marking the current admin as idle while they're viewing this page
      const now = Date.now();
      if (now - lastCleanupRef.current > 120000) {
        lastCleanupRef.current = now;
        await supabase.rpc("cleanup_stale_sessions");
        await supabase.rpc("mark_idle_sessions");
      }

      // Fetch all users from app_users
      const { data: allUsers, error: usersError } = await supabase
        .from("app_users")
        .select("id, user_id, email, full_name, role, avatar_url, created_at")
        .order("full_name", { ascending: true });

      if (usersError) {
        logger.error("Failed to fetch users:", usersError);
        return;
      }

      // Fetch last activity per user (form submissions, incidents, telemetry) for offline "last seen"
      const { data: lastActivityRows, error: lastActivityError } = await supabase.rpc("get_user_last_activity");
      if (lastActivityError) {
        logger.warn("Failed to fetch user last activity (offline last-seen may show account creation date):", lastActivityError);
      }
      const lastActivityMap = new Map<string, string>();
      (lastActivityRows || []).forEach((row: { user_id: string; last_activity_at: string }) => {
        lastActivityMap.set(row.user_id, row.last_activity_at);
      });

      // Fetch active/idle sessions from user_activity_feed
      // Optimized: select only needed fields (80% data reduction) + limit to 50 most recent
      const { data: activeSessions, error: sessionsError } = await supabase
        .from("user_activity_feed")
        .select("id, user_id, session_id, status, last_seen_at, started_at, ended_at, current_page, device_info, avatar_url")
        .in("status", ["active", "idle"])
        .order("last_seen_at", { ascending: false })
        .limit(50);

      if (sessionsError) {
        logger.error("Failed to fetch user activity:", sessionsError);
        return;
      }

      // Create a map of user_id to their active session
      // Note: activeSessions from API doesn't include email/full_name/role yet - those are added in merge step
      type RawSession = Omit<UserActivitySession, 'email' | 'full_name' | 'role'>;
      const activeSessionMap = new Map<string, RawSession>();
      (activeSessions || []).forEach((session: RawSession) => {
        // Only keep the most recent session per user
        if (!activeSessionMap.has(session.user_id)) {
          activeSessionMap.set(session.user_id, session);
        }
      });

      // Merge all users with their session data (or mark as offline)
      const mergedSessions: UserActivitySession[] = (allUsers || []).map((user) => {
        const activeSession = activeSessionMap.get(user.user_id) as UserActivitySession | undefined;
        
        if (activeSession) {
          // User has an active/idle session
          return {
            ...activeSession,
            avatar_url: getAvatarPublicUrl(activeSession.avatar_url),
          };
        } else {
          // User is offline: use last activity from forms/incidents/telemetry, else account creation
          const lastActivityAt = lastActivityMap.get(user.user_id) ?? user.created_at;
          return {
            id: `offline-${user.user_id}`,
            user_id: user.user_id,
            session_id: "",
            status: "offline" as const,
            last_seen_at: lastActivityAt,
            started_at: user.created_at,
            ended_at: null,
            current_page: null,
            device_info: {},
            email: user.email,
            full_name: user.full_name,
            role: user.role,
            avatar_url: getAvatarPublicUrl(user.avatar_url),
          };
        }
      });

      // Sort: active first, then idle, then offline (by last_seen_at within each group)
      mergedSessions.sort((a, b) => {
        const statusOrder = { active: 0, idle: 1, offline: 2 };
        const statusDiff = statusOrder[a.status] - statusOrder[b.status];
        if (statusDiff !== 0) return statusDiff;
        return new Date(b.last_seen_at).getTime() - new Date(a.last_seen_at).getTime();
      });

      setSessions(mergedSessions);
    } catch (err) {
      logger.error("Unexpected error fetching activity:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getAvatarPublicUrl]);

  // Initial fetch and realtime subscription
  useEffect(() => {
    if (currentUserRole !== "admin") return;

    let isMounted = true;

    const load = async () => {
      if (!isMounted) return;
      await fetchSessions();
    };

    load();

    // Subscribe to realtime changes
    const unsubscribe = subscribeToTableChanges({
      channelName: "admin-user-activity",
      table: "user_activity_sessions",
      onInsert: () => {
        if (isMounted) fetchSessions();
      },
      onUpdate: () => {
        if (isMounted) fetchSessions();
      },
      onDelete: () => {
        if (isMounted) fetchSessions();
      },
      onError: (error) => {
        logger.error("Realtime subscription error:", error);
      },
    });

    // Refresh every 30 seconds to update relative times
    const refreshInterval = setInterval(() => {
      if (isMounted) fetchSessions();
    }, 30000);

    return () => {
      isMounted = false;
      unsubscribe();
      clearInterval(refreshInterval);
    };
  }, [currentUserRole, fetchSessions]);

  // Handle manual refresh
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchSessions();
  }, [fetchSessions]);

  // Toggle session expansion
  const toggleExpanded = useCallback((sessionId: string) => {
    setExpandedSessions((prev) => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  }, []);

  // Filter sessions
  const filteredSessions = useMemo(() => {
    return sessions.filter((session) => {
      // Status filter
      if (statusFilter && session.status !== statusFilter) return false;

      // Search filter
      if (debouncedSearchQuery) {
        const query = debouncedSearchQuery.toLowerCase();
        const matchesName = session.full_name?.toLowerCase().includes(query);
        const matchesEmail = session.email?.toLowerCase().includes(query);
        const matchesRole = session.role?.toLowerCase().includes(query);
        if (!matchesName && !matchesEmail && !matchesRole) return false;
      }

      return true;
    });
  }, [sessions, statusFilter, debouncedSearchQuery]);

  // Group sessions by status for the live feed
  const groupedSessions = useMemo(() => {
    const active = filteredSessions.filter((s) => s.status === "active");
    const idle = filteredSessions.filter((s) => s.status === "idle");
    const offline = filteredSessions.filter((s) => s.status === "offline");
    return { active, idle, offline };
  }, [filteredSessions]);

  // Access denied for non-admins
  if (currentUserRole !== "admin") {
    if (embedded) return null;
    return (
      <div className="flex min-h-screen items-center justify-center bg-void p-5 text-bone">
        <div className={cn(PANEL, "w-full max-w-md p-6")}>
          <FrameTicks />
          <Shield className="mb-4 h-10 w-10 text-danger" aria-hidden />
          <h2 className="type-novel mb-3 text-2xl">Access Denied</h2>
          <p className="text-sm text-bone-2">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  const inner = (
    <div className={cn("mx-auto w-full min-w-0 max-w-[1320px] bg-void text-bone", !embedded && "px-5 pb-[var(--canopy-dock-clearance)] pt-5 sm:px-8 sm:pt-8 lg:px-12")}>
      <header className={cn("mb-3 sm:mb-5", !embedded && [PANEL, "overflow-hidden bg-surface-2 p-4 sm:p-6"])}>
        {!embedded && <FrameTicks />}
        <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", !embedded && "mb-3")}>
          <span className="type-instrument inline-flex items-center gap-2 text-bone-2">
            <Sparkles className="h-3.5 w-3.5 text-ember" aria-hidden />Admin • Live
          </span>
          <span className="type-instrument inline-flex items-center gap-2 text-bone-2">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />Real-time
          </span>
        </div>
        {!embedded && <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">
          Activity <span className="type-editorial-alt">Monitor</span>
        </h1>}
        {!embedded && <p className="mt-3 hidden max-w-xl text-sm text-bone-2 sm:block">
          Track who's online and monitor real-time user activity
        </p>}
      </header>

      <div className="mb-3 sm:hidden"><CompactStatsStrip stats={stats} /></div>
      <div className={cn("mb-5 hidden grid-cols-2 gap-3 sm:grid lg:grid-cols-4", enableAnimations && "anim-stagger")}>
        <StatsCard icon={<Wifi className="h-5 w-5" />} label="Active Now" value={stats.totalActive} subValue="Currently online" color="emerald" delay={0.1} />
        <StatsCard icon={<Moon className="h-5 w-5" />} label="Idle" value={stats.totalIdle} subValue="Away from app" color="amber" delay={0.15} />
        <StatsCard icon={<Users className="h-5 w-5" />} label="Today's Visitors" value={stats.totalToday} subValue="Unique users" color="gold" delay={0.2} />
        <StatsCard icon={<TrendingUp className="h-5 w-5" />} label="Peak Activity" value={stats.peakHour} subValue="Most active time" color="gold" delay={0.25} />
      </div>

      <div className={cn(PANEL, "mb-3 p-4 sm:mb-5")}>
        <FrameTicks />
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3 sm:flex">
          <div className="relative col-span-2 min-w-0 flex-1 sm:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-3" aria-hidden />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={cn(
                "min-h-11 w-full min-w-0 rounded-none border border-line-dark bg-void py-2 pl-9 pr-3 text-base text-bone placeholder:text-bone-3 hover:border-bone/40 sm:text-sm",
                FOCUS
              )}
            />
          </div>
          <div className="relative shrink-0">
            <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" aria-hidden />
            <select
              value={statusFilter || ""}
              onChange={(e) => setStatusFilter(e.target.value || null)}
              className={cn(
                "min-h-11 w-full cursor-pointer appearance-none rounded-none border py-2 pl-9 pr-9 text-base sm:w-36 sm:text-sm",
                statusFilter ? "border-ember bg-ember/10 text-ember" : "border-line-dark bg-void text-bone hover:border-bone/40",
                "[&_option]:bg-surface-1 [&_option]:text-bone",
                FOCUS
              )}
            >
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="idle">Idle</option>
              <option value="offline">Offline</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" aria-hidden />
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label={refreshing ? "Refreshing activity..." : "Refresh user activity"}
            className={cn(
              "rounded-none inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 border border-line-light bg-paper px-3 text-ink transition-colors hover:bg-paper-3 active:bg-paper-2 sm:px-4",
              "disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-dark disabled:bg-transparent disabled:text-bone-3 motion-reduce:transition-none",
              FOCUS
            )}
          >
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin motion-reduce:animate-none")} aria-hidden />
            <span className="hidden text-sm font-semibold sm:inline">Refresh</span>
          </button>
        </div>

        {(searchQuery || statusFilter) && (
          <div className="mt-3 flex min-w-0 flex-wrap gap-2 border-t border-line-dark pt-3">
            {searchQuery && (
              <span className="inline-flex min-h-11 max-w-full items-center gap-2 border border-ember bg-ember/10 pl-3 font-mono text-[11px] text-ember">
                <span className="min-w-0 break-all">{searchQuery}</span>
                <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear search" className={cn("min-h-11 min-w-11 shrink-0 hover:bg-ember/10 active:bg-ember/20", FOCUS)}>✕</button>
              </span>
            )}
            {statusFilter && (
              <span className="inline-flex min-h-11 max-w-full items-center gap-2 border border-ember bg-ember/10 pl-3 font-mono text-[11px] text-ember">
                {statusFilter}
                <button type="button" onClick={() => setStatusFilter(null)} aria-label="Clear status filter" className={cn("min-h-11 min-w-11 shrink-0 hover:bg-ember/10 active:bg-ember/20", FOCUS)}>✕</button>
              </span>
            )}
          </div>
        )}
      </div>

      <section className={cn(PANEL, "overflow-hidden")}>
        <FrameTicks />
        <div className="flex items-center gap-3 border-b border-line-dark bg-surface-2 px-4 py-3 sm:px-5 sm:py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-line-dark text-bone-2">
            <Eye className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="type-novel text-xl text-bone">Live Feed</h2>
            <p className="mt-1 font-mono text-[11px] text-bone-2">
              {filteredSessions.length} session{filteredSessions.length !== 1 ? "s" : ""} • Auto-updates
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-3 sm:p-4">
            <div className="mb-3 h-4 w-28 bg-surface-3 motion-safe:animate-pulse" aria-hidden="true" />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} aria-hidden="true" className="relative min-h-[140px] border border-line-light bg-paper p-3 motion-safe:animate-pulse sm:p-4">
                  <FrameTicks paper />
                  <div className="flex items-start gap-2.5">
                    <div className="h-10 w-10 shrink-0 rounded-full bg-paper-3" />
                    <div className="min-w-0 flex-1 space-y-2 pt-1">
                      <div className="h-3 w-3/4 bg-paper-3" />
                      <div className="h-6 w-20 border border-line-light bg-paper-2" />
                    </div>
                    <div className="h-11 w-11 border border-line-light bg-paper-2" />
                  </div>
                  <div className="mt-3 flex gap-3 border-t border-line-light pt-3">
                    <div className="h-3 w-20 bg-paper-3" /><div className="h-3 w-12 bg-paper-3" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="relative m-3 border border-line-light bg-paper px-4 py-8 text-ink sm:m-4 sm:px-6 sm:py-12">
            <FrameTicks paper />
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center border border-line-light bg-paper-2">
              <Activity className="h-5 w-5 text-ink-2" aria-hidden />
            </div>
            <h3 className="type-novel mb-2 text-xl sm:text-2xl">No Activity Found</h3>
            <p className="max-w-sm text-sm text-ink-2">
              {searchQuery || statusFilter ? "No matches. Try adjusting filters." : "Activity will appear as users interact."}
            </p>
          </div>
        ) : (
          <div className="space-y-5 p-3 sm:space-y-6 sm:p-4">
            {groupedSessions.active.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
                  <h3 className="type-instrument text-bone-2">Active ({groupedSessions.active.length})</h3>
                </div>
                <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-3", enableAnimations && "anim-stagger")}>
                  {groupedSessions.active.map((session, index) => (
                    <UserActivityCard key={session.id} session={session} index={index} isExpanded={expandedSessions.has(session.id)} onToggle={() => toggleExpanded(session.id)} />
                  ))}
                </div>
              </div>
            )}

            {groupedSessions.idle.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-bone-3" />
                  <h3 className="type-instrument text-bone-2">Idle ({groupedSessions.idle.length})</h3>
                </div>
                <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-3", enableAnimations && "anim-stagger")}>
                  {groupedSessions.idle.map((session, index) => (
                    <UserActivityCard key={session.id} session={session} index={index} isExpanded={expandedSessions.has(session.id)} onToggle={() => toggleExpanded(session.id)} />
                  ))}
                </div>
              </div>
            )}

            {groupedSessions.offline.length > 0 && (
              <details className="group min-w-0 border-t border-line-dark pt-2">
                <summary className={cn("flex min-h-11 cursor-pointer list-none items-center gap-2 text-bone-2 hover:text-bone", FOCUS)}>
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-bone-3" />
                  <h3 className="type-instrument">Offline ({groupedSessions.offline.length})</h3>
                  <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
                </summary>
                <div className={cn("mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3", enableAnimations && "anim-stagger")}>
                  {groupedSessions.offline.slice(0, 12).map((session, index) => (
                    <UserActivityCard key={session.id} session={session} index={index} isExpanded={expandedSessions.has(session.id)} onToggle={() => toggleExpanded(session.id)} />
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </section>
    </div>
  );

  if (embedded) return inner;
  return <DashboardLayout>{inner}</DashboardLayout>;
}

export default memo(AdminUserActivity);

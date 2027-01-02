import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { HistoryFrameTicks } from "../../components/history/HistoryPageShell";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import {
  FileText,
  ChevronRight,
  Truck,
  Shield,
  Clock,
  ArrowLeft,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

/** Custom icon images for Forms History (place in public/assets/). Fallback to Lucide if missing. */
const FORM_HISTORY_ICONS = {
  dvir: "/assets/forms-history-dvir-icon.png",
  jsa: "/assets/forms-history-jsa-icon.png",
} as const;

interface FormSummary {
  dvirCount: number;
  jsaCount: number;
  lastDvir: string | null;
  lastJsa: string | null;
  loading: boolean;
}

const hubCards = [
  {
    key: "dvir" as const,
    path: "/forms-history/dvir",
    title: "Daily Vehicle Inspection",
    subtitle: "DVIR",
    description:
      "Review your previously submitted DVIR forms, track deficiencies, and view inspection photos.",
    iconSrc: FORM_HISTORY_ICONS.dvir,
    fallbackIcon: Truck,
    accentBorder: "border-line-light",
    accentText: "text-ink-2",
    accentBg: "bg-paper-2",
    accentHover: "hover:border-ember",
  },
  {
    key: "jsa" as const,
    path: "/forms-history/jsa",
    title: "Job Safety Analysis",
    subtitle: "JSA",
    description:
      "Review your JSA submissions, track identified hazards, and verify observer signatures.",
    iconSrc: FORM_HISTORY_ICONS.jsa,
    fallbackIcon: Shield,
    accentBorder: "border-line-light",
    accentText: "text-ink-2",
    accentBg: "bg-paper-2",
    accentHover: "hover:border-ember",
  },
] as const;

export default function FormHistory() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [summary, setSummary] = useState<FormSummary>({
    dvirCount: 0,
    jsaCount: 0,
    lastDvir: null,
    lastJsa: null,
    loading: true,
  });
  const [iconImageError, setIconImageError] = useState<{ dvir: boolean; jsa: boolean }>({
    dvir: false,
    jsa: false,
  });

  useEffect(() => {
    const uid = user?.id;
    if (!uid) return;
    let cancelled = false;

    async function fetchSummary() {
      const [dvirRes, jsaRes] = await Promise.all([
        supabase
          .from("dvir_reports")
          .select("created_at", { count: "exact", head: false })
          .eq("user_id", uid)
          .order("created_at", { ascending: false })
          .limit(1),
        supabase
          .from("daily_jsa")
          .select("created_at", { count: "exact", head: false })
          .eq("user_id", uid)
          .order("created_at", { ascending: false })
          .limit(1),
      ]);

      if (cancelled) return;
      setSummary({
        dvirCount: dvirRes.count ?? 0,
        jsaCount: jsaRes.count ?? 0,
        lastDvir: dvirRes.data?.[0]?.created_at ?? null,
        lastJsa: jsaRes.data?.[0]?.created_at ?? null,
        loading: false,
      });
    }

    fetchSummary();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const counts: Record<"dvir" | "jsa", number> = {
    dvir: summary.dvirCount,
    jsa: summary.jsaCount,
  };
  const lastDates: Record<"dvir" | "jsa", string | null> = {
    dvir: summary.lastDvir,
    jsa: summary.lastJsa,
  };

  return (
    <DashboardLayout title="Forms History" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 bg-void px-5 pb-8 text-bone sm:px-8">
        {/* Back link + header */}
        <div>
          <header className="relative border border-line-dark bg-surface-1 p-5 text-bone sm:p-8">
            <HistoryFrameTicks />
            <button
              type="button"
              onClick={() => navigate("/forms")}
              className="mb-5 inline-flex min-h-11 items-center gap-2 border border-line-dark px-3 text-sm text-bone-2 transition-colors hover:border-bone hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden />
              Back to Forms
            </button>
            <div className="flex flex-col gap-1">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
                Compliance
              </p>
              <h1 className="type-novel mt-3 text-[clamp(2rem,5vw,3.5rem)] text-bone">
                Forms <span className="type-editorial-alt">History</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-bone-2">
                View and search your submitted safety forms. Select a form type to
                browse your records.
              </p>
            </div>
          </header>
        </div>

        {/* Stat summary strip — solid surfaces */}
        <div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: "DVIR Submissions",
                value: summary.loading ? "—" : summary.dvirCount.toLocaleString(),
                iconType: "dvir" as const,
                fallbackIcon: Truck,
                accent: "text-bone-2",
              },
              {
                label: "JSA Submissions",
                value: summary.loading ? "—" : summary.jsaCount.toLocaleString(),
                iconType: "jsa" as const,
                fallbackIcon: Shield,
                accent: "text-bone-2",
              },
              {
                label: "Last DVIR",
                value: summary.loading
                  ? "—"
                  : summary.lastDvir
                    ? formatDistanceToNow(new Date(summary.lastDvir), { addSuffix: true })
                    : "None",
                iconType: "dvir" as const,
                fallbackIcon: Clock,
                accent: "text-bone-2",
              },
              {
                label: "Last JSA",
                value: summary.loading
                  ? "—"
                  : summary.lastJsa
                    ? formatDistanceToNow(new Date(summary.lastJsa), { addSuffix: true })
                    : "None",
                iconType: "jsa" as const,
                fallbackIcon: Clock,
                accent: "text-bone-2",
              },
            ].map((stat) => {
              const FallbackIcon = stat.fallbackIcon;
              const useFallback = iconImageError[stat.iconType];
              return (
              <div
                key={stat.label}
                className="relative min-w-0 border border-line-dark bg-surface-1 p-3 text-bone sm:p-4"
              >
                <HistoryFrameTicks />
                <div className="mb-3 flex min-w-0 flex-wrap items-center gap-2.5">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-line-dark bg-surface-2"
                  >
                    {useFallback ? (
                      <FallbackIcon
                        className={`w-4 h-4 ${stat.accent}`}
                        aria-hidden
                      />
                    ) : (
                      <img
                        src={FORM_HISTORY_ICONS[stat.iconType]}
                        alt=""
                        className="h-4 w-4 object-contain"
                        onError={() =>
                          setIconImageError((prev) => ({ ...prev, [stat.iconType]: true }))
                        }
                      />
                    )}
                  </div>
                  <span className="min-w-0 font-mono text-[11px] uppercase leading-relaxed tracking-[0.08em] text-bone-2">
                    {stat.label}
                  </span>
                </div>
                <p
                  className={`break-words text-lg font-semibold tabular-nums text-bone sm:text-xl ${
                    summary.loading ? "motion-safe:animate-pulse" : ""
                  }`}
                >
                  {stat.value}
                </p>
              </div>
            );
            })}
          </div>
        </div>

        {/* Form type records */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {hubCards.map((card, index) => {
            const FallbackIcon = card.fallbackIcon;
            const count = counts[card.key];
            const lastDate = lastDates[card.key];
            const useFallback = iconImageError[card.key];
            return (
              <motion.div
                key={card.key}
                initial={prefersReducedMotion ? false : { opacity: 1, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.3, delay: prefersReducedMotion ? 0 : 0.08 + index * 0.04 }}
                className="h-full"
              >
                <motion.button
                  type="button"
                  onClick={() => navigate(card.path)}
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.01 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                  transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                  className="group relative flex min-h-11 w-full min-w-0 flex-col border border-line-light bg-paper p-5 text-left text-ink outline-none transition-colors duration-150 hover:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none sm:p-6 h-full"
                  aria-label={`Open ${card.title} history`}
                >
                  <HistoryFrameTicks />
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-line-light bg-paper-2"
                    >
                      {useFallback ? (
                        <FallbackIcon className={`w-6 h-6 ${card.accentText}`} aria-hidden />
                      ) : (
                        <img
                          src={card.iconSrc}
                          alt=""
                          className="h-6 w-6 object-contain"
                          onError={() =>
                            setIconImageError((prev) => ({ ...prev, [card.key]: true }))
                          }
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-ink-2 group-hover:text-ember transition-colors motion-reduce:transition-none">
                      <span className="font-mono text-[11px] font-medium">View all</span>
                      <ChevronRight className="w-4 h-4" aria-hidden />
                    </div>
                  </div>

                  <div className="flex-1">
                    <h3 className="type-novel mb-2 text-xl text-ink sm:text-2xl">
                      {card.title}
                    </h3>
                    <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                      {card.subtitle}
                    </p>
                    <p className="text-sm leading-relaxed text-ink-2">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line-light pt-4">
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-ink-2" aria-hidden />
                      <span className="text-xs text-ink-2">
                        {summary.loading ? (
                          <span className="inline-block h-3 w-12 bg-ink/20 motion-safe:animate-pulse" />
                        ) : (
                          <span className="text-ink font-medium tabular-nums">
                            {count.toLocaleString()}
                          </span>
                        )}{" "}
                        {!summary.loading && "submissions"}
                      </span>
                    </div>
                    {!summary.loading && lastDate && (
                      <span className="text-[11px] text-ink-2">
                        Last:{" "}
                        {formatDistanceToNow(new Date(lastDate), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                </motion.button>
              </motion.div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}

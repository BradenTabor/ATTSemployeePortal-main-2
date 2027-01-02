import { useMemo, useState, useCallback } from "react";
import { motion, useScroll, useTransform, useMotionTemplate } from "framer-motion";
import DashboardLayout from "../layouts/DashboardLayout";
import { useAuth } from "../contexts/AuthContext";
import { useCertificationTypes, useMyCertificationRecords } from "../hooks/useCertifications";
import { CertificationCard, ResourceCard } from "../components/certifications";
import { RefreshCw, Shield, AlertCircle } from "lucide-react";
import { TRAINING_ENTRIES } from "../content/trainingIndex";
import { SAFETY_ENTRIES } from "../content/safetyIndex";
import { getDeviceCapabilities } from "../lib/mobilePerf";
import { PowerSafeTrainingOverlay, PowerSafeStickyNote } from "../components/content/PowerSafeTrainingOverlay";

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

// ─── Visited-link tracking via localStorage ─────────────────────────

const VISITED_KEY = "atts-visited-resources";

function useVisitedResources() {
  const [visited, setVisited] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(VISITED_KEY);
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  });

  const markVisited = useCallback((path: string) => {
    setVisited((prev) => {
      if (prev.has(path)) return prev;
      const next = new Set(prev);
      next.add(path);
      try {
        localStorage.setItem(VISITED_KEY, JSON.stringify([...next]));
      } catch {
        /* storage quota — degrade silently */
      }
      return next;
    });
  }, []);

  return { visited, markVisited };
}

// ─── Skeleton loaders ───────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div
      className="rounded-none min-h-[52px] bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none"
      aria-hidden
    />
  );
}

function SkeletonSection() {
  return (
    <section aria-busy="true" aria-label="Loading section">
      <div className="mb-3 sm:mb-4 space-y-2">
        <div className="w-24 h-3 rounded-none bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none" />
        <div className="w-48 h-5 rounded-none bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="space-y-3 [&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_*]:!backdrop-blur-none [&_a]:!border-line-light [&_a]:!bg-paper [&_a]:!text-ink [&_a]:min-h-11 [&_a]:hover:!border-ember [&_a]:focus-visible:!outline-ember [&_p]:!text-ink-2 [&_h3]:!text-ink [&_span]:!text-ink-2 [&_svg]:!text-ink-2 [&_[class*='bg-emerald']]:!bg-transparent [&_[class*='bg-green']]:!bg-transparent [&_[class*='text-emerald']]:!text-ink-2 [&_[class*='border-emerald']]:!border-line-light [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transform-none">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </section>
  );
}

// ─── Error tile ─────────────────────────────────────────────────────

function SectionError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="rounded-none border border-danger/40 bg-surface-1 px-4 py-3">
      <div className="flex items-center gap-2.5">
        <AlertCircle className="w-4 h-4 shrink-0 text-danger" strokeWidth={1.5} aria-hidden />
        <p className="text-sm text-bone-2">
          {message || "Unable to load this section. Please try again later."}
        </p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          aria-label="Retry loading"
          className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-none border border-line-dark bg-surface-2 hover:border-ember px-4 py-2.5 text-sm font-medium text-bone   transition-colors duration-150"
        >
          <RefreshCw className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
          Retry
        </button>
      )}
    </div>
  );
}

// ─── Motion variants ────────────────────────────────────────────────

const sectionVariants = {
  hidden: { opacity: 1, y: 8 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] as const, delay: i * 0.07 },
  }),
};

// ─── Main component ─────────────────────────────────────────────────

export default function Resources() {
  const { user } = useAuth();
  const { data: types, isLoading: typesLoading, isError, refetch } = useCertificationTypes();
  const { data: records } = useMyCertificationRecords(user?.id);
  const prefersReducedMotion = useMemo(() => getDeviceCapabilities().prefersReducedMotion, []);
  const [powerSafeOverlayOpen, setPowerSafeOverlayOpen] = useState(false);
  const [powerSafeStickyVisible, setPowerSafeStickyVisible] = useState(false);
  const { visited, markVisited } = useVisitedResources();

  // Scroll-linked neutral surface tone
  const { scrollYProgress } = useScroll();
  const orbR = useTransform(scrollYProgress, [0, 0.3, 0.6, 1], [11, 18, 11, 18]);
  const orbG = useTransform(scrollYProgress, [0, 0.3, 0.6, 1], [16, 26, 16, 26]);
  const orbB = useTransform(scrollYProgress, [0, 0.3, 0.6, 1], [13, 21, 13, 21]);
  const orbBackground = useMotionTemplate`rgb(${orbR}, ${orbG}, ${orbB})`;

  const recordByCert = (id: string) =>
    records?.find((r) => r.certification_type_id === id) ?? null;

  const allowedCertSlugs = useMemo(
    () => new Set((types ?? []).map((c) => c.slug)),
    [types]
  );
  const visibleTrainingEntries = useMemo(
    () =>
      TRAINING_ENTRIES.filter(
        (e) => !e.certificationSlug || allowedCertSlugs.has(e.certificationSlug)
      ),
    [allowedCertSlugs]
  );

  const renderCertificationsContent = () => {
    if (typesLoading) {
      return (
        <div className="space-y-3 [&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_*]:!backdrop-blur-none [&_a]:!border-line-light [&_a]:!bg-paper [&_a]:!text-ink [&_a]:min-h-11 [&_a]:hover:!border-ember [&_a]:focus-visible:!outline-ember [&_p]:!text-ink-2 [&_h3]:!text-ink [&_span]:!text-ink-2 [&_svg]:!text-ink-2 [&_[class*='bg-emerald']]:!bg-transparent [&_[class*='bg-green']]:!bg-transparent [&_[class*='text-emerald']]:!text-ink-2 [&_[class*='border-emerald']]:!border-line-light [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transform-none">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      );
    }

    if (isError) {
      return (
        <SectionError
          message="Unable to load certifications. Check your connection."
          onRetry={() => refetch()}
        />
      );
    }

    if (types?.length) {
      return (
        <div className="space-y-3 [&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_*]:!backdrop-blur-none [&_a]:!border-line-light [&_a]:!bg-paper [&_a]:!text-ink [&_a]:min-h-11 [&_a]:hover:!border-ember [&_a]:focus-visible:!outline-ember [&_p]:!text-ink-2 [&_h3]:!text-ink [&_span]:!text-ink-2 [&_svg]:!text-ink-2 [&_[class*='bg-emerald']]:!bg-transparent [&_[class*='bg-green']]:!bg-transparent [&_[class*='text-emerald']]:!text-ink-2 [&_[class*='border-emerald']]:!border-line-light [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transform-none">
          {types.map((cert) => (
            <CertificationCard
              key={cert.id}
              cert={cert}
              record={recordByCert(cert.id)}
              visited={visited.has(`/resources/certification/${cert.slug}/test`)}
              onClick={() => markVisited(`/resources/certification/${cert.slug}/test`)}
            />
          ))}
        </div>
      );
    }

    return (
      <div className="relative border border-line-dark bg-surface-1 p-5 text-left">
        <p className="text-sm text-bone-2">No certifications available.</p>
        <p className="mt-1 text-xs text-bone-2">
          Contact your administrator if you expect to see them here.
        </p>
      </div>
    );
  };

  const motionInitial = prefersReducedMotion ? false : "hidden";

  return (
    <DashboardLayout title="Resources" pageHeading>
      <div className="relative mx-auto w-full max-w-[1320px] space-y-8 px-5 pb-8 sm:px-8 sm:space-y-12">
        {/* ─── Page header ─────────────────────────────────────────── */}
        <motion.header
          className="relative border border-line-dark bg-surface-1 p-5 sm:p-8"
          style={{ background: orbBackground }}
          variants={prefersReducedMotion ? undefined : sectionVariants}
          initial={motionInitial}
          animate="visible"
          custom={0}
        >
          <FrameTicks />
          <p className="type-instrument text-bone-2">
            Company Resources
          </p>
          <h1 className="type-novel text-bone text-[clamp(2rem,5vw,4rem)] relative mt-3">
            <span className="type-editorial-alt">Resources</span>
          </h1>
          <p className="relative text-sm text-bone-2 mt-1">
            Training, certifications, safety references, and emergency procedures
          </p>
        </motion.header>

        {/* ─── In Case of Emergency ────────────────────────────────── */}
        <motion.section
          className="relative border border-danger/40 bg-surface-1 p-5 sm:p-8"
          variants={prefersReducedMotion ? undefined : sectionVariants}
          initial={motionInitial}
          animate="visible"
          custom={1}
        >
          <FrameTicks />
          <div className="flex items-center gap-3 mb-2">
            <div className="flex items-center justify-center w-20 h-20 shrink-0">
              <img
                src="/assets/emergency-action-plan-sm.webp"
                loading="lazy"
                decoding="async"
                width={240}
                height={131}
                alt=""
                className="w-full h-full object-contain"
                aria-hidden
              />
            </div>
            <h2 className="text-lg font-semibold text-bone">In Case of Emergency</h2>
          </div>
          <p className="mb-3 text-sm text-bone-2">
            Emergency contacts, 911, hospital directions, evacuation procedures, and OSHA reporting.
          </p>
          <ResourceCard
            to="/emergency-action-plan"
            title="Emergency Action Plan"
            subtitle="Open now for 911, site contacts, triage, and post-incident steps"
            variant="danger"
            visited={visited.has("/emergency-action-plan")}
            onClick={() => markVisited("/emergency-action-plan")}
          />
        </motion.section>

        {/* Power Safe Training */}
        <section className="border-y border-line-dark py-5">
          <motion.button
            type="button"
            onClick={() => setPowerSafeOverlayOpen(true)}
            className="cta-ember cta-shape-leaf inline-flex min-h-11 w-full items-center justify-center gap-3 border px-5 py-4 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember sm:w-auto"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            <Shield className="h-5 w-5" aria-hidden />
            <span>Power Safe Training</span>
          </motion.button>
        </section>

        {/* ─── Certifications ──────────────────────────────────────── */}
        <motion.section
          variants={prefersReducedMotion ? undefined : sectionVariants}
          initial={motionInitial}
          animate="visible"
          custom={2}
        >
          {typesLoading ? (
            <SkeletonSection />
          ) : (
            <>
              <div className="mb-3 sm:mb-4">
                <p className="type-instrument mb-2 text-bone-2">Certifications</p>
                <h2 className="text-lg font-semibold text-bone">Take Tests &amp; Track Status</h2>
              </div>
              {renderCertificationsContent()}
            </>
          )}
        </motion.section>

        {/* ─── Training Materials ───────────────────────────────────── */}
        <motion.section
          variants={prefersReducedMotion ? undefined : sectionVariants}
          initial={motionInitial}
          animate="visible"
          custom={3}
        >
          <div className="mb-3 sm:mb-4">
            <p className="type-instrument mb-2 text-bone-2">Training Materials</p>
            <h2 className="text-lg font-semibold text-bone">Reference Docs &amp; Study Guides</h2>
          </div>
          {visibleTrainingEntries.length > 0 ? (
            <div className="space-y-3 [&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_*]:!backdrop-blur-none [&_a]:!border-line-light [&_a]:!bg-paper [&_a]:!text-ink [&_a]:min-h-11 [&_a]:hover:!border-ember [&_a]:focus-visible:!outline-ember [&_p]:!text-ink-2 [&_h3]:!text-ink [&_span]:!text-ink-2 [&_svg]:!text-ink-2 [&_[class*='bg-emerald']]:!bg-transparent [&_[class*='bg-green']]:!bg-transparent [&_[class*='text-emerald']]:!text-ink-2 [&_[class*='border-emerald']]:!border-line-light [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transform-none">
              {visibleTrainingEntries.map((entry) => (
                <ResourceCard
                  key={entry.id}
                  to={`/resources/doc/training/${entry.slug}`}
                  title={entry.title}
                  subtitle={entry.description}
                  visited={visited.has(`/resources/doc/training/${entry.slug}`)}
                  onClick={() => markVisited(`/resources/doc/training/${entry.slug}`)}
                />
              ))}
            </div>
          ) : (
            <div className="relative border border-line-dark bg-surface-1 p-5 text-left">
              <p className="text-sm text-bone-2">No training materials available.</p>
            </div>
          )}
        </motion.section>

        {/* ─── Safety Resources ─────────────────────────────────────── */}
        <motion.section
          variants={prefersReducedMotion ? undefined : sectionVariants}
          initial={motionInitial}
          animate="visible"
          custom={4}
        >
          <div className="mb-3 sm:mb-4">
            <p className="type-instrument mb-2 text-bone-2">Safety Resources</p>
            <h2 className="text-lg font-semibold text-bone">Quick Reference &amp; Guidelines</h2>
          </div>
          {SAFETY_ENTRIES.length > 0 ? (
            <div className="space-y-3 [&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_*]:!backdrop-blur-none [&_a]:!border-line-light [&_a]:!bg-paper [&_a]:!text-ink [&_a]:min-h-11 [&_a]:hover:!border-ember [&_a]:focus-visible:!outline-ember [&_p]:!text-ink-2 [&_h3]:!text-ink [&_span]:!text-ink-2 [&_svg]:!text-ink-2 [&_[class*='bg-emerald']]:!bg-transparent [&_[class*='bg-green']]:!bg-transparent [&_[class*='text-emerald']]:!text-ink-2 [&_[class*='border-emerald']]:!border-line-light [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transform-none">
              {SAFETY_ENTRIES.map((entry) => (
                <ResourceCard
                  key={entry.id}
                  to={`/resources/doc/safety/${entry.slug}`}
                  title={entry.title}
                  subtitle={entry.description}
                  visited={visited.has(`/resources/doc/safety/${entry.slug}`)}
                  onClick={() => markVisited(`/resources/doc/safety/${entry.slug}`)}
                />
              ))}
            </div>
          ) : (
            <div className="relative border border-line-dark bg-surface-1 p-5 text-left">
              <p className="text-sm text-bone-2">No safety resources available.</p>
            </div>
          )}
        </motion.section>
      </div>

      <PowerSafeTrainingOverlay
        isOpen={powerSafeOverlayOpen}
        onClose={() => setPowerSafeOverlayOpen(false)}
        onPinStickyNote={() => {
          setPowerSafeStickyVisible(true);
          setPowerSafeOverlayOpen(false);
        }}
      />

      <PowerSafeStickyNote
        isVisible={powerSafeStickyVisible}
        onClose={() => setPowerSafeStickyVisible(false)}
      />
    </DashboardLayout>
  );
}

import { useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import DashboardLayout from "../layouts/DashboardLayout";
import { ChevronLeft, AlertCircle } from "lucide-react";
import { getTrainingMarkdown, getTrainingEntry, type TrainingEntry } from "../content/trainingIndex";
import { getSafetyMarkdown, getSafetyEntry, type SafetyEntry } from "../content/safetyIndex";
import { useCertificationTypes } from "../hooks/useCertifications";
import { StudyGuideProse } from "../components/content/StudyGuideProse";
import { getDeviceCapabilities } from "../lib/mobilePerf";

function TitleAccent({ text }: { text: string }) {
  const boundary = text.lastIndexOf(" ");
  return <>{text.slice(0, boundary + 1)}<span className="type-editorial-alt">{text.slice(boundary + 1)}</span></>;
}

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

type DocSection = "training" | "safety";

interface DocConfig {
  getMarkdown: (slug: string) => string | null;
  getEntry: (slug: string) => TrainingEntry | SafetyEntry | null;
  sectionTitle: string;
}

const DOC_CONFIGS: Record<DocSection, DocConfig> = {
  training: {
    getMarkdown: getTrainingMarkdown,
    getEntry: getTrainingEntry,
    sectionTitle: "Training Materials",
  },
  safety: {
    getMarkdown: getSafetyMarkdown,
    getEntry: getSafetyEntry,
    sectionTitle: "Safety Resources",
  },
};

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

export default function ResourceDocView() {
  const { section, slug } = useParams<{ section: DocSection; slug: string }>();
  const { data: certificationTypes } = useCertificationTypes();
  const allowedCertSlugs = useMemo(
    () => new Set((certificationTypes ?? []).map((c) => c.slug)),
    [certificationTypes]
  );
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const prefersReducedMotion = caps.prefersReducedMotion;

  const motionProps = prefersReducedMotion
    ? {}
    : { initial: { opacity: 0 } as const, animate: { opacity: 1 } as const, transition: { duration: 0.15, ease: "easeOut" as const } };

  // ─── Invalid section/slug ─────────────────────────────────────────
  if (!section || !slug || !(section in DOC_CONFIGS)) {
    return (
      <DashboardLayout title="Document Not Found" pageHeading>
        <div className="mx-auto max-w-[1320px] space-y-6 px-5 sm:px-8">
          <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <FrameTicks />
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">Document <span className="type-editorial-alt">not found</span></h1>
          </header>
          <Link
            to="/resources"
            className={`inline-flex min-h-11 items-center gap-1.5 text-sm text-bone-2 transition-colors hover:text-bone ${FOCUS_RING}`}
          >
            <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
            Resources
          </Link>
          <div className="rounded-none border border-danger/40 bg-surface-1 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-danger" strokeWidth={1.5} aria-hidden />
              <p className="text-sm text-bone-2">Document not found.</p>
            </div>
            <Link
              to="/resources"
              className={`mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-none border border-line-dark bg-surface-2 hover:border-ember px-5 py-2.5 text-sm font-medium text-bone   transition-all duration-150 ${FOCUS_RING}`}
            >
              <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
              Back to Resources
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const config = DOC_CONFIGS[section];
  const entry = config.getEntry(slug);
  const markdown = config.getMarkdown(slug);

  // ─── Entry or markdown not found ──────────────────────────────────
  if (!entry || !markdown) {
    return (
      <DashboardLayout title="Document Not Found" pageHeading>
        <div className="mx-auto max-w-[1320px] space-y-6 px-5 sm:px-8">
          <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <FrameTicks />
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">Document <span className="type-editorial-alt">not found</span></h1>
          </header>
          <Link
            to="/resources"
            className={`inline-flex min-h-11 items-center gap-1.5 text-sm text-bone-2 transition-colors hover:text-bone ${FOCUS_RING}`}
          >
            <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
            Resources
          </Link>
          <div className="rounded-none border border-danger/40 bg-surface-1 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-danger" strokeWidth={1.5} aria-hidden />
              <p className="text-sm text-bone-2">The requested document could not be found.</p>
            </div>
            <Link
              to="/resources"
              className={`mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-none border border-line-dark bg-surface-2 hover:border-ember px-5 py-2.5 text-sm font-medium text-bone   transition-all duration-150 ${FOCUS_RING}`}
            >
              <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
              Back to Resources
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ─── Access restricted (training docs gated by cert) ──────────────
  const trainingEntry = section === "training" ? (entry as TrainingEntry) : null;
  const needsCertAccess = trainingEntry?.certificationSlug != null;
  const hasAccess = !needsCertAccess || allowedCertSlugs.has(trainingEntry!.certificationSlug!);
  if (needsCertAccess && !hasAccess) {
    return (
      <DashboardLayout title="Access restricted" pageHeading>
        <div className="mx-auto max-w-[1320px] space-y-6 px-5 sm:px-8">
          <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <FrameTicks />
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">Access <span className="type-editorial-alt">restricted</span></h1>
          </header>
          <Link
            to="/resources"
            className={`inline-flex min-h-11 items-center gap-1.5 text-sm text-bone-2 transition-colors hover:text-bone ${FOCUS_RING}`}
          >
            <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
            Resources
          </Link>
          <div className="rounded-none border border-line-dark bg-surface-1 px-4 py-3">
            <div className="flex items-center gap-2.5 mb-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-bone-2" strokeWidth={1.5} aria-hidden />
              <p className="text-sm font-medium text-bone-2">Access restricted</p>
            </div>
            <p className="text-sm text-bone-2 mb-3">
              Contact an administrator to request access to this certification.
            </p>
            <Link
              to="/resources"
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-none border border-line-dark bg-surface-2 hover:border-ember px-5 py-2.5 text-sm font-medium text-bone   transition-all duration-150 ${FOCUS_RING}`}
            >
              <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
              Back to Resources
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ─── Document view ────────────────────────────────────────────────
  return (
    <DashboardLayout title={entry.title} pageHeading>
      <motion.div className="mx-auto max-w-[1320px] space-y-6 sm:space-y-8 px-5 sm:px-8" {...motionProps}>
        {/* Back nav */}
        <Link
          to="/resources"
          className={`inline-flex min-h-11 items-center gap-1.5 text-sm text-bone-2 transition-colors hover:text-bone ${FOCUS_RING}`}
        >
          <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
          Resources
        </Link>

        {/* Page header */}
        <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8"><FrameTicks />
          <p className="type-instrument mb-2 text-bone-2">
            {config.sectionTitle}
          </p>
          <h1 className="type-novel mt-3 text-[clamp(2rem,5vw,4rem)] text-bone"><TitleAccent text={entry.title} /></h1>
        </header>

        {/* Content card */}
        <div className="relative min-w-0 border border-line-light bg-paper px-5 py-8 text-ink sm:px-8 sm:py-10 [&_*]:!shadow-none [&_*]:!bg-none [&_h1]:!text-ink [&_h2]:!text-ink [&_h3]:!text-ink [&_p]:!text-ink-2 [&_li]:!text-ink-2 [&_strong]:!text-ink [&_a]:!text-ink [&_th]:!text-ink [&_td]:!text-ink-2 [&_blockquote]:!text-ink-2 [&_code]:!text-ink [&_pre]:!bg-paper-2 [&_*]:!border-line-light [&_*]:!rounded-none [&_*]:break-words [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto">
          <FrameTicks />
          <StudyGuideProse
            markdown={markdown}
            prefersReducedMotion={prefersReducedMotion}
          />
        </div>
      </motion.div>
    </DashboardLayout>
  );
}

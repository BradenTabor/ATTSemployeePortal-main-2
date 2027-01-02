/**
 * Emergency Action Plan — Life-safety system for emergencies.
 * Public route (no login required). Triage flow, panic path, site location.
 */

import { useState, useCallback, useRef } from 'react';
import { motion, useScroll, useTransform, AnimatePresence, useReducedMotion } from 'framer-motion';
import DashboardLayout from '../../layouts/DashboardLayout';
import config from '../../config/emergency/sampleSiteConfig';
import { mergeProtocols } from '../../lib/emergency';
import PanicPath from '../../components/emergency/PanicPath';
import { useCurrentLocation } from '../../hooks/emergency/useCurrentLocation';
import EmergencyTriage from '../../components/emergency/EmergencyTriage';
import ActionSteps from '../../components/emergency/ActionSteps';
import EmergencyRoles from '../../components/emergency/EmergencyRoles';
import EquipmentList from '../../components/emergency/EquipmentList';
import type { EmergencyType } from '../../config/emergency/types';

import '../../styles/eap-print.css';

type Phase = 'panic' | 'triage' | 'actions' | 'supervisor';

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

const sectionVariants = {
  hidden: { opacity: 1, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.45, ease: [0.25, 0.1, 0.25, 1] as const },
  }),
};

export default function EmergencyActionPlan() {
  const [phase, setPhase] = useState<Phase>('panic');
  const [selectedTypes, setSelectedTypes] = useState<Set<EmergencyType>>(new Set());
  const { liveLocation, status: locationStatus, refetch: refetchLocation } = useCurrentLocation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const { scrollYProgress } = useScroll({ target: scrollRef, offset: ['start start', 'end end'] });
  const accentHue = useTransform(scrollYProgress, [0, 0.5, 1], [0, 50, 100]);
  const accentOpacity = useTransform(scrollYProgress, [0, 0.1, 0.9, 1], [0.5, 0.75, 0.9, 1]);

  const accentWidth = useTransform(
    [accentHue, accentOpacity],
    ([progress]: number[]) => progress + '%'
  );
  const reveal = reduce
    ? { hidden: { opacity: 1 }, visible: { opacity: 1, transition: { duration: 0.1 } } }
    : sectionVariants;

  const handleShowTriage = useCallback(() => setPhase('triage'), []);
  const handleShowSupervisor = useCallback(() => setPhase('supervisor'), []);

  const handleToggleType = useCallback((type: EmergencyType) => {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
    setPhase((p) => (p === 'triage' ? 'actions' : p));
  }, []);

  const selectedProtocols = config.protocols.filter((p) => selectedTypes.has(p.type));
  const mergedProtocol = mergeProtocols(selectedProtocols);

  return (
    <DashboardLayout title="Emergency Action Plan" pageHeading>
      <div ref={scrollRef} className="relative mx-auto w-full min-w-0 max-w-[1320px] py-4 text-bone" data-eap-version={config.metadata.version}>
        {/* Technical reading-progress rail; static with reduced motion. */}
        <motion.div
          className="pointer-events-none absolute left-5 top-0 h-px bg-blueprint print:hidden sm:left-8"
          style={{ width: reduce ? 'calc(100% - 40px)' : accentWidth, maxWidth: 'calc(100% - 40px)', opacity: reduce ? 1 : accentOpacity }}
          aria-hidden
        />

        {/* Skip-link: 911 is first Tab stop */}
        <a
          href="tel:911"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-ember focus:text-void focus:p-4 focus:rounded-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Skip to Call 911 emergency services immediately"
        >
          Skip to Call 911
        </a>

        <header className="relative mb-6 border border-line-dark bg-surface-1 p-5 sm:p-6">
          <FrameTicks />
          <p className="type-instrument mb-3 text-bone-2">Emergency response</p>
          <h1 className="type-novel text-[clamp(2rem,4.5vw,3.5rem)]">Emergency Action <span className="type-editorial-alt">Plan</span></h1>
        </header>

        {/* ── PANIC PATH ── */}
        <motion.div
          className="relative mb-6 min-w-0 border border-line-dark bg-surface-1 p-4 sm:p-6"
          variants={reveal}
          initial={false}
          animate="visible"
          custom={0}
        >
          <FrameTicks />
          <PanicPath
            site={config.site}
            siteDataVerified={config.siteDataVerified}
            liveLocation={liveLocation}
            locationStatus={locationStatus}
            onShowTriage={handleShowTriage}
            onShowSupervisor={config.siteDataVerified ? handleShowSupervisor : undefined}
            onRetryLocation={refetchLocation}
          />
        </motion.div>

        {/* ── TRIAGE FLOW ── */}
        <AnimatePresence mode="wait">
          {(phase === 'triage' || phase === 'actions') && (
            <motion.div
              key="triage"
              className="relative mb-6 min-w-0 border border-line-dark bg-surface-1 p-4 sm:p-6"
              initial={reduce ? false : { opacity: 1, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: reduce ? 0.1 : 0.35, ease: [0.25, 0.1, 0.25, 1] as const }}
            >
              <FrameTicks />
              <EmergencyTriage
                protocols={config.protocols}
                selectedTypes={selectedTypes}
                onToggle={handleToggleType}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── ACTION STEPS ── */}
        <AnimatePresence mode="wait">
          {phase === 'actions' && selectedProtocols.length > 0 && (
            <motion.div
              key="action-steps"
              className="relative mb-6 min-w-0 rounded-none border border-line-light bg-paper p-5 text-ink sm:p-6"
              initial={reduce ? false : { opacity: 1, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: reduce ? 0.1 : 0.4, ease: [0.25, 0.1, 0.25, 1] as const }}
            >
              <FrameTicks />
              <ActionSteps protocol={mergedProtocol} config={config} />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {phase === 'actions' && selectedProtocols.length === 0 && (
            <motion.div
              className="relative mb-6 border border-line-dark bg-surface-1 px-5 py-4"
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <p className="text-bone-2 text-sm">
                Tap an emergency type above to see response steps.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── SUPERVISOR PATH ── */}
        <AnimatePresence>
          {phase === 'supervisor' && (
            <motion.div
              className="relative mb-6 space-y-6 border border-line-dark bg-surface-1 p-5 sm:p-6"
              initial={reduce ? false : { opacity: 1, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0.1 : 0.35 }}
            >
              <div className="relative border border-dashed border-line-dark bg-surface-1 px-5 py-4">
                <p className="text-bone-2 text-sm">Coordination tools coming soon.</p>
              </div>
              <FrameTicks />
              <EmergencyRoles config={config} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── ROLES AND EQUIPMENT ── */}
        {config.siteDataVerified ? (
          <div className="space-y-6 mt-6">
            <div className="border-t border-line-dark" />
            <motion.div className="relative min-w-0 border border-line-dark bg-surface-1 p-5 sm:p-6" variants={reveal} initial={false} whileInView="visible" viewport={{ once: true, margin: '-40px' }} custom={0}>
              <FrameTicks />
              <EmergencyRoles config={config} />
            </motion.div>
            <motion.div className="relative min-w-0 border border-line-dark bg-surface-1 p-5 sm:p-6" variants={reveal} initial={false} whileInView="visible" viewport={{ once: true, margin: '-40px' }} custom={1}>
              <FrameTicks />
              <EquipmentList equipment={config.equipment} />
            </motion.div>
          </div>
        ) : (
          <p className="border border-line-dark bg-surface-1 p-5 text-sm leading-relaxed text-bone-2" role="note">
            Site contacts, muster point and AED locations are not set up in the portal yet. Ask your foreman where they are before work starts.
          </p>
        )}
      </div>
    </DashboardLayout>
  );
}

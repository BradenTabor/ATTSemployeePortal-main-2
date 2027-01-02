import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { EquipmentInspectionControlCenter } from "../../components/mechanic/EquipmentInspectionControlCenter";
import { Wrench, Shield, Flame } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getDeviceCapabilities } from "../../lib/mobilePerf";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export default function MechanicEquipmentCenter() {
  const { role } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const unauthorized = role && role !== "mechanic" && role !== "admin";

  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  if (unauthorized) {
    return (
      <DashboardLayout title="Equipment Inspection Center" pageHeading>
        <div className="mx-auto w-full max-w-[1320px] px-5 py-8 sm:px-8">
          <div className="relative border border-line-dark bg-surface-1 px-5 py-12 text-center">
            <FrameTicks />
            <Shield aria-hidden="true" className="mx-auto mb-4 h-12 w-12 text-danger" />
            <h1 className="type-novel mb-3 text-[clamp(2rem,5vw,3rem)] text-bone">Access <span className="type-editorial italic">Denied</span></h1>
            <p className="text-sm text-bone-2">You do not have permission to view this page.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Equipment Inspection Center" pageHeading>
      <div className="min-h-screen w-full bg-void text-bone">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-8 pt-4 sm:px-8 sm:pt-6">
          <motion.header
            initial={enableAnimations && !prefersReducedMotion ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className="relative mb-5 border border-line-dark bg-surface-1 px-5 py-6 sm:mb-6 sm:px-7 sm:py-8"
          >
            <FrameTicks />
            <div className="mb-5 flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
              <span className="inline-flex items-center gap-2">
                <Flame aria-hidden="true" className="h-3.5 w-3.5 text-ember" />
                Fleet Ops
              </span>
              <span className="inline-flex items-center gap-2 border-l border-line-dark pl-3">
                <Wrench aria-hidden="true" className="h-3.5 w-3.5" />
                {role === "admin" ? "ADMIN" : "MECH"}
              </span>
            </div>
            <h1 className="type-novel break-words text-[clamp(2rem,5vw,4rem)] text-bone">
              Equipment <span className="type-editorial italic">Center</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2">
              Review inspections and log fixes
            </p>
          </motion.header>

          <motion.div
            className="min-w-0 space-y-4"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            <EquipmentInspectionControlCenter />
          </motion.div>
        </div>
      </div>
    </DashboardLayout>
  );
}

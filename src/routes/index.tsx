import {
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { Suspense, useMemo } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import ReturnButton from "@/components/ReturnButton";
import SessionOverlay from "@/components/SessionOverlay";
import LoadingScreen from "@/components/LoadingScreen";
import DashboardLayout from "@/layouts/DashboardLayout";
import { AppErrorBoundary } from "@/components/layout/ErrorBoundary";
import { useAuth } from "@/contexts/AuthContext";
import { PageWrapper } from "@/motion";
import { UserPresenceTracker } from "@/hooks/useUserPresence";
import {
  EmergencyActionPlan,
  Home,
  ResetPassword,
  Dashboard,
  AssignedJobs,
  Forms,
  Announcements,
  Resources,
  CertificationTest,
  PracticalEvaluation,
  ResourceDocView,
  Contact,
  TeamContacts,
  Profile,
  Settings,
  AdminDashboard,
  AdminRTO,
  AdminUsersHub,
  AdminJSA,
  AdminJobProgress,
  AdminRewards,
  ManualAwardsHub,
  AdminPartsFixesOverview,
  AdminTelemetry,
  AdminOperationsHub,
  CertificationsHub,
  AdminEmailRecipients,
  AdminSafetySettings,
  AdminMassSms,
  SafetyComplianceHub,
  RequestsOversightHub,
  MechanicDashboard,
  MechanicDVIRCenter,
  MechanicEquipmentCenter,
  MechanicEquipmentLogs,
  MechanicPartsRepairsLog,
  ForemanDashboard,
  ForemanDailyReports,
  GeneralForemanDashboard,
  CrewOversight,
  GeneralForemanSafetyCompliance,
  GeneralForemanEquipmentLogs,
  EmployeeAttendance,
  SafetyOfficerDashboard,
  OSHA300ASummary,
  InspectionReadiness,
  FieldAuditPage,
  FieldAuditHistoryPage,
  RequestTimeOff,
  DVIRForm,
  DailyEquipmentInspectionForm,
  NearMissReportForm,
  DailyJSAForm,
  TreeFellingJSAForm,
  FormHistory,
  DVIRHistory,
  JSAHistory,
  NotFound,
  CertificateVerification,
  SafetyBriefingPage,
  SafetyRewardsPage,
  RewardsStorePage,
  MyPointsPage,
  AdminSafetyRewardsPage,
  AdminRedemptionFulfillment,
  AdminRewardCatalog,
  SafetyBriefingGuard,
} from "@/routes/lazyImports";

/** Static placeholders only: navigation stays interactive while a route chunk loads. */
function RouteFallback({ pathname }: { pathname: string }) {
  const sections: Record<string, string> = {
    admin: "Administration",
    dashboard: "Dashboard",
    forms: "Forms",
    "forms-history": "Form history",
    announcements: "Announcements",
    profile: "Profile",
    settings: "Settings",
    resources: "Resources",
    "safety-briefing": "Safety briefing",
  };
  const segments = pathname.split("/").filter(Boolean);
  const isForm = pathname.startsWith("/dashboard/forms/") || pathname.startsWith("/forms/");
  const isFields = isForm || segments[0] === "profile" || segments[0] === "settings";
  const isDashboard = pathname === "/admin" || pathname.endsWith("dashboard");
  const isGrid = pathname === "/forms" || pathname === "/resources";
  // Use fixed section names rather than URL parameters (which can contain IDs).
  const title = isForm ? "Safety & employee forms" : sections[segments[0]] || "Employee portal";

  return (
    <DashboardLayout title={title} pageHeading>
      <section className="w-full min-w-0 space-y-6 py-6 sm:py-10" aria-label={`${title} loading`} aria-busy="true">
        <div className="border-b border-line-dark pb-6">
          <p className="mb-3 font-mono text-sm uppercase tracking-[0.12em] text-bone-2">ATTS / {title}</p>
          <h1 className="font-display text-[clamp(2rem,5vw,4rem)] leading-none tracking-tight text-bone">{title}</h1>
          <p className="mt-4 text-sm text-bone-2" role="status" aria-live="polite">Loading {title.toLowerCase()}… Navigation is available.</p>
        </div>

        <div aria-hidden="true" className="space-y-6">
          {isDashboard && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="space-y-5 rounded-none border border-line-dark bg-surface-1 p-5">
                  <div className="h-3 w-2/3 bg-surface-3" />
                  <div className="h-10 w-1/2 bg-surface-3" />
                  <div className="h-3 w-3/4 bg-surface-2" />
                </div>
              ))}
            </div>
          )}
          {isFields ? (
            <div className="grid gap-6 rounded-none border border-line-dark bg-surface-1 p-5 sm:grid-cols-2 sm:p-8">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <div key={item} className="space-y-3">
                  <div className="h-3 w-1/3 bg-surface-3" />
                  <div className="h-12 rounded-none border border-line-dark bg-void" />
                </div>
              ))}
            </div>
          ) : isGrid ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <div key={item} className="space-y-5 rounded-none border border-line-dark bg-surface-1 p-6">
                  <div className="h-10 w-10 border border-line-dark bg-surface-2" />
                  <div className="h-5 w-2/3 bg-surface-3" />
                  <div className="h-3 w-full bg-surface-2" />
                  <div className="h-3 w-3/4 bg-surface-2" />
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-line-dark rounded-none border border-line-dark bg-surface-1">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="space-y-4 p-5 sm:p-6">
                  <div className="h-4 w-1/2 bg-surface-3 sm:w-1/3" />
                  <div className="h-3 w-full bg-surface-2" />
                  <div className="h-3 w-2/3 bg-surface-2" />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </DashboardLayout>
  );
}

/** Redirects to Safety & Compliance hub with section (and optional auditTab), merging existing query params. */
function SafetyComplianceRedirect({
  section,
  auditTab,
}: {
  section: "analytics" | "risk-calibration" | "compliance-audit";
  auditTab?: string;
}) {
  const location = useLocation();
  const merged = useMemo(() => {
    const next = new URLSearchParams(location.search);
    next.set("section", section);
    if (auditTab) next.set("auditTab", auditTab);
    else next.delete("auditTab");
    return next.toString();
  }, [location.search, section, auditTab]);
  return <Navigate to={{ pathname: "/admin/safety-compliance", search: merged }} replace />;
}

export function AnimatedRoutes() {
  const location = useLocation();
  const { loading, session } = useAuth();
  const isPublicRoute = location.pathname === "/" || location.pathname === "/reset-password" ||
    location.pathname.startsWith("/verify/") || location.pathname === "/emergency-action-plan";

  return (
    <>
      {/* User Presence Tracker - tracks activity for authenticated users */}
      {session && <UserPresenceTracker />}
      
      {/* Session Restoring Overlay */}
      <SessionOverlay isLoading={loading} />

      {/* Sticky return dock — lives outside <Routes> so it persists across page transitions */}
      <ReturnButton />

      {/* Main App Content — error boundary catches lazy-load and render failures so app shell stays usable */}
      <AnimatePresence mode="popLayout">
        <AppErrorBoundary>
          <Suspense fallback={session && !loading && !isPublicRoute ? <RouteFallback pathname={location.pathname} /> : <LoadingScreen />}>
            <Routes location={location} key={location.pathname}>
            {/* Public Home Page */}
            <Route
              path="/"
              element={
                <PageWrapper>
                  <Home />
                </PageWrapper>
              }
            />

            {/* Password Reset Page (Public) */}
            <Route
              path="/reset-password"
              element={
                <PageWrapper>
                  <ResetPassword />
                </PageWrapper>
              }
            />

            {/* Certificate verification (public, minimal layout) */}
            <Route
              path="/verify/:code"
              element={
                <Suspense fallback={<LoadingScreen />}>
                  <CertificateVerification />
                </Suspense>
              }
            />

            {/* Daily Safety Briefing (field roles must complete before dashboard) */}
            <Route
              path="/safety-briefing"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <SafetyBriefingPage />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Safety Rewards (visible to all authenticated users) */}
            <Route
              path="/safety-rewards"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <SafetyRewardsPage />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Rewards Store — spend points on catalog items */}
            <Route
              path="/rewards-store"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <RewardsStorePage />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* My Points — employee wallet + activity (read-only) */}
            <Route
              path="/my-points"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <MyPointsPage />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Main Dashboard */}
            <Route
              path="/dashboard"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <SafetyBriefingGuard>
                      <Dashboard />
                    </SafetyBriefingGuard>
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Assigned Jobs Page */}
            <Route
              path="/assigned-jobs"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <AssignedJobs />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Forms Hub */}
            <Route
              path="/forms"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <Forms />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Individual Form Routes */}
            <Route
              path="/dashboard/forms/request-time-off"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <RequestTimeOff />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/dashboard/forms/dvir"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <DVIRForm />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/dashboard/forms/equipment-inspection"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <DailyEquipmentInspectionForm />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/dashboard/forms/near-miss"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <NearMissReportForm />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/forms/jsa"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <DailyJSAForm />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/forms/jsa/tree-felling"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <TreeFellingJSAForm />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/forms/jsa/tree-felling/:id"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <TreeFellingJSAForm />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/forms/jsa/:id"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <DailyJSAForm />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Forms History Hub */}
            <Route
              path="/forms-history"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <FormHistory />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* DVIR History (per-user) */}
            <Route
              path="/forms-history/dvir"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <DVIRHistory />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* JSA History (per-user) */}
            <Route
              path="/forms-history/jsa"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <JSAHistory />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Other Protected Pages */}
            <Route
              path="/announcements"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <Announcements />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/resources"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <Resources />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/resources/certification/:certSlug/test"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <CertificationTest />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/resources/certification/:certSlug/test/:attemptId"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <CertificationTest />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/resources/certification/:certSlug/practical/:userId"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "general_foreman"]}>
                    <PracticalEvaluation />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/resources/doc/:section/:slug"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <ResourceDocView />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/contact"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <Contact />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/team-contacts"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <TeamContacts />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Employee Profile */}
            <Route
              path="/profile"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* User Settings */}
            <Route
              path="/settings"
              element={
                <PageWrapper>
                  <ProtectedRoute>
                    <Settings />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Mechanic Dashboard */}
            <Route
              path="/mechanic-dashboard"
              element={
                <PageWrapper>
                  <ProtectedRoute requireMechanicAccess={true}>
                    <SafetyBriefingGuard>
                      <MechanicDashboard />
                    </SafetyBriefingGuard>
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* E2E compatibility: tests use /mechanic/dashboard */}
            <Route
              path="/mechanic/dashboard"
              element={<Navigate to="/mechanic-dashboard" replace />}
            />

            {/* Mechanic DVIR Center (combined DVIR queue + updates) */}
            <Route
              path="/mechanic-dvir-center"
              element={
                <PageWrapper>
                  <ProtectedRoute requireMechanicAccess={true}>
                    <MechanicDVIRCenter />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/mechanic-equipment-center"
              element={
                <PageWrapper>
                  <ProtectedRoute requireMechanicAccess={true}>
                    <MechanicEquipmentCenter />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Mechanic Fleet & Equipment Center (Combined) */}
            <Route
              path="/mechanic/equipment-logs"
              element={
                <PageWrapper>
                  <ProtectedRoute requireMechanicAccess={true}>
                    <MechanicEquipmentLogs />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Mechanic Parts & Repairs Log */}
            <Route
              path="/mechanic/parts-repairs"
              element={
                <PageWrapper>
                  <ProtectedRoute requireMechanicAccess={true}>
                    <MechanicPartsRepairsLog />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* General Foreman Dashboard - GF and admin only */}
            <Route
              path="/general-foreman-dashboard"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "general_foreman"]}>
                    <SafetyBriefingGuard>
                      <GeneralForemanDashboard />
                    </SafetyBriefingGuard>
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Crew Oversight - General Foreman Job Tracker - GF and admin only */}
            <Route
              path="/crew-oversight"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "general_foreman"]}>
                    <CrewOversight />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* General Foreman crew-oversight redirect to canonical route */}
            <Route
              path="/general-foreman/crew-oversight"
              element={<Navigate to="/crew-oversight" replace />}
            />

            {/* General Foreman Safety Compliance - GF and admin only */}
            <Route
              path="/general-foreman/safety-compliance"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "general_foreman"]}>
                    <GeneralForemanSafetyCompliance />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* General Foreman Equipment Logs - GF and admin only */}
            <Route
              path="/general-foreman/equipment-logs"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "general_foreman"]}>
                    <GeneralForemanEquipmentLogs />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* General Foreman Employee Attendance - GF and admin only */}
            <Route
              path="/general-foreman/attendance"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "general_foreman"]}>
                    <EmployeeAttendance />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Safety Officer Dashboard */}
            <Route
              path="/safety-officer-dashboard"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer"]}>
                    <SafetyOfficerDashboard />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Emergency Action Plan — PUBLIC for guest/emergency access. Chunk is preloaded on idle (App.tsx). */}
            <Route
              path="/emergency-action-plan"
              element={
                <PageWrapper>
                  <EmergencyActionPlan />
                </PageWrapper>
              }
            />

            {/* OSHA Inspection Readiness — admin and safety_officer */}
            <Route
              path="/inspection-readiness"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer"]}>
                    <InspectionReadiness />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* OSHA 300A Annual Summary — admin and safety_officer */}
            <Route
              path="/safety-officer/osha-300a"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer"]}>
                    <OSHA300ASummary />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Field Safety Audit — admin, safety_officer, general_foreman */}
            <Route
              path="/safety-officer/field-audit"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer", "general_foreman"]}>
                    <FieldAuditPage />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Field Safety Audit — history + per-subject timeline (Chunk 6) */}
            <Route
              path="/safety-officer/field-audit/history"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer", "general_foreman"]}>
                    <FieldAuditHistoryPage />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Foreman Dashboard */}
            <Route
              path="/foreman-dashboard"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "foreman", "general_foreman"]}>
                    <SafetyBriefingGuard>
                      <ForemanDashboard />
                    </SafetyBriefingGuard>
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Foreman Daily Reports */}
            <Route
              path="/foreman/daily-reports"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "foreman", "general_foreman"]}>
                    <ForemanDailyReports />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminDashboard />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* E2E compatibility: tests use /admin/dashboard */}
            <Route
              path="/admin/dashboard"
              element={<Navigate to="/admin" replace />}
            />

            <Route
              path="/admin/rto"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminRTO />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/users"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminUsersHub />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/email-recipients"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminEmailRecipients />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/safety-settings"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminSafetySettings />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/mass-sms"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminMassSms />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/telemetry"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer"]}>
                    <AdminTelemetry />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/jsa"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer"]}>
                    <AdminJSA />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/worker-qualifications"
              element={<Navigate to="/admin/certifications?tab=worker-qualifications" replace />}
            />

            {/* Legacy route - redirect to Operations Hub */}
            <Route
              path="/admin/jobs"
              element={<Navigate to="/admin/operations?tab=jobs" replace />}
            />

            <Route
              path="/admin/job-progress"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminJobProgress />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />


            <Route
              path="/admin/rewards"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminRewards />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/redemption-fulfillment"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminRedemptionFulfillment />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/reward-catalog"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminRewardCatalog />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/manual-awards"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <ManualAwardsHub />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Safety & Compliance Hub — single entry for analytics, risk calibration, compliance audit */}
            <Route
              path="/admin/safety-compliance"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer"]}>
                    <SafetyComplianceHub />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Requests & Oversight Hub — RTO, JSA, Parts & Fixes (Phase 1: standalone routes below still active) */}
            <Route
              path="/admin/requests-oversight"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer"]}>
                    <RequestsOversightHub />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Legacy routes — redirect to hub with section, preserving query params */}
            <Route
              path="/admin/safety-analytics"
              element={<SafetyComplianceRedirect section="analytics" />}
            />
            <Route
              path="/admin/risk-calibration"
              element={<SafetyComplianceRedirect section="risk-calibration" />}
            />
            <Route
              path="/admin/compliance-audit"
              element={<SafetyComplianceRedirect section="compliance-audit" />}
            />

            <Route
              path="/admin/parts-fixes"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminPartsFixesOverview />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            <Route
              path="/admin/activity"
              element={<Navigate to="/admin/users?tab=activity" replace />}
            />

            {/* Legacy route - redirect to Operations Hub */}
            <Route
              path="/admin/work-sites"
              element={<Navigate to="/admin/operations?tab=sites" replace />}
            />

            {/* Operations Hub - Combined Sites, Crews, Jobs */}
            <Route
              path="/admin/operations"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminOperationsHub />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Certifications & Qualifications Hub */}
            <Route
              path="/admin/certifications"
              element={
                <PageWrapper>
                  <ProtectedRoute allowedRoles={["admin", "safety_officer"]}>
                    <CertificationsHub />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />

            {/* Safety Rewards Management (admin only) */}
            <Route
              path="/admin/safety-rewards"
              element={
                <PageWrapper>
                  <ProtectedRoute requiredRole="admin">
                    <AdminSafetyRewardsPage />
                  </ProtectedRoute>
                </PageWrapper>
              }
            />
            <Route
              path="/admin/grade-tests"
              element={<Navigate to="/admin/certifications?tab=pending" replace />}
            />

            {/* 404 Catch-all Route - "Go to Dashboard" is role-aware */}
            <Route
              path="*"
              element={
                <PageWrapper className="min-h-screen bg-gradient-to-br from-neutral-900 via-black to-neutral-900 flex items-center justify-center">
                  <NotFound />
                </PageWrapper>
              }
            />
          </Routes>
          </Suspense>
        </AppErrorBoundary>
      </AnimatePresence>
    </>
  );
}

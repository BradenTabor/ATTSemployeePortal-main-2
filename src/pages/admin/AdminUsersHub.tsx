/**
 * Users & Activity Hub — single entry for User Management and User Activity.
 * Combines account management and live activity feed in one place.
 */

import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Users, Activity } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import AdminSegmentedControl, { type SegmentTab } from "../../components/admin/AdminSegmentedControl";
import AdminUsers from "./AdminUsers";
import AdminUserActivity from "./AdminUserActivity";

const TAB_MANAGEMENT = "management";
const TAB_ACTIVITY = "activity";
type TabId = typeof TAB_MANAGEMENT | typeof TAB_ACTIVITY;

export default function AdminUsersHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { role } = useAuth();

  const tab = (searchParams.get("tab") as TabId) || TAB_MANAGEMENT;
  const validTab: TabId = tab === TAB_ACTIVITY ? TAB_ACTIVITY : TAB_MANAGEMENT;

  const tabs: SegmentTab[] = useMemo(
    () => [
      { id: TAB_MANAGEMENT, label: "User Management", shortLabel: "Users", icon: <Users className="w-4 h-4" /> },
      { id: TAB_ACTIVITY, label: "Activity", shortLabel: "Activity", icon: <Activity className="w-4 h-4" /> },
    ],
    []
  );

  const setTab = (id: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", id);
        return next;
      },
      { replace: true }
    );
  };

  if (role !== "admin") {
    return (
      <div className="min-h-screen bg-void text-bone flex items-center justify-center p-5">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white mb-2">Access Denied</h2>
          <p className="text-gray-400">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-4 px-5 pb-[var(--canopy-dock-clearance)] pt-5 text-bone sm:space-y-6 sm:px-8 sm:pt-8 lg:px-12">
        <header className="relative min-w-0 border border-line-dark bg-surface-1 p-4 sm:p-6">
          <span aria-hidden="true" className="pointer-events-none absolute inset-px border-0 before:absolute before:left-0 before:top-0 before:h-2 before:w-2 before:border-l before:border-t before:border-bone/50 after:absolute after:bottom-0 after:right-0 after:h-2 after:w-2 after:border-b after:border-r after:border-bone/50" />
          <div className="min-w-0">
            <p className="type-instrument mb-3 text-bone-2">Admin / People</p>
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-balance-safe">Users & <span className="type-editorial-alt">Activity</span></h1>
            <p className="mt-3 text-sm text-bone-2">
              Manage accounts and view live engagement
            </p>
          </div>
          <div className="mt-4 min-w-0">
            <AdminSegmentedControl tabs={tabs} activeTab={validTab} onChange={setTab} />
          </div>
        </header>

        {validTab === TAB_MANAGEMENT && <AdminUsers embedded />}
        {validTab === TAB_ACTIVITY && <AdminUserActivity embedded />}
      </div>
    </DashboardLayout>
  );
}

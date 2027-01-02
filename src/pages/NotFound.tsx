import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { getRoleDashboard } from "../lib/navigation";

/**
 * 404 page with a "Go to Dashboard" link that sends the user
 * to their role-specific dashboard when logged in.
 */
export default function NotFound() {
  const { role } = useAuth();
  const dashboardPath = getRoleDashboard(role);

  return (
    <main className="relative flex min-h-[70dvh] items-center justify-center overflow-hidden bg-void px-5 py-16 text-bone">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.55] [background-image:linear-gradient(to_right,rgba(245,240,230,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(245,240,230,0.06)_1px,transparent_1px)] [background-size:64px_64px]" />
      <div className="relative w-full max-w-xl border border-line-dark bg-surface-2 p-8 sm:p-10">
        <span aria-hidden="true" className="absolute left-0 top-0 h-3 w-3 border-l border-t border-bone" />
        <span aria-hidden="true" className="absolute right-0 top-0 h-3 w-3 border-r border-t border-bone" />
        <span aria-hidden="true" className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-bone" />
        <span aria-hidden="true" className="absolute bottom-0 right-0 h-3 w-3 border-b border-r border-bone" />
        <p className="type-instrument text-bone-2">Signal lost · 404</p>
        <h1 className="mt-4 type-novel text-6xl tracking-[-0.04em] text-bone sm:text-7xl">
          4<span className="type-editorial-alt text-ember">0</span>4
        </h1>
        <p className="mt-4 max-w-[44ch] text-sm leading-relaxed text-bone-2">
          That page isn&rsquo;t on the grid. Head back to your dashboard and pick up where you left off.
        </p>
        <Link
          to={dashboardPath}
          className="cta-shape-leaf mt-8 inline-flex min-h-11 items-center justify-center gap-2 border border-ember bg-ember px-6 py-3 text-sm font-semibold text-void transition-colors hover:bg-ember/90 motion-reduce:transition-none"
        >
          Go to Dashboard
        </Link>
      </div>
    </main>
  );
}

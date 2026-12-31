import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNetworkStore } from "../lib/networkStatus";
import { logger } from "../lib/logger";
import { getRoleDashboard } from "../lib/navigation";
import { AuthShell } from "./home/AuthShell";
import { AuthBrandPanel } from "./home/AuthBrandPanel";
import { AuthForm } from "./home/AuthForm";
import { useAuthForm } from "./home/useAuthForm";
import { AUTH_HERO, AUTH_INTERFACE } from "./home/authCopy";

export default function Home() {
  const navigate = useNavigate();
  const { session, role } = useAuth();
  const isDeviceOnline = useNetworkStore((s) => s.isOnline);
  const auth = useAuthForm();
  const hero = AUTH_HERO[auth.mode];
  const [entered, setEntered] = useState(false);

  // Start the signature entrance after both the HTML and session splashes leave.
  useEffect(() => {
    const reveal = () => {
      if (document.querySelector(".boot")) return;
      setEntered(true);
      observer.disconnect();
    };
    const observer = new MutationObserver(reveal);
    observer.observe(document.body, { childList: true, subtree: true });
    reveal();
    return () => observer.disconnect();
  }, []);

  // Redirect to the appropriate dashboard based on user role
  useEffect(() => {
    if (session) {
      const targetDashboard = getRoleDashboard(role);
      logger.info(`Session detected (role: ${role}), redirecting to ${targetDashboard}`);
      navigate(targetDashboard, { replace: true });
    }
  }, [session, role, navigate]);

  return (
    <AuthShell
      brand={<AuthBrandPanel title={hero.title} subtitle={hero.subtitle} entered={entered} />}
      footer={
        <p className="text-center text-xs leading-relaxed text-[var(--ink-2,#6A6966)]">
          {AUTH_INTERFACE.footer}
        </p>
      }
    >
      <AuthForm auth={auth} isDeviceOnline={isDeviceOnline} hasSession={!!session} />
    </AuthShell>
  );
}

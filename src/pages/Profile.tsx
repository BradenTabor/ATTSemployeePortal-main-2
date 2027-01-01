/**
 * Employee Profile Page
 * 
 * CANOPY / ORBITAL profile management page featuring:
 * - Restrained section reveals with reduced-motion support
 * - Profile overview with avatar and basic info
 * - License & Certifications tracking with expiration warnings
 * - Notification preferences management
 * - Account security section
 * 
 */

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion, Variants } from 'framer-motion';
import {
  User,
  Mail,
  Shield,
  Bell,
  Calendar,
  AlertTriangle,
  ChevronRight,
  CreditCard,
  Heart,
  RefreshCw,
  Loader2,
  Settings,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { logger } from '../lib/logger';
import { getDeviceCapabilities } from '../lib/mobilePerf';
import { EnableNotificationsButton } from '../components/notifications/EnableNotificationsButton';
import AvatarUpload from '../components/profile/AvatarUpload';
import { MyCertificationsSection } from '../components/profile/MyCertificationsSection';
import { useMyCertificationRecords } from '../hooks/useCertifications';
import { useMyExternalCertifications } from '../hooks/queries/useExternalCertifications';
import { getCertificationStatus, getExternalCertDisplayStatus } from '../lib/certStatus';
import { useCertNotificationPreferences } from '../hooks/queries/useCertNotificationPreferences';

// ============================================================================
// TYPES
// ============================================================================

interface UserProfile {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  avatar_url: string | null;
  drivers_license_number: string | null;
  drivers_license_class: string | null;
  drivers_license_expiration: string | null;
  created_at: string;
  updated_at: string | null;
}


const focusStyle = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';
const eyebrowStyle = 'font-mono text-[13px] not-italic leading-relaxed tracking-[0.12em] uppercase';
const skeletonBlock = 'border border-bone/20 bg-surface-2';
const disabledStyle = 'disabled:cursor-not-allowed disabled:border disabled:!border-dashed disabled:!border-line-dark disabled:!bg-transparent disabled:!text-bone-2 disabled:!opacity-100';
const savingStyle = '[&:disabled[aria-busy=true]]:!border-solid [&:disabled[aria-busy=true]]:!border-ink [&:disabled[aria-busy=true]]:!bg-ink [&:disabled[aria-busy=true]]:!text-paper';
// Keep embedded photo and notification controls on the same page-level contract.
const embeddedControlStyle = '[&_button:disabled]:cursor-not-allowed [&_button:disabled]:rounded-none [&_button:disabled]:border [&_button:disabled]:!border-dashed [&_button:disabled]:!border-line-dark [&_button:disabled]:!bg-transparent [&_button:disabled]:!text-bone-2 [&_button:disabled]:!opacity-100 [&_button:focus-visible]:ring-0 [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-ember';
const actionStyle = `inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors duration-150 enabled:hover:border-ember enabled:hover:bg-surface-3 motion-reduce:transition-none ${focusStyle} ${disabledStyle}`;
// Keep AvatarUpload's single action set: blueprint outline and ink utility tabs.
const photoControlStyle = [
  'min-w-0 [&>div]:grid [&>div]:grid-cols-[4rem_minmax(0,1fr)] [&>div]:items-center [&>div]:gap-x-3',
  '[&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0 [&>div>div:first-child]:contents',
  '[&>div>div:first-child>div:first-child]:row-span-2 [&>div>div:first-child>div:first-child]:row-start-1',
  '[&>div>div:first-child>div:first-child]:h-16 [&>div>div:first-child>div:first-child]:w-16',
  '[&>div>div:first-child>div:last-child]:col-start-2 [&>div>div:nth-child(2)]:col-start-2',
  '[&>div>div:nth-child(2)]:mt-1 [&>div>div:nth-child(2)]:flex [&>div>div:nth-child(2)]:flex-wrap',
  '[&>div>div:nth-child(2)>button]:gap-1 [&>div>div:nth-child(2)>button]:px-2 [&>div>div:nth-child(2)>button]:text-[13px]',
  '[&>div>div:nth-child(2)>button:first-child]:rounded-tr-[14px] [&>div>div:nth-child(2)>button:first-child]:border-blueprint',
  '[&>div>div:nth-child(2)>button:first-child]:bg-transparent [&>div>div:nth-child(2)>button:first-child]:text-blueprint',
  '[&>div>div:nth-child(2)>button:first-child:hover]:bg-blueprint/10',
  '[&>div>div:nth-child(2)>button:nth-child(2)]:rounded-tr-[14px] [&>div>div:nth-child(2)>button:nth-child(2)]:bg-surface-1',
  '[&>div>div:nth-child(n+3)]:col-span-2 [&>div>div:nth-child(n+3)]:mt-2 [&>div>p]:col-span-2',
  'md:[&>div]:block md:[&>div>div:first-child]:flex md:[&>div>div:first-child]:flex-col',
  'md:[&>div>div:first-child]:items-start md:[&>div>div:first-child]:gap-3',
  'md:[&>div>div:first-child>div:first-child]:h-28 md:[&>div>div:first-child>div:first-child]:w-28',
  'md:[&>div>div:first-child>div:last-child]:order-first md:[&>div>div:nth-child(2)]:mt-4',
  '[&_.type-instrument]:text-[13px] sm:[&_.type-instrument]:text-sm [&_.type-instrument]:leading-relaxed',
  '[&_.type-instrument]:tracking-[0.12em] [&_.type-instrument]:text-bone-2 [&_.type-instrument]:whitespace-normal [&_.type-instrument]:text-left',
  embeddedControlStyle,
].join(' ');
// Keep the entire page legible before the entrance transition starts.
const revealVariants: Variants = {
  hidden: { opacity: 1, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] } },
};
const containerVariants: Variants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1 },
};

function CornerTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-px ${paper ? 'text-ink' : 'text-bone'}`}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function formatDate(dateString: string | null): string {
  if (!dateString) return 'Not set';
  
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateString;
  }
}

function formatRoleName(role: string): string {
  return role
    .toLocaleLowerCase('en-US')
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function formatDisplayName(name: string | null | undefined): string {
  return (name?.trim() || 'Employee')
    .toLocaleLowerCase('en-US')
    .replace(/(^|[\s'’-])(\p{L})/gu, (_match, separator: string, letter: string) => separator + letter.toLocaleUpperCase('en-US'));
}

function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unavailable';
  return date.toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

// ============================================================================
// CERT NOTIFICATION TOGGLE CARD
// ============================================================================

function CertNotificationToggleCard({
  title,
  description,
  enabled,
  onToggle,
  loading,
  disabled = false,
}: {
  title: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
  loading: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="min-w-0 border-t border-line-dark py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-bone">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-bone-2">{description}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-label={title}
          aria-checked={enabled}
          aria-busy={loading}
          disabled={loading || disabled}
          aria-describedby={disabled ? 'profile-offline-notice' : undefined}
          onClick={onToggle}
          className={`group flex min-h-11 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-none border border-transparent bg-transparent py-1 text-bone-2 ${disabledStyle} ${focusStyle} ${loading && !disabled ? savingStyle : ''}`}
        >
          <span aria-hidden="true" className={`relative block h-7 w-14 rounded-none border transition-colors duration-150 motion-reduce:transition-none ${disabled || loading ? 'border-transparent bg-transparent' : enabled ? 'border-ember bg-ember/10 group-hover:border-ember' : 'border-line-dark bg-void group-hover:border-ember'}`}>
            <span className={`absolute top-1 h-[18px] w-[18px] rounded-none border transition-[left,background-color,border-color] duration-150 motion-reduce:transition-none ${enabled ? 'left-8' : 'left-1'} ${disabled || loading ? 'border-current bg-transparent' : enabled ? 'border-ember bg-ink' : 'border-bone-2 bg-bone-2'}`} />
          </span>
          <span className="inline-flex items-center gap-1 text-sm leading-relaxed text-current">
            {loading && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 motion-safe:animate-spin" />}
            {loading ? 'Saving…' : disabled ? 'Offline' : enabled ? 'On' : 'Off'}
          </span>
        </button>
      </div>
    </div>
  );
}

interface ProfileSectionProps {
  id?: string;
  number: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  paper?: boolean;
}

function ProfileSection({ id, number, title, subtitle, icon, children, paper = false }: ProfileSectionProps) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      id={id}
      aria-labelledby={`profile-section-${number}`}
      variants={reduceMotion ? undefined : revealVariants}
      className={`anim-lift relative min-w-0 rounded-none border p-4 motion-reduce:transform-none motion-reduce:transition-none sm:p-6 ${paper ? 'border-line-light bg-paper text-ink' : 'border-line-dark bg-surface-2 text-bone'}`}
    >
      <CornerTicks paper={paper} />
      <div className={`mb-5 border-b pb-5 ${paper ? 'border-line-light' : 'border-line-dark'}`}>
        <p className={`${eyebrowStyle} mb-3 ${paper ? 'text-ink' : 'text-bone-2'}`}>{number} / {title}</p>
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-1 shrink-0">{icon}</span>
          <div className="min-w-0">
            <h2 id={`profile-section-${number}`} className="font-display text-2xl font-semibold leading-tight tracking-[-0.03em]">{title}</h2>
            {subtitle && <p className={`mt-1 text-sm leading-relaxed ${paper ? 'text-ink' : 'text-bone-2'}`}>{subtitle}</p>}
          </div>
        </div>
      </div>
      {children}
    </motion.section>
  );
}

interface QuickActionProps {
  href: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}

function QuickActionButton({ href, icon, title, subtitle }: QuickActionProps) {
  return (
    <a href={href} className={`anim-lift group relative flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-none border border-line-light bg-paper p-4 text-ink duration-150 hover:border-ember hover:bg-ink/5 active:bg-ink/10 motion-reduce:transform-none motion-reduce:transition-none ${focusStyle}`}>
      <CornerTicks paper />
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="shrink-0 text-ink">{icon}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink">{subtitle}</p>
        </div>
      </div>
      <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ink group-hover:text-ember" />
    </a>
  );
}

// ============================================================================
// MAIN PROFILE PAGE COMPONENT
// ============================================================================

const PROFILE_CERTIFICATIONS_SECTION_ID = 'profile-certifications';

export default function Profile() {
  const { user, role, fullName, avatarUrl } = useAuth();
  const location = useLocation();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);

  useEffect(() => {
    const updateConnection = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    updateConnection();
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
    };
  }, []);

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const reduceMotion = useReducedMotion();
  const enableAnimations = reduceMotion === false && !caps.prefersReducedMotion && !caps.isLowEnd;

  const { data: certificationRecords } = useMyCertificationRecords(user?.id);
  const { data: externalCerts } = useMyExternalCertifications();
  const certPrefs = useCertNotificationPreferences();

  // Fetch user profile from database
  const fetchProfile = useCallback(async () => {
    if (!user?.id || !isOnline) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const { data, error: fetchError } = await supabase
        .from('app_users')
        .select('*')
        .eq('user_id', user.id)
        .single();
      
      if (fetchError) throw fetchError;
      setProfile(data);
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      logger.error('[Profile] Failed to fetch profile:', err);
      setError('Failed to load profile data');
    } finally {
      setLoading(false);
    }
  }, [user?.id, isOnline]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Count expiring/expired for hero badge (built-in + external + license)
  const certificationAlerts = useMemo(() => {
    let expiring = 0;
    let expired = 0;
    if (profile) {
      const licenseStatus = getCertificationStatus(
        profile.drivers_license_expiration,
        profile.drivers_license_number
      );
      if (licenseStatus === 'expiring') expiring++;
      if (licenseStatus === 'expired') expired++;
    }
    (certificationRecords ?? []).forEach((rec) => {
      if (rec.status !== 'active' && rec.status !== 'expired') return;
      const expiresAt = rec.expires_at ? new Date(rec.expires_at) : null;
      const days = expiresAt ? Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;
      if (days !== null) {
        if (days < 0) expired++;
        else if (days <= 30) expiring++;
      }
    });
    (externalCerts ?? []).forEach((c) => {
      const displayStatus = getExternalCertDisplayStatus(c.effective_status, c.expiration_date);
      if (displayStatus === 'expiring') expiring++;
      if (displayStatus === 'expired' || displayStatus === 'revoked') expired++;
    });
    return { expiring, expired, total: expiring + expired };
  }, [profile, certificationRecords, externalCerts]);

  // Scroll to certifications when navigating from result overlay or deep link
  useEffect(() => {
    const state = location.state as { scrollToCertifications?: boolean } | null;
    if (!state?.scrollToCertifications) return;
    const scrollToSection = () => {
      const el = document.getElementById(PROFILE_CERTIFICATIONS_SECTION_ID);
      if (el) {
        el.scrollIntoView({ behavior: enableAnimations ? 'smooth' : 'auto', block: 'start' });
        window.history.replaceState(null, '', window.location.pathname);
      }
    };
    scrollToSection();
    const t = setTimeout(scrollToSection, 800);
    return () => clearTimeout(t);
  }, [location.state, enableAnimations]);

  const displayName = formatDisplayName(fullName || profile?.full_name);

  // Keep loaded details painted during a refresh; only the initial fetch needs a skeleton.
  if (loading && !profile && isOnline) {
    return (
      <DashboardLayout title="My Profile" pageHeading>
        <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4 bg-void pb-28 pt-2 font-body text-bone sm:space-y-6 sm:pt-6">
          <h1 className="sr-only">My Profile</h1>
          <div role="status" aria-busy="true" aria-live="polite" className="relative grid min-w-0 rounded-none border border-bone/25 bg-surface-1 md:grid-cols-[minmax(0,1fr)_17rem] md:gap-x-5 md:pr-6 lg:grid-cols-[minmax(0,1fr)_12rem_17rem]">
            <CornerTicks />
            <div className="min-w-0 p-4 sm:p-6">
              <p className={`${eyebrowStyle} mb-2 text-bone-2 sm:mb-3`}>01 / PROFILE</p>
              <h2 className="type-novel text-[clamp(1.875rem,4.5vw,3.25rem)]"><span className="type-editorial-alt">My</span> Profile</h2>
              <p className="mt-2 text-sm text-bone-2">Loading your profile...</p>
              <div aria-hidden="true" className="mt-3 space-y-2 sm:mt-4 sm:space-y-3">
                <div className={`${skeletonBlock} h-8 w-3/4`} />
                <div className={`${skeletonBlock} h-9 w-28`} />
                <div className={`${skeletonBlock} h-5 w-full max-w-64`} />
                <div className={`${skeletonBlock} h-5 w-1/2`} />
                <div className="space-y-2 border-t border-line-dark pt-3">
                  <div className={`${skeletonBlock} h-4 w-3/4`} />
                  <div className={`${skeletonBlock} h-4 w-2/3`} />
                </div>
                <div className={`${skeletonBlock} h-11 w-48 max-w-full`} />
              </div>
            </div>
            <div aria-hidden="true" className="hidden min-w-0 items-center lg:flex">
              <div className={`${skeletonBlock} aspect-square w-full`} />
            </div>
            <div aria-hidden="true" className="relative grid min-w-0 grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-3 border-t border-bone/25 bg-void p-3 sm:p-6 md:my-6 md:block md:self-start md:border">
              <CornerTicks />
              <div className={`${skeletonBlock} col-start-2 mb-1 h-4 w-28 md:mb-3`} />
              <div className={`${skeletonBlock} col-start-1 row-span-2 row-start-1 h-16 w-16 rounded-full md:h-28 md:w-28`} />
              <div className={`${skeletonBlock} col-start-2 h-11 w-full md:mt-4`} />
              <div className={`${skeletonBlock} col-span-2 mt-2 h-4 w-3/4 md:mt-3`} />
            </div>
          </div>
          <div>
            <p className={`${eyebrowStyle} mb-3 text-bone-2`}>02 / Certifications</p>
            <div aria-hidden="true" className="relative space-y-5 rounded-none border border-bone/25 bg-surface-1 p-5 sm:p-6">
              <CornerTicks />
              <div className={`${skeletonBlock} h-6 w-1/3`} />
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1].map((item) => (
                  <div key={item} className={`${skeletonBlock} relative space-y-4 p-4`}>
                    <CornerTicks />
                    <div className="h-5 w-3/4 border border-bone/20 bg-surface-3" />
                    <div className="h-4 w-1/2 border border-bone/20 bg-surface-3" />
                    <div className="h-11 w-full border border-bone/20 bg-surface-3" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="My Profile" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4 bg-void pb-28 pt-2 font-body text-bone sm:space-y-6 sm:pt-6">
        <AnimatePresence>
          {error && (
            <motion.div key="profile-error" role="alert" aria-labelledby="profile-load-error" initial={enableAnimations ? { opacity: 0.84 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: enableAnimations ? 0.15 : 0 }} className="relative flex flex-wrap items-start gap-3 rounded-none border border-danger bg-surface-2 p-5">
              <CornerTicks />
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
              <div className="min-w-0 flex-1 basis-48">
                <h2 id="profile-load-error" className="text-base font-semibold text-bone">{error}</h2>
                <p className="mt-1 text-sm leading-relaxed text-bone-2">Your saved details could not be retrieved. Check your connection and retry.</p>
              </div>
              <button type="button" onClick={fetchProfile} disabled={!isOnline} aria-describedby={!isOnline ? 'profile-offline-notice' : undefined} className={actionStyle}><RefreshCw aria-hidden="true" className="h-4 w-4" />Retry</button>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.header
          variants={revealVariants}
          initial={enableAnimations ? 'hidden' : false}
          animate="visible"
          className="anim-ink-in relative isolate grid min-w-0 rounded-none border border-line-light bg-paper text-ink md:grid-cols-[minmax(0,1fr)_17rem] md:gap-x-5 md:pr-6 lg:grid-cols-[minmax(0,1fr)_12rem_17rem]"
        >
          <CornerTicks paper />
          <div className="min-w-0 p-4 sm:p-6">
            <p className={`${eyebrowStyle} mb-2 pr-16 text-ink sm:mb-3 sm:pr-0`}>01 / PROFILE</p>
            <h1 className="type-novel pr-16 text-[clamp(1.875rem,4.5vw,3.25rem)] sm:pr-0"><span className="type-editorial-alt">My</span> Profile</h1>
            <p className="mt-2 font-display text-2xl font-semibold leading-tight tracking-[-0.03em] [overflow-wrap:anywhere] sm:mt-3">{displayName}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-3">
              <span className="inline-flex items-center gap-2 border border-line-light px-2 py-1 text-sm text-ink sm:px-3 sm:py-2">
                <Shield aria-hidden="true" className="h-3.5 w-3.5" />{formatRoleName(role || 'employee')}
              </span>
              <AnimatePresence>
                {certificationAlerts.total > 0 && (
                  <motion.span key="certification-alert" initial={enableAnimations ? { opacity: 0.84 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: enableAnimations ? 0.15 : 0 }} className="inline-flex items-center gap-2 border border-ember px-2 py-1 text-sm text-ink sm:px-3 sm:py-2">
                    <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0 text-ember" />
                    {certificationAlerts.expired > 0 ? `${certificationAlerts.expired} Expired` : `${certificationAlerts.expiring} Expiring`}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <p className="mt-2 flex min-w-0 items-start gap-2 text-sm leading-snug text-ink sm:mt-3 sm:leading-relaxed">
              <Mail aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{user?.email || profile?.email || 'Not set'}</span>
            </p>
            <p className="mt-1 text-sm leading-snug text-ink sm:mt-3 sm:leading-relaxed">Member since / {profile?.created_at ? formatDate(profile.created_at) : 'Unknown'}</p>
            <div className="mt-2 space-y-1 border-t border-line-light pt-2 text-[13px] leading-snug text-ink sm:mt-3 sm:pt-3 sm:text-sm sm:leading-relaxed">
              {lastSyncedAt ? <p>Last synced <time dateTime={lastSyncedAt}>{formatTimestamp(lastSyncedAt)}</time>.</p> : <p>Sync time unavailable. Refresh your profile when connected.</p>}
              {profile?.updated_at && <p>Profile updated <time dateTime={profile.updated_at}>{formatTimestamp(profile.updated_at)}</time>.</p>}
            </div>
            <a href="/contact" className={`cta-ember cta-shape-leaf anim-glint mt-3 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none sm:mt-4 ${focusStyle}`}>
              <User aria-hidden="true" className="h-4 w-4 shrink-0" />Update personal info
            </a>
          </div>
          <svg aria-hidden="true" focusable="false" viewBox="0 0 240 240" className="pointer-events-none absolute right-3 top-3 h-16 w-16 self-center text-blueprint sm:hidden lg:static lg:block lg:h-[clamp(14rem,22vw,18rem)] lg:w-full" fill="none" stroke="currentColor" strokeWidth="1">
            <defs>
              <radialGradient id="profile-blueprint-halo">
                <stop stopColor="var(--blueprint)" stopOpacity="0.18" />
                <stop offset="1" stopColor="var(--blueprint)" stopOpacity="0" />
              </radialGradient>
              <pattern id="profile-orbital-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" fill="currentColor" fillOpacity="0.25" stroke="none" />
              </pattern>
              <pattern id="profile-canopy-depth" width="7" height="7" patternUnits="userSpaceOnUse">
                <path d="M0 7L7 0" strokeWidth="0.5" strokeOpacity="0.25" />
              </pattern>
              <path id="profile-canopy-outline" d="M158 42L140 74H148L126 110H139L114 148H202L177 110H190L168 74H176ZM158 148V174" />
            </defs>
            <ellipse cx="125" cy="119" rx="108" ry="67" transform="rotate(-28 125 119)" strokeOpacity="0.4" />
            <ellipse cx="125" cy="119" rx="99" ry="56" transform="rotate(28 125 119)" strokeDasharray="1 5" strokeOpacity="0.45" />
            <path d="M8 8H232V232H8Z" fill="url(#profile-orbital-grid)" stroke="none" />
            <path d="M16 32H224M16 112H224M16 192H224M64 16V224M176 16V224" strokeWidth="0.75" strokeOpacity="0.18" />
            <path d="M16 131L65 82L104 113L136 91L224 139M16 143L66 99L104 128L139 110L224 151" strokeWidth="0.75" strokeOpacity="0.5" />
            <path d="M16 170C56 140 86 179 124 159S191 148 224 169V216H16Z" fill="var(--paper)" stroke="none" />
            <path d="M16 170C56 140 86 179 124 159S191 148 224 169" strokeWidth="1.8" strokeOpacity="0.85" />
            <path d="M16 183C54 151 89 191 127 173S189 159 224 182M16 197C53 165 92 205 130 187S189 173 224 195M16 211C55 181 94 219 134 201S190 188 224 209" strokeWidth="0.75" strokeOpacity="0.65" />
            <path d="M24 215C59 193 97 226 135 212S193 199 216 215" strokeDasharray="1 4" strokeOpacity="0.5" />
            <use href="#profile-canopy-outline" x="6" y="5" strokeOpacity="0.3" strokeWidth="0.75" />
            <use href="#profile-canopy-outline" fill="var(--paper)" strokeWidth="2.4" strokeOpacity="0.95" />
            <use href="#profile-canopy-outline" fill="url(#profile-canopy-depth)" stroke="none" />
            <path d="M158 63V148M158 91L146 104M158 116L174 132" strokeOpacity="0.65" />
            <path d="M62 119L50 141H56L39 166H85L68 141H74ZM62 166V180" strokeWidth="1.25" fill="var(--paper)" strokeOpacity="0.75" />
            <g fill="currentColor" stroke="none">
              {Array.from({ length: 32 }, (_, index) => (
                <circle key={index} cx={114 + (index * 31) % 92} cy={38 + (index * 17) % 104} r={index % 3 === 0 ? 1.6 : 0.8} opacity={index % 3 === 0 ? 0.7 : 0.35} />
              ))}
            </g>
            <path d="M28 40V128M22 40H34M22 128H34M158 24V180M104 44H208" strokeDasharray="2 5" strokeOpacity="0.4" />
            <path d="M192 110H216V88M8 16H24M16 8V24M216 224H232M224 216V232M28 224H192" strokeOpacity="0.65" />
            <g fill="var(--paper)" strokeWidth="1.25">
              <circle cx="65" cy="82" r="3" /><circle cx="136" cy="91" r="3" /><circle cx="158" cy="42" r="3" />
            </g>
          </svg>
          <div className="relative min-w-0 border-t border-line-dark bg-void p-3 text-bone sm:p-6 md:my-6 md:self-start md:border">
            <CornerTicks />
            {/* AvatarUpload owns the photo preview, change action, and removal. */}
            <fieldset disabled={!isOnline} aria-describedby={!isOnline ? 'profile-offline-notice' : undefined} className={photoControlStyle}>
              {/* Reset any open crop dialog when connectivity changes. */}
              <AvatarUpload key={isOnline ? 'photo-online' : 'photo-offline'} currentAvatarUrl={avatarUrl} name={displayName} />
            </fieldset>
          </div>
        </motion.header>
        {!isOnline && (
          <div id="profile-offline-notice" role="status" className="relative border border-line-dark bg-surface-1 p-4">
            <CornerTicks />
            <p className={`${eyebrowStyle} flex items-center gap-2 text-bone-2`}>
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 bg-ember" />
              Offline / {profile ? 'Last loaded profile' : 'Saved account details'}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-bone-2">Photo changes, profile refresh, and notification preferences need a connection. Reconnect to enable these actions; your profile will refresh automatically.</p>
          </div>
        )}

        <motion.div variants={containerVariants} initial={enableAnimations ? 'hidden' : false} animate="visible" className="anim-stagger min-w-0 space-y-4 sm:space-y-6">
          <motion.div variants={enableAnimations ? revealVariants : undefined} className="min-w-0">
            <p className={`${eyebrowStyle} mb-3 text-bone-2`}>02 / Certifications</p>
            <MyCertificationsSection
              userId={user?.id}
              driversLicenseNumber={profile?.drivers_license_number ?? null}
              driversLicenseClass={profile?.drivers_license_class ?? null}
              driversLicenseExpiration={profile?.drivers_license_expiration ?? null}
              fullName={displayName}
            />
          </motion.div>

          <ProfileSection number="03" title="Notifications" subtitle="Manage how you receive updates" icon={<Bell className="h-5 w-5" />}>
            <fieldset disabled={!isOnline} aria-describedby={!isOnline ? 'profile-offline-notice' : undefined} className={`min-w-0 ${embeddedControlStyle}`}>
            <div className="grid min-w-0 gap-x-8 lg:grid-cols-2">
              <div className="min-w-0 border-b border-line-dark pb-5 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-8">
                <p className="text-sm font-semibold">Push Notifications</p>
                <p className="mb-5 mt-1 text-sm leading-relaxed text-bone-2">Receive alerts for announcements, job updates, and safety notices</p>
                <EnableNotificationsButton variant="green" />
              </div>
              <div className="min-w-0">
                <CertNotificationToggleCard title="New Certification Alerts" description="Get notified when certifications are added or revoked" enabled={certPrefs.grantEnabled} onToggle={certPrefs.toggleGrant} loading={certPrefs.isLoading} disabled={!isOnline} />
                <CertNotificationToggleCard title="Expiry Reminders" description="Get reminded before your certifications expire" enabled={certPrefs.expiryEnabled} onToggle={certPrefs.toggleExpiry} loading={certPrefs.isLoading} disabled={!isOnline} />
              </div>
            </div>
            </fieldset>
          </ProfileSection>

          <ProfileSection number="04" title="Account Information" subtitle="Your account details" icon={<User className="h-5 w-5" />} paper>
            <dl className="grid min-w-0 gap-x-8 sm:grid-cols-2">
              {[
                { label: 'Email Address', value: user?.email || 'Not set', icon: Mail },
                { label: 'Account Role', value: formatRoleName(role || 'employee'), icon: Shield },
                { label: 'Member Since', value: profile?.created_at ? formatDate(profile.created_at) : 'Unknown', icon: Calendar },
                { label: 'Last Updated', value: profile?.updated_at ? formatTimestamp(profile.updated_at) : 'Never', icon: RefreshCw },
              ].map((item) => (
                <div key={item.label} className="min-w-0 border-b border-line-light py-4">
                  <dt className={`${eyebrowStyle} flex items-center gap-2 text-ink`}><item.icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />{item.label}</dt>
                  <dd className="mt-2 text-base font-medium tabular-nums [overflow-wrap:anywhere]">{item.value}</dd>
                </div>
              ))}
            </dl>
          </ProfileSection>

          <div className="grid min-w-0 gap-3 md:grid-cols-3">
            <QuickActionButton href="/settings" icon={<Settings className="h-5 w-5" />} title="Settings" subtitle="Saved data & preferences" />
            <QuickActionButton href="/contact" icon={<Heart className="h-5 w-5" />} title="Contact HR" subtitle="Update personal info" />
            <QuickActionButton href="/forms" icon={<CreditCard className="h-5 w-5" />} title="Submit Forms" subtitle="DVIR, JSA, RTO & more" />
          </div>
        </motion.div>
      </div>
    </DashboardLayout>
  );
}

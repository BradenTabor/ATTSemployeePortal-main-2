import type { LucideIcon } from "lucide-react";
import { ShieldCheck, TreePine, Lock } from "lucide-react";

export type AuthMode = "login" | "signup";

interface HeroCopy {
  title: string;
  subtitle: string;
}

/** Mode-aware headline shown in the brand panel (and above the card on mobile). */
export const AUTH_HERO: Record<AuthMode, HeroCopy> = {
  login: {
    title: "Welcome back",
    subtitle: "Sign in to reach your dashboard and stay connected with your crew.",
  },
  signup: {
    title: "Join the crew",
    subtitle: "Create your portal identity to get started in the field.",
  },
};

/** One-line value proposition under the wordmark on desktop. */
export const AUTH_VALUE_PROP =
  "The field operations portal for All Terrain Tree Service.";

/** Interface and instrument copy shared by the two sides of the auth scene. */
export const AUTH_INTERFACE = {
  brand: "All Terrain",
  fieldGrid: "FIELD GRID / 01",
  canopyLayer: "CANOPY LAYER / 05",
  utilitySpan: "UTILITY SPAN / 02",
  brandDetail: "Tree Service Portal",
  portalCode: "ATTS / PORTAL",
  fieldOperations: "01 / Field operations",
  safeguards: "Crew safeguards",
  accessType: "Role-based access",
  accessLabel: "Secure access / 02",
  footer: "Secure portal powered by Supabase",
  offline: "You're offline. Sign in requires an internet connection.",
  email: "Email",
  emailPlaceholder: "you@atts.com",
  password: "Password",
  passwordMinimum: "Min. 6 characters",
  fullName: "Full Name",
  fullNamePlaceholder: "Your name",
  license: "License #",
  licensePlaceholder: "CDL / ID",
  phone: "Phone Number",
  phonePlaceholder: "(555) 555-5555",
  licenseClass: "License Class",
  select: "Select",
  expiration: "Expiration",
  show: "Show",
  hide: "Hide",
  forgotPassword: "Forgot your password?",
  confirmAccount: "Check your email to confirm your account.",
};

export const AUTH_FORM_COPY = {
  login: {
    tab: "Sign In",
    title: "Your crew is connected.",
    description: "Enter your details to access the portal.",
    passwordPlaceholder: "Enter password",
    submit: "Sign In",
    pending: "Signing in…",
    switchHint: "New to ATTS? Switch to Sign Up.",
  },
  signup: {
    tab: "Sign Up",
    title: "Make it official.",
    description: "Set up your account with your crew details.",
    passwordPlaceholder: "Create password",
    submit: "Create Account",
    pending: "Creating account…",
    switchHint: "Already have an account? Sign in above.",
  },
} as const;

/** Only curated recovery copy reaches the form; provider/JS strings stay out. */
export function authErrorMessage(error: string): string {
  if (/fetch|network|connection|timeout|timed out|load failed/i.test(error)) {
    return "Couldn't reach the portal. Check your connection and try again.";
  }
  if (/invalid.*credentials|invalid.*password/i.test(error)) {
    return "That email and password don't match. Check your details and try again.";
  }
  if (/email.*not confirmed/i.test(error)) {
    return "Confirm your email using the link in your inbox, then sign in.";
  }
  if (/already.*registered|already.*exists/i.test(error)) {
    return "This email already has an account. Switch to Sign In or reset your password.";
  }
  if (/rate.?limit|too many|too.*requests|security purposes/i.test(error)) {
    return "You've tried a few times. Wait a moment, then try again.";
  }
  if (/password.*(weak|short|least)|weak.*password/i.test(error)) {
    return "Choose a stronger password with at least 6 characters, then try again.";
  }
  if (/required onboarding/i.test(error)) {
    return "Complete your name and license details to create your account.";
  }
  return "We couldn't complete your request. Please try again in a moment.";
}

/** Validation belongs to the form presentation; auth handlers stay unchanged. */
export const AUTH_VALIDATION = {
  email: "Enter a valid email address.",
  password: "Use at least 6 characters.",
  fullName: "Enter your full name.",
  license: "Enter your license number.",
  licenseClass: "Select your license class.",
  expiration: "Enter a valid date as YYYY-MM-DD.",
  summary: "Check the highlighted fields to continue.",
  failure: "Unable to continue",
  datePlaceholder: "YYYY-MM-DD",
} as const;

export interface TrustSignal {
  icon: LucideIcon;
  label: string;
}

/** Credibility markers shown on the desktop brand panel only. */
export const AUTH_TRUST_SIGNALS: TrustSignal[] = [
  { icon: ShieldCheck, label: "Safety-first OSHA & ANSI workflows" },
  { icon: TreePine, label: "Built for tree & utility crews" },
  { icon: Lock, label: "Encrypted, role-based access" },
];

export const LICENSE_CLASS_OPTIONS = [
  { label: "Class A (CDL)", value: "Class A" },
  { label: "Class B (CDL)", value: "Class B" },
  { label: "Class C", value: "Class C" },
  { label: "Class D", value: "Class D" },
  { label: "Non-CDL / Chauffeur", value: "Non-CDL" },
  { label: "Other / Specialized", value: "Other" },
] as const;

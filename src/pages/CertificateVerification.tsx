/**
 * Public certificate verification at /verify/:code.
 * No auth; minimal layout. Looks up by verification_code via RPC.
 */

import { useParams } from "react-router-dom";
import { format } from "date-fns";
import { ShieldCheck, XCircle, AlertCircle } from "lucide-react";
import { useCertificateByVerificationCode } from "../hooks/queries/useCertificateByVerificationCode";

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

function StatusBadge({ status, expiresAt }: { status: string; expiresAt: string }) {
  const now = new Date();
  const exp = new Date(expiresAt);
  const isExpired = status === "expired" || status === "revoked" || exp < now;
  const isActive = status === "active" && exp >= now;

  if (isActive) {
    return (
      <span className="inline-flex items-center gap-2 border border-line-light px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-verdant-500" /><ShieldCheck className="h-4 w-4" aria-hidden />
        Valid
      </span>
    );
  }
  if (isExpired) {
    return (
      <span className="inline-flex items-center gap-2 border border-danger/40 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-danger">
        <XCircle className="h-4 w-4" aria-hidden />
        Expired
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 border border-line-light px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
      <AlertCircle className="h-4 w-4" aria-hidden />
      {status}
    </span>
  );
}

export default function CertificateVerification() {
  const { code } = useParams<{ code: string }>();
  const { data, isLoading, error } = useCertificateByVerificationCode(code);

  return (
    <div className="min-h-dvh-safe bg-void text-bone flex flex-col items-center justify-center px-5 py-10 sm:px-8">
      <header className="mb-6 w-full max-w-[1320px]">
        <p className="type-instrument mb-3 text-bone-2">All Terrain Tree Service</p>
        <h1 className="type-novel text-[clamp(2rem,5vw,4rem)]">Certificate <span className="type-editorial-alt">verification</span></h1>
      </header>
      <div className="relative w-full max-w-[1320px] break-words border border-line-light bg-paper p-5 text-ink sm:p-8">
        <FrameTicks />
        {isLoading && (
          <p className="text-left text-ink-2">Verifying…</p>
        )}
        {error && (
          <p className="text-left text-danger" role="alert">
            This certificate could not be verified.
          </p>
        )}
        {!isLoading && !error && !data && (
          <p className="text-left text-ink-2">This certificate could not be verified.</p>
        )}
        {!isLoading && !error && data && (
          <div className="space-y-4">
            <div className="text-left">
              <StatusBadge status={data.status} expiresAt={data.expires_at} />
            </div>
            <dl className="grid gap-5 text-base sm:grid-cols-2">
              <div className="border-t border-line-light pt-4">
                <dt className="type-instrument mb-2 text-ink-2">Name</dt>
                <dd className="font-medium text-ink">
                  {data.full_name ?? "—"}
                </dd>
              </div>
              <div className="border-t border-line-light pt-4">
                <dt className="type-instrument mb-2 text-ink-2">Certification</dt>
                <dd className="font-medium text-ink">{data.certification_name}</dd>
              </div>
              <div className="border-t border-line-light pt-4">
                <dt className="type-instrument mb-2 text-ink-2">Passed</dt>
                <dd className="text-ink-2">
                  {data.certified_at
                    ? format(new Date(data.certified_at), "PPP")
                    : "—"}
                </dd>
              </div>
              <div className="border-t border-line-light pt-4">
                <dt className="type-instrument mb-2 text-ink-2">Expires</dt>
                <dd className="text-ink-2">
                  {data.expires_at ? format(new Date(data.expires_at), "PPP") : "—"}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
      <p className="mt-4 text-xs text-bone-2">All Terrain Tree Service — Certificate verification</p>
    </div>
  );
}

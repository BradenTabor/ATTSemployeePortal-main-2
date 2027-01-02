/**
 * Compact cert status chip for WelcomeHeader: Certs OK | N Expiring | N Expired.
 * Uses staleTime from cert hooks; shows skeleton while loading; hides when no certs.
 */

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Award } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMyCertificationRecords } from '../../hooks/useCertifications';
import { useMyExternalCertifications } from '../../hooks/queries/useExternalCertifications';
import { calculateDaysUntilExpiration, getExternalCertDisplayStatus } from '../../lib/certStatus';

export function CertStatusChip() {
  const { user } = useAuth();
  const { data: builtInRecords, isLoading: loadingBuiltIn } = useMyCertificationRecords(user?.id);
  const { data: externalCerts, isLoading: loadingExternal } = useMyExternalCertifications();

  const isLoading = loadingBuiltIn || loadingExternal;
  const status = useMemo(() => {
    const recs = builtInRecords ?? [];
    const ext = externalCerts ?? [];
    let expiring = 0;
    let expired = 0;
    let hasAny = false;
    recs.forEach((r) => {
      if (r.status !== 'active' && r.status !== 'expired') return;
      hasAny = true;
      const days = calculateDaysUntilExpiration(r.expires_at ?? null);
      if (days !== null) {
        if (days < 0) expired++;
        else if (days <= 30) expiring++;
      }
    });
    ext.forEach((c) => {
      hasAny = true;
      const display = getExternalCertDisplayStatus(c.effective_status, c.expiration_date);
      if (display === 'expiring') expiring++;
      if (display === 'expired' || display === 'revoked') expired++;
    });
    return { expiring, expired, hasAny };
  }, [builtInRecords, externalCerts]);

  if (isLoading) {
    return (
      <span
        className="inline-block h-11 w-24 border border-line-dark bg-bone/15"
        aria-hidden
      />
    );
  }

  if (!status.hasAny) return null;

  if (status.expired > 0) {
    return (
      <Link
        to="/profile"
        state={{ scrollToCertifications: true }}
        className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-none border px-3 py-2 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none border-danger text-bone hover:bg-danger/10"
      >
        <Award className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="type-instrument">
          {status.expired} Expired
        </span>
      </Link>
    );
  }

  if (status.expiring > 0) {
    return (
      <Link
        to="/profile"
        state={{ scrollToCertifications: true }}
        className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-none border px-3 py-2 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none border-ember text-ember hover:bg-ember/10"
      >
        <Award className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="type-instrument">
          {status.expiring} Expiring
        </span>
      </Link>
    );
  }

  return (
    <Link
      to="/profile"
      state={{ scrollToCertifications: true }}
      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-none border px-3 py-2 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none border-line-dark text-bone-2 hover:border-bone-2 hover:bg-surface-2"
    >
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />
      <Award className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="type-instrument">Certs OK</span>
    </Link>
  );
}

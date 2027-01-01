/**
 * Unified "My Certifications" section: built-in certs, external certs, driver's license.
 * Compliance summary, status filters, expandable ledger rows, and Resources CTA.
 */

import { useState, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  Calendar,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
} from 'lucide-react';
import { useMyCertificationRecords, useAllCertificationTypes } from '../../hooks/useCertifications';
import { useMyExternalCertifications, useExternalCertificationTypes } from '../../hooks/queries/useExternalCertifications';
import {
  calculateDaysUntilExpiration,
  formatCertDate,
  getCertStatusColor,
  getCertificationStatus,
  getExternalCertDisplayStatus,
  type CertDisplayStatus,
} from '../../lib/certStatus';
import { downloadCertificatePDF } from '../certifications/certificatePDFDownload';

const CERT_SECTION_ID = 'profile-certifications';
const focusStyle = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember';
const actionStyle = `inline-flex min-h-11 min-w-11 max-w-full items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-[13px] font-medium text-bone transition-colors duration-150 hover:border-ember hover:bg-surface-3 active:bg-void motion-reduce:transition-none ${focusStyle}`;

export interface MyCertificationsSectionProps {
  userId: string | undefined;
  /** Driver's license and class from app_users */
  driversLicenseNumber: string | null;
  driversLicenseClass: string | null;
  driversLicenseExpiration: string | null;
  fullName: string;
}

type FilterKind = 'all' | 'active' | 'expiring' | 'expired';

interface UnifiedCertItem {
  id: string;
  key: string;
  name: string;
  type: 'builtin' | 'external' | 'license';
  displayStatus: CertDisplayStatus;
  issuedDate: string | null;
  expirationDate: string | null;
  daysUntilExpiration: number | null;
  /** Built-in: verification code for PDF. External: document_url. */
  verificationCode?: string | null;
  documentUrl?: string | null;
  writtenScore?: number | null;
  recordStatus?: string;
  credentialNumber?: string | null;
  issuingAuthority?: string | null;
  category?: string;
  /** License only */
  value?: string | null;
  label?: string;
}

function ComplianceSummary({
  activeCount,
  totalCount,
  hasExpiring,
  hasExpired,
}: {
  activeCount: number;
  totalCount: number;
  hasExpiring: boolean;
  hasExpired: boolean;
}) {
  const pct = totalCount > 0 ? Math.min(1, activeCount / totalCount) : 1;
  const reduceMotion = useReducedMotion();
  return (
    <div className="mb-5 border-y border-line-dark bg-surface-2 px-4 py-4">
      <p className="type-instrument mb-3 text-bone-2">01 / Compliance</p>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <span className="font-display text-4xl font-semibold leading-none tracking-[-0.03em] text-bone tabular-nums">
          {activeCount}
        </span>
        {totalCount === 0 ? (
          <span className="text-[13px] text-bone-2">—</span>
        ) : activeCount === totalCount && !hasExpiring && !hasExpired ? (
          <span className="text-[13px] font-medium text-bone">All current</span>
        ) : (
          <span className="font-mono text-[13px] text-bone-2 tabular-nums">/ {totalCount} active</span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="Current certifications"
        aria-valuemin={0}
        aria-valuemax={totalCount || 1}
        aria-valuenow={activeCount}
        className="mt-4 h-1 overflow-hidden bg-line-dark"
      >
        <motion.div
          initial={false}
          animate={{ width: `${pct * 100}%` }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
          className="h-full bg-[#3DDC84]"
        />
      </div>
    </div>
  );
}

export function MyCertificationsSection({
  userId,
  driversLicenseNumber,
  driversLicenseClass,
  driversLicenseExpiration,
  fullName,
}: MyCertificationsSectionProps) {
  const [filter, setFilter] = useState<FilterKind>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  const recordsQuery = useMyCertificationRecords(userId);
  const typesQuery = useAllCertificationTypes();
  const externalCertsQuery = useMyExternalCertifications();
  const externalTypesQuery = useExternalCertificationTypes();
  const { data: certificationRecords } = recordsQuery;
  const { data: certificationTypes } = typesQuery;
  const { data: externalCerts } = externalCertsQuery;
  const { data: externalTypes } = externalTypesQuery;
  const queries = [recordsQuery, typesQuery, externalCertsQuery, externalTypesQuery];
  const isLoading = queries.some((query) => query.isLoading);
  const hasError = queries.some((query) => query.isError);
  const isRetrying = queries.some((query) => query.isFetching);

  const { items, denominator, numerator, hasExpiring, hasExpired, isEmpty } = useMemo(() => {
    const builtInRecords = certificationRecords ?? [];
    const types = certificationTypes ?? [];
    const extCerts = externalCerts ?? [];
    const extTypesList = externalTypes ?? [];

    const requiredExternalTypes = extTypesList.filter((t) => t.is_required && t.is_active);
    const builtInTypesWithRecords = types.filter((ct) =>
      builtInRecords.some((r) => r.certification_type_id === ct.id)
    );
    const denominator =
      requiredExternalTypes.length + builtInTypesWithRecords.length;

    const list: UnifiedCertItem[] = [];
    let numerator = 0;
    let hasExpiring = false;
    let hasExpired = false;

    builtInRecords
      .filter((r) => ['active', 'expired', 'written_passed'].includes(r.status))
      .forEach((rec) => {
        const ct = types.find((t) => t.id === rec.certification_type_id);
        const name = ct?.name ?? 'Unknown';
        const days = calculateDaysUntilExpiration(rec.expires_at ?? null);
        let displayStatus: CertDisplayStatus = 'active';
        if (rec.status === 'written_passed') displayStatus = 'written_passed';
        else if (days !== null) {
          if (days < 0) {
            displayStatus = 'expired';
            hasExpired = true;
          } else if (days <= 30) {
            displayStatus = 'expiring';
            hasExpiring = true;
          }
        }
        if (displayStatus === 'active') numerator++;
        list.push({
          id: rec.id,
          key: `builtin-${rec.id}`,
          name,
          type: 'builtin',
          displayStatus,
          issuedDate: rec.certified_at,
          expirationDate: rec.expires_at ?? null,
          daysUntilExpiration: days ?? null,
          verificationCode: rec.verification_code ?? null,
          writtenScore: rec.written_score,
          recordStatus: rec.status,
        });
      });

    const requiredExtTypeIds = new Set(requiredExternalTypes.map((t) => t.id));

    extCerts.forEach((c) => {
      const displayStatus = getExternalCertDisplayStatus(c.effective_status, c.expiration_date);
      const days = calculateDaysUntilExpiration(c.expiration_date);
      if (displayStatus === 'active' && requiredExtTypeIds.has(c.external_certification_type_id)) numerator++;
      if (displayStatus === 'expiring') hasExpiring = true;
      if (displayStatus === 'expired' || displayStatus === 'revoked') hasExpired = true;
      list.push({
        id: c.id,
        key: `external-${c.id}`,
        name: c.cert_type_name ?? 'External certification',
        type: 'external',
        displayStatus,
        issuedDate: c.issued_date,
        expirationDate: c.expiration_date,
        daysUntilExpiration: days ?? null,
        documentUrl: c.document_url,
        credentialNumber: c.credential_number,
        issuingAuthority: c.issuing_authority,
        category: c.cert_type_name ? undefined : undefined,
      });
    });

    const licenseStatus = getCertificationStatus(
      driversLicenseExpiration,
      driversLicenseNumber
    );
    const licenseDays = calculateDaysUntilExpiration(driversLicenseExpiration);
    if (licenseStatus === 'expiring') hasExpiring = true;
    if (licenseStatus === 'expired') hasExpired = true;
    list.push({
      id: 'license-number',
      key: 'license-number',
      name: "Driver's License",
      label: "Driver's License",
      type: 'license',
      value: driversLicenseNumber,
      displayStatus:
        licenseStatus === 'valid'
          ? 'active'
          : licenseStatus === 'expiring'
            ? 'expiring'
            : licenseStatus === 'expired'
              ? 'expired'
              : 'missing',
      issuedDate: null,
      expirationDate: driversLicenseExpiration,
      daysUntilExpiration: licenseDays,
    });
    list.push({
      id: 'license-class',
      key: 'license-class',
      name: 'License Class',
      label: 'License Class',
      type: 'license',
      value: driversLicenseClass,
      displayStatus: driversLicenseClass ? 'active' : 'missing',
      issuedDate: null,
      expirationDate: null,
      daysUntilExpiration: null,
    });

    const certOnlyCount = list.filter((i) => i.type !== 'license').length;
    const isEmpty = certOnlyCount === 0;

    return {
      items: list,
      denominator,
      numerator: Math.min(numerator, denominator),
      hasExpiring,
      hasExpired,
      isEmpty,
    };
  }, [
    certificationRecords,
    certificationTypes,
    externalCerts,
    externalTypes,
    driversLicenseNumber,
    driversLicenseClass,
    driversLicenseExpiration,
  ]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'active')
      return items.filter((i) => i.displayStatus === 'active' || i.displayStatus === 'written_passed');
    if (filter === 'expiring') return items.filter((i) => i.displayStatus === 'expiring');
    return items.filter((i) => i.displayStatus === 'expired' || i.displayStatus === 'revoked');
  }, [items, filter]);

  const filters: { value: FilterKind; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'expiring', label: 'Expiring Soon' },
    { value: 'expired', label: 'Expired' },
  ];

  return (
    <section
      id={CERT_SECTION_ID}
      aria-labelledby={`${CERT_SECTION_ID}-heading`}
      aria-busy={isLoading || isRetrying}
      className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 font-body text-bone"
    >
      <span aria-hidden="true" className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-bone-2" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b border-r border-bone-2" />
      <div className="min-w-0 p-4 sm:p-6">
        <div className="mb-5 flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2">
            <Award aria-hidden="true" className="h-5 w-5 text-bone-2" />
          </div>
          <div className="min-w-0">
            <h2 id={`${CERT_SECTION_ID}-heading`} className="font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-bone">
              My Certifications
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-bone-2">
              {isLoading
                ? 'Loading certifications…'
                : hasError
                  ? 'Certifications unavailable'
                  : isEmpty
                    ? 'View certifications & training'
                    : `${filteredItems.length} certification${filteredItems.length !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>

        {hasError ? (
          <div role="alert" className="border-t border-line-dark py-5">
            <AlertTriangle aria-hidden="true" className="mb-3 h-6 w-6 text-danger" />
            <p className="text-sm font-medium text-bone">Unable to load certifications</p>
            <p className="mb-4 mt-1 text-[13px] leading-relaxed text-bone-2">
              Check your connection and try again.
            </p>
            <button
              type="button"
              disabled={isRetrying}
              onClick={() => {
                queries.filter((query) => query.isError).forEach((query) => { void query.refetch(); });
              }}
              className={`${actionStyle} disabled:cursor-wait disabled:opacity-75`}
            >
              {isRetrying ? 'Retrying…' : 'Try again'}
            </button>
          </div>
        ) : isLoading ? (
          <div role="status" className="divide-y divide-line-dark border-y border-line-dark">
            <span className="sr-only">Loading certifications…</span>
            {[0, 1, 2].map((row) => (
              <div key={row} aria-hidden="true" className="flex min-h-24 items-center gap-3 py-4">
                <div className="h-10 w-10 shrink-0 border border-line-dark bg-surface-2" />
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="h-4 w-3/4 bg-surface-3" />
                  <div className="h-3 w-1/2 bg-surface-2" />
                </div>
              </div>
            ))}
          </div>
        ) : isEmpty ? (
          <div className="border-t border-line-dark py-6">
            <Award aria-hidden="true" className="mb-4 h-8 w-8 text-bone-2" />
            <p className="mb-2 text-base font-medium text-bone">No certifications yet</p>
            <p className="mb-5 max-w-prose text-[13px] leading-relaxed text-bone-2">
              Explore available certifications and training in Resources.
            </p>
            <a href="/resources" className={actionStyle}>
              View certifications & training
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </a>
          </div>
        ) : (
          <>
            {denominator > 0 && (
              <ComplianceSummary
                activeCount={numerator}
                totalCount={denominator}
                hasExpiring={hasExpiring}
                hasExpired={hasExpired}
              />
            )}

            <p className="type-instrument mb-3 text-bone-2">02 / Credential records</p>
            <div role="group" aria-label="Filter certifications" className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {filters.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`min-h-11 min-w-0 rounded-none border px-3 py-2 font-mono text-[11px] uppercase leading-relaxed tracking-[0.08em] transition-colors duration-150 motion-reduce:transition-none ${focusStyle} ${
                    filter === f.value
                      ? 'border-ember bg-ember text-void'
                      : 'border-line-dark bg-surface-2 text-bone-2 hover:border-ember hover:text-bone active:bg-surface-3'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredItems.length === 0 && (
              <div role="status" className="border-t border-line-dark py-6">
                <Circle aria-hidden="true" className="mb-3 h-6 w-6 text-bone-2" />
                <p className="mb-4 text-[13px] text-bone-2">No certifications match this filter.</p>
                <button type="button" onClick={() => setFilter('all')} className={actionStyle}>
                  Show all certifications
                </button>
              </div>
            )}
            <div className="divide-y divide-line-dark border-y border-line-dark">
              {filteredItems.map((item, index) => {
                const config = getCertStatusColor(item.displayStatus);
                const isExpanded = expandedId === item.key;
                const isExpired = item.displayStatus === 'expired' || item.displayStatus === 'revoked';
                const isSuccess = item.displayStatus === 'active' || item.displayStatus === 'written_passed';
                const isPending = item.displayStatus === 'expiring' || item.displayStatus === 'pending_verification';
                const detailsId = `${CERT_SECTION_ID}-${item.key}`;
                return (
                  <div key={item.key} className="min-w-0 bg-surface-1">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={detailsId}
                      onClick={() => setExpandedId((prev) => (prev === item.key ? null : item.key))}
                      className={`flex min-h-11 w-full min-w-0 items-start gap-3 px-2 py-4 text-left transition-colors duration-150 hover:bg-surface-2 active:bg-surface-3 motion-reduce:transition-none sm:px-3 ${focusStyle}`}
                    >
                      <div className="flex w-8 shrink-0 flex-col items-center gap-3 pt-1 text-bone-2">
                        <span className="font-mono text-[11px] tracking-[0.08em] tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                        {item.type === 'license' ? (
                          <CreditCard aria-hidden="true" className="h-4 w-4" />
                        ) : item.type === 'external' ? (
                          <FileText aria-hidden="true" className="h-4 w-4" />
                        ) : (
                          <Award aria-hidden="true" className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-semibold leading-relaxed text-bone [overflow-wrap:anywhere]">
                          {item.name}
                        </p>
                        {(item.value != null || item.writtenScore != null) && (
                          <p className="mt-1 break-words text-[13px] leading-relaxed text-bone-2 tabular-nums [overflow-wrap:anywhere]">
                            {item.type === 'license'
                              ? item.value || 'Not set'
                              : `Score: ${item.writtenScore?.toFixed(0) ?? '—'}%`}
                          </p>
                        )}
                        {(item.expirationDate || item.issuedDate) && (
                          <p className="mt-1 flex items-start gap-1.5 text-[13px] leading-relaxed text-bone-2 tabular-nums">
                            <Calendar aria-hidden="true" className="mt-1 h-3.5 w-3.5 shrink-0" />
                            {item.daysUntilExpiration != null && item.displayStatus !== 'missing'
                              ? item.daysUntilExpiration < 0
                                ? `Expired ${Math.abs(item.daysUntilExpiration)}d ago`
                                : `${item.daysUntilExpiration}d left`
                              : item.expirationDate
                                ? formatCertDate(item.expirationDate)
                                : item.issuedDate
                                  ? formatCertDate(item.issuedDate)
                                  : null}
                          </p>
                        )}
                        <span className="mt-3 inline-flex max-w-full items-center gap-2 rounded-none border border-line-dark bg-surface-2 px-2 py-1 font-mono text-[11px] uppercase leading-relaxed tracking-[0.06em] text-bone">
                          {isExpired ? (
                            <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-danger" />
                          ) : isSuccess ? (
                            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3DDC84]" />
                          ) : isPending ? (
                            <Clock aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-bone-2" />
                          ) : (
                            <Circle aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-bone-2" />
                          )}
                          <span className="min-w-0 break-words">{config.label}</span>
                        </span>
                      </div>
                      <ChevronDown
                        aria-hidden="true"
                        className={`mt-1 h-4 w-4 shrink-0 text-bone-2 transition-transform duration-150 motion-reduce:transition-none ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          key={detailsId}
                          id={detailsId}
                          initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.2, 0.7, 0.2, 1] }}
                          className="overflow-hidden border-t border-line-dark bg-surface-2"
                        >
                          <div className="space-y-3 p-4 text-[13px] leading-relaxed text-bone tabular-nums [overflow-wrap:anywhere]">
                            {item.issuingAuthority && (
                              <p><span className="text-bone-2">Issuing authority:</span>{' '}{item.issuingAuthority}</p>
                            )}
                            {item.credentialNumber && (
                              <p><span className="text-bone-2">Credential #:</span>{' '}{item.credentialNumber}</p>
                            )}
                            {item.verificationCode && (
                              <p><span className="text-bone-2">Verification code:</span>{' '}{item.verificationCode}</p>
                            )}
                            {item.issuedDate && (
                              <p><span className="text-bone-2">Issued:</span>{' '}{formatCertDate(item.issuedDate)}</p>
                            )}
                            {item.expirationDate && (
                              <p><span className="text-bone-2">Expires:</span>{' '}{formatCertDate(item.expirationDate)}</p>
                            )}
                            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
                              {item.type === 'builtin' && item.verificationCode && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    downloadCertificatePDF({
                                      fullName,
                                      certificationName: item.name,
                                      certifiedAt: item.issuedDate ?? null,
                                      expiresAt: item.expirationDate ?? '',
                                      verificationCode: item.verificationCode!,
                                      verificationUrl: `${window.location.origin}/verify/${item.verificationCode}`,
                                    }).catch(() => {});
                                  }}
                                  className={actionStyle}
                                >
                                  <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
                                  Download Certificate
                                </button>
                              )}
                              {item.type === 'external' && item.documentUrl && (
                                <a href={item.documentUrl} target="_blank" rel="noopener noreferrer" className={actionStyle}>
                                  <ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0" />
                                  View document
                                </a>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            <a href="/resources" className={`${actionStyle} mt-5 w-full`}>
              View all certifications & training
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </a>
          </>
        )}
      </div>
    </section>
  );
}

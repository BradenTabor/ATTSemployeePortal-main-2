import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Papa from "papaparse";
import { X } from "lucide-react";
import type {
  ElectricalQualificationLevel,
  WorkerQualification,
} from "../../../types/electricalQualification";
import { QUALIFICATION_LABELS } from "../../../types/electricalQualification";
import { toast } from "../../../lib/toast";
import { Z } from "@/lib/zIndex";

function containDialogFocus(event: React.KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Tab') return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
    ),
  ).filter((control) => control.getClientRects().length > 0);
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function CornerTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-ember/70">
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const LEVELS: ElectricalQualificationLevel[] = [
  "unqualified",
  "line_clearance_tree_trimmer",
  "qualified_269",
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TEMPLATE_CSV = Papa.unparse([
  { worker_id: "00000000-0000-0000-0000-000000000000", new_level: "unqualified" },
]);

export interface ParsedRow {
  worker_id: string;
  new_level: string;
  rowIndex: number;
}

export interface ValidationError {
  rowIndex: number;
  message: string;
}

function validateRow(
  row: Record<string, string>,
  rowIndex: number
): ValidationError[] {
  const errs: ValidationError[] = [];
  const workerId = (row.worker_id ?? "").trim();
  const newLevel = (row.new_level ?? "").trim().toLowerCase();

  if (!workerId) {
    errs.push({ rowIndex, message: "worker_id is required" });
  } else if (!UUID_REGEX.test(workerId)) {
    errs.push({ rowIndex, message: "worker_id must be a valid UUID" });
  }

  if (!newLevel) {
    errs.push({ rowIndex, message: "new_level is required" });
  } else if (!LEVELS.includes(newLevel as ElectricalQualificationLevel)) {
    errs.push({
      rowIndex,
      message: `new_level must be one of: ${LEVELS.join(", ")}`,
    });
  }

  return errs;
}

function getLevelLabel(level: ElectricalQualificationLevel | string): string {
  return QUALIFICATION_LABELS[level as ElectricalQualificationLevel] ?? String(level);
}

function downloadTemplate() {
  const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "worker-qualifications-import-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export interface WorkerQualificationsImportModalProps {
  open: boolean;
  onClose: () => void;
  workers: WorkerQualification[];
  onImport: (rows: { userId: string; level: ElectricalQualificationLevel }[]) => Promise<PromiseSettledResult<unknown>[]>;
}

export function WorkerQualificationsImportModal({
  open,
  onClose,
  workers,
  onImport,
}: WorkerQualificationsImportModalProps) {
  const [step, setStep] = useState<"file" | "validation" | "preview" | "results">("file");
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [validRows, setValidRows] = useState<ParsedRow[]>([]);
  const [results, setResults] = useState<PromiseSettledResult<unknown>[] | null>(null);

  const workersById = useMemo(() => {
    const map: Record<string, WorkerQualification> = {};
    for (const w of workers) map[w.user_id] = w;
    return map;
  }, [workers]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast.error("Please select a .csv file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      const parsed = Papa.parse<Record<string, string>>(text, {
        header: true,
        skipEmptyLines: true,
      });
      if (parsed.errors.length > 0) {
        toast.error(parsed.errors[0].message ?? "Failed to parse CSV.");
        return;
      }
      const data = parsed.data ?? [];
      const errs: ValidationError[] = [];
      const valid: ParsedRow[] = [];
      data.forEach((row, i) => {
        const rowNum = i + 2;
        const rowErrs = validateRow(row, rowNum);
        if (rowErrs.length > 0) {
          errs.push(...rowErrs);
        } else {
          valid.push({
            worker_id: (row.worker_id ?? "").trim(),
            new_level: (row.new_level ?? "").trim().toLowerCase() as ElectricalQualificationLevel,
            rowIndex: rowNum,
          });
        }
      });
      setValidationErrors(errs);
      setValidRows(valid);
      setStep(errs.length > 0 ? "validation" : "preview");
      if (errs.length === 0 && valid.length === 0) {
        toast.error("No valid rows in CSV.");
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (validRows.length === 0) return;
    setStep("results");
    const settled = await onImport(
      validRows.map((r) => ({ userId: r.worker_id, level: r.new_level as ElectricalQualificationLevel }))
    );
    setResults(settled);
  };

  const handleClose = () => {
    setStep("file");
    setValidationErrors([]);
    setValidRows([]);
    setResults(null);
    onClose();
  };

  const failedWithReason = useMemo(() => {
    if (!results) return [];
    return validRows
      .map((row, i) => ({ row, result: results[i] }))
      .filter(({ result }) => result?.status === "rejected");
  }, [results, validRows]);

  if (!open) return null;

  const successCount = results?.filter((r) => r.status === "fulfilled").length ?? 0;
  const failCount = results?.filter((r) => r.status === "rejected").length ?? 0;

  const content = (
    <div style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center bg-void/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-csv-title"
      onClick={handleClose}
    >
      <div
        className="relative flex max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-lg flex-col border border-line-light bg-paper text-ink [--canopy-disabled-text:#6A6966]"
        onKeyDownCapture={containDialogFocus}
        onKeyUp={(event) => {
          if (event.key === "Escape") handleClose();
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <CornerTicks />
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line-dark bg-surface-1 px-5 py-4 text-bone sm:px-6">
          <h2 id="import-csv-title" className="font-display text-2xl font-semibold tracking-tight text-bone">
            Import CSV
          </h2>
          <button
            type="button"
            autoFocus
            onClick={handleClose}
            className="flex min-h-11 min-w-11 items-center justify-center border border-line-dark text-bone-2 hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-ember"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {step === "file" && (
            <>
              <p className="text-sm text-ink">
                Expected format: <code className="rounded-none bg-paper-3 px-1">worker_id</code>,{" "}
                <code className="rounded-none bg-paper-3 px-1">new_level</code>
              </p>
              <p className="text-sm text-ink-2">
                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="min-h-11 border border-line-light px-3 py-2 font-medium text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-ember"
                >
                  Download template
                </button>
              </p>
              <label className="block">
                <span className="sr-only">Select CSV file</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="block min-h-11 w-full min-w-0 max-w-full border border-dashed border-line-light p-2 text-sm text-ink file:mr-3 file:min-h-11 file:rounded-none file:border file:border-solid file:border-line-light file:bg-paper-2 file:px-3 file:py-2 file:text-ink hover:file:bg-paper-3 focus-visible:outline focus-visible:outline-ember"
                />
              </label>
            </>
          )}

          {step === "validation" && (
            <>
              <p className="border-l-2 border-danger pl-3 text-sm font-medium text-[#A51D28]" role="alert">
                Please fix the following errors:
              </p>
              <ul className="list-inside list-disc space-y-2 break-words text-sm text-[#A51D28]">
                {validationErrors.map((err, i) => (
                  <li key={i}>
                    Row {err.rowIndex}: {err.message}
                  </li>
                ))}
              </ul>
              <p className="text-sm text-ink-2">
                {validRows.length > 0 ? (
                  <>
                    {validRows.length} row(s) are valid. Fix errors and re-upload, or{" "}
                    <button
                      type="button"
                      onClick={() => setStep("preview")}
                      className="inline-flex min-h-11 items-center border border-line-light px-3 py-2 font-medium text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-ember"
                    >
                      continue with valid rows only
                    </button>
                    .
                  </>
                ) : (
                  "No valid rows. Fix errors and re-upload."
                )}
              </p>
              <button
                type="button"
                onClick={() => setStep("file")}
                className="min-h-11 border border-line-light px-3 py-2 text-sm text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-ember"
              >
                Choose another file
              </button>
            </>
          )}

          {step === "preview" && (
            <>
              <p className="text-sm text-ink">
                {validRows.length} row(s) will be updated:
              </p>
              <div className="min-w-0 border border-line-light bg-paper p-3 sm:p-0">
                <table className="block w-full text-left text-xs sm:table">
                  <thead className="hidden font-mono text-[11px] uppercase tracking-wide sm:table-header-group">
                    <tr className="border-b border-line-light text-ink-2">
                      <th className="px-3 py-2 font-medium">Worker ID</th>
                      <th className="px-3 py-2 font-medium">Current level</th>
                      <th className="px-3 py-2 font-medium">New level</th>
                    </tr>
                  </thead>
                  <tbody className="grid gap-3 sm:table-row-group">
                    {validRows.map((r, i) => {
                      const worker = workersById[r.worker_id];
                      return (
                        <tr key={i} className="grid border-b border-line-light pb-3 last:border-0 sm:table-row sm:pb-0">
                          <td className="px-3 py-2 font-mono text-[11px] text-ink">
                            <span className="mb-1 block uppercase tracking-wide text-ink-2 sm:hidden">Worker ID</span>
                            {r.worker_id.slice(0, 8)}…
                          </td>
                          <td className="px-3 py-2 text-ink-2">
                            <span className="mb-1 block font-mono text-[11px] uppercase tracking-wide sm:hidden">Current level</span>
                            {worker
                              ? getLevelLabel(worker.electrical_qualification_level)
                              : "—"}
                          </td>
                          <td className="px-3 py-2 text-ink-2">
                            <span className="mb-1 block font-mono text-[11px] uppercase tracking-wide sm:hidden">New level</span>
                            {getLevelLabel(r.new_level)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap gap-3 border-t border-line-light pt-4">
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="min-h-11 cta-shape-leaf border border-ember bg-ember px-4 py-2 text-sm font-semibold text-void hover:bg-[#E63700] focus-visible:outline focus-visible:outline-ember"
                >
                  Confirm import
                </button>
                <button
                  type="button"
                  onClick={() => setStep("file")}
                  className="min-h-11 border border-line-light px-4 py-2 text-sm text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-ember"
                >
                  Cancel
                </button>
              </div>
            </>
          )}

          {step === "results" && results === null && (
            <div role="status" className="space-y-3 border border-line-light bg-paper-2 p-4 text-sm text-ink-2">
              <p>Importing qualifications…</p>
              <div aria-hidden className="h-12 bg-ink/15 motion-safe:animate-pulse" />
            </div>
          )}

          {step === "results" && results !== null && (
            <>
              <p className="text-sm font-medium text-ink">
                {successCount} updated successfully, {failCount} failed.
              </p>
              {failedWithReason.length > 0 && (
                <>
                  <p className="text-sm text-[#A51D28]">Failed rows:</p>
                  <ul className="list-inside list-disc space-y-2 break-words text-sm text-[#A51D28]" role="alert">
                    {failedWithReason.map(({ row: r, result }, i) => {
                      const reason =
                        result?.status === "rejected"
                          ? (result as PromiseRejectedResult).reason?.message ?? "Unknown error"
                          : null;
                      return (
                        <li key={i}>
                          Row {r.rowIndex}: {r.worker_id.slice(0, 8)}… → {r.new_level}
                          {reason && ` (${reason})`}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="min-h-11 cta-shape-leaf border border-ember bg-ember px-4 py-2 text-sm font-semibold text-void hover:bg-[#E63700] focus-visible:outline focus-visible:outline-ember"
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

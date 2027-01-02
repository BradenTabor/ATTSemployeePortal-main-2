/**
 * FlagForReviewButton — Opens a modal to flag a form for SO/GF review (creates safety_flags row).
 * Modal is portaled to document.body so it displays above the layout scroll container.
 */

import { useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { Flag, Loader2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { toast } from "../../lib/toast";
import { Z } from "@/lib/zIndex";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export type SafetyFlagFormType = "jsa" | "dvir" | "equipment" | "incident" | "near_miss";

interface FlagForReviewButtonProps {
  formType: SafetyFlagFormType;
  formId: string;
  onSuccess?: () => void;
  className?: string;
  variant?: "button" | "icon";
}

export default function FlagForReviewButton({
  formType,
  formId,
  onSuccess,
  className = "",
  variant = "button",
}: FlagForReviewButtonProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = useCallback(async () => {
    if (!reason.trim() || !user?.id) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("safety_flags").insert({
        flagged_by: user.id,
        form_type: formType,
        form_id: formId,
        reason: reason.trim(),
        status: "open",
      });
      if (error) throw new Error(error.message);
      toast.success("Flagged for review");
      setReason("");
      setOpen(false);
      onSuccess?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to flag");
    } finally {
      setSubmitting(false);
    }
  }, [reason, user?.id, formType, formId, onSuccess]);

  const handleClose = useCallback(() => {
    if (!submitting) setOpen(false);
  }, [submitting]);

  if (!user) return null;

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={className || "min-h-11 inline-flex items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed min-w-11 p-2"}
          aria-label="Flag for review"
        >
          <Flag className="w-4 h-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={className || "min-h-11 inline-flex items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed"}
        >
          <Flag className="w-4 h-4" />
          Flag for review
        </button>
      )}

      {open &&
        createPortal(
          <div style={{ zIndex: Z.modal }}
            className="fixed inset-0 flex items-center justify-center p-4 bg-void/90"
            role="dialog"
            aria-modal="true"
            aria-labelledby="flag-dialog-title"
          >
            <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone p-5 w-full max-w-md max-h-[90dvh] overflow-y-auto">
              <FrameTicks />
              <h2 id="flag-dialog-title" className="type-novel text-2xl text-bone mb-3">
                Flag for <span className="type-editorial-alt">review</span>
              </h2>
              <p className="text-sm text-bone-2 mb-3">
                This will notify safety officers. Provide a brief reason.
              </p>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Needs follow-up on hazard control"
                className="w-full rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 px-3 py-2 text-base min-h-[80px] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                rows={3}
              />
              <div className="flex justify-end gap-2 mt-4">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={submitting}
                  className="min-h-11 inline-flex items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting || !reason.trim()}
                  className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" /> : <Flag className="w-4 h-4" />}
                  Submit
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { ArrowRight, HardHat, TreeDeciduous, X } from "lucide-react";
import { useModalOverlay } from "../../hooks/useModalOverlay";

interface JsaTypePickerProps {
  open: boolean;
  onClose: () => void;
}

const OPTIONS = [
  {
    id: "daily",
    title: "Daily JSA",
    description: "Standard job safety analysis for general operations.",
    icon: HardHat,
    to: "/forms/jsa",
  },
  {
    id: "tree-felling",
    title: "Tree Felling JSA",
    description: "Specialized JSA for tree felling and removal work.",
    icon: TreeDeciduous,
    to: "/forms/jsa/tree-felling",
  },
] as const;

export function JsaTypePicker({ open, onClose }: JsaTypePickerProps) {
  const navigate = useNavigate();
  const { modalRef, zIndex } = useModalOverlay({ isOpen: open, onClose, zIndex: 100 });

  if (!open) return null;

  const handleSelect = (to: string) => {
    onClose();
    navigate(to);
  };

  const content = (
    <div
      className="fixed inset-0 flex items-center justify-center bg-[rgba(4,6,5,0.72)] p-4"
      style={{ zIndex }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="jsa-picker-title"
        aria-describedby="jsa-picker-description"
        tabIndex={-1}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-none border border-line-dark bg-surface-1 p-5 text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
          <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
          <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
          <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
          <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
        </span>
        <p className="type-instrument mb-4 pr-12 text-bone-2">Daily operations / JSA</p>
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-line-dark pb-4">
          <h2 id="jsa-picker-title" className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em]">
            Choose JSA type
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark text-bone-2 hover:border-ember hover:text-bone active:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            aria-label="Close JSA type picker"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <p id="jsa-picker-description" className="mb-5 text-[13px] leading-relaxed text-bone-2">Select the analysis that matches your work today.</p>
        <div className="space-y-3">
          {OPTIONS.map((opt, index) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelect(opt.to)}
                className="group flex min-h-11 w-full items-start gap-3 rounded-none border border-line-dark bg-surface-2 p-4 text-left transition-colors duration-150 ease-[var(--ease-swift)] hover:border-ember hover:bg-surface-3 active:bg-void focus-visible:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                aria-label={`Open ${opt.title}: ${opt.description}`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark text-bone-2" aria-hidden>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="type-instrument mb-2 text-bone-2">0{index + 1} / Analysis</p>
                  <p className="font-display text-xl font-semibold tracking-[-0.03em]">{opt.title}</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-bone-2">{opt.description}</p>
                  <span className="mt-4 inline-flex min-h-11 items-center gap-2 bg-ember px-3 text-[13px] font-semibold text-void">
                    Open form <ArrowRight className="h-4 w-4 transition-transform duration-150 motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}

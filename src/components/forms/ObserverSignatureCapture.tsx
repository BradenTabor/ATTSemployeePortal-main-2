import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { User, Briefcase, PenLine, Trash2, ChevronDown } from "lucide-react";
import { cn } from "../../lib/utils";
import type { ObserverSignature } from "../../pages/forms/DailyJSAForm";

interface ObserverSignatureCaptureProps {
  observers: ObserverSignature[];
  onAddObserver: (observer: ObserverSignature) => void;
  onDeleteObserver: (timestamp: string) => void;
  className?: string;
}

const ROLE_OPTIONS = [
  { value: "", label: "Select role (optional)" },
  { value: "Foreman", label: "Foreman" },
  { value: "General Foreman", label: "General Foreman" },
  { value: "Safety Officer", label: "Safety Officer" },
  { value: "Crew Lead", label: "Crew Lead" },
  { value: "Observer", label: "Observer" },
  { value: "Other", label: "Other" },
];

interface ValidationErrors {
  name: string;
  signature: string;
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-ink-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export function ObserverSignatureCapture({
  observers,
  onAddObserver,
  onDeleteObserver,
  className,
}: ObserverSignatureCaptureProps) {
  const reduceMotion = useReducedMotion();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [signature, setSignature] = useState("");
  const [errors, setErrors] = useState<ValidationErrors>({ name: "", signature: "" });
  const [showForm, setShowForm] = useState(false);

  const validate = (): boolean => {
    const newErrors: ValidationErrors = { name: "", signature: "" };
    
    if (!name.trim()) {
      newErrors.name = "Observer name is required";
    } else if (name.trim().length > 100) {
      newErrors.name = "Name must be 100 characters or less";
    }
    
    if (!signature.trim()) {
      newErrors.signature = "Signature is required";
    }
    
    setErrors(newErrors);
    return !newErrors.name && !newErrors.signature;
  };

  const handleSave = () => {
    if (!validate()) {
      return;
    }

    const newObserver: ObserverSignature = {
      name: name.trim(),
      signature_data: signature.trim(),
      timestamp: new Date().toISOString(),
      role: role || undefined,
    };

    onAddObserver(newObserver);
    
    // Reset form
    setName("");
    setRole("");
    setSignature("");
    setErrors({ name: "", signature: "" });
    setShowForm(false);
  };

  const handleCancel = () => {
    setName("");
    setRole("");
    setSignature("");
    setErrors({ name: "", signature: "" });
    setShowForm(false);
  };

  const handleDelete = (observer: ObserverSignature) => {
    const rolePart = observer.role ? ` (${observer.role})` : "";
    if (window.confirm(`Delete signature by ${observer.name}${rolePart}?`)) {
      onDeleteObserver(observer.timestamp);
    }
  };

  return (
    <div className={cn("min-w-0 space-y-4 text-bone", className)}>
      {/* Header */}
      <div className="flex flex-col items-start justify-between gap-3 border-b border-line-dark pb-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h3 className="type-novel flex flex-wrap items-center gap-2 text-xl text-bone">
            <User className="h-4 w-4 text-bone-2" aria-hidden="true" />
            Observer <span className="font-sans font-medium italic">Signatures</span>
          </h3>
          <p className="mt-2 max-w-prose text-sm text-bone-2">
            Optional: Add crew leads, foremen, or safety officers who reviewed this JSA
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex min-h-11 w-full shrink-0 touch-manipulation items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-2.5 text-sm font-medium text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-3 focus-visible:outline-ember motion-reduce:transition-none sm:w-auto"
          >
            <PenLine className="w-4 h-4" />
            Add Observer
          </button>
        )}
      </div>

      {/* Add Observer Form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            key="observer-form"
            initial={reduceMotion ? false : { opacity: 1, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: reduceMotion ? 0.15 : 0.25 }}
            className="overflow-hidden"
          >
            <div 
              className="relative space-y-4 rounded-none border border-line-light bg-paper p-4 text-ink sm:p-5"
            >
              <FrameTicks />
              <p className="type-instrument border-b border-line-light pb-3 text-ink-2">
                New Observer Signature
              </p>

              {/* Name Input */}
              <div className="space-y-1.5">
                <label className="type-instrument block text-ink">
                  Observer Name <span className="text-[#AD232A]">*</span>
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors({ ...errors, name: "" });
                    }}
                    placeholder="Enter observer's full name"
                    className={cn(
                      "min-h-11 w-full min-w-0 rounded-none border bg-paper-2 py-3 pl-10 pr-3 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:outline-ember transition-colors duration-150 motion-reduce:transition-none [color-scheme:light]",
                      errors.name
                        ? "border-danger"
                        : "border-line-light focus:border-ember"
                    )}
                    maxLength={100}
                  />
                </div>
                {errors.name && (
                  <p className="text-sm text-[#AD232A]">{errors.name}</p>
                )}
              </div>

              {/* Role Dropdown */}
              <div className="space-y-1.5">
                <label className="type-instrument block text-ink">
                  Role (Optional)
                </label>
                <div className="relative">
                  <Briefcase className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper-2 py-3 pl-10 pr-9 text-base text-ink transition-colors duration-150 focus:border-ember focus:outline-none focus-visible:outline-ember motion-reduce:transition-none [color-scheme:light]"
                  >
                    {ROLE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </div>
              </div>

              {/* Signature Input (Handwriting Font) */}
              <div className="space-y-1.5">
                <label className="type-instrument block text-ink">
                  Signature <span className="text-[#AD232A]">*</span>
                </label>
                <div className="relative">
                  <PenLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                  <input
                    type="text"
                    value={signature}
                    onChange={(e) => {
                      setSignature(e.target.value);
                      if (errors.signature) setErrors({ ...errors, signature: "" });
                    }}
                    placeholder="Type observer's signature"
                    className={cn(
                      "min-h-11 w-full min-w-0 rounded-none border bg-paper-2 py-3 pl-10 pr-3 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:outline-ember transition-colors duration-150 motion-reduce:transition-none [color-scheme:light]",
                      errors.signature
                        ? "border-danger"
                        : "border-line-light focus:border-ember"
                    )}
                    style={{ fontFamily: "Caveat, cursive" }}
                  />
                </div>
                {errors.signature && (
                  <p className="text-sm text-[#AD232A]">{errors.signature}</p>
                )}
                <p className="text-sm text-ink-2">
                  Signature will appear in handwriting font
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 border-t border-line-light pt-4">
                <button
                  type="button"
                  onClick={handleSave}
                  className="cta-ember cta-shape-leaf min-h-11 flex-1 touch-manipulation border px-4 py-2.5 text-sm font-semibold focus-visible:outline-ember motion-reduce:transition-none"
                >
                  Save Observer
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="min-h-11 touch-manipulation rounded-none border border-line-light bg-paper px-4 py-2.5 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink-2 hover:bg-paper-3 focus-visible:outline-ember motion-reduce:transition-none"
                >
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Existing Observers List */}
      {observers.length > 0 && (
        <div className="space-y-2">
          <p className="type-instrument text-bone-2">
            Added Observers ({observers.length})
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {observers.map((observer) => (
              <motion.div
                key={observer.timestamp}
                initial={reduceMotion ? false : { opacity: 1, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="relative min-w-0 space-y-3 rounded-none border border-line-light bg-paper p-4 text-ink"
              >
                <FrameTicks />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="break-words text-sm font-semibold text-ink">
                      {observer.name}
                    </p>
                    {observer.role && (
                      <p className="mt-1 inline-block border border-line-light px-2 py-1 font-mono text-[11px] text-ink-2">{observer.role}</p>
                    )}
                    <p className="mt-2 break-words font-mono text-[11px] text-ink-2">
                      {new Date(observer.timestamp).toLocaleDateString()} at{" "}
                      {new Date(observer.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(observer)}
                    className="flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center rounded-none border border-line-light p-2 text-[#AD232A] transition-colors duration-150 hover:border-danger hover:bg-danger/10 focus-visible:outline-ember motion-reduce:transition-none"
                    aria-label={`Delete signature by ${observer.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                
                {/* Signature Display */}
                <div className="border border-line-light bg-paper-2 px-3 py-2">
                  <p 
                    className="truncate text-2xl text-ink"
                    style={{ fontFamily: "Caveat, cursive" }}
                  >
                    {observer.signature_data}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

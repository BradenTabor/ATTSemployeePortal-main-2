import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

// Safe localStorage getter for initial state
function getSavedName(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("atts_name");
}

export default function GreetingHeader() {
  // Use lazy initializers to avoid setState in useEffect
  const [greeting] = useState(() => getGreeting());
  const [name, setName] = useState<string | null>(() => getSavedName());
  const [editing, setEditing] = useState(false);
  const [tempName, setTempName] = useState("");

  const handleSave = () => {
    const clean = tempName.trim();
    if (clean.length > 0) {
      localStorage.setItem("atts_name", clean);
      setName(clean);
    }
    setEditing(false);
    setTempName("");
  };

  const handleClear = () => {
    localStorage.removeItem("atts_name");
    setName(null);
    setTempName("");
  };

  const handleEdit = () => {
    setTempName(name || "");
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);
    setTempName("");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, ease: "easeOut" }}
      className="mx-auto flex w-full max-w-[1320px] min-w-0 flex-col items-start space-y-2 px-5 text-left text-bone sm:px-8"
    >
      <AnimatePresence mode="wait">
        {editing ? (
          <motion.div
            key="editing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              placeholder="Enter your name"
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSave();
                if (e.key === "Escape") handleCancel();
              }}
              autoFocus
              className="min-h-11 min-w-0 w-full border border-line-light bg-paper px-3 py-2 text-base text-ink placeholder:text-ink-2 focus-visible:outline-ember sm:w-auto"
            />
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                className="min-h-11 border border-ember bg-ember px-4 py-2 text-sm font-semibold text-void transition-colors hover:bg-ember/90 motion-reduce:transition-none"
              >
                Save
              </button>
              <button
                onClick={handleCancel}
                className="min-h-11 border border-line-dark bg-surface-1 px-4 py-2 text-sm text-bone transition-colors hover:bg-surface-2 motion-reduce:transition-none"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="display"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <h2 className="type-novel break-words text-[clamp(1.5rem,4vw,2rem)] text-bone">
              <span className="type-editorial-alt">{greeting}</span>
              {name ? `, ${name}.` : `, welcome to ATTS.`}
            </h2>

            <div className="mt-3 flex flex-wrap gap-2">
              {!name && (
                <button
                  onClick={() => setEditing(true)}
                  className="min-h-11 border border-line-dark bg-surface-1 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 transition-colors hover:border-ember hover:text-ember motion-reduce:transition-none"
                >
                  Set your name
                </button>
              )}
              {name && (
                <>
                  <button
                    onClick={handleEdit}
                    className="min-h-11 border border-line-dark bg-surface-1 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 transition-colors hover:border-ember hover:text-ember motion-reduce:transition-none"
                  >
                    Edit name
                  </button>
                  <button
                    onClick={handleClear}
                    className="min-h-11 border border-danger/40 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-danger transition-colors hover:bg-danger/10 motion-reduce:transition-none"
                  >
                    Clear
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

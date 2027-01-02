import { memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Sparkles } from "lucide-react";

interface FilterChip {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  color?: "emerald" | "amber" | "red" | "blue" | "purple";
}

interface QuickFilterChipsProps {
  chips: FilterChip[];
  activeChips: string[];
  onToggle: (chipId: string) => void;
  onClearAll?: () => void;
  variant?: "emerald" | "amber" | "purple";
}

const inactiveStyle = "border-line-dark bg-surface-1 text-bone-2 hover:border-bone/40 hover:bg-surface-2 hover:text-bone";
const selectedStyle = "border-ember bg-ember/10 text-ember hover:bg-ember/15";
const colorStyles = {
  emerald: inactiveStyle, amber: inactiveStyle, red: inactiveStyle,
  blue: inactiveStyle, purple: inactiveStyle,
};
const activeColorStyles = {
  emerald: selectedStyle, amber: selectedStyle, red: selectedStyle,
  blue: selectedStyle, purple: selectedStyle,
};

export const QuickFilterChips = memo(function QuickFilterChips({
  chips,
  activeChips,
  onToggle,
  onClearAll,
  variant = "emerald",
}: QuickFilterChipsProps) {
  const hasActiveFilters = activeChips.length > 0;

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className="flex min-h-11 items-center gap-2 border border-line-dark bg-void px-3 py-2"
      >
        <Sparkles aria-hidden="true" className="w-3 h-3 text-bone-2" />
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">Quick Filters</span>
      </motion.div>

      <AnimatePresence mode="popLayout">
        {chips.map((chip) => {
          const isActive = activeChips.includes(chip.id);
          const chipColor = chip.color || variant;
          const Icon = chip.icon;
          
          return (
            <motion.button
              key={chip.id}
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              whileHover={{ opacity: 0.9 }}
              whileTap={{ opacity: 0.8 }}
              onClick={() => onToggle(chip.id)}
              type="button"
              aria-pressed={isActive}
              className={`inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-none px-3 py-2 font-mono text-[11px] font-medium uppercase tracking-wide
                border transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-60 motion-reduce:transition-none ${
                isActive 
                  ? activeColorStyles[chipColor]
                  : colorStyles[chipColor]
              }`}
            >
              {Icon && <span aria-hidden="true" className="shrink-0"><Icon className="w-3 h-3" /></span>}
              <span className="min-w-0 break-words">{chip.label}</span>
              {isActive && (
                <motion.span
                  initial={false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.15 }}
                  className="ml-0.5"
                >
                  <X aria-hidden="true" className="w-3 h-3" />
                </motion.span>
              )}
            </motion.button>
          );
        })}
      </AnimatePresence>

      {/* Clear all button */}
      <AnimatePresence>
        {hasActiveFilters && onClearAll && (
          <motion.button
            key="clear-filters"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            whileHover={{ opacity: 0.9 }}
            whileTap={{ opacity: 0.8 }}
            onClick={onClearAll}
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-3 py-2 font-mono text-[11px] font-medium uppercase tracking-wide text-bone-2 transition-colors hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            <X aria-hidden="true" className="w-3 h-3" />
            Clear All
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
});

// Date Range Quick Filters
interface DateRangeChipsProps {
  activeRange: string;
  onRangeChange: (range: string) => void;
  variant?: "emerald" | "amber" | "purple";
}

export const DateRangeChips = memo(function DateRangeChips({
  activeRange,
  onRangeChange,
  variant = "emerald",
}: DateRangeChipsProps) {
  const ranges = [
    { id: "all", label: "All Time" },
    { id: "today", label: "Today" },
    { id: "week", label: "This Week" },
    { id: "month", label: "This Month" },
  ];

  const variantStyles = {
    emerald: {
      active: selectedStyle,
      inactive: inactiveStyle,
    },
    amber: {
      active: selectedStyle,
      inactive: inactiveStyle,
    },
    purple: {
      active: selectedStyle,
      inactive: inactiveStyle,
    },
  };

  const styles = variantStyles[variant];

  return (
    <div
      role="group"
      aria-label="Date range"
      className="flex min-w-0 flex-wrap items-center gap-1 rounded-none border border-line-dark bg-void p-1"
    >
      {ranges.map((range) => (
        <motion.button
          key={range.id}
          type="button"
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          whileTap={{ opacity: 0.8 }}
          onClick={() => onRangeChange(range.id)}
          className={`min-h-11 min-w-0 flex-1 rounded-none border px-2 py-2 font-mono text-[11px] font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none sm:flex-none sm:px-3
            ${activeRange === range.id ? styles.active : styles.inactive}`}
          aria-pressed={activeRange === range.id}
          aria-label={`${range.label}${activeRange === range.id ? ", selected" : ""}`}
        >
          {range.label}
        </motion.button>
      ))}
    </div>
  );
});

export default QuickFilterChips;

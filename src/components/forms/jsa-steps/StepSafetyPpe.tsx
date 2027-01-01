import { Check } from "lucide-react";
import { cn } from "../../../lib/utils";

type ConditionState = "good" | "needs_replaced";

interface PpeState {
  required: boolean;
  condition: ConditionState;
}

const JOB_OPTIONS = [
  { key: "jarraff", label: "Jarraff Trimmer" },
  { key: "bucket_truck", label: "Bucket Truck" },
  { key: "chip_truck", label: "Chip Truck" },
  { key: "geo_boy", label: "Geo Boy Mulcher" },
  { key: "skid_steer", label: "Skid Steer" },
  { key: "climbing", label: "Climbing" },
];

const PPE_ITEMS = [
  { key: "hard_hats", label: "Hard hats" },
  { key: "safety_glasses", label: "Safety glasses" },
  { key: "ear_plugs", label: "Ear plugs" },
  { key: "reflective_vest", label: "Reflective vest" },
  { key: "fall_protection", label: "Fall protection" },
  { key: "gloves", label: "Gloves" },
  { key: "chaps", label: "Chaps" },
];

interface StepSafetyPpeProps {
  form: {
    jobsPerformed: string[];
    jobsOther: string;
    ppe: Record<string, PpeState>;
  };
  onJobToggle: (key: string) => void;
  onPpeToggle: (key: string) => void;
  onPpeCondition: (key: string, condition: ConditionState) => void;
  onInputChange: (key: "jobsOther", value: string) => void;
}

export function StepSafetyPpe({
  form,
  onJobToggle,
  onPpeToggle,
  onPpeCondition,
  onInputChange,
}: StepSafetyPpeProps) {
  return (
    <div className="relative flex flex-col gap-5 border border-line-light bg-paper p-4 text-ink sm:p-5">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </div>
      {/* Jobs Being Performed */}
      <div className="space-y-3">
        <p className="text-[13px] font-medium text-ink uppercase font-mono tracking-[0.14em]">
          Jobs Being Performed
        </p>
        <div className="grid gap-2 grid-cols-2 sm:grid-cols-3">
          {JOB_OPTIONS.map((job) => {
            const active = form.jobsPerformed.includes(job.key);
            return (
              <button
                type="button"
                key={job.key}
                onClick={() => onJobToggle(job.key)}
                aria-pressed={active}
                className={cn(
                  "min-h-11 rounded-none border px-3 py-2.5 flex items-center gap-2 text-left text-sm transition-colors motion-reduce:transition-none touch-manipulation",
                  active
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-ink/35 bg-paper text-ink hover:border-ink-2 hover:bg-paper-2 active:bg-paper-3"
                )}
              >
                {active ? (
                  <Check aria-hidden="true" className="w-4 h-4 flex-shrink-0 text-ember" />
                ) : (
                  <span aria-hidden="true" className="block h-4 w-4 flex-shrink-0 border border-ink/35" />
                )}
                <span className="min-w-0 font-medium leading-snug">{job.label}</span>
              </button>
            );
          })}
        </div>

        {/* Other Job */}
        <input
          type="text"
          value={form.jobsOther}
          onChange={(e) => onInputChange("jobsOther", e.target.value)}
          placeholder="Other job type..."
          className="w-full min-h-11 rounded-none border border-ink/35 bg-paper px-3 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-2/75 focus:outline-none focus-visible:ring-1 focus-visible:ring-ember"
        />
      </div>

      {/* PPE Checklist */}
      <div className="space-y-3 pt-2">
        <p className="text-[13px] font-medium text-ink uppercase font-mono tracking-[0.14em]">
          PPE Checklist
        </p>
        <p className="text-sm text-ink">
          Choose Good or Replace to include PPE. Set it to Opt to remove it.
        </p>
        <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
          {PPE_ITEMS.map((item) => {
            const state = form.ppe[item.key];
            return (
              <div
                key={item.key}
                className={cn(
                  "rounded-none border p-3",
                  state?.required ? "border-ember bg-ember/10" : "border-ink/35 bg-paper"
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-sm text-ink font-medium">{item.label}</p>
                  <button
                    type="button"
                    onClick={() => onPpeToggle(item.key)}
                    aria-pressed={!!state?.required}
                    className={cn(
                      "relative min-h-11 min-w-11 px-2.5 py-2 rounded-none text-sm font-semibold border transition-colors motion-reduce:transition-none touch-manipulation",
                      state?.required
                        ? "bg-ember/10 border-ember text-ember"
                        : "bg-paper border-ink/35 text-ink hover:border-ink"
                    )}
                  >
                    <span className="flex items-center gap-1">
                      {state?.required && <Check aria-hidden="true" className="h-3.5 w-3.5 text-ember" />}
                      {state?.required ? "Req" : "Opt"}
                    </span>
                  </button>
                </div>
                <div className="flex gap-1.5">
                  {(["good", "needs_replaced"] as ConditionState[]).map(
                    (condition) => (
                      <button
                        type="button"
                        key={condition}
                        onClick={() => {
                          if (!state?.required) onPpeToggle(item.key);
                          onPpeCondition(item.key, condition);
                        }}
                        aria-pressed={!!state?.required && state.condition === condition}
                        className={cn(
                          "flex min-h-11 flex-1 items-center justify-center gap-1.5 text-sm font-medium rounded-none border px-2 py-1.5 transition-colors motion-reduce:transition-none touch-manipulation",
                          state?.required && state.condition === condition
                            ? "bg-ember/10 border-ember text-ember"
                            : "border-ink/35 bg-paper text-ink hover:border-ink"
                        )}
                      >
                        {state?.required && state.condition === condition && <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ember" />}
                        {condition === "good" ? "Good" : "Replace"}
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

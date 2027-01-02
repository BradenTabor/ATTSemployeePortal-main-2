import { motion } from "framer-motion";
import { BrandMark } from "@/components/canopy/BrandMark";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface AnnouncementCardProps {
  title: string;
  message: string;
  category: string;
  date: string;
  isNew?: boolean;
}

export const AnnouncementCard: React.FC<AnnouncementCardProps> = ({
  title,
  message,
  category,
  date,
  isNew = false,
}) => (
  <motion.div
    transition={{ duration: 0.15, ease: "easeOut" }}
    className="relative min-w-0 border border-line-dark bg-surface-1 p-5 text-bone sm:p-6"
  >
    <FrameTicks />
    <div className="mb-5 flex items-center justify-between gap-3 border-b border-line-dark pb-3">
      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
        Announcement
      </span>
      <div className="flex items-center gap-3">
        {isNew && (
          <span className="border border-ember bg-ember/10 px-2 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ember">
            NEW
          </span>
        )}
        <BrandMark size={28} className="text-bone" />
      </div>
    </div>
    <div className="space-y-4">
      <h2 className="type-novel break-words text-[clamp(1.5rem,4vw,2rem)] text-bone">
        {title}
      </h2>
      <p className="max-w-[68ch] whitespace-pre-wrap break-words text-sm leading-relaxed text-bone-2 sm:text-base">
        {message}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-dark pt-4">
        <span className="max-w-full break-words border border-line-dark px-2 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
          {category}
        </span>
        <span className="font-mono text-[11px] text-bone-2">{date}</span>
      </div>
    </div>
  </motion.div>
);

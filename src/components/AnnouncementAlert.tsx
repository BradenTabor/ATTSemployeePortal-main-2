import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Bell } from "lucide-react";
import { hasNewDataWithExpiry, setLastViewedWithTimestamp, STORAGE_KEYS } from "../lib/notifications";
import { logger } from "../lib/logger";

export default function AnnouncementAlert() {
  const [hasNew, setHasNew] = useState(false);
  const [latestDate, setLatestDate] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const checkForNewAnnouncements = async () => {
      try {
        const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/announcements`;
        const response = await fetch(apiUrl, {
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) return;

        const data = await response.json();

        if (data.announcements && data.announcements.length > 0) {
          const latest = data.announcements[0].date;

          setLatestDate(latest);

          if (latest) {
            const hasNewData = hasNewDataWithExpiry(
              latest,
              STORAGE_KEYS.LAST_VIEWED_ANNOUNCEMENT
            );
            setHasNew(hasNewData);
          }
        }
      } catch (error) {
        logger.error("Failed to check announcements:", error);
      }
    };

    checkForNewAnnouncements();

    const interval = setInterval(checkForNewAnnouncements, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  const handleClick = () => {
    if (latestDate) {
      setLastViewedWithTimestamp(latestDate, STORAGE_KEYS.LAST_VIEWED_ANNOUNCEMENT);
    }
    setHasNew(false);
    navigate("/announcements");
  };

  return (
    <AnimatePresence>
      {hasNew && <motion.button
        key="announcement-alert"
        type="button"
        aria-label="View new announcements"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        onClick={handleClick}
        className="fixed bottom-safe-20 right-5 z-[60] flex h-12 w-12 items-center justify-center border border-ember bg-surface-1 text-ember transition-colors hover:bg-ember/10 focus-visible:outline-ember motion-reduce:transition-none sm:bottom-8 sm:right-8"
      >
        <Bell className="w-5 h-5" />

        {hasNew && (
          <span className="absolute -top-3 right-0 border border-ember bg-surface-1 px-1 py-0.5 font-mono text-[11px] tracking-[0.12em] text-ember">
            NEW
          </span>
        )}
      </motion.button>}
    </AnimatePresence>
  );
}

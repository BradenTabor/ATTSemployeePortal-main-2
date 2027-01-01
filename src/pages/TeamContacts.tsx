import { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Phone, Mail, Search, Users, RefreshCw, ChevronDown } from "lucide-react";
import DashboardLayout from "../layouts/DashboardLayout";
import { useTeamContactsQuery, type TeamContact } from "../hooks/queries/useTeamContactsQuery";
import { getDeviceCapabilities } from "../lib/mobilePerf";

const ALL_ROLES = [
  { value: "", label: "All Roles" },
  { value: "employee", label: "Employee" },
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "mechanic", label: "Mechanic" },
  { value: "foreman", label: "Foreman" },
  { value: "general_foreman", label: "General Foreman" },
  { value: "safety_officer", label: "Safety Officer" },
] as const;

function formatRoleLabel(role: string): string {
  return role
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    const area = digits.slice(1, 4);
    const prefix = digits.slice(4, 7);
    const line = digits.slice(7);
    return `(${area}) ${prefix}-${line}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

const eyebrow = "font-mono text-[13px] uppercase tracking-[0.12em]";
const action = "flex min-h-11 min-w-0 items-center gap-3 border px-3 py-2 text-sm font-medium motion-safe:transition-colors";

function CornerTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={"pointer-events-none absolute inset-px " + (paper ? "text-ink" : "text-bone-2")}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function BlueprintTree() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 240 180" fill="none" className="h-full w-full text-blueprint">
      <g stroke="currentColor" strokeWidth="1">
        <path d="M20 16H220V164H20ZM20 54H220M20 126H220M64 16V164M176 16V164" strokeOpacity="0.2" />
        <path d="M120 8V172M12 90H228" strokeDasharray="2 5" strokeOpacity="0.35" />
        <path d="M56 112C32 99 42 69 65 66C58 41 87 28 104 41C116 15 149 25 153 46C178 35 203 61 188 81C211 98 194 122 172 121C150 143 125 126 104 136C86 123 66 133 56 112Z" strokeOpacity="0.3" transform="translate(5 5)" />
        <path d="M56 112C32 99 42 69 65 66C58 41 87 28 104 41C116 15 149 25 153 46C178 35 203 61 188 81C211 98 194 122 172 121C150 143 125 126 104 136C86 123 66 133 56 112Z" fill="var(--surface-1)" strokeOpacity="0.75" />
        <path d="M69 102C51 82 76 67 91 77C80 55 108 47 119 61C136 38 159 56 153 75C178 64 192 92 172 105C151 122 129 105 111 121C93 109 79 121 69 102Z" strokeOpacity="0.4" />
        <path d="M113 151L115 107L91 87M128 151L125 104L153 82M120 122V65M116 113L76 101M125 110L171 99M73 152H168" strokeOpacity="0.85" />
        <path d="M14 16H26M20 10V22M214 164H226M220 158V170" strokeOpacity="0.8" />
      </g>
    </svg>
  );
}

export default function TeamContacts() {
  const { data: contacts, isLoading, isError, refetch } = useTeamContactsQuery();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);

  useEffect(() => {
    const updateConnection = () => setIsOffline(!navigator.onLine);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  const filtered = useMemo(() => {
    if (!contacts) return [];
    let result = contacts;

    if (roleFilter) {
      result = result.filter((c) => c.role === roleFilter);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (c) =>
          c.full_name?.toLowerCase().includes(q) ||
          c.email?.toLowerCase().includes(q) ||
          c.phone_number?.includes(q)
      );
    }

    return result;
  }, [contacts, roleFilter, search]);

  return (
    <DashboardLayout title="Team Contacts" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-3 bg-void pb-8 pt-2 text-bone sm:space-y-8 sm:pt-6">
        <header className="relative grid min-h-[150px] min-w-0 items-center gap-3 border border-line-dark bg-surface-1 p-4 sm:grid-cols-[minmax(0,1fr)_clamp(9rem,20vw,15rem)] sm:gap-5 sm:px-6 sm:py-5">
          <CornerTicks />
          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2 text-bone-2 sm:mb-4">
              <p className={eyebrow + " flex items-center gap-2"}>
                <Users className="h-4 w-4" aria-hidden />01 / Team Directory
              </p>
              <span aria-hidden="true" className="pointer-events-none h-6 w-14 shrink-0 overflow-hidden sm:hidden"><span className="block h-12 w-16 -translate-y-3"><BlueprintTree /></span></span>
            </div>
            <h1 className="type-novel anim-ink-in text-[clamp(1.75rem,7.7vw,2rem)] sm:text-[clamp(2rem,4vw,3.25rem)]">
              ATTS Team <span className="type-editorial-alt">Contacts</span>
            </h1>
            <p className="mt-3 hidden max-w-xl text-sm leading-relaxed text-bone-2 sm:block">Tap a phone number or email to connect instantly</p>
            <p className="mt-2 border-t border-line-dark pt-2 text-[13px] text-bone-2 sm:mt-4 sm:pt-3 sm:text-sm">
              {contacts ? <><span className="type-numeric text-xl text-bone">{contacts.length}</span> {contacts.length === 1 ? "member" : "members"} in the active directory</> : isLoading ? "Loading the active directory…" : "Active team directory"}
            </p>
          </div>
          <figure className="pointer-events-none hidden min-w-0 sm:block" aria-hidden="true">
            <div className="h-36"><BlueprintTree /></div>
            <figcaption className={eyebrow + " mt-2 whitespace-nowrap text-center text-bone-2"}>Team / 01</figcaption>
          </figure>
        </header>

        {isOffline && (
          <aside role="status" className="flex items-start gap-3 border border-line-dark bg-surface-2 p-4 text-sm leading-relaxed text-bone-2">
            <span className="mt-1.5 h-2 w-2 shrink-0 bg-ember" aria-hidden="true" />
            <p><strong className="text-bone">You’re offline.</strong> You can search and filter any contacts already loaded. Calls may work with cellular service; directory updates and email delivery need an internet connection.</p>
          </aside>
        )}

        <section aria-label="Search and filter team contacts" className="relative border border-line-dark bg-surface-2 p-3 sm:p-5">
          <CornerTicks />
          <p className={eyebrow + " mb-3 text-bone-2 sm:mb-4"}>02 / Find your teammate</p>
          <div className="flex flex-col gap-2 sm:gap-4 md:flex-row md:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="team-contact-search" className="mb-1 block text-sm font-medium text-bone-2 sm:mb-2">Search contacts</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" aria-hidden />
                <input
                  id="team-contact-search"
                  type="text"
                  placeholder="Search by name, email, or phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="min-h-11 w-full min-w-0 rounded-none border border-line-dark bg-surface-1 py-2 pl-10 pr-3 text-base text-bone placeholder:text-bone/65 sm:min-h-12 sm:py-3 sm:text-sm"
                />
              </div>
            </div>
            <div className="min-w-0 md:w-56">
              <label htmlFor="team-contact-role" className="mb-1 block text-sm font-medium text-bone-2 sm:mb-2">Role</label>
              <div className="relative">
                <select
                  id="team-contact-role"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className={"min-h-11 w-full appearance-none rounded-none border py-2 pl-3 pr-10 text-base sm:min-h-12 sm:py-3 sm:text-sm " + (roleFilter ? "border-ember bg-ember/10 text-ember" : "border-line-dark bg-surface-1 text-bone")}
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r.value} value={r.value} className="bg-surface-1 text-bone">{r.label}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" aria-hidden />
              </div>
            </div>
          </div>
          {(search || roleFilter) && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-dark pt-3 text-sm text-bone-2">
              <span role="status">{filtered.length} result{filtered.length !== 1 ? "s" : ""}</span>
              <button type="button" onClick={() => { setSearch(""); setRoleFilter(""); }} className="min-h-11 border border-ember bg-ember/10 px-4 text-sm font-medium text-ember transition-colors hover:bg-ember/20 motion-reduce:transition-none">Clear</button>
            </div>
          )}
        </section>

        {isLoading && <SkeletonGrid />}

        {isError && (
          <div role="alert" className="relative flex flex-col items-start border border-danger bg-surface-1 p-5 sm:p-8">
            <CornerTicks />
            <RefreshCw className="mb-5 h-6 w-6 text-danger" aria-hidden />
            <h3 className="font-display text-2xl font-semibold tracking-tight">Unable to load contacts</h3>
            <p className="mb-5 mt-3 max-w-xl text-sm leading-relaxed text-bone-2">Something went wrong while fetching the team directory. Please check your connection and try again.</p>
            <button type="button" onClick={() => refetch()} className="inline-flex min-h-11 items-center gap-2 border border-ember bg-ember/10 px-5 py-3 text-sm font-semibold text-ember transition-colors hover:bg-ember/20 motion-reduce:transition-none">
              <RefreshCw className="h-4 w-4" aria-hidden />Retry
            </button>
          </div>
        )}

        {!isLoading && !isError && filtered.length === 0 && (
          <section role="status" className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <CornerTicks />
            <div className="mb-5 flex h-12 w-12 items-center justify-center border border-line-dark bg-surface-2">
              <Users className="h-6 w-6 text-bone-2" aria-hidden />
            </div>
            <h3 className="font-display text-2xl font-semibold tracking-tight">No teammates found</h3>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2">
              {search || roleFilter ? "Try adjusting your search or filter to find who you're looking for." : "No active team members are available right now."}
            </p>
            {search || roleFilter ? (
              <button type="button" onClick={() => { setSearch(""); setRoleFilter(""); }} className="mt-5 min-h-11 border border-ember bg-ember/10 px-4 py-3 text-sm font-semibold text-ember transition-colors hover:bg-ember/20 motion-reduce:transition-none">Clear search and filters</button>
            ) : (
              <button type="button" onClick={() => refetch()} className="mt-5 inline-flex min-h-11 items-center gap-2 border border-line-dark px-4 py-3 text-sm font-semibold transition-colors hover:border-ember hover:text-ember motion-reduce:transition-none"><RefreshCw className="h-4 w-4" aria-hidden />Refresh directory</button>
            )}
          </section>
        )}

        {!isLoading && !isError && filtered.length > 0 && (
          <section aria-label="Team contact directory">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line-dark pb-3 sm:mb-4 sm:gap-3 sm:pb-4">
              <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">People in the field</h2>
              <p className={eyebrow + " text-bone-2"}>03 / Contacts</p>
            </div>
            <div className="anim-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((contact, i) => (
                <ContactCard key={contact.id} contact={contact} index={i} animate={enableAnimations} />
              ))}
            </div>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}

function ContactAvatar({ contact }: { contact: TeamContact }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const name = contact.full_name?.trim() || contact.email?.split("@")[0] || "?";
  const words = name.split(/\s+/);
  const initials = (words.length > 1 ? words[0].charAt(0) + words[words.length - 1].charAt(0) : name.slice(0, 2)).toUpperCase();

  return (
    <div aria-hidden="true" className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-ink/25 bg-paper font-mono text-sm font-medium text-ink">
      {initials}
      {contact.avatar_url && contact.avatar_url !== failedUrl && (
        <img src={contact.avatar_url} alt="" loading="lazy" onError={() => setFailedUrl(contact.avatar_url)} className="absolute inset-0 h-full w-full object-cover" />
      )}
    </div>
  );
}

function ContactCard({ contact, index, animate }: { contact: TeamContact; index: number; animate: boolean }) {
  return (
    <motion.article
      initial={false}
      whileHover={animate ? { borderColor: "rgba(39,38,37,0.6)" } : undefined}
      transition={{ duration: animate ? 0.15 : 0 }}
      className="anim-lift relative min-w-0 border border-ink/25 bg-paper p-4 text-ink motion-safe:hover:!-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none sm:p-6"
    >
      <CornerTicks paper />
      <p className={eyebrow + " mb-3 border-b border-ink/20 pb-3 text-[#585650] sm:mb-5 sm:pb-4"}>Team / {String(index + 1).padStart(2, "0")}</p>
      <div className="mb-3 flex items-start gap-3 sm:mb-5">
        <ContactAvatar contact={contact} />
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-display text-xl font-semibold leading-tight tracking-tight">{contact.full_name || "Unnamed User"}</h3>
          <span className="mt-2 inline-flex max-w-full border border-ink/25 px-2 py-1 text-sm leading-relaxed text-[#585650]">{formatRoleLabel(contact.role)}</span>
        </div>
      </div>
      <div className="space-y-3">
        {contact.phone_number ? (
          <a href={"tel:" + contact.phone_number} className={action + " cta-paper"}>
            <Phone className="h-4 w-4 shrink-0" aria-hidden /><span className="min-w-0 break-all">{formatPhoneDisplay(contact.phone_number)}</span>
          </a>
        ) : (
          <div className="flex min-h-11 items-center gap-3 border border-dashed border-ink/30 px-3 py-3 text-sm text-[#585650]">
            <Phone className="h-4 w-4 shrink-0" aria-hidden /><span>Phone not available</span>
          </div>
        )}
        {contact.email ? (
          <a href={"mailto:" + contact.email} className={action + " cta-blueprint"}>
            <Mail className="h-4 w-4 shrink-0" aria-hidden /><span className="min-w-0 break-all">{contact.email}</span>
          </a>
        ) : (
          <div className="flex min-h-11 items-center gap-3 border border-dashed border-ink/30 px-3 py-3 text-sm text-[#585650]">
            <Mail className="h-4 w-4 shrink-0" aria-hidden /><span>Email not available</span>
          </div>
        )}
      </div>
    </motion.article>
  );
}

function SkeletonGrid() {
  return (
    <div role="status" aria-busy="true">
      <p className={eyebrow + " mb-4 text-bone-2"}>03 / Loading team contacts</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="relative border border-line-dark bg-surface-1 p-5 sm:p-6">
            <CornerTicks />
            <div className="mb-5 h-8 w-full border-b border-line-dark"><div className="h-3 w-24 bg-bone/20" /></div>
            <div className="mb-5 flex items-center gap-3">
              <div className="h-11 w-11 shrink-0 border border-line-dark bg-bone/15" />
              <div className="min-w-0 flex-1 space-y-3">
                <div className="h-5 w-3/4 bg-bone/20" />
                <div className="h-6 w-1/2 border border-line-dark bg-surface-2" />
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex h-12 items-center gap-3 border border-line-dark bg-surface-2 px-3"><div className="h-4 w-4 bg-bone/20" /><div className="h-3 w-1/2 bg-bone/20" /></div>
              <div className="flex h-12 items-center gap-3 border border-line-dark bg-surface-2 px-3"><div className="h-4 w-4 bg-bone/20" /><div className="h-3 w-2/3 bg-bone/20" /></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

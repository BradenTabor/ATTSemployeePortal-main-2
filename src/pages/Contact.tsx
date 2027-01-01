import { useMemo, useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Phone, Mail, MapPin, Headphones, Clock4, Send } from "lucide-react";
import DashboardLayout from "../layouts/DashboardLayout";
import { useAuth } from "../contexts/AuthContext";
import { useCreateContactRequest } from "../hooks/queries/useContactsQuery";
import { logger } from "../lib/logger";
import { getDeviceCapabilities } from "../lib/mobilePerf";

const COMPANY_EMAIL_REGEX = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

const CONTACT_CHANNELS = [
  {
    title: "General Management",
    owner: "Steve Curtis",
    phone: "(870) 280-9951",
    phoneHref: "tel:8702809951",
    email: "Steve@alltts.com",
    emailHref: "mailto:Steve@alltts.com",
  },
  {
    title: "Human Resources",
    owner: "Shane Flud",
    phone: "(870) 688-0398",
    phoneHref: "tel:8706880398",
    email: "Shane@alltts.com",
    emailHref: "mailto:Shane@alltts.com",
  },
  {
    title: "Safety & Field Ops",
    owner: "Braden Tabor",
    phone: "(870) 365-6644",
    phoneHref: "tel:8703656644",
    email: "bradenleetabor@gmail.com",
    emailHref: "mailto:bradenleetabor@gmail.com",
  },
];

const eyebrow = "font-mono text-[13px] uppercase tracking-[0.12em]";
const paperField = "min-h-11 w-full min-w-0 rounded-none border border-ink/30 bg-transparent px-4 py-3 text-base text-ink placeholder:text-ink/65 aria-[invalid=true]:border-danger";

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

export default function Contact() {
  const { user } = useAuth();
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

  return (
    <DashboardLayout title="Contact Management & HR" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-3 bg-void pb-8 pt-2 text-bone sm:space-y-8 sm:pt-6">
        <header className="relative grid min-h-[150px] min-w-0 items-center gap-3 border border-line-dark bg-surface-1 p-4 sm:grid-cols-[minmax(0,1fr)_clamp(9rem,20vw,15rem)] sm:gap-5 sm:px-6 sm:py-5">
          <CornerTicks />
          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2 text-bone-2 sm:mb-4">
              <p className={eyebrow + " flex items-center gap-2"}>
                <Headphones className="h-4 w-4" aria-hidden="true" />01 / People & Support
              </p>
              <span aria-hidden="true" className="pointer-events-none h-6 w-14 shrink-0 overflow-hidden sm:hidden"><span className="block h-12 w-16 -translate-y-3"><BlueprintTree /></span></span>
            </div>
            <h1 className="type-novel anim-ink-in max-w-[22ch] text-[clamp(1.75rem,7.7vw,2rem)] sm:text-[clamp(2rem,4vw,3.25rem)]">
              Connect with ATTS <span className="type-editorial-alt">leadership</span>
            </h1>
            <p className="mt-3 hidden max-w-xl text-sm leading-relaxed text-bone-2 sm:block">One touch to reach management, HR, or the safety desk</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-dark pt-2 text-[13px] text-bone-2 sm:mt-4 sm:pt-3 sm:text-sm">
              <p><span className="type-numeric text-lg text-bone">{String(CONTACT_CHANNELS.length).padStart(2, "0")}</span> direct contacts</p>
              <p className="flex items-center gap-2"><Clock4 className="h-4 w-4" aria-hidden="true" />7a–6p CT</p>
            </div>
          </div>
          <figure className="pointer-events-none hidden min-w-0 sm:block" aria-hidden="true">
            <div className="h-36"><BlueprintTree /></div>
            <figcaption className={eyebrow + " mt-2 whitespace-nowrap text-center text-bone-2"}>People / 01</figcaption>
          </figure>
        </header>

        {isOffline && (
          <aside role="status" className="flex items-start gap-3 border border-line-dark bg-surface-2 p-4 text-sm leading-relaxed text-bone-2">
            <span className="mt-1.5 h-2 w-2 shrink-0 bg-ember" aria-hidden="true" />
            <p><strong className="text-bone">You’re offline.</strong> Contact details remain available here. Calls may work with cellular service; sending messages, email delivery, and the HQ map need an internet connection.</p>
          </aside>
        )}

        <section className="relative border border-line-dark bg-surface-2 p-4 sm:p-6">
          <CornerTicks />
          <div className="flex flex-col justify-between gap-3 sm:gap-5 lg:flex-row lg:items-center">
            <div className="min-w-0">
              <p className={eyebrow + " mb-2 text-bone-2"}>02 / Quick access</p>
              <h2 className="font-display text-2xl font-semibold tracking-tight">ATTS Support Desk</h2>
              <p className="mt-2 text-sm leading-relaxed text-bone-2">We aim to respond to every message within one business day.</p>
            </div>
            <a href="mailto:shane@alltts.com" className="cta-blueprint cta-shape-leaf anim-glint inline-flex min-h-11 max-w-full items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold motion-safe:transition-colors">
              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="break-all">Email shane@alltts.com</span>
            </a>
          </div>
        </section>

        <section aria-label="Management and HR directory">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-line-dark pb-3 sm:mb-4 sm:gap-3 sm:pb-4">
            <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">Your points of contact</h2>
            <p className={eyebrow + " text-bone-2"}>03 / Directory</p>
          </div>
          <div className="anim-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {CONTACT_CHANNELS.map((channel, index) => (
              <article key={channel.title} className="anim-lift relative min-w-0 border border-ink/25 bg-paper p-4 text-ink motion-safe:hover:!-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none sm:p-6">
                <CornerTicks paper />
                <div className="mb-3 flex items-center justify-between gap-3 border-b border-ink/20 pb-3 sm:mb-5 sm:pb-4">
                  <p className={eyebrow + " text-[#585650]"}>Contact / {String(index + 1).padStart(2, "0")}</p>
                  <Headphones className="h-5 w-5 shrink-0" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-[#585650]">{channel.owner}</p>
                <h3 className="mt-1 font-display text-2xl font-semibold tracking-tight">{channel.title}</h3>
                <dl className="mt-3 space-y-2 text-sm sm:mt-6 sm:space-y-3">
                  <div>
                    <dt className="flex items-center gap-2 text-[#585650]"><Phone className="h-4 w-4" aria-hidden="true" />Phone</dt>
                    <dd><a href={channel.phoneHref} className="anim-underline-draw inline-flex min-h-11 items-center py-2 font-semibold underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ember motion-reduce:transition-none">{channel.phone}</a></dd>
                  </div>
                  <div className="border-t border-ink/20 pt-3">
                    <dt className="flex items-center gap-2 text-[#585650]"><Mail className="h-4 w-4" aria-hidden="true" />Email</dt>
                    <dd className="min-w-0"><a href={channel.emailHref} className="cta-blueprint cta-shape-leaf inline-flex min-h-11 max-w-full items-center break-all border px-3 py-2 font-semibold motion-safe:transition-colors">{channel.email}</a></dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </section>

        <ContactForm userId={user?.id ?? null} userEmail={user?.email ?? null} enableAnimations={enableAnimations} />
        <LazyMap />
      </div>
    </DashboardLayout>
  );
}

interface ContactFormProps {
  userId: string | null;
  userEmail: string | null;
  enableAnimations: boolean;
}

function ContactForm({ userId, userEmail, enableAnimations }: ContactFormProps) {
  const createContact = useCreateContactRequest();
  const [form, setForm] = useState(() => ({
    name: "",
    email: userEmail || "",
    topic: "general",
    message: "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle"
  );
  const [showConfetti, setShowConfetti] = useState(false);

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = "Please enter your first and last name.";
    if (!form.email.trim()) nextErrors.email = "Email is required.";
    if (form.email && !COMPANY_EMAIL_REGEX.test(form.email.trim())) {
      nextErrors.email = "Enter a valid company email (name@alltts.com).";
    }
    if (!form.message.trim()) nextErrors.message = "Tell us a little about the request.";
    return nextErrors;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setStatus("loading");
    try {
      await createContact.mutateAsync({
        name: form.name.trim(),
        email: form.email.trim(),
        topic: form.topic,
        message: form.message.trim(),
        ...(userId != null && { user_id: userId }),
        submitted_at: new Date().toISOString(),
      });

      setStatus("success");
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 2000);
      setForm({ name: "", email: "", topic: "general", message: "" });
    } catch (err) {
      logger.error("[Contact] failed to submit request", err);
      setStatus("error");
      setErrors({
        form: "Unable to send your message right now. Please try again or use the hotline.",
      });
      setTimeout(() => setStatus("idle"), 2500);
    }
  };

  return (
    <section className="relative space-y-6 border border-ink/25 bg-paper p-5 text-ink [--canopy-disabled-text:#585650] [--line-dark:rgba(39,38,37,0.32)] sm:p-8">
      <CornerTicks paper />
      <div className="border-b border-ink/20 pb-5">
        <p className={eyebrow + " mb-4 text-[#585650]"}>04 / Contact request</p>
        <h3 className="flex items-center gap-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          <Mail className="h-5 w-5 shrink-0" aria-hidden="true" />Send a note to the team
        </h3>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#585650]">We route requests automatically. Expect a confirmation email shortly after sending.</p>
      </div>
      {errors.form && (
        <p className="border border-danger p-3 text-sm leading-relaxed text-[#A62429]" role="alert">{errors.form}</p>
      )}
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="name" className="mb-2 block text-sm font-semibold">Full name</label>
            <input id="name" name="name" value={form.name} onChange={handleChange} className={paperField} placeholder="Jane Crewlead" aria-invalid={errors.name ? "true" : "false"} aria-describedby={errors.name ? "name-error" : undefined} />
            {errors.name && <p id="name-error" className="mt-2 text-sm text-[#A62429]">{errors.name}</p>}
          </div>
          <div className="min-w-0">
            <label htmlFor="email" className="mb-2 block text-sm font-semibold">Company email</label>
            <input id="email" name="email" type="email" value={form.email} onChange={handleChange} className={paperField} placeholder="name@alltts.com" aria-invalid={errors.email ? "true" : "false"} aria-describedby={errors.email ? "email-error" : undefined} />
            {errors.email && <p id="email-error" className="mt-2 text-sm text-[#A62429]">{errors.email}</p>}
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="topic" className="mb-2 block text-sm font-semibold">Topic</label>
            <select id="topic" name="topic" value={form.topic} onChange={handleChange} className={paperField + " [color-scheme:light]"}>
              <option value="general">General question</option>
              <option value="hr">Human Resources</option>
              <option value="safety">Safety or field ops</option>
              <option value="payroll">Payroll / benefits</option>
            </select>
          </div>
          <div className="border-l border-ink/25 pl-4 text-sm leading-relaxed text-[#585650] sm:pt-1">
            <p className="font-semibold text-ink">Response time</p>
            <p>Most messages see a reply in 24–48 hours.</p>
            <p className="mt-1">Emergencies? Call the hotline for immediate routing.</p>
          </div>
        </div>
        <div>
          <label htmlFor="message" className="mb-2 block text-sm font-semibold">Message</label>
          <textarea id="message" name="message" value={form.message} onChange={handleChange} rows={5} className={paperField} placeholder="Share details so we can route your request." aria-invalid={errors.message ? "true" : "false"} aria-describedby={errors.message ? "message-error" : undefined} />
          {errors.message && <p id="message-error" className="mt-2 text-sm text-[#A62429]">{errors.message}</p>}
        </div>
        <div className="relative">
          <button type="submit" disabled={status === "loading"} aria-label={status === "loading" ? "Sending message" : status === "success" ? "Message sent" : status === "error" ? "Retry sending message" : "Send message"} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-none border border-ember bg-ember px-4 py-3 text-sm font-semibold text-void transition-colors hover:bg-ember/90 disabled:border-dashed disabled:bg-transparent disabled:text-[#585650] motion-reduce:transition-none">
            {status === "loading" ? "Sending..." : status === "success" ? <span>Sent!</span> : status === "error" ? "Retry" : <><Send className="h-4 w-4" aria-hidden="true" />Send message</>}
          </button>
          {showConfetti && enableAnimations && <ConfettiBurst />}
        </div>
        {status === "success" && (
          <p className="flex items-start gap-2 text-sm leading-relaxed text-ink" role="status"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-verdant-500" aria-hidden="true" />Thanks! We&apos;ll confirm by email and follow up shortly.</p>
        )}
      </form>
    </section>
  );
}

// Generate confetti pieces once at module level to avoid impure function in render
function generateConfettiPieces() {
  return Array.from({ length: 14 }).map(() => ({
    left: Math.random() * 100,
    distance: 60 + Math.random() * 40,
    rotation: Math.random() * 160,
  }));
}

function ConfettiBurst() {
  const colors = ["#272625", "#585650", "#E0DED7"];
  // Use useState with lazy initializer to generate pieces once per mount
  const [pieces] = useState(() => generateConfettiPieces());

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((piece, index) => (
        <motion.span
          key={index}
          className="absolute block motion-reduce:hidden"
          style={{
            width: 6,
            height: 12,
            left: `${piece.left}%`,
            top: 0,
            backgroundColor: colors[index % colors.length],
          }}
          initial={{ opacity: 1, y: 0, rotate: 0 }}
          animate={{
            opacity: 0,
            y: piece.distance,
            rotate: piece.rotation,
          }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

function LazyMap() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={ref} className="relative space-y-5 border border-line-dark bg-surface-1 p-5 sm:p-8">
      <CornerTicks />
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-dark pb-4">
        <h3 className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight"><MapPin className="h-5 w-5" aria-hidden="true" />HQ map</h3>
        <p className={eyebrow + " text-bone-2"}>05 / Location</p>
      </div>
      {visible ? (
        <div className="h-72 w-full overflow-hidden border border-line-dark">
          <iframe title="ATTS HQ map" src="https://maps.google.com/maps?q=5399%20US-65%20Harrison%20AR%2072601&t=&z=13&ie=UTF8&iwloc=&output=embed" loading="lazy" className="h-full w-full" />
        </div>
      ) : (
        <div className="relative flex h-72 w-full items-center justify-center border border-line-dark bg-surface-2" role="status">
          <CornerTicks />
          <div className="space-y-4 text-center"><MapPin className="mx-auto h-8 w-8 text-blueprint" aria-hidden="true" /><p className="text-sm text-bone-2">HQ map loads as you scroll into view.</p></div>
        </div>
      )}
      <p className="text-sm leading-relaxed text-bone-2">Tap “Directions” inside the map to open in your default navigation app.</p>
    </section>
  );
}

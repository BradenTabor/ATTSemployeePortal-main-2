/**
 * StudyGuideProse
 *
 * Renders markdown study guide / safety doc content with clear visual hierarchy,
 * term–definition list styling, section separation, and improved scannability.
 * Paper document surface with editorial headings and reduced-motion-safe reveals.
 */

import React, { Children, isValidElement, useMemo } from "react";
import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";

const BASE = "min-w-0 max-w-none break-words";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 !m-0 text-ink-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function parseTermDefinition(children: React.ReactNode): React.ReactNode {
  const arr = Children.toArray(children);
  const out: React.ReactNode[] = [];
  let i = 0;
  while (i < arr.length) {
    const el = arr[i];
    if (isValidElement(el) && el.type === "strong") {
      const next = arr[i + 1];
      if (typeof next === "string" && next.startsWith(" — ")) {
        out.push(
          el,
          " — ",
          <span key={`def-${i}`} className="text-ink-2 font-normal">
            {next.slice(3)}
          </span>
        );
        i += 2;
        continue;
      }
    }
    out.push(el);
    i += 1;
  }
  return out.length ? out : children;
}

function buildProseComponents(prefersReducedMotion: boolean): Components {
  return {
  h1: ({ children, ...props }) => {
    const h1El = (
      <h2
        className={`${BASE} type-novel mb-6 text-[clamp(1.75rem,5vw,2.5rem)] text-ink`}
        {...props}
      >
        {children}
      </h2>
    );
    if (prefersReducedMotion) return h1El;
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
      >
        {h1El}
      </motion.div>
    );
  },
  h2: ({ children, ...props }) => (
    <h2
      className={`${BASE} type-novel mt-10 border-t border-line-light pt-6 text-2xl text-ink [&:first-of-type]:mt-0 [&:first-of-type]:border-t-0 [&:first-of-type]:pt-0`}
      {...props}
    >
      {children}
    </h2>
  ),
  h3: ({ children, ...props }) => (
    <h3
      className={`${BASE} type-novel mb-2 mt-6 text-xl text-ink`}
      {...props}
    >
      {children}
    </h3>
  ),
  p: ({ children, ...props }) => (
    <p
      className={`${BASE} mb-4 leading-relaxed text-ink-2`}
      {...props}
    >
      {children}
    </p>
  ),
  ul: ({ children, ...props }) => (
    <ul
      className={`${BASE} my-5 list-disc space-y-0 pl-6 marker:text-ink-2`}
      {...props}
    >
      {children}
    </ul>
  ),
  ol: ({ children, ...props }) => (
    <ol
      className={`${BASE} my-5 list-decimal space-y-0 pl-6 marker:font-semibold marker:text-ink-2`}
      {...props}
    >
      {children}
    </ol>
  ),
  li: ({ children, ...props }) => {
    const content = parseTermDefinition(children);
    return (
      <li
        className={`${BASE} border-b border-line-light py-3 pl-1 font-medium leading-relaxed text-ink-2 last:border-b-0 [&>strong]:font-semibold [&>strong]:text-ink`}
        {...props}
      >
        {content}
      </li>
    );
  },
  strong: ({ children, ...props }) => (
    <strong className="font-semibold text-ink" {...props}>
      {children}
    </strong>
  ),
  a: ({ href, children, ...props }) => (
    <a
      href={href}
      className="font-medium text-ink underline decoration-ember underline-offset-4 hover:decoration-2 focus-visible:outline-ember"
      {...props}
    >
      {children}
    </a>
  ),
  code: ({ children, ...props }) => (
    <code
      className="border border-line-light bg-paper-3 px-1.5 py-0.5 font-mono text-sm text-ink"
      {...props}
    >
      {children}
    </code>
  ),
  pre: ({ children, ...props }) => (
    <pre
      className="my-4 max-w-full overflow-x-auto border border-line-light bg-paper-3 px-4 py-3 font-mono text-sm text-ink"
      {...props}
    >
      {children}
    </pre>
  ),
  blockquote: ({ children, ...props }) => (
    <blockquote
      className="type-editorial-alt my-6 border-l border-line-light bg-paper-2 px-4 py-3 text-lg text-ink [&>p]:mb-0"
      {...props}
    >
      {children}
    </blockquote>
  ),
  table: ({ children, ...props }) => (
    <div className="my-6 max-w-full overflow-x-auto border border-line-light bg-paper">
      <table className="w-full text-sm" {...props}>
        {children}
      </table>
    </div>
  ),
  thead: ({ children, ...props }) => (
    <thead className="bg-paper-3" {...props}>
      {children}
    </thead>
  ),
  tbody: ({ children, ...props }) => (
    <tbody className="divide-y divide-line-light" {...props}>
      {children}
    </tbody>
  ),
  tr: ({ children, ...props }) => (
    <tr className="transition-colors hover:bg-paper-2" {...props}>
      {children}
    </tr>
  ),
  th: ({ children, ...props }) => (
    <th
      className="px-4 py-3 text-left font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink"
      {...props}
    >
      {children}
    </th>
  ),
  td: ({ children, ...props }) => (
    <td className="px-4 py-3 font-medium text-ink-2" {...props}>
      {children}
    </td>
  ),
  img: ({ src, alt, ...props }) => (
    <img
      src={src}
      alt={alt ?? ""}
      className="my-4 h-auto max-w-full border border-line-light"
      {...props}
    />
  ),
};
}

interface StudyGuideProseProps {
  markdown: string;
  prefersReducedMotion?: boolean;
}

export function StudyGuideProse({ markdown, prefersReducedMotion = true }: StudyGuideProseProps) {
  const components = useMemo(
    () => buildProseComponents(prefersReducedMotion),
    [prefersReducedMotion]
  );
  return (
    <article className={`relative mx-auto w-full max-w-[1320px] border border-line-light bg-paper px-5 py-6 text-ink sm:px-8 sm:py-8 ${BASE}`}>
      <FrameTicks />
      <ReactMarkdown components={components}>{markdown}</ReactMarkdown>
    </article>
  );
}

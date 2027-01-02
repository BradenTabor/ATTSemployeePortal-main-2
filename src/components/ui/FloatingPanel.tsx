import React, {
  useEffect,
  useRef,
} from "react"
import { createPortal } from "react-dom"
import { ArrowLeftIcon } from "lucide-react"
import { AnimatePresence, motion, MotionConfig, Variants } from "framer-motion"

import { cn } from "../../lib/utils"
import {
  FloatingPanelContext,
  useFloatingPanel,
  useFloatingPanelLogic,
} from "./useFloatingPanel"

const TRANSITION = {
  type: "spring" as const,
  bounce: 0.1,
  duration: 0.4,
}

interface FloatingPanelRootProps {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

export function FloatingPanelRoot({
  children,
  className,
  style,
}: FloatingPanelRootProps) {
  const floatingPanelLogic = useFloatingPanelLogic()

  // Check if className contains fixed positioning to avoid conflict with relative
  const hasFixedPosition = className?.includes('fixed')

  return (
    <FloatingPanelContext.Provider value={floatingPanelLogic}>
      <MotionConfig transition={TRANSITION} reducedMotion="user">
        <div 
          className={cn(!hasFixedPosition && "relative", className)} 
          style={style}
        >
          {children}
        </div>
      </MotionConfig>
    </FloatingPanelContext.Provider>
  )
}

interface FloatingPanelTriggerProps {
  children: React.ReactNode
  className?: string
  title: string
}

export function FloatingPanelTrigger({
  children,
  className,
  title,
}: FloatingPanelTriggerProps) {
  const { openFloatingPanel, uniqueId, setTitle } = useFloatingPanel()
  const triggerRef = useRef<HTMLButtonElement>(null)

  const handleClick = () => {
    if (triggerRef.current) {
      openFloatingPanel(triggerRef.current.getBoundingClientRect())
      setTitle(title)
    }
  }

  return (
    <motion.button
      ref={triggerRef}
      layoutId={`floating-panel-trigger-${uniqueId}`}
      className={cn(
        "flex min-h-11 min-w-11 items-center rounded-none border border-line-dark bg-surface-1 px-3 text-bone transition-colors hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none",
        className
      )}
      style={{ borderRadius: 0 }}
      onClick={handleClick}
      whileHover={{ opacity: 0.9 }}
      whileTap={{ opacity: 0.8 }}
      aria-haspopup="dialog"
      aria-expanded="false"
    >
      <motion.div
        layoutId={`floating-panel-label-container-${uniqueId}`}
        className="flex items-center"
      >
        <motion.span
          layoutId={`floating-panel-label-${uniqueId}`}
          className="font-mono text-[11px] font-medium uppercase tracking-[0.12em]"
        >
          {children}
        </motion.span>
      </motion.div>
    </motion.button>
  )
}

interface FloatingPanelContentProps {
  children: React.ReactNode
  className?: string
}

export function FloatingPanelContent({
  children,
  className,
}: FloatingPanelContentProps) {
  const { isOpen, closeFloatingPanel, uniqueId, triggerRect, title } =
    useFloatingPanel()
  const contentRef = useRef<HTMLDivElement>(null)

  // Lock body scroll when panel is open
  useEffect(() => {
    if (isOpen) {
      // Store original overflow style
      const originalOverflow = document.body.style.overflow
      const originalPaddingRight = document.body.style.paddingRight
      
      // Calculate scrollbar width to prevent layout shift
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
      
      // Lock scroll
      document.body.style.overflow = 'hidden'
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`
      }
      
      return () => {
        // Restore original styles
        document.body.style.overflow = originalOverflow
        document.body.style.paddingRight = originalPaddingRight
      }
    }
  }, [isOpen])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        contentRef.current &&
        !contentRef.current.contains(event.target as Node)
      ) {
        closeFloatingPanel()
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [closeFloatingPanel])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeFloatingPanel()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [closeFloatingPanel])

  // Calculate panel position - opens upward from bottom-left FAB
  // Accounts for iOS safe-area-insets (notch/home indicator)
  const getPanelPosition = () => {
    if (!triggerRect) {
      return { left: 16, bottom: 16 }
    }
    
    const panelWidth = 340
    const panelHeight = 400 // approximate max height
    const padding = 16
    
    // Get safe area inset if available (for iOS devices with notch/home indicator)
    // Note: This is computed at render time; CSS env() handles the actual value
    const safeAreaBottom = parseInt(
      getComputedStyle(document.documentElement)
        .getPropertyValue('--safe-area-inset-bottom') || '0'
    ) || 0
    
    // Position panel above the trigger, aligned to the left
    let left = triggerRect.left
    // Add safe area inset to ensure panel clears the home indicator
    let bottom = window.innerHeight - triggerRect.top + 12 + safeAreaBottom // 12px gap above trigger
    
    // Ensure panel doesn't overflow right edge
    if (left + panelWidth > window.innerWidth - padding) {
      left = window.innerWidth - panelWidth - padding
    }
    
    // Ensure panel doesn't overflow top
    if (bottom + panelHeight > window.innerHeight - padding) {
      bottom = window.innerHeight - panelHeight - padding
    }
    
    return { left, bottom }
  }

  const variants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
  }

  const position = getPanelPosition()

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div key={`floating-panel-overlay-${uniqueId}`}>
          {/* Backdrop prevents touch scroll propagation. */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[9998] bg-void/80 touch-none"
            onTouchMove={(e) => e.preventDefault()}
          />
          {/* Panel */}
          <motion.div
            ref={contentRef}
            layoutId={`floating-panel-${uniqueId}`}
            className={cn(
              "fixed z-[9999] flex max-h-[min(80dvh,calc(100dvh-40px))] w-[min(340px,calc(100vw-40px))] min-w-0 flex-col overflow-hidden rounded-none",
              "border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)]",
              // Ensure panel content can be scrolled
              "overscroll-contain",
              className
            )}
            style={{
              borderRadius: 0,
              left: `clamp(20px, ${position.left}px, max(20px, calc(100vw - 360px)))`,
              bottom: `clamp(20px, ${position.bottom}px, max(20px, calc(100dvh - 420px)))`,
              transformOrigin: "bottom left",
            }}
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={variants}
            transition={{ duration: 0.15 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`floating-panel-title-${uniqueId}`}
          >
            {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((corner) => (
              <span key={corner} aria-hidden="true" className={`pointer-events-none absolute z-10 h-2 w-2 border-bone/50 ${corner}`} />
            ))}
            
            <FloatingPanelTitle>{title}</FloatingPanelTitle>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

interface FloatingPanelTitleProps {
  children: React.ReactNode
}

function FloatingPanelTitle({ children }: FloatingPanelTitleProps) {
  const { uniqueId } = useFloatingPanel()

  return (
    <motion.div
      layoutId={`floating-panel-label-container-${uniqueId}`}
      className="border-b border-line-dark bg-surface-1 px-5 py-4"
    >
      <motion.div
        layoutId={`floating-panel-label-${uniqueId}`}
        className="type-novel break-words text-2xl text-bone"
        id={`floating-panel-title-${uniqueId}`}
      >
        {typeof children === 'string' ? (
          <>
            {children.slice(0, children.lastIndexOf(' ') + 1)}
            <span className="type-editorial-alt">{children.slice(children.lastIndexOf(' ') + 1)}</span>
          </>
        ) : children}
      </motion.div>
    </motion.div>
  )
}

interface FloatingPanelFormProps {
  children: React.ReactNode
  onSubmit?: (note: string) => void
  className?: string
}

export function FloatingPanelForm({
  children,
  onSubmit,
  className,
}: FloatingPanelFormProps) {
  const { note, closeFloatingPanel } = useFloatingPanel()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit?.(note)
    closeFloatingPanel()
  }

  return (
    <form
      className={cn("flex h-full min-h-0 min-w-0 flex-col bg-paper text-ink", className)}
      onSubmit={handleSubmit}
    >
      {children}
    </form>
  )
}

interface FloatingPanelLabelProps {
  children: React.ReactNode
  htmlFor: string
  className?: string
}

export function FloatingPanelLabel({
  children,
  htmlFor,
  className,
}: FloatingPanelLabelProps) {
  const { note } = useFloatingPanel()

  return (
    <motion.label
      htmlFor={htmlFor}
      style={{ opacity: note ? 0 : 1 }}
      className={cn(
        "mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2",
        className
      )}
    >
      {children}
    </motion.label>
  )
}

interface FloatingPanelTextareaProps {
  className?: string
  id?: string
}

export function FloatingPanelTextarea({
  className,
  id,
}: FloatingPanelTextareaProps) {
  const { note, setNote } = useFloatingPanel()

  return (
    <textarea
      id={id}
      className={cn(
        "h-full min-h-11 w-full resize-none rounded-none border border-line-light bg-paper px-4 py-3 text-base text-ink placeholder:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-60",
        className
      )}
      autoFocus
      value={note}
      onChange={(e) => setNote(e.target.value)}
      aria-label="Note input"
      placeholder="Enter your note..."
    />
  )
}

interface FloatingPanelHeaderProps {
  children: React.ReactNode
  className?: string
}

export function FloatingPanelHeader({
  children,
  className,
}: FloatingPanelHeaderProps) {
  return (
    <motion.div
      className={cn(
        "border-b border-line-dark bg-surface-1 px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2",
        className
      )}
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
    >
      {children}
    </motion.div>
  )
}

interface FloatingPanelBodyProps {
  children: React.ReactNode
  className?: string
}

export function FloatingPanelBody({
  children,
  className,
}: FloatingPanelBodyProps) {
  return (
    <motion.div
      className={cn(
        "min-h-0 min-w-0 overflow-y-auto overscroll-contain bg-paper p-4 text-ink [scrollbar-color:var(--ink-3)_var(--paper)]",
        className
      )}
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
    >
      {children}
    </motion.div>
  )
}

interface FloatingPanelFooterProps {
  children: React.ReactNode
  className?: string
}

export function FloatingPanelFooter({
  children,
  className,
}: FloatingPanelFooterProps) {
  return (
    <motion.div
      className={cn(
        "flex flex-wrap justify-between gap-3 border-t border-line-dark bg-surface-1 px-5 py-4 text-bone",
        // Add safe area padding for iOS home indicator
        "pb-[max(1rem,env(safe-area-inset-bottom,0px))]",
        className
      )}
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
    >
      {children}
    </motion.div>
  )
}

interface FloatingPanelCloseButtonProps {
  className?: string
}

export function FloatingPanelCloseButton({
  className,
}: FloatingPanelCloseButtonProps) {
  const { closeFloatingPanel } = useFloatingPanel()

  return (
    <motion.button
      type="button"
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-3 py-2 text-bone hover:bg-surface-2",
        "font-mono text-[11px] uppercase tracking-[0.12em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-60 motion-reduce:transition-none",
        className
      )}
      onClick={closeFloatingPanel}
      aria-label="Close floating panel"
      whileHover={{ opacity: 0.9 }}
      whileTap={{ opacity: 0.8 }}
    >
      <ArrowLeftIcon size={14} aria-hidden="true" />
      <span>Close</span>
    </motion.button>
  )
}

interface FloatingPanelSubmitButtonProps {
  className?: string
}

export function FloatingPanelSubmitButton({
  className,
}: FloatingPanelSubmitButtonProps) {
  return (
    <motion.button
      className={cn(
        "cta-shape-leaf relative ml-1 flex min-h-11 shrink-0 select-none items-center justify-center border border-ember bg-ember px-4 py-2 text-sm font-semibold text-void hover:bg-[#FF5A1F]",
        "transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:border-line-dark disabled:bg-surface-1 disabled:text-bone-3 motion-reduce:transition-none",
        className
      )}
      type="submit"
      aria-label="Submit note"
      whileTap={{ opacity: 0.8 }}
    >
      Submit
    </motion.button>
  )
}

interface FloatingPanelButtonProps {
  children: React.ReactNode
  onClick?: () => void
  className?: string
}

export function FloatingPanelButton({
  children,
  onClick,
  className,
}: FloatingPanelButtonProps) {
  return (
    <motion.button
      className={cn(
        "flex min-h-11 w-full min-w-0 items-center gap-3 rounded-none border border-line-light bg-paper px-4 py-3 text-left text-sm font-medium text-ink hover:bg-paper-2",
        "break-words transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-60 motion-reduce:transition-none",
        className
      )}
      onClick={onClick}
      whileHover={{ opacity: 0.9 }}
      whileTap={{ opacity: 0.8 }}
    >
      {children}
    </motion.button>
  )
}

// Named exports
export {
  FloatingPanelRoot as Root,
  FloatingPanelTrigger as Trigger,
  FloatingPanelContent as Content,
  FloatingPanelForm as Form,
  FloatingPanelLabel as Label,
  FloatingPanelTextarea as Textarea,
  FloatingPanelHeader as Header,
  FloatingPanelBody as Body,
  FloatingPanelFooter as Footer,
  FloatingPanelCloseButton as CloseButton,
  FloatingPanelSubmitButton as SubmitButton,
  FloatingPanelButton as Button,
}


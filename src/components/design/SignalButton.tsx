import type { ButtonHTMLAttributes, MouseEvent } from 'react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'ember' | 'outline' | 'ghost' | 'quiet';
type Size = 'sm' | 'md' | 'lg';

export type SignalButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  href?: string;
  loading?: boolean;
};

const BASE =
  'group relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap border font-body font-medium ' +
  'transition-colors duration-[var(--dur-base)] ease-[var(--ease-swift)] active:translate-y-px ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--verdant)] ' +
  'aria-disabled:pointer-events-none aria-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50';

const VARIANT_CLASS: Record<Variant, string> = {
  primary:
    'border-[var(--verdant)] bg-[var(--verdant)] text-[var(--void)] hover:border-[var(--verdant-bright)] hover:bg-[var(--verdant-bright)]',
  ember:
    'border-[var(--ember)] bg-[var(--ember)] text-[var(--void)] hover:bg-[var(--void)] hover:text-[var(--ember)] focus-visible:outline-[var(--ember)]',
  outline:
    'border-[var(--line-dark)] bg-transparent text-[var(--bone)] hover:border-[var(--verdant)] hover:text-[var(--verdant)]',
  ghost:
    'border-transparent bg-transparent text-[var(--bone)] hover:bg-[var(--surface-3)]',
  quiet:
    'border-transparent bg-transparent text-[var(--bone-3)] underline-offset-4 hover:text-[var(--bone)] hover:underline',
};

const SIZE_CLASS: Record<Size, string> = {
  sm: 'min-h-[44px] px-3 text-sm',
  md: 'min-h-[44px] px-5 text-base',
  lg: 'min-h-[56px] px-7 text-lg',
};

/** Square-cornered action control. Renders `<a>` when `href` is given. */
export function SignalButton({
  variant = 'primary',
  size = 'md',
  href,
  loading = false,
  className,
  children,
  disabled,
  type = 'button',
  onClick,
  ...rest
}: SignalButtonProps) {
  const classes = cn(BASE, VARIANT_CLASS[variant], SIZE_CLASS[size], className);
  const content = (
    <>
      {loading ? (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin border-2 border-current border-t-transparent"
          style={{ borderRadius: 'var(--radius-pill)' }}
        />
      ) : null}
      {children}
    </>
  );

  if (href !== undefined) {
    const inactive = Boolean(disabled) || loading;
    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
      if (inactive) {
        event.preventDefault();
        return;
      }
      onClick?.(event as unknown as MouseEvent<HTMLButtonElement>);
    };
    return (
      <a
        href={inactive ? undefined : href}
        className={classes}
        aria-disabled={inactive || undefined}
        aria-busy={loading || undefined}
        aria-label={rest['aria-label']}
        aria-describedby={rest['aria-describedby']}
        id={rest.id}
        title={rest.title}
        onClick={handleClick}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      {...rest}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={onClick}
    >
      {content}
    </button>
  );
}

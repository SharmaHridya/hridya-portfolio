import { ArrowUpRight } from 'lucide-react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn, isExternal } from '../../utils/format'

type Variant = 'primary' | 'secondary' | 'ghost'

const base =
  'group relative inline-flex items-center justify-center gap-2 text-[0.95rem] font-medium transition-colors duration-300 disabled:pointer-events-none disabled:opacity-50'

// Hairlines and type only: no fills, gradients or scaling.
const variants: Record<Variant, string> = {
  primary: 'rounded-sm border border-ink/80 px-5 py-2.5 text-ink hover:border-accent hover:text-accent',
  secondary: 'rounded-sm border border-line px-5 py-2.5 text-ink/85 hover:border-ink/60 hover:text-ink',
  ghost: 'px-0 py-1 text-ink underline decoration-line decoration-1 underline-offset-[6px] hover:text-accent hover:decoration-accent',
}

type ButtonProps = ComponentPropsWithoutRef<'button'> & { variant?: Variant; icon?: ReactNode }

export function Button({ variant = 'primary', className, children, icon, ...rest }: ButtonProps) {
  return (
    <button className={cn(base, variants[variant], className)} {...rest}>
      {children}
      {icon}
    </button>
  )
}

type LinkButtonProps = {
  href: string
  variant?: Variant
  className?: string
  children: ReactNode
  icon?: ReactNode
  download?: boolean
  onClick?: () => void
}

/** Renders an external <a> (new tab), a router <Link>, or an in-page anchor, depending on href. */
export function LinkButton({ href, variant = 'primary', className, children, icon, download, onClick }: LinkButtonProps) {
  const classes = cn(base, variants[variant], className)
  if (isExternal(href) || download || href.endsWith('.pdf')) {
    return (
      <a href={href} className={classes} target="_blank" rel="noopener noreferrer" download={download || undefined} onClick={onClick}>
        {children}
        {icon ?? <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    )
  }
  if (href.startsWith('/')) {
    return (
      <Link to={href} className={classes} onClick={onClick}>
        {children}
        {icon}
      </Link>
    )
  }
  return (
    <a href={href} className={classes} onClick={onClick}>
      {children}
      {icon}
    </a>
  )
}

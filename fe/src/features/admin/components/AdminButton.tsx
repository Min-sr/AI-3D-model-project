import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type To } from 'react-router-dom'

type Variant = 'primary' | 'outline' | 'ghost' | 'link'
type Size = 'default' | 'icon' | 'sm'

type CommonProps = {
  variant?: Variant
  size?: Size
  className?: string
  children?: ReactNode
}

type ButtonAsButton = CommonProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    to?: undefined
  }

type ButtonAsLink = CommonProps & {
  to: To
  onClick?: () => void
  type?: never
  disabled?: boolean
  'aria-label'?: string
}

export type AdminButtonProps = ButtonAsButton | ButtonAsLink

const variantClass: Record<Variant, string> = {
  primary: 'admin-btn-primary',
  outline: 'admin-btn-outline',
  ghost: 'admin-btn-ghost',
  link: 'admin-btn-link',
}

const sizeClass: Record<Size, string> = {
  default: '',
  icon: 'admin-btn-icon',
  sm: 'admin-btn-sm',
}

function classes(variant: Variant, size: Size, className?: string) {
  return ['admin-btn', variantClass[variant], sizeClass[size], className]
    .filter(Boolean)
    .join(' ')
}

export function AdminButton(props: AdminButtonProps) {
  const {
    variant = 'primary',
    size = 'default',
    className,
    children,
    ...rest
  } = props

  const cls = classes(variant, size, className)

  if ('to' in rest && rest.to !== undefined) {
    const { to, onClick, disabled, ...linkRest } = rest
    if (disabled) {
      return (
        <span className={`${cls} opacity-40 pointer-events-none`} {...linkRest}>
          {children}
        </span>
      )
    }
    return (
      <Link to={to} className={cls} onClick={onClick} {...linkRest}>
        {children}
      </Link>
    )
  }

  const { type = 'button', ...buttonRest } = rest as ButtonAsButton
  return (
    <button type={type} className={cls} {...buttonRest}>
      {children}
    </button>
  )
}

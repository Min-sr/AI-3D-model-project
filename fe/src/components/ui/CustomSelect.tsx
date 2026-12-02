import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

type ParsedItem =
  | { kind: 'group'; label: string }
  | {
      kind: 'option'
      value: string
      label: string
      disabled?: boolean
      optionIndex: number
    }

export interface CustomSelectProps {
  value?: string | number
  defaultValue?: string | number
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void
  children?: ReactNode
  disabled?: boolean
  className?: string
  variant?: 'default' | 'inline'
  hideChevron?: boolean
  id?: string
  name?: string
  placeholder?: string
  'aria-label'?: string
  title?: string
}

function extractNodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractNodeText).join('')
  if (React.isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children)
  }
  return ''
}

function parseSelectChildren(
  children: ReactNode,
  parentDisabled = false,
  cursor = { index: 0 }
): ParsedItem[] {
  const items: ParsedItem[] = []

  React.Children.forEach(children, (child) => {
    if (!child || typeof child === 'boolean') return
    if (!React.isValidElement<Record<string, unknown>>(child)) return

    if (child.type === React.Fragment) {
      items.push(
        ...parseSelectChildren(
          child.props.children as ReactNode,
          parentDisabled,
          cursor
        )
      )
      return
    }

    if (child.type === 'optgroup') {
      const groupLabel = String(child.props.label ?? '')
      const groupDisabled = Boolean(child.props.disabled) || parentDisabled
      if (groupLabel) {
        items.push({ kind: 'group', label: groupLabel })
      }
      items.push(
        ...parseSelectChildren(
          child.props.children as ReactNode,
          groupDisabled,
          cursor
        )
      )
      return
    }

    if (child.type === 'option') {
      const label = extractNodeText(child.props.children as ReactNode).trim()
      const rawValue = child.props.value
      const value =
        rawValue !== undefined && rawValue !== null ? String(rawValue) : label
      const optionIndex = cursor.index
      cursor.index += 1
      items.push({
        kind: 'option',
        value,
        label: label || value,
        disabled: Boolean(child.props.disabled) || parentDisabled,
        optionIndex,
      })
    }
  })

  return items
}

interface MenuCoords {
  top?: number
  bottom?: number
  left: number
  minWidth: number
  maxHeight: number
}

export function CustomSelect({
  value,
  defaultValue,
  onChange,
  children,
  disabled = false,
  className = '',
  variant = 'default',
  hideChevron = false,
  id,
  name,
  placeholder = '-- Chọn --',
  'aria-label': ariaLabel,
  title,
}: CustomSelectProps) {
  const listboxId = useId()
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const items = useMemo(() => parseSelectChildren(children), [children])
  const optionItems = useMemo(
    () =>
      items.filter(
        (item): item is Extract<ParsedItem, { kind: 'option' }> =>
          item.kind === 'option'
      ),
    [items]
  )

  const isControlled = value !== undefined
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() => {
    if (defaultValue !== undefined) return String(defaultValue)
    return optionItems[0]?.value ?? ''
  })

  const currentValue = isControlled ? String(value) : uncontrolledValue
  const selectedOption = optionItems.find((opt) => opt.value === currentValue)
  const displayLabel = selectedOption?.label ?? (placeholder || currentValue)

  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState<number>(-1)
  const [coords, setCoords] = useState<MenuCoords>({
    top: 0,
    left: 0,
    minWidth: 160,
    maxHeight: 260,
  })

  const updateCoords = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const minWidth = Math.min(Math.max(rect.width, 160), window.innerWidth - 16)
    const left =
      rect.left + minWidth > window.innerWidth - 8
        ? Math.max(8, rect.right - minWidth)
        : Math.max(8, rect.left)

    const spaceBelow = window.innerHeight - rect.bottom - 8
    const spaceAbove = rect.top - 8
    const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow
    const maxHeight = Math.max(
      140,
      Math.min(280, openUpward ? spaceAbove : spaceBelow)
    )

    if (openUpward) {
      setCoords({
        bottom: window.innerHeight - rect.top + 4,
        left,
        minWidth,
        maxHeight,
      })
    } else {
      setCoords({
        top: rect.bottom + 4,
        left,
        minWidth,
        maxHeight,
      })
    }
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    updateCoords()
  }, [open, updateCoords])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return
      }
      setOpen(false)
    }

    const handleScroll = (e: Event) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return
      updateCoords()
    }

    const handleResize = () => updateCoords()
    const handleCaptureKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', handleResize)
    window.addEventListener('keydown', handleCaptureKeyDown, true)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', handleCaptureKeyDown, true)
    }
  }, [open, updateCoords])

  const emitChange = (nextVal: string) => {
    if (!isControlled) {
      setUncontrolledValue(nextVal)
    }
    if (onChange) {
      const syntheticEvent = {
        target: { value: nextVal, name: name ?? '', id: id ?? '' },
        currentTarget: { value: nextVal, name: name ?? '', id: id ?? '' },
      } as React.ChangeEvent<HTMLSelectElement>
      onChange(syntheticEvent)
    }
    setOpen(false)
    triggerRef.current?.focus()
  }

  const toggleOpen = () => {
    if (disabled) return
    if (!open) {
      const selectedIdx = optionItems.findIndex(
        (opt) => opt.value === currentValue && !opt.disabled
      )
      setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0)
    }
    setOpen((prev) => !prev)
  }

  const moveActive = (delta: 1 | -1) => {
    if (optionItems.length === 0) return
    let next = activeIndex
    for (let step = 0; step < optionItems.length; step++) {
      next = (next + delta + optionItems.length) % optionItems.length
      if (!optionItems[next].disabled) {
        setActiveIndex(next)
        return
      }
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) {
        toggleOpen()
      } else {
        moveActive(1)
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) {
        toggleOpen()
      } else {
        moveActive(-1)
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open) {
        e.preventDefault()
        const target = optionItems[activeIndex]
        if (target && !target.disabled) {
          emitChange(target.value)
        }
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    } else if (e.key === 'Tab' && open) {
      setOpen(false)
    }
  }

  const triggerBaseClass =
    variant === 'inline'
      ? 'inline-flex items-center justify-between gap-2 bg-transparent border-0 p-0 text-[13px] font-medium text-gray-900 cursor-pointer outline-none disabled:opacity-50 disabled:cursor-not-allowed'
      : className
        ? `inline-flex items-center justify-between gap-2 text-left transition-colors outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`
        : 'inline-flex items-center justify-between gap-2 w-full px-3 py-[9px] text-[13px] text-gray-900 bg-white border border-gray-300 rounded-[6px] text-left outline-none transition-colors hover:border-gray-400 focus:border-gray-900 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'

  return (
    <>
      {name && <input type="hidden" name={name} value={currentValue} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        title={title}
        disabled={disabled}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        className={triggerBaseClass}
      >
        <span className="truncate">{displayLabel}</span>
        {!hideChevron && (
          <ChevronDown
            size={14}
            className={`shrink-0 text-gray-500 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        )}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              minWidth: coords.minWidth,
              maxWidth: 'min(92vw, 380px)',
              maxHeight: coords.maxHeight,
              zIndex: 95,
            }}
            className="bg-white border border-gray-200 rounded-md shadow-lg py-1 overflow-y-auto"
          >
            {items.map((item, idx) => {
              if (item.kind === 'group') {
                return (
                  <div
                    key={`grp-${idx}-${item.label}`}
                    className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400 bg-gray-50/70 select-none"
                  >
                    {item.label}
                  </div>
                )
              }

              const optIdx = item.optionIndex
              const isSelected = item.value === currentValue
              const isHighlighted = optIdx === activeIndex

              return (
                <button
                  key={`opt-${idx}-${item.value}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={item.disabled}
                  onMouseEnter={() => {
                    if (!item.disabled) setActiveIndex(optIdx)
                  }}
                  onClick={() => {
                    if (!item.disabled) emitChange(item.value)
                  }}
                  className={`w-full text-left px-3 py-2 text-xs sm:text-[13px] flex items-center justify-between gap-2 transition-colors ${
                    item.disabled
                      ? 'text-gray-300 cursor-not-allowed'
                      : isSelected
                        ? 'bg-gray-200/80 text-gray-900 font-medium cursor-pointer'
                        : isHighlighted
                          ? 'bg-gray-100 text-gray-900 cursor-pointer'
                          : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900 cursor-pointer'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  {isSelected && (
                    <Check size={13} className="shrink-0 text-gray-700" />
                  )}
                </button>
              )
            })}
          </div>,
          document.body
        )}
    </>
  )
}

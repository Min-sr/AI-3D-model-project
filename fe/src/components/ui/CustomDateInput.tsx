import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react'

export interface CustomDateInputProps {
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
  placeholder?: string
  disabled?: boolean
  className?: string
  'aria-label'?: string
  allowClear?: boolean
  showTime?: boolean
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const MONTH_NAMES = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
]

function splitDateTimeValue(val?: string): { ymd: string; hour: string; minute: string } {
  if (!val) return { ymd: '', hour: '00', minute: '00' }
  const trimmed = val.trim()
  const dtMatch = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})/.exec(trimmed)
  if (dtMatch) {
    return { ymd: dtMatch[1], hour: dtMatch[2], minute: dtMatch[3] }
  }
  const dMatch = /^(\d{4}-\d{2}-\d{2})$/.exec(trimmed)
  if (dMatch) {
    return { ymd: dMatch[1], hour: '00', minute: '00' }
  }
  return { ymd: '', hour: '00', minute: '00' }
}

function parseYmd(ymd?: string): { year: number; month: number; day: number } | null {
  if (!ymd) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim())
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2]) - 1
  const day = Number(m[3])
  if (month < 0 || month > 11 || day < 1 || day > 31) return null
  return { year, month, day }
}

function toYmd(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0')
  const dd = String(day).padStart(2, '0')
  return `${year}-${mm}-${dd}`
}

function formatDisplayDate(ymd: string, showTime = false, hour = '00', minute = '00'): string {
  const parsed = parseYmd(ymd)
  if (!parsed) return ''
  const base = `${String(parsed.day).padStart(2, '0')}/${String(parsed.month + 1).padStart(2, '0')}/${parsed.year}`
  return showTime ? `${base} ${hour}:${minute}` : base
}

function getTodayYmd(): string {
  const now = new Date()
  return toYmd(now.getFullYear(), now.getMonth(), now.getDate())
}

interface PopoverCoords {
  top?: number
  bottom?: number
  left: number
}

export function CustomDateInput({
  value,
  onChange,
  min,
  max,
  placeholder,
  disabled = false,
  className = '',
  'aria-label': ariaLabel,
  allowClear = false,
  showTime = false,
}: CustomDateInputProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)

  const todayYmd = useMemo(() => getTodayYmd(), [])
  const split = useMemo(() => splitDateTimeValue(value), [value])
  const datePart = split.ymd
  const parsedValue = useMemo(() => parseYmd(datePart), [datePart])

  const minYmd = useMemo(() => splitDateTimeValue(min).ymd || undefined, [min])
  const maxYmd = useMemo(() => splitDateTimeValue(max).ymd || undefined, [max])

  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState<number>(() => {
    if (parsedValue) return parsedValue.year
    const pMin = parseYmd(minYmd)
    if (pMin) return pMin.year
    return new Date().getFullYear()
  })
  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (parsedValue) return parsedValue.month
    const pMin = parseYmd(minYmd)
    if (pMin) return pMin.month
    return new Date().getMonth()
  })
  const [coords, setCoords] = useState<PopoverCoords>({ top: 0, left: 0 })

  const syncViewFromValue = useCallback(() => {
    const target = parsedValue || parseYmd(minYmd) || parseYmd(todayYmd)
    if (target) {
      setViewYear(target.year)
      setViewMonth(target.month)
    }
  }, [parsedValue, minYmd, todayYmd])

  const updateCoords = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const popoverWidth = 276
    const left =
      rect.left + popoverWidth > window.innerWidth - 8
        ? Math.max(8, rect.right - popoverWidth)
        : Math.max(8, rect.left)
    const spaceBelow = window.innerHeight - rect.bottom - 8
    const spaceAbove = rect.top - 8
    const openUpward = spaceBelow < 320 && spaceAbove > spaceBelow
    if (openUpward) {
      setCoords({ bottom: window.innerHeight - rect.top + 4, left })
    } else {
      setCoords({ top: rect.bottom + 4, left })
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
        popoverRef.current?.contains(target)
      ) {
        return
      }
      setOpen(false)
    }

    const handleScroll = (e: Event) => {
      if (popoverRef.current && popoverRef.current.contains(e.target as Node)) return
      updateCoords()
    }

    const handleResize = () => updateCoords()
    const handleKey = (e: KeyboardEvent) => {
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
    window.addEventListener('keydown', handleKey, true)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', handleKey, true)
    }
  }, [open, updateCoords])

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1)
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstOfMonth.getDay() + 6) % 7
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate()

    const cells: { ymd: string; day: number; inMonth: boolean }[] = []

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i
      const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear
      cells.push({ ymd: toYmd(prevYear, prevMonth, d), day: d, inMonth: false })
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ ymd: toYmd(viewYear, viewMonth, d), day: d, inMonth: true })
    }

    const remainder = cells.length % 7
    if (remainder !== 0) {
      const needed = 7 - remainder
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear
      for (let d = 1; d <= needed; d++) {
        cells.push({ ymd: toYmd(nextYear, nextMonth, d), day: d, inMonth: false })
      }
    }

    return cells
  }, [viewYear, viewMonth])

  const isDisabledDay = (ymd: string) => {
    if (minYmd && ymd < minYmd) return true
    if (maxYmd && ymd > maxYmd) return true
    return false
  }

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const emitDateTime = (nextYmd: string, nextHour = split.hour, nextMinute = split.minute) => {
    if (!nextYmd) {
      onChange('')
      return
    }
    onChange(showTime ? `${nextYmd}T${nextHour}:${nextMinute}` : nextYmd)
  }

  const handleTimeInput = (part: 'hour' | 'minute', raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2)
    const num = digits ? Number(digits) : 0
    const clamped =
      part === 'hour' ? Math.min(23, Math.max(0, num)) : Math.min(59, Math.max(0, num))
    const padded = String(clamped).padStart(2, '0')
    const baseYmd = datePart || todayYmd
    if (part === 'hour') {
      emitDateTime(baseYmd, padded, split.minute)
    } else {
      emitDateTime(baseYmd, split.hour, padded)
    }
  }

  const resolvedPlaceholder = placeholder ?? (showTime ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy')
  const formatted = formatDisplayDate(datePart, showTime, split.hour, split.minute)
  const canPickToday = !isDisabledDay(todayYmd)

  const isFullWidth = className.includes('w-full')

  return (
    <>
      <div
        className={
          isFullWidth
            ? 'relative flex items-center w-full'
            : 'relative inline-flex items-center'
        }
      >
        <button
          ref={triggerRef}
          type="button"
          aria-label={ariaLabel}
          aria-expanded={open}
          disabled={disabled}
          onClick={() => {
            if (disabled) return
            if (!open) syncViewFromValue()
            setOpen((prev) => !prev)
          }}
          className={`inline-flex items-center justify-between gap-2 bg-white border border-gray-300 rounded text-xs text-left outline-none transition-colors hover:border-gray-400 focus:border-gray-900 disabled:opacity-50 disabled:cursor-not-allowed ${
            className || 'h-[34px] px-2.5 min-w-[126px]'
          }`}
        >
          <span className={formatted ? 'text-gray-900 font-medium tabular-nums' : 'text-gray-400'}>
            {formatted || resolvedPlaceholder}
          </span>
          <Calendar size={14} className="text-gray-500 shrink-0" />
        </button>

        {allowClear && value && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Xóa ngày"
            className="ml-1 p-1 text-gray-400 hover:text-gray-800 rounded"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: 276,
              zIndex: 95,
            }}
            className="bg-white border border-gray-200 rounded-lg shadow-xl p-3 text-gray-900 select-none"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <button
                type="button"
                onClick={goPrevMonth}
                className="p-1.5 rounded text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                aria-label="Tháng trước"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="text-xs font-semibold text-gray-900 tracking-wide">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                className="p-1.5 rounded text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                aria-label="Tháng sau"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[10px] font-semibold uppercase text-gray-400 py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell) => {
                const isSelected = datePart === cell.ymd
                const isToday = todayYmd === cell.ymd
                const cellDisabled = isDisabledDay(cell.ymd)

                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    disabled={cellDisabled}
                    onClick={() => {
                      if (cellDisabled) return
                      emitDateTime(cell.ymd)
                      if (!showTime) {
                        setOpen(false)
                        triggerRef.current?.focus()
                      }
                    }}
                    className={`h-8 w-full rounded text-xs flex items-center justify-center transition-colors ${
                      cellDisabled
                        ? 'text-gray-300 cursor-not-allowed'
                        : isSelected
                          ? 'bg-[#7f0019] text-white font-semibold'
                          : isToday
                            ? 'border border-gray-400 text-gray-900 font-semibold hover:bg-gray-100'
                            : cell.inMonth
                              ? 'text-gray-800 hover:bg-gray-100'
                              : 'text-gray-400 hover:bg-gray-100'
                    }`}
                  >
                    {cell.day}
                  </button>
                )
              })}
            </div>

            {showTime && (
              <div className="mt-2.5 pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
                <span className="text-gray-600 font-medium">Giờ : Phút</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={23}
                    aria-label="Giờ"
                    value={Number(split.hour)}
                    onChange={(e) => handleTimeInput('hour', e.target.value)}
                    className="w-12 px-1.5 py-1 text-center border border-gray-300 rounded text-xs bg-white text-gray-900 outline-none focus:border-gray-900 tabular-nums"
                  />
                  <span className="font-semibold text-gray-500">:</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    aria-label="Phút"
                    value={Number(split.minute)}
                    onChange={(e) => handleTimeInput('minute', e.target.value)}
                    className="w-12 px-1.5 py-1 text-center border border-gray-300 rounded text-xs bg-white text-gray-900 outline-none focus:border-gray-900 tabular-nums"
                  />
                </div>
              </div>
            )}

            <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={!value}
                onClick={() => {
                  onChange('')
                  setOpen(false)
                  triggerRef.current?.focus()
                }}
                className="text-gray-500 hover:text-gray-900 disabled:opacity-40 cursor-pointer"
              >
                Xóa
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={!canPickToday}
                  onClick={() => {
                    if (!canPickToday) return
                    const now = new Date()
                    const hh = String(now.getHours()).padStart(2, '0')
                    const mm = String(now.getMinutes()).padStart(2, '0')
                    emitDateTime(todayYmd, hh, mm)
                    if (!showTime) {
                      setOpen(false)
                      triggerRef.current?.focus()
                    }
                  }}
                  className="font-medium text-[#7f0019] hover:text-[#5c0013] disabled:opacity-40 cursor-pointer"
                >
                  {showTime ? 'Hiện tại' : 'Hôm nay'}
                </button>
                {showTime && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      triggerRef.current?.focus()
                    }}
                    className="px-2.5 py-1 rounded bg-gray-900 text-white font-medium hover:bg-gray-800 cursor-pointer"
                  >
                    Xong
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}

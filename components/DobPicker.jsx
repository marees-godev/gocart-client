'use client'

import React, { useState, useEffect, useRef, useMemo } from 'react'
import { Calendar, ChevronLeft, ChevronRight, ChevronDown, X, Sparkles } from 'lucide-react'

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
]
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const FULL_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function parseDob(value) {
    if (!value || typeof value !== 'string') return null
    const parts = value.split('-')
    if (parts.length !== 3) return null
    const y = Number(parts[0])
    const m = Number(parts[1])
    const d = Number(parts[2])
    if (!y || !m || !d) return null
    return { year: y, month: m - 1, day: d }
}

function formatReadableDob(parsed) {
    if (!parsed) return ''
    return `${parsed.day} ${SHORT_MONTHS[parsed.month]} ${parsed.year}`
}

function computeAge(parsed) {
    if (!parsed) return null
    const today = new Date()
    let age = today.getFullYear() - parsed.year
    const mDiff = today.getMonth() - parsed.month
    if (mDiff < 0 || (mDiff === 0 && today.getDate() < parsed.day)) {
        age--
    }
    return age >= 0 && age < 130 ? age : null
}

export default function DobPicker({ value, onChange, minYear = 1920 }) {
    const today = useMemo(() => new Date(), [])
    const currentYear = today.getFullYear()
    const parsed = useMemo(() => parseDob(value), [value])
    const age = useMemo(() => computeAge(parsed), [parsed])

    const [open, setOpen] = useState(false)
    const [view, setView] = useState(() => (parsed ? 'day' : 'year'))
    const [viewYear, setViewYear] = useState(() => parsed?.year || 2000)
    const [viewMonth, setViewMonth] = useState(() => parsed?.month ?? 0)
    const [selectedDecade, setSelectedDecade] = useState(() => {
        const base = parsed?.year || 2000
        return Math.floor(base / 10) * 10
    })

    const containerRef = useRef(null)

    useEffect(() => {
        if (parsed) {
            setViewYear(parsed.year)
            setViewMonth(parsed.month)
            setSelectedDecade(Math.floor(parsed.year / 10) * 10)
        }
    }, [parsed])

    useEffect(() => {
        if (!open) return
        const handleOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false)
            }
        }
        const handleKey = (e) => {
            if (e.key === 'Escape') setOpen(false)
        }
        document.addEventListener('mousedown', handleOutside)
        document.addEventListener('keydown', handleKey)
        return () => {
            document.removeEventListener('mousedown', handleOutside)
            document.removeEventListener('keydown', handleKey)
        }
    }, [open])

    const decades = useMemo(() => {
        const list = []
        const topDecade = Math.floor(currentYear / 10) * 10
        for (let d = topDecade; d >= 1960; d -= 10) {
            list.push({ label: `${d}s`, value: d })
        }
        list.push({ label: '1920–59', value: 1920 })
        return list
    }, [currentYear])

    const visibleYears = useMemo(() => {
        if (selectedDecade === 1920) {
            return Array.from({ length: 1959 - minYear + 1 }, (_, i) => 1959 - i)
        }
        const start = Math.min(currentYear, selectedDecade + 9)
        const end = Math.max(minYear, selectedDecade)
        const arr = []
        for (let y = start; y >= end; y--) arr.push(y)
        return arr
    }, [selectedDecade, currentYear, minYear])

    const calendarCells = useMemo(() => {
        const firstDay = new Date(viewYear, viewMonth, 1).getDay()
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
        const cells = []
        for (let i = 0; i < firstDay; i++) cells.push(null)
        for (let d = 1; d <= daysInMonth; d++) cells.push(d)
        return cells
    }, [viewYear, viewMonth])

    const isFutureDay = (y, m, d) => {
        if (y > currentYear) return true
        if (y === currentYear && m > today.getMonth()) return true
        if (y === currentYear && m === today.getMonth() && d > today.getDate()) return true
        return false
    }

    const handleSelectDay = (day) => {
        if (!day || isFutureDay(viewYear, viewMonth, day)) return
        const mm = String(viewMonth + 1).padStart(2, '0')
        const dd = String(day).padStart(2, '0')
        onChange?.(`${viewYear}-${mm}-${dd}`)
        setOpen(false)
    }

    const handlePrevMonth = () => {
        if (viewMonth === 0) {
            if (viewYear > minYear) {
                setViewYear((y) => y - 1)
                setViewMonth(11)
            }
        } else {
            setViewMonth((m) => m - 1)
        }
    }

    const handleNextMonth = () => {
        if (viewMonth === 11) {
            if (viewYear < currentYear) {
                setViewYear((y) => y + 1)
                setViewMonth(0)
            }
        } else if (viewYear < currentYear || viewMonth < today.getMonth()) {
            setViewMonth((m) => m + 1)
        }
    }

    const toggleOpen = () => {
        if (!open) {
            setView(parsed ? 'day' : 'year')
        }
        setOpen((prev) => !prev)
    }

    const weekdayLabel = parsed
        ? FULL_WEEKDAYS[new Date(parsed.year, parsed.month, parsed.day).getDay()]
        : null

    return (
        <div ref={containerRef} className="relative w-full min-w-[300px]">
            {/* Trigger Field */}
            <div
                role="button"
                tabIndex={0}
                onClick={toggleOpen}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        toggleOpen()
                    }
                }}
                className={`w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl border bg-white dark:bg-[#22211F] transition cursor-pointer select-none ${open
                        ? 'border-[#9A7D52] dark:border-[#B49A70] ring-2 ring-[#B49A70]/20'
                        : 'border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52]/60 dark:hover:border-[#B49A70]/60'
                    }`}
            >
                {/* Calendar Icon */}
                <span className={`size-7 rounded-lg flex items-center justify-center shrink-0 ${parsed
                        ? 'bg-[#1C1B19] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716]'
                        : 'bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#9A7D52] dark:text-[#B49A70] border border-[#E4DFD6] dark:border-[#393630]'
                    }`}>
                    <Calendar size={16} />
                </span>

                {/* DOB Content */}
                <div className="flex items-center flex-1 min-w-0">
                    {parsed ? (
                        <>
                            <span className="text-sm font-semibold tracking-wide text-[#1C1B19] dark:text-[#F0EEE9] whitespace-nowrap">
                                {`${String(parsed.day).padStart(2, '0')} ${MONTHS[parsed.month]} ${parsed.year}`}
                            </span>

                            {age !== null && (
                                <span className="ml-auto px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#9A7D52] dark:text-[#B49A70] border border-[#E4DFD6] dark:border-[#393630] shrink-0">
                                    {age} yrs
                                </span>
                            )}
                        </>
                    ) : (
                        <span className="text-sm text-slate-400">
                            Select your date of birth
                        </span>
                    )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                    {parsed && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation()
                                onChange?.('')
                                setView('year')
                            }}
                            aria-label="Clear date of birth"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        >
                            <X size={15} />
                        </button>
                    )}

                    <ChevronDown
                        size={17}
                        className={`text-slate-400 transition-transform duration-200 ${open ? 'rotate-180 text-emerald-600' : ''
                            }`}
                    />
                </div>
            </div>

            {/* Branded Interactive Calendar Popover */}
            {open && (
                <div className="absolute left-0 mt-2 w-full min-w-[310px] sm:w-[340px] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                    {/* GoCart Branded Dark Header */}
                    <div className="bg-gradient-to-r from-neutral-950 via-slate-900 to-green-950 text-white px-4 py-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-[10px] uppercase tracking-wider font-bold text-green-400 flex items-center gap-1">
                                    <Sparkles size={10} /> Date of Birth
                                </p>
                                <p className="text-base font-bold tracking-tight text-white mt-0.5">
                                    {parsed ? formatReadableDob(parsed) : `${SHORT_MONTHS[viewMonth]} ${viewYear}`}
                                </p>
                                {weekdayLabel && age !== null && (
                                    <p className="text-[11px] text-slate-300">
                                        {weekdayLabel} • {age} years old
                                    </p>
                                )}
                            </div>

                            {view === 'day' && (
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={handlePrevMonth}
                                        aria-label="Previous month"
                                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                                    >
                                        <ChevronLeft size={15} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleNextMonth}
                                        aria-label="Next month"
                                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                                    >
                                        <ChevronRight size={15} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Segmented Step Switcher */}
                        <div className="grid grid-cols-3 gap-1 bg-white/10 p-1 rounded-xl text-[11px] font-bold">
                            <button
                                type="button"
                                onClick={() => setView('year')}
                                className={`py-1.5 rounded-lg transition cursor-pointer ${view === 'year'
                                    ? 'bg-green-600 text-white shadow-xs'
                                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                                    }`}
                            >
                                Year ({viewYear})
                            </button>
                            <button
                                type="button"
                                onClick={() => setView('month')}
                                className={`py-1.5 rounded-lg transition cursor-pointer ${view === 'month'
                                    ? 'bg-green-600 text-white shadow-xs'
                                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                                    }`}
                            >
                                {SHORT_MONTHS[viewMonth]}
                            </button>
                            <button
                                type="button"
                                onClick={() => setView('day')}
                                className={`py-1.5 rounded-lg transition cursor-pointer ${view === 'day'
                                    ? 'bg-green-600 text-white shadow-xs'
                                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                                    }`}
                            >
                                {parsed ? `Day ${parsed.day}` : 'Day'}
                            </button>
                        </div>
                    </div>

                    <div className="p-4">
                        {/* View 1: Decade Chips + Year Grid */}
                        {view === 'year' && (
                            <div className="space-y-3">
                                <div className="flex flex-wrap gap-1.5">
                                    {decades.map((dec) => {
                                        const active =
                                            dec.value === 1920
                                                ? selectedDecade < 1960
                                                : selectedDecade === dec.value
                                        return (
                                            <button
                                                key={dec.label}
                                                type="button"
                                                onClick={() => setSelectedDecade(dec.value)}
                                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${active
                                                    ? 'bg-slate-900 text-white shadow-2xs'
                                                    : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                                                    }`}
                                            >
                                                {dec.label}
                                            </button>
                                        )
                                    })}
                                </div>

                                <div className="grid grid-cols-5 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                                    {visibleYears.map((y) => {
                                        const isSelected = y === viewYear
                                        return (
                                            <button
                                                key={y}
                                                type="button"
                                                onClick={() => {
                                                    setViewYear(y)
                                                    setView('month')
                                                }}
                                                className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${isSelected
                                                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                                                    : 'bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                                                    }`}
                                            >
                                                {y}
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {/* View 2: Month Grid */}
                        {view === 'month' && (
                            <div className="grid grid-cols-3 gap-2">
                                {MONTHS.map((mName, idx) => {
                                    const isFutureMonth = viewYear === currentYear && idx > today.getMonth()
                                    const isSelected = idx === viewMonth
                                    return (
                                        <button
                                            key={mName}
                                            type="button"
                                            disabled={isFutureMonth}
                                            onClick={() => {
                                                setViewMonth(idx)
                                                setView('day')
                                            }}
                                            className={`py-2.5 rounded-xl text-xs font-semibold transition ${isFutureMonth
                                                ? 'text-slate-300 bg-slate-50/50 cursor-not-allowed'
                                                : isSelected
                                                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25 cursor-pointer'
                                                    : 'bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer'
                                                }`}
                                        >
                                            {mName.slice(0, 3)}
                                        </button>
                                    )
                                })}
                            </div>
                        )}

                        {/* View 3: Calendar Day Grid */}
                        {view === 'day' && (
                            <div>
                                <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
                                    {WEEKDAYS.map((wd) => (
                                        <span key={wd} className="text-[10px] font-bold uppercase text-slate-400">
                                            {wd}
                                        </span>
                                    ))}
                                </div>
                                <div className="grid grid-cols-7 gap-1 text-center">
                                    {calendarCells.map((day, idx) => {
                                        if (!day) return <span key={`empty-${idx}`} />
                                        const disabled = isFutureDay(viewYear, viewMonth, day)
                                        const isSelected =
                                            parsed &&
                                            parsed.year === viewYear &&
                                            parsed.month === viewMonth &&
                                            parsed.day === day
                                        return (
                                            <button
                                                key={day}
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => handleSelectDay(day)}
                                                className={`h-8 rounded-xl text-xs font-semibold transition ${disabled
                                                    ? 'text-slate-300 cursor-not-allowed'
                                                    : isSelected
                                                        ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25 cursor-pointer'
                                                        : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer'
                                                    }`}
                                            >
                                                {day}
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Footer */}
                        <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 text-[11px]">
                            <button
                                type="button"
                                onClick={() => {
                                    onChange?.('')
                                    setView('year')
                                }}
                                className="font-medium text-slate-400 hover:text-rose-600 transition cursor-pointer"
                            >
                                Reset
                            </button>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold transition cursor-pointer"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

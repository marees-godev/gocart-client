'use client'

import React, { useState, useRef, useEffect } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { OriginAwareMenu, CrossfadeIcon } from './motion'

/**
 * CustomSelect - Modern, accessible dropdown replacing native <select>
 * @param {Array<{value: string, label: string, disabled?: boolean}>} options
 * @param {string} value
 * @param {(val: string) => void} onChange
 * @param {'pill' | 'field'} variant
 * @param {string} placeholder
 * @param {string} className
 * @param {boolean} disabled
 */
export default function CustomSelect({
    options = [],
    value = '',
    onChange,
    variant = 'field',
    placeholder = 'Select an option...',
    className = '',
    disabled = false,
}) {
    const [open, setOpen] = useState(false)
    const containerRef = useRef(null)

    const selectedOption = options.find((opt) => String(opt.value) === String(value))

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false)
            }
        }
        const handleEscape = (e) => {
            if (e.key === 'Escape') setOpen(false)
        }
        document.addEventListener('mousedown', handleClickOutside)
        document.addEventListener('keydown', handleEscape)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('keydown', handleEscape)
        }
    }, [])

    const triggerClasses =
        variant === 'pill'
            ? 'px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-300 text-xs font-semibold text-slate-700 shadow-2xs'
            : 'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 text-xs font-medium text-slate-700 shadow-2xs'

    return (
        <div ref={containerRef} className={`relative inline-block ${variant === 'field' ? 'w-full' : ''} ${className}`}>
            <button
                type="button"
                disabled={disabled}
                onClick={() => !disabled && setOpen((prev) => !prev)}
                className={`flex items-center justify-between gap-2.5 motion-press outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${triggerClasses} ${
                    open ? 'border-emerald-500 ring-4 ring-emerald-500/10' : ''
                }`}
            >
                <span className={`truncate ${selectedOption ? 'text-slate-800' : 'text-slate-400'}`}>
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <ChevronDown
                    size={14}
                    className={`text-slate-400 shrink-0 transition-transform duration-200 ${open ? 'rotate-180 text-emerald-600' : ''}`}
                />
            </button>

            <OriginAwareMenu
                open={open}
                onClose={() => setOpen(false)}
                origin="top"
                className="absolute right-0 left-0 min-w-full w-max max-w-xs mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 z-50 max-h-64 overflow-y-auto"
            >
                {options.length === 0 ? (
                    <div className="px-3.5 py-2 text-xs text-slate-400">No options</div>
                ) : (
                    options.map((opt) => {
                        const isSelected = String(opt.value) === String(value)
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                disabled={opt.disabled}
                                onClick={() => {
                                    if (opt.disabled) return
                                    onChange?.(opt.value)
                                    setOpen(false)
                                }}
                                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between gap-2 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                    isSelected
                                        ? 'bg-emerald-50 text-emerald-800 font-bold'
                                        : 'text-slate-700 hover:bg-slate-50 font-medium'
                                }`}
                            >
                                <span className="leading-snug">{opt.label}</span>
                                {isSelected && (
                                    <CrossfadeIcon iconKey={`sel-${opt.value}`}>
                                        <Check size={13} className="text-emerald-600 shrink-0" />
                                    </CrossfadeIcon>
                                )}
                            </button>
                        )
                    })
                )}
            </OriginAwareMenu>
        </div>
    )
}

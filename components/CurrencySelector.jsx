'use client'

import React, { useState, useRef, useEffect } from 'react'
import { ChevronDown, Globe, Check } from 'lucide-react'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { OriginAwareMenu } from './motion'

export default function CurrencySelector({ compact = false }) {
    const { code, symbol, flag, name, allCurrencies, setCurrency, isAutoDetected } = useCurrency()
    const [isOpen, setIsOpen] = useState(false)
    const [ringKey, setRingKey] = useState(0)
    const dropdownRef = useRef(null)

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false)
            }
        }
        const handleKey = (e) => {
            if (e.key === 'Escape') setIsOpen(false)
        }
        document.addEventListener('mousedown', handleClickOutside)
        window.addEventListener('keydown', handleKey)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            window.removeEventListener('keydown', handleKey)
        }
    }, [])

    const handleSelect = (nextCode) => {
        if (nextCode !== code) {
            setCurrency(nextCode)
            setRingKey((k) => k + 1)
        }
        setIsOpen(false)
    }

    return (
        <div className="relative inline-block text-left" ref={dropdownRef}>
            <button
                key={ringKey > 0 ? `ring-${ringKey}` : 'ring-idle'}
                type="button"
                onClick={() => setIsOpen((o) => !o)}
                aria-expanded={isOpen}
                className={`inline-flex items-center gap-1.5 ${
                    compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
                } font-medium text-[#1C1B19] dark:text-[#F0EEE9] bg-[#F3F0EA] dark:bg-[#22211F] hover:border-[#9A7D52] dark:hover:border-[#B49A70] rounded-lg border border-[#E4DFD6] dark:border-[#393630] transition-colors cursor-pointer ${
                    ringKey > 0 ? 'currency-champagne-ring' : ''
                }`}
                title={`Currency: ${name} (${code})${isAutoDetected ? ' · Location detected' : ''}`}
            >
                <span key={`flag-${code}`} className="currency-slot-roll text-sm leading-none">
                    {flag}
                </span>
                <span key={`code-${code}`} className="currency-slot-roll font-semibold tracking-wide">
                    {code}
                </span>
                <span
                    key={`sym-${code}`}
                    className="currency-slot-roll text-[#9A7D52] dark:text-[#B49A70] font-mono font-semibold"
                >
                    {symbol}
                </span>
                <ChevronDown
                    size={12}
                    className={`text-[#66625B] dark:text-[#B8B4AB] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                />
            </button>

            <OriginAwareMenu
                open={isOpen}
                onClose={() => setIsOpen(false)}
                origin="top-right"
                className="absolute right-0 mt-2 w-64 bg-[#FAF8F4] dark:bg-[#22211F] rounded-xl shadow-xl border border-[#E4DFD6] dark:border-[#393630] py-1.5 z-50"
            >
                <div className="px-3.5 py-2 border-b border-[#E4DFD6] dark:border-[#393630] flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-[#66625B] dark:text-[#B8B4AB] uppercase tracking-[0.16em] flex items-center gap-1.5">
                        <Globe size={11} className="text-[#9A7D52] dark:text-[#B49A70]" /> Currency
                    </span>
                    {isAutoDetected && (
                        <span className="text-[10px] bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#9A7D52] dark:text-[#B49A70] font-medium px-2 py-0.5 rounded-md border border-[#E4DFD6] dark:border-[#393630]">
                            Auto
                        </span>
                    )}
                </div>
                <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
                    {allCurrencies.map((c) => {
                        const isSelected = c.code === code
                        return (
                            <button
                                key={c.code}
                                type="button"
                                onClick={() => handleSelect(c.code)}
                                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                                    isSelected
                                        ? 'bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#1C1B19] dark:text-[#F0EEE9] font-semibold'
                                        : 'text-[#66625B] dark:text-[#B8B4AB] hover:bg-[#F3F0EA]/70 dark:hover:bg-[#2C2A26]/70 hover:text-[#1C1B19] dark:hover:text-[#F0EEE9]'
                                }`}
                            >
                                <div className="flex items-center gap-2.5">
                                    <span className="text-base leading-none">{c.flag}</span>
                                    <div>
                                        <p className="font-medium text-[#1C1B19] dark:text-[#F0EEE9]">{c.name}</p>
                                        <p className="text-[11px] text-[#66625B] dark:text-[#B8B4AB] font-mono">
                                            {c.code} · {c.symbol}
                                        </p>
                                    </div>
                                </div>
                                {isSelected && (
                                    <span className="size-5 rounded-md bg-[#1C1B19] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] flex items-center justify-center shrink-0">
                                        <Check size={12} strokeWidth={2.5} />
                                    </span>
                                )}
                            </button>
                        )
                    })}
                </div>
            </OriginAwareMenu>
        </div>
    )
}

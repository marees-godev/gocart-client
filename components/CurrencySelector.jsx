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
                } font-medium text-[var(--gc-ink)] bg-[var(--gc-surface)] dark:bg-[var(--gc-white)] hover:border-[#00A63E] dark:hover:border-[#00A63E]/30 rounded-lg border border-[var(--gc-border)] transition-colors cursor-pointer ${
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
                    className="currency-slot-roll text-[#008236] dark:text-[#22C55E] font-mono font-semibold"
                >
                    {symbol}
                </span>
                <ChevronDown
                    size={12}
                    className={`text-[var(--gc-muted)] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                />
            </button>

            <OriginAwareMenu
                open={isOpen}
                onClose={() => setIsOpen(false)}
                origin="top-right"
                className="absolute right-0 mt-2 w-64 bg-[var(--gc-paper)] dark:bg-[var(--gc-white)] rounded-xl shadow-xl border border-[var(--gc-border)] py-1.5 z-50"
            >
                <div className="px-3.5 py-2 border-b border-[var(--gc-border)] flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-[var(--gc-muted)] uppercase tracking-[0.16em] flex items-center gap-1.5">
                        <Globe size={11} className="text-[#008236] dark:text-[#22C55E]" /> Currency
                    </span>
                    {isAutoDetected && (
                        <span className="text-[10px] bg-[var(--gc-surface)] dark:bg-[var(--gc-surface)] text-[#008236] dark:text-[#22C55E] font-medium px-2 py-0.5 rounded-md border border-[var(--gc-border)]">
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
                                        ? 'bg-[var(--gc-surface)] dark:bg-[var(--gc-surface)] text-[var(--gc-ink)] font-semibold'
                                        : 'text-[var(--gc-muted)] hover:bg-[var(--gc-surface)] dark:hover:bg-[var(--gc-surface)] hover:text-[var(--gc-ink)] dark:hover:text-[var(--gc-ink)]'
                                }`}
                            >
                                <div className="flex items-center gap-2.5">
                                    <span className="text-base leading-none">{c.flag}</span>
                                    <div>
                                        <p className="font-medium text-[var(--gc-ink)]">{c.name}</p>
                                        <p className="text-[11px] text-[var(--gc-muted)] font-mono">
                                            {c.code} · {c.symbol}
                                        </p>
                                    </div>
                                </div>
                                {isSelected && (
                                    <span className="size-5 rounded-md bg-[#008236] text-white flex items-center justify-center shrink-0">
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

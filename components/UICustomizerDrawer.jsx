'use client'

import { useEffect } from 'react'
import {
    X,
    Sun,
    Moon,
    Monitor,
    SlidersHorizontal,
    Eye,
    EyeOff,
    ArrowUp,
    ArrowDown,
    RotateCcw,
    LayoutGrid,
    Sparkles,
} from 'lucide-react'
import { useUICustomization } from './UICustomizationContext'

export default function UICustomizerDrawer() {
    const {
        theme,
        resolvedTheme,
        setTheme,
        sections,
        toggleSection,
        moveSection,
        setAllSectionsVisible,
        compactDensity,
        setCompactDensity,
        resetCustomization,
        isCustomizerOpen,
        setIsCustomizerOpen,
    } = useUICustomization()

    useEffect(() => {
        if (!isCustomizerOpen) return
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setIsCustomizerOpen(false)
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [isCustomizerOpen, setIsCustomizerOpen])

    if (!isCustomizerOpen) return null

    const visibleCount = sections.filter((s) => s.visible).length

    return (
        <div
            className="fixed inset-0 z-[9990] flex justify-end bg-slate-950/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setIsCustomizerOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Customize UI and Homepage Sections"
        >
            <aside
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
            >
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                        <div className="size-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                            <SlidersHorizontal size={18} />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                                Customize Experience
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Theme appearance &amp; homepage sections
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsCustomizerOpen(false)}
                        aria-label="Close customizer"
                        className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
                    {/* Appearance / Theme */}
                    <section className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Appearance Mode
                            </h3>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
                                Active: {resolvedTheme}
                            </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                            {[
                                { id: 'light', label: 'Light', icon: Sun },
                                { id: 'dark', label: 'Dark', icon: Moon },
                                { id: 'system', label: 'System', icon: Monitor },
                            ].map((opt) => {
                                const Icon = opt.icon
                                const active = theme === opt.id
                                return (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={(e) => setTheme(opt.id, e)}
                                        className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                                            active
                                                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                                                : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                    >
                                        <Icon size={17} className={active ? 'theme-icon-rotate' : ''} />
                                        <span>{opt.label}</span>
                                    </button>
                                )
                            })}
                        </div>
                    </section>

                    {/* Layout Density */}
                    <section className="space-y-2.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Layout Spacing
                        </h3>
                        <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50">
                            <div className="flex items-center gap-2.5">
                                <LayoutGrid size={17} className="text-indigo-500" />
                                <div>
                                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                        Compact Section Spacing
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Tighter vertical gaps between homepage blocks
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={compactDensity}
                                onClick={() => setCompactDensity(!compactDensity)}
                                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                                    compactDensity ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
                                }`}
                            >
                                <span
                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                                        compactDensity ? 'translate-x-5' : 'translate-x-0'
                                    }`}
                                />
                            </button>
                        </div>
                    </section>

                    {/* Homepage Sections */}
                    <section className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                    <Sparkles size={13} className="text-emerald-500" />
                                    Homepage Sections ({visibleCount}/{sections.length})
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    Choose what you want to see and reorder blocks
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setAllSectionsVisible(true)}
                                    className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                                >
                                    Show all
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAllSectionsVisible(false)}
                                    className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                                >
                                    Hide all
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            {sections.map((section, idx) => (
                                <div
                                    key={section.id}
                                    className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border transition ${
                                        section.visible
                                            ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80'
                                            : 'border-slate-200/60 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 opacity-65'
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => toggleSection(section.id)}
                                        className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                                    >
                                        <span
                                            className={`size-8 rounded-lg flex items-center justify-center shrink-0 transition ${
                                                section.visible
                                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                                            }`}
                                        >
                                            {section.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                {section.label}
                                            </p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                {section.description}
                                            </p>
                                        </div>
                                    </button>

                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() => moveSection(section.id, 'up')}
                                            aria-label={`Move ${section.label} up`}
                                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition"
                                        >
                                            <ArrowUp size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === sections.length - 1}
                                            onClick={() => moveSection(section.id, 'down')}
                                            aria-label={`Move ${section.label} down`}
                                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition"
                                        >
                                            <ArrowDown size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                {/* Footer */}
                <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-between">
                    <button
                        type="button"
                        onClick={resetCustomization}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                        <RotateCcw size={14} />
                        Reset Defaults
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsCustomizerOpen(false)}
                        className="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
                    >
                        Done
                    </button>
                </div>
            </aside>
        </div>
    )
}

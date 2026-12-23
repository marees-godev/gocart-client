'use client'

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { flushSync } from 'react-dom'

export const UI_CUSTOMIZATION_STORAGE_KEY = 'gocart_ui_customization'

export const DEFAULT_HOME_SECTIONS = [
    { id: 'hero', label: 'Hero Showcase', description: 'Featured deals & quick category highlights', visible: true },
    { id: 'trust', label: 'Trust Bar', description: 'Shipping, warranty & secure payment badges', visible: true },
    { id: 'latest', label: 'Latest Products', description: 'Newly arrived items in the catalog', visible: true },
    { id: 'spotlight', label: 'Spotlight Banners', description: 'Curated promotional collections', visible: true },
    { id: 'promo', label: 'Promo Carousel', description: 'Seasonal offers & limited-time deals', visible: true },
    { id: 'bestSelling', label: 'Best Selling', description: 'Top-rated and most popular picks', visible: true },
    { id: 'recommendedForYou', label: 'Recommended For You', description: 'Personalized product recommendations', visible: true },
    { id: 'recentlyViewed', label: 'Recently Viewed', description: 'Products you browsed recently', visible: true },
    { id: 'specs', label: 'Our Specs', description: 'Why shoppers choose GoCart', visible: true },
    { id: 'newsletter', label: 'Newsletter', description: 'Email updates and exclusive offers', visible: true },
]

const VALID_THEMES = new Set(['light', 'dark', 'system'])

function mergeSectionsWithDefaults(savedSections) {
    if (!Array.isArray(savedSections) || savedSections.length === 0) {
        return DEFAULT_HOME_SECTIONS.map((s) => ({ ...s }))
    }
    const defaultMap = new Map(DEFAULT_HOME_SECTIONS.map((s) => [s.id, s]))
    const merged = []
    const seen = new Set()

    for (const item of savedSections) {
        if (!item || !defaultMap.has(item.id) || seen.has(item.id)) continue
        const def = defaultMap.get(item.id)
        merged.push({
            ...def,
            visible: typeof item.visible === 'boolean' ? item.visible : def.visible,
        })
        seen.add(item.id)
    }

    // Append any new default sections not yet in saved config
    for (const def of DEFAULT_HOME_SECTIONS) {
        if (!seen.has(def.id)) {
            merged.push({ ...def })
        }
    }

    return merged
}

const UICustomizationContext = createContext(null)

export function UICustomizationProvider({ children }) {
    const [theme, setThemeState] = useState('light')
    const [systemDark, setSystemDark] = useState(false)
    const [sections, setSections] = useState(() => DEFAULT_HOME_SECTIONS.map((s) => ({ ...s })))
    const [compactDensity, setCompactDensity] = useState(false)
    const [hydrated, setHydrated] = useState(false)
    const [isCustomizerOpen, setIsCustomizerOpen] = useState(false)

    // Hydrate saved preferences from localStorage
    useEffect(() => {
        if (typeof window === 'undefined') return
        try {
            const mq = window.matchMedia('(prefers-color-scheme: dark)')
            setSystemDark(mq.matches)
            const handleMqChange = (e) => setSystemDark(e.matches)
            mq.addEventListener?.('change', handleMqChange)

            const raw = localStorage.getItem(UI_CUSTOMIZATION_STORAGE_KEY)
            if (raw) {
                const parsed = JSON.parse(raw)
                if (parsed && VALID_THEMES.has(parsed.theme)) {
                    setThemeState(parsed.theme)
                }
                if (parsed && Array.isArray(parsed.sections)) {
                    setSections(mergeSectionsWithDefaults(parsed.sections))
                }
                if (parsed && typeof parsed.compactDensity === 'boolean') {
                    setCompactDensity(parsed.compactDensity)
                }
            }
            setHydrated(true)

            return () => {
                mq.removeEventListener?.('change', handleMqChange)
            }
        } catch {
            setHydrated(true)
        }
    }, [])

    const resolvedTheme = useMemo(() => {
        if (theme === 'system') return systemDark ? 'dark' : 'light'
        return theme === 'dark' ? 'dark' : 'light'
    }, [theme, systemDark])

    const applyDomTheme = useCallback((nextResolved) => {
        if (typeof document === 'undefined') return
        const root = document.documentElement
        if (nextResolved === 'dark') {
            root.classList.add('dark')
        } else {
            root.classList.remove('dark')
        }
        root.style.colorScheme = nextResolved
    }, [])

    // Apply dark class & color-scheme to <html>
    useEffect(() => {
        applyDomTheme(resolvedTheme)
    }, [resolvedTheme, applyDomTheme])

    const runCircularThemeTransition = useCallback(
        (nextTheme, eventOrOrigin) => {
            const nextResolved = nextTheme === 'system' ? (systemDark ? 'dark' : 'light') : (nextTheme === 'dark' ? 'dark' : 'light')
            const reducedMotion =
                typeof window !== 'undefined' &&
                window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

            if (
                typeof document === 'undefined' ||
                typeof document.startViewTransition !== 'function' ||
                reducedMotion ||
                nextResolved === resolvedTheme
            ) {
                setThemeState(nextTheme)
                applyDomTheme(nextResolved)
                return
            }

            let x = window.innerWidth / 2
            let y = 24
            const target = eventOrOrigin?.currentTarget
            if (target && typeof target.getBoundingClientRect === 'function') {
                const rect = target.getBoundingClientRect()
                x = rect.left + rect.width / 2
                y = rect.top + rect.height / 2
            } else if (typeof eventOrOrigin?.clientX === 'number' && typeof eventOrOrigin?.clientY === 'number') {
                x = eventOrOrigin.clientX
                y = eventOrOrigin.clientY
            }

            const endRadius = Math.hypot(
                Math.max(x, window.innerWidth - x),
                Math.max(y, window.innerHeight - y)
            )

            const root = document.documentElement
            root.classList.add('theme-transitioning')

            const transition = document.startViewTransition(() => {
                flushSync(() => {
                    setThemeState(nextTheme)
                    applyDomTheme(nextResolved)
                })
            })

            transition.ready
                .then(() => {
                    root.animate(
                        {
                            clipPath: [
                                `circle(0px at ${x}px ${y}px)`,
                                `circle(${endRadius}px at ${x}px ${y}px)`,
                            ],
                        },
                        {
                            duration: 500,
                            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
                            pseudoElement: '::view-transition-new(root)',
                        }
                    )
                })
                .catch(() => {})

            transition.finished
                .finally(() => {
                    root.classList.remove('theme-transitioning')
                })
                .catch(() => {})
        },
        [systemDark, resolvedTheme, applyDomTheme]
    )

    // Persist preferences to localStorage whenever they change after hydration
    useEffect(() => {
        if (!hydrated || typeof window === 'undefined') return
        try {
            const payload = {
                theme,
                compactDensity,
                sections: sections.map((s) => ({ id: s.id, visible: s.visible })),
            }
            localStorage.setItem(UI_CUSTOMIZATION_STORAGE_KEY, JSON.stringify(payload))
        } catch {}
    }, [theme, compactDensity, sections, hydrated])

    const setTheme = useCallback(
        (nextTheme, eventOrOrigin) => {
            if (VALID_THEMES.has(nextTheme)) {
                runCircularThemeTransition(nextTheme, eventOrOrigin)
            }
        },
        [runCircularThemeTransition]
    )

    const toggleTheme = useCallback(
        (eventOrOrigin) => {
            const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'
            runCircularThemeTransition(nextTheme, eventOrOrigin)
        },
        [resolvedTheme, runCircularThemeTransition]
    )

    const toggleSection = useCallback((id) => {
        setSections((prev) =>
            prev.map((sec) => (sec.id === id ? { ...sec, visible: !sec.visible } : sec))
        )
    }, [])

    const moveSection = useCallback((id, direction) => {
        setSections((prev) => {
            const idx = prev.findIndex((s) => s.id === id)
            if (idx === -1) return prev
            const targetIdx = direction === 'up' ? idx - 1 : idx + 1
            if (targetIdx < 0 || targetIdx >= prev.length) return prev
            const next = [...prev]
            const [item] = next.splice(idx, 1)
            next.splice(targetIdx, 0, item)
            return next
        })
    }, [])

    const setAllSectionsVisible = useCallback((visible) => {
        setSections((prev) => prev.map((sec) => ({ ...sec, visible: Boolean(visible) })))
    }, [])

    const resetCustomization = useCallback(() => {
        setThemeState('light')
        setCompactDensity(false)
        setSections(DEFAULT_HOME_SECTIONS.map((s) => ({ ...s })))
    }, [])

    const value = useMemo(
        () => ({
            theme,
            resolvedTheme,
            isDark: resolvedTheme === 'dark',
            sections,
            compactDensity,
            setCompactDensity,
            setTheme,
            toggleTheme,
            toggleSection,
            moveSection,
            setAllSectionsVisible,
            resetCustomization,
            isCustomizerOpen,
            setIsCustomizerOpen,
        }),
        [
            theme,
            resolvedTheme,
            sections,
            compactDensity,
            setTheme,
            toggleTheme,
            toggleSection,
            moveSection,
            setAllSectionsVisible,
            resetCustomization,
            isCustomizerOpen,
        ]
    )

    return (
        <UICustomizationContext.Provider value={value}>
            {children}
        </UICustomizationContext.Provider>
    )
}

export function useUICustomization() {
    const ctx = useContext(UICustomizationContext)
    if (!ctx) {
        return {
            theme: 'light',
            resolvedTheme: 'light',
            isDark: false,
            sections: DEFAULT_HOME_SECTIONS,
            compactDensity: false,
            setCompactDensity: () => {},
            setTheme: () => {},
            toggleTheme: () => {},
            toggleSection: () => {},
            moveSection: () => {},
            setAllSectionsVisible: () => {},
            resetCustomization: () => {},
            isCustomizerOpen: false,
            setIsCustomizerOpen: () => {},
        }
    }
    return ctx
}

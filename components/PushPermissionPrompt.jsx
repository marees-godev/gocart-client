'use client'

import React, { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { BellRing, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { enableBrowserPush, isPushSupported } from '@/lib/pushNotifications'

const PROMPT_DELAY_MS = 5 * 60 * 1000 // 5 minutes
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const FIRST_VISIT_KEY = 'gocart_push_first_seen_at'
const DISMISSED_AT_KEY = 'gocart_push_prompt_dismissed_at'

export default function PushPermissionPrompt() {
    const { isAuthenticated } = useSelector((state) => state.auth || {})
    const [visible, setVisible] = useState(false)
    const [enabling, setEnabling] = useState(false)

    useEffect(() => {
        if (!isAuthenticated) {
            setVisible(false)
            return
        }
        if (!isPushSupported()) return

        // If already granted and authenticated, ensure service worker is registered silently
        if (Notification.permission === 'granted') {
            navigator.serviceWorker.register('/sw.js').catch(() => {})
            return
        }

        // Only prompt when browser permission has not been decided yet
        if (Notification.permission !== 'default') return

        const dismissedAt = Number(localStorage.getItem(DISMISSED_AT_KEY) || 0)
        if (dismissedAt && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS) {
            return
        }

        let firstSeen = Number(localStorage.getItem(FIRST_VISIT_KEY) || 0)
        if (!firstSeen) {
            firstSeen = Date.now()
            localStorage.setItem(FIRST_VISIT_KEY, String(firstSeen))
        }

        const elapsed = Date.now() - firstSeen
        const remaining = Math.max(0, PROMPT_DELAY_MS - elapsed)

        const timer = setTimeout(() => {
            if (Notification.permission === 'default') {
                setVisible(true)
            }
        }, remaining)

        return () => clearTimeout(timer)
    }, [isAuthenticated])

    const handleDismiss = () => {
        localStorage.setItem(DISMISSED_AT_KEY, String(Date.now()))
        setVisible(false)
    }

    const handleEnable = async () => {
        setEnabling(true)
        try {
            const { permission, subscription } = await enableBrowserPush({ isAuthenticated })
            if (permission === 'granted') {
                toast.success(
                    subscription
                        ? 'Push notifications enabled for this device!'
                        : 'Browser notifications enabled!'
                )
            } else if (permission === 'denied') {
                toast.error('Notifications blocked in browser settings')
            }
            setVisible(false)
        } catch (err) {
            toast.error(err.message || 'Could not enable notifications')
            setVisible(false)
        } finally {
            setEnabling(false)
        }
    }

    if (!isAuthenticated || !visible) return null

    return (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex items-start gap-3">
                <div className="size-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                    <BellRing size={18} />
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900">Enable Notifications</h3>
                        <button
                            type="button"
                            onClick={handleDismiss}
                            aria-label="Dismiss notification prompt"
                            className="text-slate-400 hover:text-slate-600 p-0.5 rounded-md cursor-pointer"
                        >
                            <X size={15} />
                        </button>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Get real-time alerts for order updates, delivery tracking, returns, and exclusive drops.
                    </p>
                    <div className="flex items-center gap-2 mt-3">
                        <button
                            type="button"
                            disabled={enabling}
                            onClick={handleEnable}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                        >
                            {enabling ? 'Enabling...' : 'Enable Notifications'}
                        </button>
                        <button
                            type="button"
                            onClick={handleDismiss}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                        >
                            Not Now
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

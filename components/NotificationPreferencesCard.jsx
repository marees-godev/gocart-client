'use client'

import React, { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { Bell, Loader2 } from 'lucide-react'
import { graphqlRequest } from '@/lib/apiClient'
import {
    MY_NOTIFICATION_PREFERENCES_QUERY,
    UPDATE_NOTIFICATION_PREFERENCE_MUTATION
} from '@/lib/graphql/notification'
import toast from 'react-hot-toast'
import { ToggleSquash, PulseConfirm, usePulseConfirm } from './motion'

const CATEGORIES = [
    { key: 'ORDERS', label: 'Order Updates', desc: 'Confirmations, status changes, and cancellations' },
    { key: 'DELIVERIES', label: 'Delivery & Tracking', desc: 'Dispatch alerts, out-for-delivery, and doorstep delivery' },
    { key: 'RETURNS', label: 'Returns & Exchanges', desc: 'Return approvals, pickup scheduling, and refund updates' },
    { key: 'ACCOUNT', label: 'Account & Security', desc: 'Password changes, security alerts, and profile updates' },
]

const CHANNELS = ['EMAIL', 'PUSH', 'IN_APP']

export default function NotificationPreferencesCard() {
    const { isAuthenticated } = useSelector((state) => state.auth)
    const [prefsMap, setPrefsMap] = useState({}) // key: `${channel}_${category}` => boolean
    const [loading, setLoading] = useState(true)
    const [updatingKey, setUpdatingKey] = useState(null)
    const { pulsing, trigger: triggerPulse } = usePulseConfirm()

    useEffect(() => {
        if (!isAuthenticated) {
            setLoading(false)
            return
        }
        setLoading(true)
        graphqlRequest(MY_NOTIFICATION_PREFERENCES_QUERY)
            .then((res) => {
                const list = res?.myNotificationPreferences || []
                const map = {}
                for (const p of list) {
                    map[`${p.channel}_${p.category}`] = Boolean(p.isEnabled)
                }
                setPrefsMap(map)
            })
            .catch(() => {
                // Keep defaults if backend query fails
            })
            .finally(() => setLoading(false))
    }, [isAuthenticated])

    const isEnabled = (channel, category) => {
        const key = `${channel}_${category}`
        return prefsMap[key] !== undefined ? prefsMap[key] : true
    }

    const handleToggle = async (channel, category) => {
        const key = `${channel}_${category}`
        const nextVal = !isEnabled(channel, category)
        setPrefsMap((prev) => ({ ...prev, [key]: nextVal }))
        setUpdatingKey(key)

        try {
            const res = await graphqlRequest(UPDATE_NOTIFICATION_PREFERENCE_MUTATION, {
                input: { channel, category, isEnabled: nextVal },
            })
            if (res?.updateNotificationPreference) {
                setPrefsMap((prev) => ({
                    ...prev,
                    [key]: Boolean(res.updateNotificationPreference.isEnabled),
                }))
                triggerPulse()
                toast.success(`${category.toLowerCase()} (${channel}) ${nextVal ? 'enabled' : 'disabled'}`)
            }
        } catch (err) {
            setPrefsMap((prev) => ({ ...prev, [key]: !nextVal }))
            toast.error(err.message || 'Failed to update notification preference')
        } finally {
            setUpdatingKey(null)
        }
    }

    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                    <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <Bell size={16} className="text-emerald-600" /> Notification Preferences
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Choose which channels receive alerts for each category.
                    </p>
                </div>
                {loading && <Loader2 size={16} className="animate-spin text-emerald-600" />}
            </div>

            <div className="divide-y divide-slate-100">
                {CATEGORIES.map((cat) => (
                    <div key={cat.key} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-slate-800">{cat.label}</p>
                            <p className="text-xs text-slate-500">{cat.desc}</p>
                        </div>
                        <div className="flex items-center flex-wrap gap-3.5 shrink-0">
                            {CHANNELS.map((channel) => {
                                const enabled = isEnabled(channel, cat.key)
                                const busy = updatingKey === `${channel}_${cat.key}`
                                return (
                                    <label
                                        key={channel}
                                        className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-600 cursor-pointer select-none"
                                    >
                                        <PulseConfirm active={pulsing && busy}>
                                            <ToggleSquash
                                                size="sm"
                                                checked={enabled}
                                                disabled={busy}
                                                ariaLabel={`${cat.label} ${channel}`}
                                                onChange={() => handleToggle(channel, cat.key)}
                                            />
                                        </PulseConfirm>
                                        <span className={enabled ? 'text-emerald-700' : 'text-slate-400'}>
                                            {channel.replace('_', ' ')}
                                        </span>
                                    </label>
                                )
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

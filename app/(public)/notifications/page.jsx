'use client'

import React, { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { Bell, Check, CheckCheck, RefreshCw, Smartphone, Trash2, Loader2, Plus } from 'lucide-react'
import { graphqlRequest } from '@/lib/apiClient'
import {
    GET_NOTIFICATIONS_QUERY,
    MARK_NOTIFICATION_AS_READ_MUTATION,
    MARK_ALL_NOTIFICATIONS_READ_MUTATION,
    GET_PUSH_SUBSCRIPTIONS_QUERY,
    GET_VAPID_PUBLIC_KEY_QUERY,
    REGISTER_PUSH_SUBSCRIPTION_MUTATION,
    DEACTIVATE_PUSH_SUBSCRIPTION_MUTATION
} from '@/lib/graphql/notification'
import NotificationPreferencesCard from '@/components/NotificationPreferencesCard'
import { promptLoginModal } from '@/components/AuthModalContext'
import toast from 'react-hot-toast'

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
    const rawData = window.atob(base64)
    const outputArray = new Uint8Array(rawData.length)
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i)
    }
    return outputArray
}

export default function NotificationsPage() {
    const { isAuthenticated } = useSelector((state) => state.auth)
    const [notifications, setNotifications] = useState([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [subscriptions, setSubscriptions] = useState([])
    const [registeringPush, setRegisteringPush] = useState(false)
    const [filter, setFilter] = useState('ALL') // 'ALL' | 'UNREAD' | 'READ'
    const [loading, setLoading] = useState(true)

    const fetchAll = async () => {
        if (!isAuthenticated) {
            setLoading(false)
            return
        }
        setLoading(true)
        try {
            const filterInput = filter === 'UNREAD' ? { isRead: false } : filter === 'READ' ? { isRead: true } : undefined
            const [notifRes, subRes] = await Promise.allSettled([
                graphqlRequest(GET_NOTIFICATIONS_QUERY, { filter: filterInput, limit: 50, offset: 0 }),
                graphqlRequest(GET_PUSH_SUBSCRIPTIONS_QUERY, { activeOnly: true }),
            ])
            if (notifRes.status === 'fulfilled' && notifRes.value?.notifications) {
                setNotifications(notifRes.value.notifications.notifications || [])
                setUnreadCount(notifRes.value.notifications.unreadCount || 0)
            }
            if (subRes.status === 'fulfilled' && subRes.value?.pushSubscriptions) {
                setSubscriptions(subRes.value.pushSubscriptions.subscriptions || [])
            }
        } catch (err) {
            toast.error(err.message || 'Failed to load notifications')
        } finally {
            setLoading(false)
        }
    }

    const handleEnableBrowserPush = async () => {
        if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
            toast.error('Web Push notifications are not supported in this browser')
            return
        }
        setRegisteringPush(true)
        const toastId = toast.loading('Enabling browser push notifications...')
        try {
            const permission = await Notification.requestPermission()
            if (permission !== 'granted') {
                toast.error('Browser notification permission was denied', { id: toastId })
                return
            }

            const vapidRes = await graphqlRequest(GET_VAPID_PUBLIC_KEY_QUERY)
            const publicKey = vapidRes?.vapidPublicKey?.publicKey
            if (!publicKey) {
                throw new Error('Server VAPID public key is not configured')
            }

            const registration = await navigator.serviceWorker.register('/sw.js')
            await navigator.serviceWorker.ready

            const pushSub = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(publicKey),
            })

            const raw = pushSub.toJSON()
            const regRes = await graphqlRequest(REGISTER_PUSH_SUBSCRIPTION_MUTATION, {
                input: {
                    endpoint: raw.endpoint,
                    p256dh: raw.keys?.p256dh || '',
                    auth: raw.keys?.auth || '',
                    userAgent: navigator.userAgent,
                    deviceName: navigator.platform || 'Web Browser',
                },
            })
            if (regRes?.registerPushSubscription) {
                setSubscriptions((prev) => [
                    regRes.registerPushSubscription,
                    ...prev.filter((s) => s.id !== regRes.registerPushSubscription.id),
                ])
                toast.success('This device is now registered for push notifications!', { id: toastId })
            }
        } catch (err) {
            toast.error(err.message || 'Could not register browser push', { id: toastId })
        } finally {
            setRegisteringPush(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [isAuthenticated, filter])

    const handleMarkRead = async (id, isRead = true) => {
        try {
            await graphqlRequest(MARK_NOTIFICATION_AS_READ_MUTATION, { notificationId: String(id), isRead })
            setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead } : n)))
            setUnreadCount((c) => (isRead ? Math.max(0, c - 1) : c + 1))
        } catch (err) {
            toast.error(err.message || 'Update failed')
        }
    }

    const handleMarkAllRead = async () => {
        try {
            const res = await graphqlRequest(MARK_ALL_NOTIFICATIONS_READ_MUTATION)
            if (res?.markAllNotificationsAsRead?.success) {
                setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
                setUnreadCount(0)
                toast.success('All notifications marked as read')
            }
        } catch (err) {
            toast.error(err.message || 'Failed to mark all as read')
        }
    }

    const handleDeactivatePush = async (id) => {
        try {
            await graphqlRequest(DEACTIVATE_PUSH_SUBSCRIPTION_MUTATION, { id: String(id) })
            setSubscriptions((prev) => prev.filter((s) => s.id !== id))
            toast.success('Push subscription deactivated')
        } catch (err) {
            toast.error(err.message || 'Failed to deactivate subscription')
        }
    }

    if (!isAuthenticated) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6 py-16">
                <Bell size={40} className="text-emerald-600 mb-3" />
                <h1 className="text-2xl font-bold text-slate-800">Notifications Center</h1>
                <p className="text-sm text-slate-500 mt-1 mb-5">Sign in to view your order alerts, delivery updates, and push preferences.</p>
                <button
                    type="button"
                    onClick={() => promptLoginModal('Sign in to view notifications')}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                    Sign In
                </button>
            </div>
        )
    }

    return (
        <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10 py-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2.5">
                        <Bell className="text-emerald-600 size-6" /> Notifications Center
                        {unreadCount > 0 && (
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                {unreadCount} unread
                            </span>
                        )}
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        Stay on top of order updates, delivery milestones, notification preferences, and browser push alerts.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={fetchAll}
                        className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                        <RefreshCw size={13} /> Refresh
                    </button>
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                            <CheckCheck size={14} /> Mark All Read
                        </button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Notifications Feed */}
                <div className="lg:col-span-7 space-y-4">
                    <div className="flex items-center gap-2">
                        {['ALL', 'UNREAD', 'READ'].map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => setFilter(tab)}
                                className={`px-4 py-1.5 text-xs font-semibold rounded-full transition cursor-pointer ${
                                    filter === tab
                                        ? 'bg-slate-900 text-white shadow-2xs'
                                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                {tab === 'ALL' ? 'All Alerts' : tab === 'UNREAD' ? 'Unread' : 'Read'}
                            </button>
                        ))}
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                        {loading ? (
                            <div className="py-16 flex justify-center">
                                <Loader2 size={24} className="animate-spin text-emerald-600" />
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className="py-16 text-center text-xs text-slate-400">
                                No notifications found for this filter.
                            </div>
                        ) : (
                            notifications.map((n) => (
                                <div
                                    key={n.id}
                                    className={`p-4 sm:p-5 flex items-start justify-between gap-4 text-xs transition ${
                                        n.isRead ? 'bg-white hover:bg-slate-50/60' : 'bg-emerald-50/40 border-l-4 border-l-emerald-500'
                                    }`}
                                >
                                    <div className="space-y-1.5 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-bold text-slate-800 text-sm">{n.subject}</span>
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/70">
                                                {n.channel}
                                            </span>
                                            {!n.isRead && (
                                                <span className="size-2 rounded-full bg-emerald-600" />
                                            )}
                                        </div>
                                        <p className="text-slate-600 leading-relaxed">{n.content}</p>
                                        <p className="text-[11px] text-slate-400">
                                            {n.eventType || 'SYSTEM'} • {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                                        </p>
                                    </div>
                                    {!n.isRead && (
                                        <button
                                            type="button"
                                            onClick={() => handleMarkRead(n.id, true)}
                                            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold shrink-0 flex items-center gap-1 cursor-pointer border border-emerald-200/70"
                                        >
                                            <Check size={13} /> Mark Read
                                        </button>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Right Column: Preferences & Push Devices */}
                <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-6">
                    <NotificationPreferencesCard />

                    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3 shadow-2xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                <Smartphone size={16} className="text-emerald-600" /> Registered Push Devices
                            </h2>
                            <button
                                type="button"
                                disabled={registeringPush}
                                onClick={handleEnableBrowserPush}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                                <Plus size={13} /> {registeringPush ? 'Registering...' : 'Enable This Browser'}
                            </button>
                        </div>
                        {subscriptions.length === 0 ? (
                            <p className="text-xs text-slate-400">
                                No active browser push subscriptions registered. Click "Enable This Browser" to receive live Web Push alerts.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {subscriptions.map((sub) => (
                                    <div key={sub.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                        <div className="min-w-0 pr-2">
                                            <p className="font-semibold text-slate-800">{sub.deviceName || 'Web Browser Device'}</p>
                                            <p className="text-[11px] text-slate-400 truncate">{sub.endpoint}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleDeactivatePush(sub.id)}
                                            className="text-rose-600 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0"
                                            title="Deactivate"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

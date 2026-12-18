'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import { Bell, Check, CheckCheck, Loader2, ExternalLink } from 'lucide-react'
import { graphqlRequest } from '@/lib/apiClient'
import {
    GET_NOTIFICATIONS_QUERY,
    UNREAD_NOTIFICATION_COUNT_QUERY,
    MARK_NOTIFICATION_AS_READ_MUTATION,
    MARK_ALL_NOTIFICATIONS_READ_MUTATION
} from '@/lib/graphql/notification'
import toast from 'react-hot-toast'
import { OriginAwareMenu, SkeletonHandoff, CrossfadeIcon, PulseConfirm, usePulseConfirm } from './motion'

export default function NotificationBell() {
    const { isAuthenticated } = useSelector((state) => state.auth)
    const [open, setOpen] = useState(false)
    const [unreadCount, setUnreadCount] = useState(0)
    const [notifications, setNotifications] = useState([])
    const [loading, setLoading] = useState(false)
    const dropdownRef = useRef(null)
    const { pulsing, trigger: triggerPulse } = usePulseConfirm()

    const fetchUnreadCount = async () => {
        if (!isAuthenticated) return
        try {
            const res = await graphqlRequest(UNREAD_NOTIFICATION_COUNT_QUERY)
            if (typeof res?.unreadNotificationCount === 'number') {
                setUnreadCount(res.unreadNotificationCount)
            }
        } catch {
            // ignore silently if notification service is offline
        }
    }

    const fetchNotifications = async () => {
        if (!isAuthenticated) return
        setLoading(true)
        try {
            const res = await graphqlRequest(GET_NOTIFICATIONS_QUERY, { limit: 8, offset: 0 })
            if (res?.notifications) {
                setNotifications(res.notifications.notifications || [])
                if (typeof res.notifications.unreadCount === 'number') {
                    setUnreadCount(res.notifications.unreadCount)
                }
            }
        } catch {
            // ignore silently
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchUnreadCount()
    }, [isAuthenticated])

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setOpen(false)
            }
        }
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') setOpen(false)
        }
        document.addEventListener('mousedown', handleClickOutside)
        window.addEventListener('keydown', handleKeyDown)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            window.removeEventListener('keydown', handleKeyDown)
        }
    }, [])

    if (!isAuthenticated) return null

    const handleToggle = () => {
        const next = !open
        setOpen(next)
        if (next) {
            fetchNotifications()
        }
    }

    const handleMarkRead = async (id) => {
        try {
            await graphqlRequest(MARK_NOTIFICATION_AS_READ_MUTATION, { notificationId: String(id), isRead: true })
            setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
            setUnreadCount((c) => Math.max(0, c - 1))
        } catch (err) {
            toast.error(err.message || 'Failed to mark as read')
        }
    }

    const handleMarkAllRead = async () => {
        try {
            const res = await graphqlRequest(MARK_ALL_NOTIFICATIONS_READ_MUTATION)
            if (res?.markAllNotificationsAsRead?.success) {
                setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
                setUnreadCount(0)
                triggerPulse()
                toast.success('All notifications marked as read')
            } else {
                toast.error('Failed to mark all as read')
            }
        } catch (err) {
            toast.error(err.message || 'Failed to mark all as read')
        }
    }

    return (
        <div className="relative" ref={dropdownRef}>
            <PulseConfirm active={pulsing}>
                <button
                    type="button"
                    onClick={handleToggle}
                    className="relative min-h-[38px] min-w-[38px] flex items-center justify-center p-1.5 rounded-lg text-[#66625B] dark:text-[#B8B4AB] hover:text-[#1C1B19] dark:hover:text-[#F0EEE9] hover:bg-[#F3F0EA] dark:hover:bg-[#22211F] motion-press cursor-pointer"
                    title="Notifications"
                >
                    <CrossfadeIcon iconKey={open ? 'open' : 'closed'}>
                        <Bell size={18} />
                    </CrossfadeIcon>
                    {unreadCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 text-[9px] text-[#FAF8F4] dark:text-[#171716] bg-[#9A7D52] dark:bg-[#B49A70] min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center font-bold">
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}
                </button>
            </PulseConfirm>

            <OriginAwareMenu
                open={open}
                onClose={() => setOpen(false)}
                origin="top-right"
                className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#FAF8F4] dark:bg-[#22211F] rounded-xl shadow-xl border border-[#E4DFD6] dark:border-[#393630] z-50 overflow-hidden"
            >
                <div className="px-4 py-3 bg-[#F3F0EA] dark:bg-[#2C2A26] border-b border-[#E4DFD6] dark:border-[#393630] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1C1B19] dark:text-[#F0EEE9]">
                        Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
                    </span>
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-[11px] font-semibold text-[#9A7D52] dark:text-[#B49A70] hover:underline flex items-center gap-1 cursor-pointer motion-press"
                        >
                            <CheckCheck size={13} /> Mark all read
                        </button>
                    )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    <SkeletonHandoff
                        loading={loading}
                        skeleton={
                            <div className="p-4 space-y-3">
                                <p className="text-[11px] font-medium text-emerald-700">Checking latest alerts...</p>
                                {[0, 1, 2].map((i) => (
                                    <div key={i} className="space-y-1.5 animate-pulse">
                                        <div className="h-3.5 w-3/4 rounded bg-slate-100" />
                                        <div className="h-3 w-full rounded bg-slate-50" />
                                    </div>
                                ))}
                            </div>
                        }
                    >
                        {notifications.length === 0 ? (
                            <div className="py-8 text-center text-xs text-slate-400">
                                No notifications yet.
                            </div>
                        ) : (
                            notifications.map((n) => (
                                <div
                                    key={n.id}
                                    className={`px-4 py-3 text-xs transition ${
                                        n.isRead ? 'bg-white text-slate-600' : 'bg-emerald-50/40 text-slate-800'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="font-bold text-slate-800 line-clamp-1">{n.subject}</p>
                                        {!n.isRead && (
                                            <button
                                                type="button"
                                                onClick={() => handleMarkRead(n.id)}
                                                className="text-green-600 hover:text-green-800 p-0.5 rounded shrink-0 cursor-pointer"
                                                title="Mark as read"
                                            >
                                                <Check size={13} />
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-slate-500 mt-0.5 line-clamp-2">{n.content}</p>
                                    <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-400">
                                        <span>{n.channel}</span>
                                        <span>{n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ''}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </SkeletonHandoff>
                </div>

                    <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-center">
                        <Link
                            href="/notifications"
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 hover:underline"
                        >
                            View all notifications &amp; push settings <ExternalLink size={12} />
                        </Link>
                    </div>
            </OriginAwareMenu>
        </div>
    )
}

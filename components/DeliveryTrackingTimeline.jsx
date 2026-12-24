'use client'

import React from 'react'
import {
    MapPin,
    Clock,
    ShieldCheck,
    Radio,
    Package,
    PackageCheck,
    Truck,
    Navigation,
    CheckCircle2,
    AlertCircle,
    Info,
} from 'lucide-react'

const MILESTONES = [
    { key: 'CREATED', label: 'Created', shortLabel: 'Created', icon: Package },
    { key: 'PICKED_UP', label: 'Picked Up', shortLabel: 'Picked Up', icon: PackageCheck },
    { key: 'IN_TRANSIT', label: 'In Transit', shortLabel: 'Transit', icon: Truck },
    { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', shortLabel: 'Out', icon: Navigation },
    { key: 'DELIVERED', label: 'Delivered', shortLabel: 'Delivered', icon: CheckCircle2 },
]

const STATUS_META = {
    CREATED: { label: 'Shipment Created', icon: Package, tone: 'neutral' },
    PENDING: { label: 'Pending Dispatch', icon: Package, tone: 'neutral' },
    ASSIGNED: { label: 'Partner Assigned', icon: PackageCheck, tone: 'neutral' },
    PICKED_UP: { label: 'Picked Up', icon: PackageCheck, tone: 'progress' },
    IN_TRANSIT: { label: 'In Transit', icon: Truck, tone: 'progress' },
    OUT_FOR_DELIVERY: { label: 'Out for Delivery', icon: Navigation, tone: 'amber' },
    DELIVERED: { label: 'Delivered', icon: CheckCircle2, tone: 'green' },
    FAILED: { label: 'Delivery Attempt Failed', icon: AlertCircle, tone: 'danger' },
    CANCELLED: { label: 'Shipment Cancelled', icon: AlertCircle, tone: 'danger' },
    RETURNED: { label: 'Returned to Sender', icon: AlertCircle, tone: 'amber' },
}

function normalizeStatus(status) {
    return String(status || '')
        .trim()
        .toUpperCase()
        .replace(/[\s-]+/g, '_')
}

function formatStatusLabel(status) {
    const key = normalizeStatus(status)
    if (STATUS_META[key]) return STATUS_META[key].label
    if (!key) return 'Update'
    return key
        .split('_')
        .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
        .join(' ')
}

function getStatusIcon(status) {
    const key = normalizeStatus(status)
    return STATUS_META[key]?.icon || Package
}

function getMilestoneIndex(status) {
    const key = normalizeStatus(status)
    if (key === 'PENDING' || key === 'ASSIGNED') return 0
    return MILESTONES.findIndex((m) => m.key === key)
}

function formatTimestamp(value) {
    if (!value) return null
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return null
    return {
        date: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
        time: date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
    }
}

export default function DeliveryTrackingTimeline({
    delivery,
    updates,
    wsStatus = 'disconnected',
    showStepper = false,
}) {
    const list = Array.isArray(updates)
        ? updates
        : Array.isArray(delivery?.trackingUpdates)
            ? delivery.trackingUpdates
            : []

    const sorted = [...list].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    )

    const currentStatus = normalizeStatus(delivery?.status || sorted[0]?.status)
    const activeMilestoneIdx = getMilestoneIndex(currentStatus)
    const isExceptionStatus = ['FAILED', 'CANCELLED', 'RETURNED'].includes(currentStatus)
    const progressPercent =
        activeMilestoneIdx >= 0
            ? (activeMilestoneIdx / (MILESTONES.length - 1)) * 100
            : 0

    return (
        <div className="space-y-4">
            {/* Live status & delivery guarantee / note strip */}
            {(wsStatus === 'connected' || delivery?.isEstimatedDeliveryGuaranteed || delivery?.estimatedDeliveryNote) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--gc-border)]">
                    <div className="flex flex-wrap items-center gap-2">
                        {wsStatus === 'connected' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--gc-green-wash)] text-[#008236] border border-[#00A63E]/30">
                                <span className="size-1.5 rounded-full bg-[#00A63E]" />
                                <Radio size={11} />
                                Live Tracking
                            </span>
                        )}
                        {delivery?.isEstimatedDeliveryGuaranteed && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--gc-surface)] text-[var(--gc-ink)] border border-[var(--gc-border)]">
                                <ShieldCheck size={12} className="text-[#00A63E]" />
                                Guaranteed Delivery
                            </span>
                        )}
                    </div>
                    {delivery?.estimatedDeliveryNote && (
                        <p className="inline-flex items-center gap-1.5 text-[11px] text-[var(--gc-muted)]">
                            <Info size={12} className="shrink-0 text-[var(--gc-muted)]" />
                            <span>{delivery.estimatedDeliveryNote}</span>
                        </p>
                    )}
                </div>
            )}

            {/* 5-Stage Milestone Stepper */}
            {showStepper && !isExceptionStatus && activeMilestoneIdx >= 0 && (
                <div className="px-1 pt-1 pb-2">
                    <div className="relative">
                        {/* Background track */}
                        <div className="absolute top-4 left-4 right-4 h-0.5 bg-[var(--gc-border)] rounded-full" />
                        {/* Active progress fill */}
                        <div
                            className="absolute top-4 left-4 h-0.5 bg-[#00A63E] rounded-full transition-all duration-300"
                            style={{ width: `calc(${progressPercent}% - ${progressPercent > 0 ? '0px' : '0px'})`, maxWidth: 'calc(100% - 2rem)' }}
                        />

                        <div className="relative grid grid-cols-5 gap-1">
                            {MILESTONES.map((step, index) => {
                                const StepIcon = step.icon
                                const isCompleted = index < activeMilestoneIdx
                                const isCurrent = index === activeMilestoneIdx
                                const isActiveOrDone = isCompleted || isCurrent

                                return (
                                    <div key={step.key} className="flex flex-col items-center text-center gap-1.5">
                                        <div
                                            className={`relative z-10 size-8 rounded-full flex items-center justify-center border transition-colors duration-200 ${
                                                isCurrent
                                                    ? 'bg-[#00A63E] border-[#00A63E] text-white ring-4 ring-[#00A63E]/15'
                                                    : isCompleted
                                                        ? 'bg-[#00A63E] border-[#00A63E] text-white'
                                                        : 'bg-[var(--gc-white)] border-[var(--gc-border)] text-[var(--gc-muted)]'
                                            }`}
                                        >
                                            <StepIcon size={14} />
                                        </div>
                                        <span
                                            className={`text-[10px] sm:text-[11px] leading-tight font-medium ${
                                                isActiveOrDone ? 'text-[var(--gc-ink)] font-semibold' : 'text-[var(--gc-muted)]'
                                            }`}
                                        >
                                            <span className="hidden sm:inline">{step.label}</span>
                                            <span className="sm:hidden">{step.shortLabel}</span>
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Checkpoint History */}
            <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--gc-muted)]">
                        Tracking Checkpoints
                    </span>
                    {sorted.length > 0 && (
                        <span className="text-[11px] font-medium text-[var(--gc-muted)] tabular-nums">
                            {sorted.length} {sorted.length === 1 ? 'update' : 'updates'}
                        </span>
                    )}
                </div>

                {sorted.length > 0 ? (
                    <div className="space-y-0">
                        {sorted.map((item, idx) => {
                            const isLatest = idx === 0
                            const isLast = idx === sorted.length - 1
                            const IconComponent = getStatusIcon(item.status)
                            const ts = formatTimestamp(item.createdAt)

                            return (
                                <div key={item.id || `${item.status}-${idx}`} className="relative flex gap-3 pb-3 last:pb-0">
                                    {/* Vertical connector */}
                                    {!isLast && (
                                        <span
                                            aria-hidden="true"
                                            className={`absolute left-[13px] top-7 bottom-0 w-px ${
                                                isLatest ? 'bg-[#00A63E]/35' : 'bg-[var(--gc-border)]'
                                            }`}
                                        />
                                    )}

                                    {/* Step Icon */}
                                    <div
                                        className={`relative z-10 mt-0.5 size-7 rounded-full flex items-center justify-center shrink-0 border ${
                                            isLatest
                                                ? 'bg-[#00A63E] border-[#00A63E] text-white ring-4 ring-[#00A63E]/15'
                                                : 'bg-[var(--gc-surface)] border-[var(--gc-border)] text-[var(--gc-muted)]'
                                        }`}
                                    >
                                        <IconComponent size={13} />
                                    </div>

                                    {/* Checkpoint Card */}
                                    <div
                                        className={`flex-1 min-w-0 rounded-xl border px-3 py-2.5 transition-colors ${
                                            isLatest
                                                ? 'bg-[var(--gc-green-wash)]/55 border-[#00A63E]/30'
                                                : 'bg-[var(--gc-surface)]/50 border-[var(--gc-border)]'
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="text-xs font-semibold text-[var(--gc-ink)]">
                                                    {formatStatusLabel(item.status)}
                                                </span>
                                                {isLatest && (
                                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#00A63E]/15 text-[#008236] border border-[#00A63E]/25">
                                                        <span className="size-1.5 rounded-full bg-[#00A63E]" />
                                                        Latest
                                                    </span>
                                                )}
                                            </div>
                                            {ts && (
                                                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--gc-muted)] tabular-nums shrink-0">
                                                    <Clock size={11} className="shrink-0" />
                                                    <span>{ts.date} · {ts.time}</span>
                                                </span>
                                            )}
                                        </div>

                                        {(item.location || item.notes) && (
                                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--gc-muted)]">
                                                {item.location && (
                                                    <span className="inline-flex items-center gap-1 text-[var(--gc-slate)] font-medium">
                                                        <MapPin size={11} className="shrink-0 text-[#00A63E]" />
                                                        <span>{item.location}</span>
                                                    </span>
                                                )}
                                                {item.notes && (
                                                    <span className="text-[var(--gc-muted)]">{item.notes}</span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                ) : (
                    <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-[var(--gc-border)] bg-[var(--gc-surface)]/40 px-3.5 py-3 text-xs text-[var(--gc-muted)]">
                        <Package size={15} className="shrink-0 text-[var(--gc-muted)]" />
                        <span>No tracking checkpoints recorded yet. Updates will appear here automatically.</span>
                    </div>
                )}
            </div>
        </div>
    )
}

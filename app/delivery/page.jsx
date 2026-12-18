'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import {
    Truck,
    Package,
    Warehouse,
    RotateCcw,
    Calculator,
    ShieldCheck,
    CheckCircle2,
    Clock,
    Search,
    MapPin,
    ArrowUpRight,
    TrendingUp,
    Phone,
    Plus,
    RefreshCw,
    SlidersHorizontal,
    AlertTriangle,
    Layers,
    Activity,
    Copy,
    Check,
    X
} from 'lucide-react'
import { useDelivery } from '@/components/delivery/DeliveryLayout'
import DynamicLoader from '@/components/DynamicLoader'
import PromoCarouselBanner from '@/components/PromoCarouselBanner'
import { graphqlRequest } from '@/lib/apiClient'
import {
    GET_DELIVERY_BY_ORDER_QUERY,
    GET_DELIVERY_BY_TRACKING_QUERY,
    GET_DELIVERIES_QUERY,
    UPDATE_DELIVERY_STATUS_MUTATION
} from '@/lib/graphql/delivery'
import { LIST_RETURNS_QUERY } from '@/lib/graphql/return'
import GstinModal from '@/components/delivery/GstinModal'
import { parseShippingAddress } from '@/lib/formatAddress'
import toast from 'react-hot-toast'
import { VelocityTiltCard, StageFocusGroup } from '@/components/motion'

const DEFAULT_COL_WIDTHS = {
    orderId: 185,
    trackingNumber: 205,
    partner: 210,
    contact: 140,
    status: 145,
    action: 115,
}

const MIN_COL_WIDTH = 95

export default function DeliveryDashboardPage() {
    const { profile, warehouses, refetchProfile, refetchWarehouses } = useDelivery()

    const [refreshing, setRefreshing] = useState(false)
    const [gstinModalOpen, setGstinModalOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [searchType, setSearchType] = useState('orderId')
    const [activeDelivery, setActiveDelivery] = useState(null)
    const [managedDelivery, setManagedDelivery] = useState(null)
    const [updatingManagedId, setUpdatingManagedId] = useState(null)
    const [copiedOrderId, setCopiedOrderId] = useState(null)
    const [isSearching, setIsSearching] = useState(false)
    const [returnsCount, setReturnsCount] = useState(0)
    const [deliveriesList, setDeliveriesList] = useState([])
    const [deliveriesTotal, setDeliveriesTotal] = useState(0)
    const [loadingDeliveries, setLoadingDeliveries] = useState(true)
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [colWidths, setColWidths] = useState(DEFAULT_COL_WIDTHS)
    const resizingRef = useRef(null)

    useEffect(() => {
        try {
            const saved = localStorage.getItem('gocart_delivery_table_cols')
            if (saved) {
                const parsed = JSON.parse(saved)
                setColWidths((prev) => ({ ...prev, ...parsed }))
            }
        } catch {}
    }, [])

    const startColumnResize = useCallback((colKey, e) => {
        e.preventDefault()
        e.stopPropagation()
        const startX = e.clientX
        const startWidth = colWidths[colKey] || DEFAULT_COL_WIDTHS[colKey]
        resizingRef.current = { colKey, startX, startWidth }

        const onPointerMove = (moveEvt) => {
            if (!resizingRef.current) return
            const delta = moveEvt.clientX - resizingRef.current.startX
            const nextWidth = Math.max(MIN_COL_WIDTH, Math.min(520, resizingRef.current.startWidth + delta))
            setColWidths((prev) => {
                const updated = { ...prev, [resizingRef.current.colKey]: nextWidth }
                try {
                    localStorage.setItem('gocart_delivery_table_cols', JSON.stringify(updated))
                } catch {}
                return updated
            })
        }

        const onPointerUp = () => {
            resizingRef.current = null
            window.removeEventListener('pointermove', onPointerMove)
            window.removeEventListener('pointerup', onPointerUp)
        }

        window.addEventListener('pointermove', onPointerMove)
        window.addEventListener('pointerup', onPointerUp)
    }, [colWidths])

    const handleResetColumns = () => {
        setColWidths(DEFAULT_COL_WIDTHS)
        try {
            localStorage.removeItem('gocart_delivery_table_cols')
        } catch {}
    }

    const handleCopyText = async (text, label = 'Order ID', e) => {
        if (e) {
            e.preventDefault()
            e.stopPropagation()
        }
        if (!text) return
        try {
            await navigator.clipboard.writeText(String(text))
            setCopiedOrderId(String(text))
            toast.success(`${label} copied!`)
            setTimeout(() => {
                setCopiedOrderId((prev) => (prev === String(text) ? null : prev))
            }, 2000)
        } catch {
            toast.error('Could not copy to clipboard')
        }
    }

    const fetchDeliveries = async (status = statusFilter) => {
        setLoadingDeliveries(true)
        try {
            const partnerId = profile?.partnerId || profile?.id || undefined
            const res = await graphqlRequest(GET_DELIVERIES_QUERY, {
                status: status && status !== 'ALL' ? status : undefined,
                limit: 50,
                offset: 0,
                deliveryPartnerId: partnerId,
            })
            const data = res?.deliveries
            setDeliveriesList(Array.isArray(data?.deliveries) ? data.deliveries : [])
            setDeliveriesTotal(Number(data?.total) || 0)
        } catch (err) {
            console.warn('Failed to fetch deliveries:', err)
            setDeliveriesList([])
        } finally {
            setLoadingDeliveries(false)
        }
    }

    // Load recent return orders count & assigned deliveries
    useEffect(() => {
        graphqlRequest(LIST_RETURNS_QUERY, { limit: 50 })
            .then((data) => {
                if (Array.isArray(data?.listReturns)) {
                    setReturnsCount(data.listReturns.length)
                }
            })
            .catch(() => {})
    }, [])

    useEffect(() => {
        fetchDeliveries(statusFilter)
    }, [statusFilter])

    const handleRefresh = async () => {
        setRefreshing(true)
        await Promise.allSettled([refetchProfile(), refetchWarehouses()])
        setRefreshing(false)
        toast.success('Logistics dashboard synced')
    }

    const handleSearchDelivery = async (e) => {
        e?.preventDefault()
        const q = searchQuery.trim()
        if (!q) {
            toast.error('Enter an Order ID or Tracking Number')
            return
        }

        setIsSearching(true)
        try {
            if (searchType === 'trackingNumber') {
                const res = await graphqlRequest(GET_DELIVERY_BY_TRACKING_QUERY, { trackingNumber: q })
                if (res?.deliveryByTracking) {
                    setActiveDelivery(res.deliveryByTracking)
                    toast.success('Shipment located!')
                } else {
                    toast.error('No delivery record found')
                }
            } else {
                const res = await graphqlRequest(GET_DELIVERY_BY_ORDER_QUERY, { orderId: q })
                if (res?.deliveryByOrder) {
                    setActiveDelivery(res.deliveryByOrder)
                    toast.success('Shipment located!')
                } else {
                    toast.error('No delivery record found')
                }
            }
        } catch (err) {
            toast.error(err.message || 'Lookup failed')
        } finally {
            setIsSearching(false)
        }
    }

    const handleQuickAdvance = async (nextStatus, targetDelivery = activeDelivery) => {
        if (!targetDelivery?.id) return
        const toastId = toast.loading(`Advancing shipment to ${nextStatus.replace(/_/g, ' ')}...`)
        setUpdatingManagedId(targetDelivery.id)

        try {
            const res = await graphqlRequest(UPDATE_DELIVERY_STATUS_MUTATION, {
                id: targetDelivery.id,
                status: nextStatus,
                location: 'Hub Checkpoint'
            })
            if (res?.updateDeliveryStatus) {
                const updated = res.updateDeliveryStatus
                if (activeDelivery?.id === updated.id) {
                    setActiveDelivery(updated)
                }
                if (managedDelivery?.id === updated.id) {
                    setManagedDelivery(updated)
                }
                setDeliveriesList((prev) =>
                    prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
                )
                toast.success(`Shipment updated to ${nextStatus.replace(/_/g, ' ')}!`, { id: toastId })
            }
        } catch (err) {
            toast.error(err.message || 'Status update failed', { id: toastId })
        } finally {
            setUpdatingManagedId(null)
        }
    }

    const partnerName = profile?.companyName || 'Logistics Carrier'
    const approvalStatus = profile?.approvalStatus || 'PENDING'

    return (
        <div className="space-y-6 pb-12">
            {/* Header / Overview */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-[#1C1B19] dark:text-[#F0EEE9] flex items-center gap-2.5">
                        <Truck className="text-[#9A7D52] dark:text-[#B49A70] size-7" /> Logistics Command Dashboard
                    </h1>
                    <p className="text-sm text-[#66625B] dark:text-[#B8B4AB] mt-1">
                        Welcome back, <span className="font-semibold text-[#1C1B19] dark:text-[#F0EEE9]">{partnerName}</span>. Real-time fulfillment tracking, hub management &amp; reverse logistics.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        onClick={handleRefresh}
                        disabled={refreshing}
                        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1B19] dark:text-[#F0EEE9] bg-white dark:bg-[#22211F] border border-[#E4DFD6] dark:border-[#393630] rounded-xl hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition disabled:opacity-50 cursor-pointer"
                    >
                        <RefreshCw size={14} className={refreshing ? 'animate-spin text-[#9A7D52] dark:text-[#B49A70]' : ''} />
                        Sync Data
                    </button>
                    <Link
                        href="/delivery/dispatch"
                        className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#FAF8F4] dark:text-[#171716] bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] rounded-xl transition-colors cursor-pointer"
                    >
                        <Plus size={14} /> New Dispatch
                    </Link>
                </div>
            </div>

            {/* Informative Carrier Operations Briefing Carousel */}
            <PromoCarouselBanner
                variant="briefing"
                intervalMs={5500}
                slides={(() => {
                    const statusUpper = (d) => String(d?.status || '').toUpperCase()
                    const assignedCount = deliveriesList.filter((d) => ['CREATED', 'ASSIGNED', 'PENDING', 'CONFIRMED'].includes(statusUpper(d))).length
                    const transitCount = deliveriesList.filter((d) => ['PICKED_UP', 'IN_TRANSIT', 'SHIPPED'].includes(statusUpper(d))).length
                    const outCount = deliveriesList.filter((d) => statusUpper(d) === 'OUT_FOR_DELIVERY').length
                    const deliveredCount = deliveriesList.filter((d) => ['DELIVERED', 'COMPLETED'].includes(statusUpper(d))).length
                    const pipeMax = Math.max(1, assignedCount, transitCount, outCount, deliveredCount)

                    const totalWorkload = Math.max(1, deliveriesList.length + returnsCount)
                    const hubItems = (warehouses || []).slice(0, 3).map((wh) => ({
                        label: wh.name || wh.city || wh.pincode || 'Fulfillment Hub',
                        displayValue: wh.isActive !== false ? 'Active' : 'Paused',
                        percent: wh.isActive !== false ? 100 : 35,
                        colorClass: wh.isActive !== false ? 'bg-emerald-500' : 'bg-slate-400',
                        textClass: wh.isActive !== false ? 'text-emerald-700' : 'text-slate-500',
                    }))

                    return [
                        {
                            id: 'del-dispatch',
                            isLight: true,
                            badge: profile?.isActive ? 'Carrier Online • Dispatching' : 'Carrier Offline',
                            dotClass: profile?.isActive ? 'bg-emerald-500' : 'bg-slate-400',
                            badgeClass: profile?.isActive
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-slate-100 border-slate-200 text-slate-700',
                            title: `${deliveriesList.length} Active Shipment${deliveriesList.length === 1 ? '' : 's'} in Queue`,
                            subtitle: 'Track pickup checkpoints, out-for-delivery milestones, and proof of delivery in real time.',
                            ctaHref: '/delivery/dispatch',
                            ctaLabel: 'Open Dispatch Console',
                            containerClass: 'bg-white dark:bg-[#22211F] border-[#E4DFD6] dark:border-[#393630] text-[#1C1B19] dark:text-[#F0EEE9]',
                            chart: {
                                type: 'bars',
                                title: 'Dispatch Pipeline',
                                caption: `${deliveriesList.length} jobs`,
                                items: [
                                    { label: 'Assigned', value: assignedCount, percent: Math.round((assignedCount / pipeMax) * 100), colorClass: 'bg-amber-500' },
                                    { label: 'In Transit', value: transitCount, percent: Math.round((transitCount / pipeMax) * 100), colorClass: 'bg-sky-500' },
                                    { label: 'Out Now', value: outCount, percent: Math.round((outCount / pipeMax) * 100), colorClass: 'bg-indigo-500' },
                                    { label: 'Delivered', value: deliveredCount, percent: Math.round((deliveredCount / pipeMax) * 100), colorClass: 'bg-emerald-500' },
                                ],
                            },
                            metrics: [
                                { label: 'Assigned', value: deliveriesList.length, valueClass: 'text-slate-900' },
                                { label: 'In Transit', value: transitCount + outCount, valueClass: 'text-sky-700' },
                                { label: 'Delivered', value: deliveredCount, valueClass: 'text-emerald-700' },
                            ],
                        },
                        {
                            id: 'del-returns',
                            isLight: true,
                            badge: 'Reverse Logistics',
                            dotClass: returnsCount > 0 ? 'bg-amber-500' : 'bg-emerald-500',
                            badgeClass: returnsCount > 0
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800',
                            title: returnsCount > 0
                                ? `${returnsCount} Return Pickup${returnsCount === 1 ? '' : 's'} Pending`
                                : 'All Return Pickups Cleared',
                            subtitle: 'Coordinate doorstep return inspections and warehouse drop-offs across your assigned routes.',
                            ctaHref: '/delivery/returns',
                            ctaLabel: 'View Return Pickups',
                            containerClass: 'bg-white dark:bg-[#22211F] border-[#E4DFD6] dark:border-[#393630] text-[#1C1B19] dark:text-[#F0EEE9]',
                            chart: {
                                type: 'progress',
                                title: 'Workload Breakdown',
                                caption: `${totalWorkload} total`,
                                items: [
                                    {
                                        label: 'Forward Deliveries',
                                        displayValue: `${deliveriesList.length}`,
                                        percent: Math.round((deliveriesList.length / totalWorkload) * 100),
                                        colorClass: 'bg-emerald-500',
                                        textClass: 'text-emerald-700',
                                    },
                                    {
                                        label: 'Return Pickups',
                                        displayValue: `${returnsCount}`,
                                        percent: Math.round((returnsCount / totalWorkload) * 100),
                                        colorClass: returnsCount > 0 ? 'bg-amber-500' : 'bg-slate-400',
                                        textClass: returnsCount > 0 ? 'text-amber-600' : 'text-slate-600',
                                    },
                                    {
                                        label: 'Connected Hubs',
                                        displayValue: `${warehouses?.length || 0}`,
                                        percent: Math.min(100, (warehouses?.length || 0) * 25),
                                        colorClass: 'bg-sky-500',
                                        textClass: 'text-sky-700',
                                    },
                                ],
                            },
                            metrics: [
                                { label: 'Returns', value: returnsCount, valueClass: returnsCount > 0 ? 'text-amber-600' : 'text-emerald-600' },
                                { label: 'Hubs', value: warehouses?.length || 0, valueClass: 'text-slate-900' },
                                { label: 'Status', value: profile?.isActive ? 'Online' : 'Offline', valueClass: profile?.isActive ? 'text-emerald-700' : 'text-slate-500' },
                            ],
                        },
                        {
                            id: 'del-hubs',
                            isLight: true,
                            badge: 'Network & Rates',
                            dotClass: 'bg-sky-500',
                            badgeClass: 'bg-sky-50 border-sky-200 text-sky-800',
                            title: `${warehouses?.length || 0} Connected Hub${(warehouses?.length || 0) === 1 ? '' : 's'} Active`,
                            subtitle: 'Estimate zone-based shipping fees and inspect active fulfillment hub coverage.',
                            ctaHref: '/delivery/calculator',
                            ctaLabel: 'Open Rate Calculator',
                            containerClass: 'bg-white dark:bg-[#22211F] border-[#E4DFD6] dark:border-[#393630] text-[#1C1B19] dark:text-[#F0EEE9]',
                            chart: hubItems.length > 0 ? {
                                type: 'progress',
                                title: 'Fulfillment Hubs',
                                caption: `${warehouses?.length || 0} linked`,
                                items: hubItems,
                            } : null,
                            metrics: [
                                { label: 'Hubs', value: warehouses?.length || 0, valueClass: 'text-sky-700' },
                                { label: 'GSTIN', value: profile?.gstin ? 'Verified' : 'Pending', valueClass: profile?.gstin ? 'text-emerald-700' : 'text-amber-600' },
                                { label: 'Rates', value: 'Live', valueClass: 'text-slate-900' },
                            ],
                        },
                    ]
                })()}
            />

            {/* GSTIN Registration Banner (if not yet registered) */}
            {!profile?.gstin && (
                <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2.5">
                        <AlertTriangle className="text-amber-600 size-5 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-bold text-slate-800 text-sm">Carrier GSTIN Registration Required</p>
                            <p className="text-slate-600 mt-0.5 leading-relaxed">
                                Enter your 15-character GSTIN to enable automated dispatch consignments, merchant order routing, and platform tax compliance.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setGstinModalOpen(true)}
                        className="px-4 py-2 bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] font-bold rounded-xl transition cursor-pointer self-start sm:self-auto shrink-0 flex items-center gap-1.5"
                    >
                        <ShieldCheck size={14} /> Enter GST Number
                    </button>
                </div>
            )}

            {/* Metrics Grid */}
            <StageFocusGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <VelocityTiltCard maxTilt={5} className="motion-stage-item">
                <div className="relative overflow-hidden bg-white dark:bg-[#22211F] p-6 rounded-2xl border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition-colors space-y-2 h-full">
                    <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#9A7D52] to-[#B49A70]" />
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB]">Active Warehouses</span>
                        <div className="p-2.5 rounded-xl bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]">
                            <Warehouse size={19} />
                        </div>
                    </div>
                    <p className="text-3xl font-extrabold text-[#1C1B19] dark:text-[#F0EEE9]">
                        {warehouses.length}
                    </p>
                    <p className="text-xs text-[#66625B] dark:text-[#B8B4AB] font-medium">Fulfillment pickup hubs</p>
                </div>
                </VelocityTiltCard>

                <VelocityTiltCard maxTilt={5} className="motion-stage-item">
                <div className="relative overflow-hidden bg-white dark:bg-[#22211F] p-6 rounded-2xl border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition-colors space-y-2 h-full">
                    <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#9A7D52] to-[#B49A70]" />
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB]">Return Pickups</span>
                        <div className="p-2.5 rounded-xl bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]">
                            <RotateCcw size={19} />
                        </div>
                    </div>
                    <p className="text-3xl font-extrabold text-[#1C1B19] dark:text-[#F0EEE9]">
                        {returnsCount}
                    </p>
                    <p className="text-xs text-[#9A7D52] dark:text-[#B49A70] font-semibold">Pending inspection</p>
                </div>
                </VelocityTiltCard>

                <VelocityTiltCard maxTilt={5} className="motion-stage-item">
                <div className="relative overflow-hidden bg-white dark:bg-[#22211F] p-6 rounded-2xl border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition-colors space-y-2 h-full">
                    <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#9A7D52] to-[#B49A70]" />
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB]">Carrier Status</span>
                        <div className="p-2.5 rounded-xl bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]">
                            <Activity size={19} />
                        </div>
                    </div>
                    <p className="text-xl sm:text-2xl font-extrabold text-[#1C1B19] dark:text-[#F0EEE9] leading-tight">
                        {profile?.isActive ? 'Active Dispatch' : 'Paused (Offline)'}
                    </p>
                    <p className="text-xs text-[#66625B] dark:text-[#B8B4AB] font-medium">Network receiving status</p>
                </div>
                </VelocityTiltCard>

                <VelocityTiltCard maxTilt={5} className="motion-stage-item">
                <div
                    onClick={() => setGstinModalOpen(true)}
                    className="relative overflow-hidden bg-white dark:bg-[#22211F] p-6 rounded-2xl border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition-colors cursor-pointer group space-y-2 h-full"
                    title="Click to register or update GSTIN"
                >
                    <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#9A7D52] to-[#B49A70]" />
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB]">GSTIN Verification</span>
                        <div className={`p-2.5 rounded-xl border ${profile?.isGstinVerified ? 'verified-spotlight' : 'bg-[#F3F0EA] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]'}`}>
                            <ShieldCheck size={19} />
                        </div>
                    </div>
                    <p className={`text-xl sm:text-2xl font-extrabold leading-tight ${profile?.isGstinVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#1C1B19] dark:text-[#F0EEE9]'}`}>
                        {profile?.isGstinVerified ? 'Tax Verified' : 'Pending Verification'}
                    </p>
                    <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[#66625B] dark:text-[#B8B4AB] font-semibold truncate">
                            {profile?.gstin ? profile.gstin : 'No GSTIN registered'}
                        </span>
                        <span className="text-[#9A7D52] dark:text-[#B49A70] font-bold text-xs group-hover:underline shrink-0 ml-1">
                            {profile?.gstin ? 'Edit →' : '+ Register →'}
                        </span>
                    </div>
                </div>
                </VelocityTiltCard>
            </StageFocusGroup>

            {/* Quick Shipment Lookup & Dispatch Manager */}
            <div className="bg-white dark:bg-[#22211F] p-7 rounded-2xl border border-[#E4DFD6] dark:border-[#393630] space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4DFD6] dark:border-[#393630] pb-4">
                    <div>
                        <h2 className="text-lg font-bold text-[#1C1B19] dark:text-[#F0EEE9] flex items-center gap-2">
                            <Search size={19} className="text-[#9A7D52] dark:text-[#B49A70]" /> Quick Dispatch &amp; Shipment Finder
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Quickly lookup and advance a customer package checkpoint.
                        </p>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-semibold">
                        <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                            <input
                                type="radio"
                                name="dashSearchType"
                                checked={searchType === 'orderId'}
                                onChange={() => setSearchType('orderId')}
                                className="accent-amber-600"
                            />
                            Order ID
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                            <input
                                type="radio"
                                name="dashSearchType"
                                checked={searchType === 'trackingNumber'}
                                onChange={() => setSearchType('trackingNumber')}
                                className="accent-amber-600"
                            />
                            Tracking Number
                        </label>
                    </div>
                </div>

                <form onSubmit={handleSearchDelivery} className="flex flex-col sm:flex-row gap-3">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={searchType === 'orderId' ? 'Enter customer Order ID (e.g. ord-123)...' : 'Enter TRK-... tracking number'}
                        className="flex-1 px-4 py-3 text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition font-medium"
                    />
                    <button
                        type="submit"
                        disabled={isSearching}
                        className="px-6 py-3 bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] font-bold text-sm rounded-xl transition disabled:opacity-50 cursor-pointer"
                    >
                        {isSearching ? 'Locating...' : 'Lookup Shipment'}
                    </button>
                </form>

                {activeDelivery && (
                    <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3 animate-in fade-in">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 pb-2">
                            <div>
                                <span className="font-mono text-xs font-bold text-slate-800">
                                    Tracking: {activeDelivery.trackingNumber || 'Pending'}
                                </span>
                                <p className="text-[11px] text-slate-500">Order: {activeDelivery.orderId}</p>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 uppercase self-start sm:self-auto">
                                {activeDelivery.status}
                            </span>
                        </div>

                        <p className="text-xs text-slate-600">
                            <strong>Destination:</strong> {parseShippingAddress(activeDelivery.shippingAddress)?.formatted || 'Address on file'}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            {activeDelivery.status === 'CREATED' && (
                                <button
                                    onClick={() => handleQuickAdvance('PICKED_UP')}
                                    className="px-3.5 py-1.5 bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] font-bold text-xs rounded-lg transition cursor-pointer"
                                >
                                    Mark Picked Up
                                </button>
                            )}
                            {activeDelivery.status === 'PICKED_UP' && (
                                <button
                                    onClick={() => handleQuickAdvance('IN_TRANSIT')}
                                    className="px-3.5 py-1.5 bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] font-bold text-xs rounded-lg transition cursor-pointer"
                                >
                                    Mark In Transit
                                </button>
                            )}
                            {activeDelivery.status === 'IN_TRANSIT' && (
                                <button
                                    onClick={() => handleQuickAdvance('OUT_FOR_DELIVERY')}
                                    className="px-3.5 py-1.5 bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] font-bold text-xs rounded-lg transition cursor-pointer"
                                >
                                    Mark Out for Delivery
                                </button>
                            )}
                            {activeDelivery.status === 'OUT_FOR_DELIVERY' && (
                                <button
                                    onClick={() => handleQuickAdvance('DELIVERED')}
                                    className="px-4 py-1.5 bg-[#9A7D52] hover:bg-[#856a44] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] font-bold text-xs rounded-lg transition cursor-pointer"
                                >
                                    Confirm Delivered
                                </button>
                            )}
                            <Link
                                href="/delivery/dispatch"
                                className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition"
                            >
                                Full Dispatch Details &rarr;
                            </Link>
                        </div>
                    </div>
                )}
            </div>

            {/* Active Warehouse Pickup Hubs Preview */}
            <div className="bg-white p-7 rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                            <Warehouse size={19} className="text-amber-600" /> Carrier Pickup & Fulfillment Hubs
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Active distribution nodes authorized for merchant pickup dispatch.
                        </p>
                    </div>
                    <Link
                        href="/delivery/warehouses"
                        className="text-xs font-bold text-amber-600 hover:text-amber-700 hover:underline flex items-center gap-1"
                    >
                        Manage All Hubs &rarr;
                    </Link>
                </div>

                {warehouses.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2">
                        <Warehouse size={32} className="mx-auto text-slate-400" />
                        <p className="text-sm font-semibold text-slate-700">No Warehouse Facilities Registered</p>
                        <p className="text-xs text-slate-500 max-w-sm mx-auto">
                            Add distribution hubs with Indian postal codes to receive merchant consignment pickups.
                        </p>
                        <Link
                            href="/delivery/warehouses"
                            className="inline-flex items-center gap-1.5 px-4 py-2 mt-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition"
                        >
                            <Plus size={14} /> Add First Hub
                        </Link>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold tracking-wider border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3">Facility Name</th>
                                    <th className="px-4 py-3">Hub Code</th>
                                    <th className="px-4 py-3">Region / Pincode</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {warehouses.slice(0, 5).map((w) => (
                                    <tr key={w.id} className="hover:bg-slate-50/60 transition">
                                        <td className="px-4 py-3 font-semibold text-slate-900">
                                            {w.name}
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                                            {w.code}
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-600">
                                            {w.city ? `${w.city}, ${w.state || ''} (${w.postalCode || ''})` : w.postalCode || 'N/A'}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                ● Operational
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Assigned Deliveries & Orders Table */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                        <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                            <Package size={18} className="text-amber-600" /> Assigned Deliveries ({deliveriesTotal})
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Live deliveries assigned to your carrier account. Click any row to inspect or advance its stage.
                        </p>
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {['ALL', 'CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].map((st) => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setStatusFilter(st)}
                                className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                                    statusFilter === st ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                {st === 'ALL' ? 'All' : st.replace(/_/g, ' ')}
                            </button>
                        ))}
                    </div>
                </div>

                {loadingDeliveries ? (
                    <DynamicLoader preset="delivery" variant="list" count={3} />
                ) : deliveriesList.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center">No deliveries found for this filter.</p>
                ) : (
                    <div className="space-y-2">
                        <div className="flex items-center justify-end">
                            <button
                                type="button"
                                onClick={handleResetColumns}
                                className="text-[11px] font-medium text-slate-400 hover:text-slate-700 transition cursor-pointer"
                            >
                                Reset column widths
                            </button>
                        </div>
                        <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
                            <table className="w-full table-fixed text-left text-xs border-collapse">
                                <colgroup>
                                    <col style={{ width: `${colWidths.orderId}px` }} />
                                    <col style={{ width: `${colWidths.trackingNumber}px` }} />
                                    <col style={{ width: `${colWidths.partner}px` }} />
                                    <col style={{ width: `${colWidths.contact}px` }} />
                                    <col style={{ width: `${colWidths.status}px` }} />
                                    <col style={{ width: `${colWidths.action}px` }} />
                                </colgroup>
                                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold select-none">
                                    <tr>
                                        {[
                                            { key: 'orderId', label: 'Order ID' },
                                            { key: 'trackingNumber', label: 'Tracking #' },
                                            { key: 'partner', label: 'Partner' },
                                            { key: 'contact', label: 'Contact' },
                                            { key: 'status', label: 'Status' },
                                            { key: 'action', label: 'Action', alignRight: true },
                                        ].map((col, idx, arr) => (
                                            <th
                                                key={col.key}
                                                className={`relative px-4 py-3 whitespace-nowrap ${col.alignRight ? 'text-right' : ''}`}
                                            >
                                                <span>{col.label}</span>
                                                {idx < arr.length - 1 && (
                                                    <span
                                                        onPointerDown={(e) => startColumnResize(col.key, e)}
                                                        title="Drag to resize column"
                                                        className="absolute top-0 right-0 h-full w-2 cursor-col-resize group/resizer flex items-center justify-center"
                                                    >
                                                        <span className="h-4 w-0.5 rounded-full bg-slate-200 group-hover/resizer:bg-amber-500 group-hover/resizer:h-6 transition-all" />
                                                    </span>
                                                )}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {deliveriesList.map((del) => {
                                        const isCopied = copiedOrderId === String(del.orderId)
                                        return (
                                            <tr
                                                key={del.id}
                                                onClick={() => setManagedDelivery(del)}
                                                className="hover:bg-slate-50/80 transition cursor-pointer"
                                            >
                                                <td className="px-4 py-3 font-mono font-bold text-slate-800">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <span className="truncate" title={del.orderId}>
                                                            {del.orderId || '-'}
                                                        </span>
                                                        {del.orderId && (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => handleCopyText(del.orderId, 'Order ID', e)}
                                                                title="Copy full Order ID"
                                                                className={`p-1 rounded-md border shrink-0 transition cursor-pointer ${
                                                                    isCopied
                                                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                                                                        : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700 hover:border-slate-300'
                                                                }`}
                                                            >
                                                                {isCopied ? <Check size={12} /> : <Copy size={12} />}
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 font-mono text-slate-600 truncate" title={del.trackingNumber || 'Pending'}>
                                                    {del.trackingNumber || 'Pending'}
                                                </td>
                                                <td className="px-4 py-3 font-semibold text-slate-700" title={del.deliveryPartner}>
                                                    {del.deliveryPartner}
                                                </td>
                                                <td className="px-4 py-3 text-slate-500 truncate">{del.contactNumber || '-'}</td>
                                                <td className="px-4 py-3">
                                                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 whitespace-nowrap">
                                                        {del.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            setManagedDelivery(del)
                                                        }}
                                                        className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-amber-600 text-white font-semibold text-[11px] transition cursor-pointer"
                                                    >
                                                        Manage
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Quick Portal Navigation Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Link
                    href="/delivery/dispatch"
                    className="group bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-amber-400 hover:shadow-md transition cursor-pointer"
                >
                    <div className="size-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                        <Truck size={20} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center justify-between">
                        Dispatch & Shipments
                        <ArrowUpRight size={15} className="text-slate-400 group-hover:text-amber-600 transition" />
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                        Generate carrier shipments, advance transit checkpoints, and handle customer door deliveries.
                    </p>
                </Link>

                <Link
                    href="/delivery/warehouses"
                    className="group bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-amber-400 hover:shadow-md transition cursor-pointer"
                >
                    <div className="size-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                        <Warehouse size={20} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center justify-between">
                        Fulfillment Warehouse Hubs
                        <ArrowUpRight size={15} className="text-slate-400 group-hover:text-emerald-600 transition" />
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                        Register distribution facilities with pincode auto-fill where merchants stock SKU inventory.
                    </p>
                </Link>

                <Link
                    href="/delivery/returns"
                    className="group bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-amber-400 hover:shadow-md transition cursor-pointer"
                >
                    <div className="size-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                        <RotateCcw size={20} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center justify-between">
                        Return Pickups & Inspections
                        <ArrowUpRight size={15} className="text-slate-400 group-hover:text-indigo-600 transition" />
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                        Perform doorstep verification for customer returns, inspect product condition, and authorize refunds.
                    </p>
                </Link>
            </div>

            {/* Manage Assigned Delivery Modal */}
            {managedDelivery && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
                    onClick={() => setManagedDelivery(null)}
                >
                    <div
                        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-amber-100 text-amber-700">
                                    <Package size={18} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Manage Shipment</h3>
                                    <p className="text-[11px] text-slate-500">Inspect details or advance delivery stage</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setManagedDelivery(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                                aria-label="Close modal"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="p-6 space-y-4 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Order ID</span>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono font-bold text-slate-800 truncate" title={managedDelivery.orderId}>
                                            {managedDelivery.orderId || '-'}
                                        </span>
                                        {managedDelivery.orderId && (
                                            <button
                                                type="button"
                                                onClick={(e) => handleCopyText(managedDelivery.orderId, 'Order ID', e)}
                                                className="p-1 rounded-md bg-white border border-slate-200 text-slate-500 hover:text-slate-800 shrink-0 cursor-pointer"
                                                title="Copy Order ID"
                                            >
                                                {copiedOrderId === String(managedDelivery.orderId) ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tracking #</span>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono font-semibold text-slate-700 truncate">
                                            {managedDelivery.trackingNumber || 'Pending'}
                                        </span>
                                        {managedDelivery.trackingNumber && (
                                            <button
                                                type="button"
                                                onClick={(e) => handleCopyText(managedDelivery.trackingNumber, 'Tracking #', e)}
                                                className="p-1 rounded-md bg-white border border-slate-200 text-slate-500 hover:text-slate-800 shrink-0 cursor-pointer"
                                                title="Copy Tracking Number"
                                            >
                                                {copiedOrderId === String(managedDelivery.trackingNumber) ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-semibold text-slate-700">{managedDelivery.deliveryPartner || 'Logistics Partner'}</span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 uppercase">
                                        {managedDelivery.status}
                                    </span>
                                </div>
                                <p className="text-slate-600">
                                    <strong>Contact:</strong> {managedDelivery.contactNumber || '-'}
                                </p>
                                <p className="text-slate-600">
                                    <strong>Destination:</strong> {parseShippingAddress(managedDelivery.shippingAddress)?.formatted || 'Address on file'}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                {managedDelivery.status === 'CREATED' && (
                                    <button
                                        type="button"
                                        disabled={updatingManagedId === managedDelivery.id}
                                        onClick={() => handleQuickAdvance('PICKED_UP', managedDelivery)}
                                        className="px-4 py-2 bg-blue-600 text-white font-bold text-xs rounded-xl hover:bg-blue-700 transition cursor-pointer disabled:opacity-50"
                                    >
                                        Mark Picked Up
                                    </button>
                                )}
                                {managedDelivery.status === 'PICKED_UP' && (
                                    <button
                                        type="button"
                                        disabled={updatingManagedId === managedDelivery.id}
                                        onClick={() => handleQuickAdvance('IN_TRANSIT', managedDelivery)}
                                        className="px-4 py-2 bg-amber-600 text-white font-bold text-xs rounded-xl hover:bg-amber-700 transition cursor-pointer disabled:opacity-50"
                                    >
                                        Mark In Transit
                                    </button>
                                )}
                                {managedDelivery.status === 'IN_TRANSIT' && (
                                    <button
                                        type="button"
                                        disabled={updatingManagedId === managedDelivery.id}
                                        onClick={() => handleQuickAdvance('OUT_FOR_DELIVERY', managedDelivery)}
                                        className="px-4 py-2 bg-indigo-600 text-white font-bold text-xs rounded-xl hover:bg-indigo-700 transition cursor-pointer disabled:opacity-50"
                                    >
                                        Mark Out for Delivery
                                    </button>
                                )}
                                {managedDelivery.status === 'OUT_FOR_DELIVERY' && (
                                    <button
                                        type="button"
                                        disabled={updatingManagedId === managedDelivery.id}
                                        onClick={() => handleQuickAdvance('DELIVERED', managedDelivery)}
                                        className="px-4 py-2 bg-emerald-600 text-white font-bold text-xs rounded-xl hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                                    >
                                        Confirm Delivered
                                    </button>
                                )}
                                <Link
                                    href="/delivery/dispatch"
                                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
                                >
                                    Full Dispatch Details &rarr;
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* GSTIN Registration Modal */}
            <GstinModal
                isOpen={gstinModalOpen}
                onClose={() => setGstinModalOpen(false)}
                partnerId={profile?.partnerId || profile?.id}
                currentGstin={profile?.gstin}
                onSuccess={() => refetchProfile()}
            />
        </div>
    )
}

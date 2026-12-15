'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { SectionLoader } from '@/components/DynamicLoader'
import {
    RotateCcw,
    RefreshCw,
    CheckCircle2,
    XCircle,
    Clock,
    Truck,
    PackageCheck,
    ExternalLink,
    Search,
    Eye,
    X,
    CreditCard,
    ShieldCheck,
    AlertCircle,
    MapPin,
    Package,
    ArrowRight,
} from 'lucide-react'
import { graphqlRequest } from '@/lib/apiClient'
import { LIST_RETURNS_QUERY, UPDATE_RETURN_STATUS_MUTATION } from '@/lib/graphql/return'
import { GET_ORDER_QUERY } from '@/lib/graphql/order'
import { GET_PAYMENT_BY_ORDER_QUERY } from '@/lib/graphql/payment'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { useDialog } from '@/components/DialogProvider'
import toast from 'react-hot-toast'

const PIPELINE_STEPS = [
    { key: 'REQUESTED', label: 'Requested', desc: 'Customer submitted request' },
    { key: 'APPROVED', label: 'Approved', desc: 'Merchant approved return' },
    { key: 'LOGISTICS', label: 'Pickup & Verify', desc: 'Courier pickup / inspection' },
    { key: 'COMPLETED', label: 'Refunded / Done', desc: 'Refund issued & closed' },
]

function getStepIndex(status) {
    const s = String(status || '').toUpperCase()
    if (['RETURN_REQUESTED', 'REQUESTED', 'REPLACEMENT_REQUESTED', 'EXCHANGE_REQUESTED', 'UNDER_REVIEW'].includes(s)) return 0
    if (s === 'APPROVED') return 1
    if (['PICKUP_SCHEDULED', 'PICKED_UP', 'RECEIVED', 'ITEM_RECEIVED', 'VERIFIED'].includes(s)) return 2
    if (['REFUND_INITIATED', 'REPLACEMENT_INITIATED', 'EXCHANGE_INITIATED', 'COMPLETED'].includes(s)) return 3
    return -1
}

function getStatusBadge(status) {
    const s = String(status || '').toUpperCase()
    if (['COMPLETED', 'REFUND_INITIATED', 'REPLACEMENT_INITIATED', 'EXCHANGE_INITIATED'].includes(s)) {
        return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    }
    if (['REJECTED', 'CANCELLED'].includes(s)) {
        return 'bg-rose-50 text-rose-700 border-rose-200'
    }
    if (['VERIFIED', 'RECEIVED', 'ITEM_RECEIVED', 'PICKED_UP'].includes(s)) {
        return 'bg-blue-50 text-blue-700 border-blue-200'
    }
    if (['APPROVED', 'PICKUP_SCHEDULED'].includes(s)) {
        return 'bg-indigo-50 text-indigo-700 border-indigo-200'
    }
    return 'bg-amber-50 text-amber-700 border-amber-200'
}

function parseAddress(shippingAddress) {
    if (!shippingAddress) return null
    if (typeof shippingAddress === 'object') return shippingAddress
    try {
        return JSON.parse(shippingAddress)
    } catch {
        return { street: String(shippingAddress) }
    }
}

export default function StoreReturnsPage() {
    const { formatPrice } = useCurrency()
    const { prompt: promptDialog } = useDialog()

    const [returnsList, setReturnsList] = useState([])
    const [loading, setLoading] = useState(true)
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [typeFilter, setTypeFilter] = useState('ALL') // 'ALL' | 'RETURN' | 'REPLACEMENT' | 'EXCHANGE'
    const [searchQuery, setSearchQuery] = useState('')
    const [updatingId, setUpdatingId] = useState(null)

    // Detail Modal State (Return + Linked Order + Payment)
    const [selectedReturn, setSelectedReturn] = useState(null)
    const [linkedOrder, setLinkedOrder] = useState(null)
    const [linkedPayment, setLinkedPayment] = useState(null)
    const [loadingDetail, setLoadingDetail] = useState(false)

    const fetchReturns = async () => {
        setLoading(true)
        try {
            const res = await graphqlRequest(LIST_RETURNS_QUERY, {
                limit: 100,
                offset: 0,
            })
            if (Array.isArray(res?.listReturns)) {
                setReturnsList(res.listReturns)
            } else {
                setReturnsList([])
            }
        } catch (err) {
            toast.error(err.message || 'Failed to load returns')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchReturns()
    }, [])

    const handleStatusChange = async (ret, nextStatus) => {
        let rejectionReason
        if (nextStatus === 'REJECTED') {
            rejectionReason = await promptDialog({
                title: 'Reject Return Request',
                description: 'Provide a clear reason for rejecting this request. The customer will be notified.',
                label: 'Rejection Reason',
                placeholder: 'e.g. Outside return window, item damaged by customer...',
                suggestions: [
                    'Return window expired',
                    'Item used or missing original packaging',
                    'Physical damage not covered under return policy',
                ],
                confirmText: 'Reject Request',
                variant: 'danger',
            })
            if (!rejectionReason) return
        }

        setUpdatingId(ret.id)
        const toastId = toast.loading(`Updating status to ${nextStatus.replace(/_/g, ' ')}...`)
        try {
            const res = await graphqlRequest(UPDATE_RETURN_STATUS_MUTATION, {
                id: ret.id,
                status: nextStatus,
                rejectionReason: rejectionReason || undefined,
            })
            if (res?.updateReturnStatus) {
                const updatedStatus = res.updateReturnStatus.status
                setReturnsList((prev) =>
                    prev.map((r) => (r.id === ret.id ? { ...r, status: updatedStatus } : r))
                )
                if (selectedReturn?.id === ret.id) {
                    setSelectedReturn((prev) => (prev ? { ...prev, status: updatedStatus } : prev))
                }
                toast.success(`Return updated to ${updatedStatus.replace(/_/g, ' ')}`, { id: toastId })
            }
        } catch (err) {
            toast.error(err.message || 'Failed to update return status', { id: toastId })
        } finally {
            setUpdatingId(null)
        }
    }

    const openDetailModal = async (ret) => {
        setSelectedReturn(ret)
        setLinkedOrder(null)
        setLinkedPayment(null)
        if (!ret?.orderId) return
        setLoadingDetail(true)
        try {
            const [ordRes, payRes] = await Promise.allSettled([
                graphqlRequest(GET_ORDER_QUERY, { id: String(ret.orderId) }),
                graphqlRequest(GET_PAYMENT_BY_ORDER_QUERY, { orderId: String(ret.orderId) }),
            ])
            if (ordRes.status === 'fulfilled' && ordRes.value?.order) {
                setLinkedOrder(ordRes.value.order)
            }
            if (payRes.status === 'fulfilled' && payRes.value?.paymentByOrderId) {
                setLinkedPayment(payRes.value.paymentByOrderId)
            }
        } finally {
            setLoadingDetail(false)
        }
    }

    const counts = useMemo(() => {
        const res = { ALL: returnsList.length, REVIEW: 0, PICKUP: 0, TRANSIT: 0, DONE: 0, REJECTED: 0 }
        for (const r of returnsList) {
            const s = String(r.status || '').toUpperCase()
            if (['RETURN_REQUESTED', 'REQUESTED', 'REPLACEMENT_REQUESTED', 'EXCHANGE_REQUESTED', 'UNDER_REVIEW'].includes(s)) res.REVIEW++
            else if (['APPROVED', 'PICKUP_SCHEDULED'].includes(s)) res.PICKUP++
            else if (['PICKED_UP', 'RECEIVED', 'ITEM_RECEIVED', 'VERIFIED'].includes(s)) res.TRANSIT++
            else if (['REFUND_INITIATED', 'REPLACEMENT_INITIATED', 'EXCHANGE_INITIATED', 'COMPLETED'].includes(s)) res.DONE++
            else if (['REJECTED', 'CANCELLED'].includes(s)) res.REJECTED++
        }
        return res
    }, [returnsList])

    const filteredReturns = useMemo(() => {
        return returnsList.filter((r) => {
            const s = String(r.status || '').toUpperCase()
            if (statusFilter === 'REVIEW' && !['RETURN_REQUESTED', 'REQUESTED', 'REPLACEMENT_REQUESTED', 'EXCHANGE_REQUESTED', 'UNDER_REVIEW'].includes(s)) return false
            if (statusFilter === 'PICKUP' && !['APPROVED', 'PICKUP_SCHEDULED'].includes(s)) return false
            if (statusFilter === 'TRANSIT' && !['PICKED_UP', 'RECEIVED', 'ITEM_RECEIVED', 'VERIFIED'].includes(s)) return false
            if (statusFilter === 'DONE' && !['REFUND_INITIATED', 'REPLACEMENT_INITIATED', 'EXCHANGE_INITIATED', 'COMPLETED'].includes(s)) return false
            if (statusFilter === 'REJECTED' && !['REJECTED', 'CANCELLED'].includes(s)) return false

            if (typeFilter !== 'ALL') {
                const t = String(r.type || 'RETURN').toUpperCase()
                if (t !== typeFilter) return false
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim()
                const matchId = r.id?.toLowerCase().includes(q)
                const matchOrder = r.orderId?.toLowerCase().includes(q)
                const matchReason = (r.reason || '').toLowerCase().includes(q)
                if (!matchId && !matchOrder && !matchReason) return false
            }
            return true
        })
    }, [returnsList, statusFilter, typeFilter, searchQuery])

    const renderGuidedActions = (ret, compact = true) => {
        const s = String(ret.status || '').toUpperCase()
        const isBusy = updatingId === ret.id
        const btnBase = compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'

        if (['RETURN_REQUESTED', 'REQUESTED', 'REPLACEMENT_REQUESTED', 'EXCHANGE_REQUESTED', 'UNDER_REVIEW'].includes(s)) {
            return (
                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ret, 'APPROVED')}
                        className={`${btnBase} font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition cursor-pointer disabled:opacity-50`}
                    >
                        Approve
                    </button>
                    {s !== 'UNDER_REVIEW' && (
                        <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(ret, 'UNDER_REVIEW')}
                            className={`${btnBase} font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg transition cursor-pointer disabled:opacity-50`}
                        >
                            Review
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ret, 'REJECTED')}
                        className={`${btnBase} font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition cursor-pointer disabled:opacity-50`}
                    >
                        Reject
                    </button>
                </div>
            )
        }

        if (s === 'APPROVED') {
            return (
                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ret, 'PICKUP_SCHEDULED')}
                        className={`${btnBase} font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition cursor-pointer disabled:opacity-50`}
                    >
                        Schedule Pickup
                    </button>
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ret, 'RECEIVED')}
                        className={`${btnBase} font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition cursor-pointer disabled:opacity-50`}
                    >
                        Mark Received
                    </button>
                </div>
            )
        }

        if (s === 'PICKUP_SCHEDULED') {
            return (
                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                    <span className="text-[11px] text-indigo-600 font-medium flex items-center gap-1">
                        <Truck size={12} /> Awaiting Courier
                    </span>
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ret, 'PICKED_UP')}
                        className={`${btnBase} font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg transition cursor-pointer disabled:opacity-50`}
                    >
                        Mark Picked Up
                    </button>
                </div>
            )
        }

        if (s === 'PICKED_UP') {
            return (
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStatusChange(ret, 'RECEIVED')}
                    className={`${btnBase} font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition cursor-pointer disabled:opacity-50`}
                >
                    Mark Received at Store
                </button>
            )
        }

        if (['RECEIVED', 'ITEM_RECEIVED', 'VERIFIED'].includes(s)) {
            const isReturn = String(ret.type || 'RETURN').toUpperCase() === 'RETURN'
            const nextLabel = isReturn
                ? 'Issue Refund & Complete'
                : ret.type === 'EXCHANGE'
                ? 'Complete Exchange'
                : 'Complete Replacement'

            return (
                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ret, 'COMPLETED')}
                        className={`${btnBase} font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition cursor-pointer disabled:opacity-50`}
                    >
                        {nextLabel}
                    </button>
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(ret, 'REJECTED')}
                        className={`${btnBase} font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition cursor-pointer disabled:opacity-50`}
                    >
                        Reject
                    </button>
                </div>
            )
        }

        if (['REFUND_INITIATED', 'REPLACEMENT_INITIATED', 'EXCHANGE_INITIATED'].includes(s)) {
            return (
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStatusChange(ret, 'COMPLETED')}
                    className={`${btnBase} font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition cursor-pointer disabled:opacity-50`}
                >
                    Mark Completed
                </button>
            )
        }

        return (
            <span className="text-[11px] text-slate-400 font-medium italic">
                {s === 'COMPLETED' ? 'Closed & Refunded' : s.replace(/_/g, ' ')}
            </span>
        )
    }

    return (
        <div className="w-full space-y-6 pb-12 text-slate-700">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2.5">
                        <RotateCcw className="text-emerald-600 size-7" /> Returns, Replacements &amp; Exchanges
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        Step-by-step return approval, courier pickup tracking, and refund settlement.
                    </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                    <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                        {['ALL', 'RETURN', 'REPLACEMENT', 'EXCHANGE'].map((tp) => (
                            <button
                                key={tp}
                                type="button"
                                onClick={() => setTypeFilter(tp)}
                                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                                    typeFilter === tp ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                {tp === 'ALL' ? 'All Types' : tp.charAt(0) + tp.slice(1).toLowerCase()}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={fetchReturns}
                        className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
            </div>

            {/* 4-Step Flow Guide */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                    { step: '1. Review Request', count: counts.REVIEW, filter: 'REVIEW', icon: Clock, topBar: 'from-amber-500 to-orange-400', color: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm', desc: 'Approve or reject customer request' },
                    { step: '2. Schedule Pickup', count: counts.PICKUP, filter: 'PICKUP', icon: Truck, topBar: 'from-indigo-500 to-violet-400', color: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm', desc: 'Dispatch delivery partner pickup' },
                    { step: '3. Verify & Receive', count: counts.TRANSIT, filter: 'TRANSIT', icon: ShieldCheck, topBar: 'from-sky-500 to-blue-400', color: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm', desc: 'Doorstep check & store receipt' },
                    { step: '4. Refund / Closed', count: counts.DONE, filter: 'DONE', icon: CheckCircle2, topBar: 'from-emerald-500 to-teal-400', color: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm', desc: 'Issue refund & mark completed' },
                ].map((card) => {
                    const Icon = card.icon
                    const active = statusFilter === card.filter
                    return (
                        <button
                            key={card.filter}
                            type="button"
                            onClick={() => setStatusFilter(active ? 'ALL' : card.filter)}
                            className={`relative overflow-hidden text-left p-4 rounded-2xl border transition cursor-pointer shadow-xs hover:shadow-md ${
                                active ? 'ring-2 ring-slate-900 border-slate-900 bg-white' : 'bg-white border-slate-200/80 hover:border-slate-300'
                            }`}
                        >
                            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${card.topBar}`} />
                            <div className="flex items-center justify-between pt-0.5">
                                <span className={`p-2 rounded-xl ${card.color}`}>
                                    <Icon size={16} />
                                </span>
                                <span className="text-2xl font-extrabold text-slate-900">{card.count}</span>
                            </div>
                            <p className="text-xs font-bold text-slate-800 mt-3">{card.step}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{card.desc}</p>
                        </button>
                    )
                })}
            </div>

            {/* Search & Filter Tabs */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                    <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by Return ID, Order ID, or reason..."
                        className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-emerald-500 outline-none"
                    />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {[
                        { id: 'ALL', label: `All (${counts.ALL})` },
                        { id: 'REVIEW', label: `Needs Review (${counts.REVIEW})` },
                        { id: 'PICKUP', label: `Pickup (${counts.PICKUP})` },
                        { id: 'TRANSIT', label: `Verified / Transit (${counts.TRANSIT})` },
                        { id: 'DONE', label: `Refunded (${counts.DONE})` },
                        { id: 'REJECTED', label: `Rejected (${counts.REJECTED})` },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setStatusFilter(tab.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                                statusFilter === tab.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Returns Table */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px] font-semibold">
                            <tr>
                                <th className="px-5 py-3.5">Return &amp; Actual Order</th>
                                <th className="px-4 py-3.5">Type &amp; Reason</th>
                                <th className="px-4 py-3.5">Progress Step</th>
                                <th className="px-4 py-3.5 text-right">Refund</th>
                                <th className="px-4 py-3.5">Status</th>
                                <th className="px-5 py-3.5 text-right">Next Step Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="p-5">
                                        <SectionLoader label="Loading return & refund requests..." rows={4} />
                                    </td>
                                </tr>
                            ) : filteredReturns.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400">No return requests match your filter.</td>
                                </tr>
                            ) : (
                                filteredReturns.map((ret) => {
                                    const stepIdx = getStepIndex(ret.status)
                                    return (
                                        <tr key={ret.id} className="hover:bg-slate-50/70 transition">
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openDetailModal(ret)}
                                                        className="font-mono font-bold text-slate-900 hover:text-emerald-600 underline-offset-2 hover:underline cursor-pointer"
                                                    >
                                                        #{ret.id.slice(0, 8)}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openDetailModal(ret)}
                                                        title="Inspect Return & Order"
                                                        className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
                                                    >
                                                        <Eye size={13} />
                                                    </button>
                                                </div>
                                                <Link
                                                    href={`/store/orders?orderId=${ret.orderId}`}
                                                    className="inline-flex items-center gap-1 mt-1 text-[11px] font-mono font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                                                >
                                                    Order #{ret.orderId?.slice(0, 8)} <ExternalLink size={10} />
                                                </Link>
                                            </td>

                                            <td className="px-4 py-3.5 max-w-xs">
                                                <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px] uppercase mb-1">
                                                    {ret.type || 'RETURN'}
                                                </span>
                                                <p className="text-slate-600 truncate" title={ret.reason}>{ret.reason}</p>
                                                {ret.verification && (
                                                    <p className="text-[10px] text-emerald-700 font-semibold mt-0.5 flex items-center gap-1">
                                                        <ShieldCheck size={11} /> Doorstep: {ret.verification.condition} ({ret.verification.isApproved ? 'Passed' : 'Failed'})
                                                    </p>
                                                )}
                                            </td>

                                            <td className="px-4 py-3.5">
                                                {stepIdx >= 0 ? (
                                                    <div className="flex items-center gap-1">
                                                        {PIPELINE_STEPS.map((st, idx) => (
                                                            <div key={st.key} className="flex items-center gap-1" title={`${st.label}: ${st.desc}`}>
                                                                <span
                                                                    className={`h-2 w-6 rounded-full ${
                                                                        idx <= stepIdx ? 'bg-emerald-500' : 'bg-slate-200'
                                                                    }`}
                                                                />
                                                            </div>
                                                        ))}
                                                        <span className="ml-1.5 text-[10px] font-semibold text-slate-500">
                                                            {stepIdx + 1}/4
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-[11px] text-rose-600 font-semibold">Closed</span>
                                                )}
                                            </td>

                                            <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                                                {formatPrice(ret.refundAmount || 0)}
                                            </td>

                                            <td className="px-4 py-3.5">
                                                <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(ret.status)}`}>
                                                    {ret.status.replace(/_/g, ' ')}
                                                </span>
                                            </td>

                                            <td className="px-5 py-3.5 text-right">
                                                {renderGuidedActions(ret, true)}
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Return & Linked Order Inspection Modal */}
            {selectedReturn && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
                    onClick={() => setSelectedReturn(null)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-5"
                    >
                        {/* Modal Header */}
                        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-lg font-bold text-slate-900">
                                        Return #{selectedReturn.id.slice(0, 8).toUpperCase()}
                                    </h2>
                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(selectedReturn.status)}`}>
                                        {selectedReturn.status.replace(/_/g, ' ')}
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1 font-mono">
                                    ID: {selectedReturn.id}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedReturn(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* 4-Step Visual Timeline */}
                        <div className="grid grid-cols-4 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                            {PIPELINE_STEPS.map((st, idx) => {
                                const currentIdx = getStepIndex(selectedReturn.status)
                                const done = currentIdx >= idx
                                return (
                                    <div key={st.key} className="space-y-1">
                                        <div className={`h-1.5 rounded-full ${done ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                                        <p className={`text-[11px] font-bold ${done ? 'text-slate-900' : 'text-slate-400'}`}>
                                            {idx + 1}. {st.label}
                                        </p>
                                        <p className="text-[10px] text-slate-500 leading-tight">{st.desc}</p>
                                    </div>
                                )
                            })}
                        </div>

                        {/* Return Summary & Doorstep Inspection */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div className="p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
                                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                                    <RotateCcw size={14} className="text-emerald-600" /> Return Details
                                </p>
                                <p><span className="text-slate-500">Type:</span> <span className="font-semibold">{selectedReturn.type}</span></p>
                                <p><span className="text-slate-500">Refund Amount:</span> <span className="font-bold text-slate-900">{formatPrice(selectedReturn.refundAmount || 0)}</span></p>
                                <p><span className="text-slate-500">Reason:</span> {selectedReturn.reason}</p>
                                {selectedReturn.rejectionReason && (
                                    <p className="text-rose-600 font-medium">Rejection: {selectedReturn.rejectionReason}</p>
                                )}
                            </div>

                            <div className="p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
                                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                                    <ShieldCheck size={14} className="text-blue-600" /> Courier Doorstep Inspection
                                </p>
                                {selectedReturn.verification ? (
                                    <>
                                        <p><span className="text-slate-500">Condition:</span> <span className="font-semibold">{selectedReturn.verification.condition}</span></p>
                                        <p><span className="text-slate-500">Result:</span> <span className={selectedReturn.verification.isApproved ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>{selectedReturn.verification.isApproved ? 'Approved' : 'Rejected'}</span></p>
                                        {selectedReturn.verification.notes && (
                                            <p><span className="text-slate-500">Notes:</span> {selectedReturn.verification.notes}</p>
                                        )}
                                    </>
                                ) : (
                                    <p className="text-slate-400 italic">Not yet inspected by delivery partner.</p>
                                )}
                            </div>
                        </div>

                        {/* Linked Actual Order Section */}
                        <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/30 space-y-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Package size={16} className="text-emerald-700" />
                                    <span className="font-bold text-slate-900">
                                        Actual Order {linkedOrder?.orderNumber ? `(${linkedOrder.orderNumber})` : `#${selectedReturn.orderId?.slice(0, 8)}`}
                                    </span>
                                </div>
                                <Link
                                    href={`/store/orders?orderId=${selectedReturn.orderId}`}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition text-[11px]"
                                >
                                    Open in Orders Page <ArrowRight size={12} />
                                </Link>
                            </div>

                            {loadingDetail ? (
                                <p className="text-slate-500 py-2">Loading order and payment details...</p>
                            ) : linkedOrder ? (
                                <div className="space-y-3">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-3 rounded-xl border border-slate-200/80">
                                        <div>
                                            <p className="text-[10px] text-slate-400 uppercase">Order Status</p>
                                            <p className="font-bold text-slate-800">{linkedOrder.orderStatus || linkedOrder.status}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-slate-400 uppercase">Payment</p>
                                            <p className="font-bold text-slate-800">{linkedPayment?.status || linkedOrder.paymentStatus}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-slate-400 uppercase">Method</p>
                                            <p className="font-semibold text-slate-700">{linkedPayment?.paymentMethod || '—'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-slate-400 uppercase">Order Total</p>
                                            <p className="font-bold text-slate-900">{formatPrice(linkedOrder.totalAmount || 0)}</p>
                                        </div>
                                    </div>

                                    {Array.isArray(linkedOrder.items) && linkedOrder.items.length > 0 && (
                                        <div className="bg-white rounded-xl border border-slate-200/80 divide-y divide-slate-100">
                                            {linkedOrder.items.map((it) => {
                                                const isReturnedItem = selectedReturn.orderItemId && String(it.id) === String(selectedReturn.orderItemId)
                                                return (
                                                    <div key={it.id} className="p-2.5 flex items-center justify-between gap-2">
                                                        <div>
                                                            <p className="font-semibold text-slate-800">
                                                                {it.productName}
                                                                {isReturnedItem && (
                                                                    <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-amber-100 text-amber-800 rounded font-bold">
                                                                        Returned Item
                                                                    </span>
                                                                )}
                                                            </p>
                                                            <p className="text-[11px] text-slate-500">
                                                                Qty: {it.quantity} × {formatPrice(it.unitPrice)}
                                                            </p>
                                                        </div>
                                                        <span className="font-bold text-slate-800">{formatPrice(it.totalPrice)}</span>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}

                                    {(() => {
                                        const addr = parseAddress(linkedOrder.shippingAddress)
                                        if (!addr) return null
                                        return (
                                            <div className="flex items-start gap-2 text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200/80">
                                                <MapPin size={13} className="text-slate-400 mt-0.5 shrink-0" />
                                                <span>
                                                    {[addr.fullName, addr.street, addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ')}
                                                </span>
                                            </div>
                                        )
                                    })()}
                                </div>
                            ) : (
                                <p className="text-slate-500 text-[11px]">
                                    Order ID: <span className="font-mono">{selectedReturn.orderId}</span>. Click &ldquo;Open in Orders Page&rdquo; to view full details.
                                </p>
                            )}
                        </div>

                        {/* Modal Footer Actions */}
                        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                            <span className="text-[11px] text-slate-400">
                                Requested {selectedReturn.requestedAt ? new Date(selectedReturn.requestedAt).toLocaleString() : '—'}
                            </span>
                            {renderGuidedActions(selectedReturn, false)}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

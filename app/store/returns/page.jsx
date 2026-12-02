'use client'

import React, { useState, useEffect } from 'react'
import { RotateCcw, RefreshCw, CheckCircle2, XCircle, Clock } from 'lucide-react'
import { graphqlRequest } from '@/lib/apiClient'
import { LIST_RETURNS_QUERY, UPDATE_RETURN_STATUS_MUTATION } from '@/lib/graphql/return'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import toast from 'react-hot-toast'

const RETURN_STATUS_OPTIONS = [
    'UNDER_REVIEW',
    'PICKUP_SCHEDULED',
    'PICKED_UP',
    'RECEIVED',
    'COMPLETED',
    'REJECTED',
]

export default function StoreReturnsPage() {
    const { formatPrice } = useCurrency()
    const [returnsList, setReturnsList] = useState([])
    const [loading, setLoading] = useState(true)
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [updatingId, setUpdatingId] = useState(null)

    const fetchReturns = async () => {
        setLoading(true)
        try {
            const res = await graphqlRequest(LIST_RETURNS_QUERY, {
                limit: 50,
                offset: 0,
                status: statusFilter !== 'ALL' ? statusFilter : undefined,
            })
            if (Array.isArray(res?.listReturns)) {
                setReturnsList(res.listReturns)
            }
        } catch (err) {
            toast.error(err.message || 'Failed to load returns')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchReturns()
    }, [statusFilter])

    const handleStatusChange = async (id, nextStatus) => {
        setUpdatingId(id)
        try {
            const res = await graphqlRequest(UPDATE_RETURN_STATUS_MUTATION, {
                id,
                status: nextStatus,
            })
            if (res?.updateReturnStatus) {
                setReturnsList((prev) => prev.map((r) => (r.id === id ? { ...r, status: res.updateReturnStatus.status } : r)))
                toast.success(`Return updated to ${nextStatus}`)
            }
        } catch (err) {
            toast.error(err.message || 'Failed to update return status')
        } finally {
            setUpdatingId(null)
        }
    }

    return (
        <div className="max-w-6xl space-y-6 pb-12 text-slate-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2.5">
                        <RotateCcw className="text-emerald-600 size-7" /> Store Returns &amp; Replacements
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        Review customer return and replacement requests and update fulfillment status.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={fetchReturns}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                    <RefreshCw size={13} /> Refresh
                </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {['ALL', 'RETURN_REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PICKED_UP', 'RECEIVED', 'COMPLETED'].map((st) => (
                    <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                            statusFilter === st ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                        {st === 'ALL' ? 'All Requests' : st.replace(/_/g, ' ')}
                    </button>
                ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px] font-semibold">
                            <tr>
                                <th className="px-5 py-3.5">Return / Order</th>
                                <th className="px-4 py-3.5">Type</th>
                                <th className="px-4 py-3.5">Reason</th>
                                <th className="px-4 py-3.5 text-right">Refund</th>
                                <th className="px-4 py-3.5">Status</th>
                                <th className="px-5 py-3.5 text-right">Update Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400">Loading return requests...</td>
                                </tr>
                            ) : returnsList.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400">No return requests found.</td>
                                </tr>
                            ) : (
                                returnsList.map((ret) => (
                                    <tr key={ret.id} className="hover:bg-slate-50/70">
                                        <td className="px-5 py-3.5">
                                            <p className="font-mono font-bold text-slate-800">#{ret.id.slice(0, 8)}</p>
                                            <p className="text-[11px] text-slate-400 font-mono">Order: {ret.orderId?.slice(0, 8)}</p>
                                        </td>
                                        <td className="px-4 py-3.5 font-semibold text-slate-700">{ret.type}</td>
                                        <td className="px-4 py-3.5 max-w-xs truncate text-slate-600" title={ret.reason}>{ret.reason}</td>
                                        <td className="px-4 py-3.5 text-right font-bold text-slate-800">
                                            {formatPrice(ret.refundAmount || 0)}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                                {ret.status}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                            <select
                                                value={ret.status}
                                                disabled={updatingId === ret.id}
                                                onChange={(e) => handleStatusChange(ret.id, e.target.value)}
                                                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                                            >
                                                <option value={ret.status}>{ret.status}</option>
                                                {RETURN_STATUS_OPTIONS.filter((s) => s !== ret.status).map((st) => (
                                                    <option key={st} value={st}>{st}</option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

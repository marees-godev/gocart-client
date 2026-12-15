'use client'

import React, { useState, useEffect } from 'react'
import { Flag, X, Loader2, ShieldAlert } from 'lucide-react'
import { graphqlRequest } from '@/lib/apiClient'
import { REPORT_PRODUCT_MUTATION } from '@/lib/graphql/product'
import toast from 'react-hot-toast'

const REPORT_REASONS = [
    {
        value: 'MISLEADING_INFORMATION',
        label: 'Misleading Information',
        desc: 'Specs, price, or images do not match the actual product',
    },
    {
        value: 'COUNTERFEIT_OR_FRAUDULENT',
        label: 'Counterfeit or Fraudulent',
        desc: 'Suspected fake brand, replica, or scam listing',
    },
    {
        value: 'INAPPROPRIATE_CONTENT',
        label: 'Inappropriate Content',
        desc: 'Offensive text, images, or unsafe material',
    },
    {
        value: 'PROHIBITED_PRODUCT',
        label: 'Prohibited Product',
        desc: 'Illegal, restricted, or banned item',
    },
    {
        value: 'SPAM_OR_DUPLICATE',
        label: 'Spam or Duplicate',
        desc: 'Repeated listing or promotional spam',
    },
    {
        value: 'OTHER',
        label: 'Other Issue',
        desc: 'Something else is wrong with this listing',
    },
]

export default function ReportProductModal({ productId, productName, onClose }) {
    const [reason, setReason] = useState('MISLEADING_INFORMATION')
    const [description, setDescription] = useState('')
    const [submitting, setSubmitting] = useState(false)

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.()
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [onClose])

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!description.trim()) {
            toast.error('Please provide a brief description of the issue')
            return
        }

        setSubmitting(true)
        try {
            const res = await graphqlRequest(REPORT_PRODUCT_MUTATION, {
                input: {
                    productId: String(productId),
                    reason,
                    description: description.trim(),
                },
            })
            if (res?.reportProduct?.success) {
                toast.success(res.reportProduct.message || 'Thank you. Product report submitted for review.')
                onClose()
            } else {
                toast.error(res?.reportProduct?.message || 'Could not submit report')
            }
        } catch (err) {
            toast.error(err.message || 'Could not submit report')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="size-10 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                            <ShieldAlert size={20} />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-900">Report Product</h3>
                            <p className="text-xs text-slate-500 line-clamp-1">{productName || 'Listing'}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                    <div className="space-y-2">
                        <label className="block font-semibold text-slate-700">
                            Select a reason <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {REPORT_REASONS.map((item) => {
                                const selected = reason === item.value
                                return (
                                    <label
                                        key={item.value}
                                        className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition ${
                                            selected
                                                ? 'border-rose-500 bg-rose-50/60 ring-1 ring-rose-500/20'
                                                : 'border-slate-200 hover:bg-slate-50'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="reportReason"
                                            value={item.value}
                                            checked={selected}
                                            onChange={() => setReason(item.value)}
                                            className="mt-0.5 accent-rose-600"
                                        />
                                        <div>
                                            <p className="font-bold text-slate-800">{item.label}</p>
                                            <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{item.desc}</p>
                                        </div>
                                    </label>
                                )
                            })}
                        </div>
                    </div>

                    <div>
                        <label className="block font-semibold text-slate-700 mb-1.5">
                            Additional details <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                            rows={3}
                            required
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Please share specific details to help our trust & safety team investigate..."
                            className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15 outline-none text-slate-800 resize-none"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={14} className="animate-spin" /> Submitting...
                                </>
                            ) : (
                                <>
                                    <Flag size={14} /> Submit Report
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

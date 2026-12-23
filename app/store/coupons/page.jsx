'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
    TicketPercent,
    Plus,
    Trash2,
    Calendar,
    RefreshCw,
    X,
    Tag,
} from 'lucide-react'
import { graphqlRequest } from '@/lib/apiClient'
import {
    GET_STORE_COUPONS_QUERY,
    CREATE_COUPON_MUTATION,
    UPDATE_COUPON_MUTATION,
    DELETE_COUPON_MUTATION,
} from '@/lib/graphql/store'
import { useStore } from '@/components/store/StoreLayout'
import DynamicLoader from '@/components/DynamicLoader'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { NUMERIC_LIMITS, clampNumericInput, validateNumericRange } from '@/lib/numericLimits'
import { useDialog } from '@/components/DialogProvider'
import toast from 'react-hot-toast'
import { HoldToConfirmButton } from '@/components/motion'

export default function MerchantCoupons() {
    const { formatPrice, symbol } = useCurrency()
    const { storeInfo } = useStore()
    const { confirm: confirmDialog } = useDialog()

    const [coupons, setCoupons] = useState([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [updatingId, setUpdatingId] = useState(null)
    const [isModalOpen, setIsModalOpen] = useState(false)

    const [newCoupon, setNewCoupon] = useState({
        code: '',
        description: '',
        discountValue: '',
        discountType: 'PERCENTAGE',
        minOrderAmount: '',
        maxDiscountAmount: '',
        usageLimit: '',
        expiresAt: '',
    })

    const fetchCoupons = useCallback(async () => {
        if (!storeInfo?.id) {
            setCoupons([])
            setLoading(false)
            return
        }
        setLoading(true)
        try {
            const res = await graphqlRequest(GET_STORE_COUPONS_QUERY, {
                storeId: String(storeInfo.id),
                activeOnly: false,
                limit: 50,
                offset: 0,
            })
            const list = res?.storeCoupons?.coupons || []
            setCoupons(list.filter((c) => !c.deletedAt))
        } catch (err) {
            toast.error(err.message || 'Failed to load store coupons')
            setCoupons([])
        } finally {
            setLoading(false)
        }
    }, [storeInfo?.id])

    useEffect(() => {
        fetchCoupons()
    }, [fetchCoupons])

    const handleCreateCoupon = async (e) => {
        e.preventDefault()
        if (!storeInfo?.id) {
            toast.error('Store is not loaded yet')
            return
        }
        if (!newCoupon.expiresAt) {
            toast.error('Please select an expiration date')
            return
        }
        const todayStr = new Date().toISOString().slice(0, 10)
        if (newCoupon.expiresAt < todayStr) {
            toast.error('Expiration date cannot be in the past')
            return
        }
        const maxDiscountAllowed =
            newCoupon.discountType === 'PERCENTAGE'
                ? NUMERIC_LIMITS.COUPON_PERCENT_MAX
                : NUMERIC_LIMITS.COUPON_FIXED_MAX
        const discountCheck = validateNumericRange(newCoupon.discountValue, {
            label: newCoupon.discountType === 'PERCENTAGE' ? 'Discount percentage' : 'Discount amount',
            min: 1,
            max: maxDiscountAllowed,
        })
        if (!discountCheck.valid) {
            toast.error(discountCheck.error)
            return
        }
        const minOrderCheck = validateNumericRange(newCoupon.minOrderAmount, {
            label: 'Minimum order amount',
            min: 0,
            max: NUMERIC_LIMITS.COUPON_MIN_ORDER_MAX,
            required: false,
        })
        if (!minOrderCheck.valid) {
            toast.error(minOrderCheck.error)
            return
        }
        const usageCheck = validateNumericRange(newCoupon.usageLimit, {
            label: 'Usage limit',
            min: 1,
            max: NUMERIC_LIMITS.COUPON_USAGE_LIMIT_MAX,
            required: false,
        })
        if (!usageCheck.valid) {
            toast.error(usageCheck.error)
            return
        }
        setSaving(true)
        const toastId = toast.loading('Creating coupon...')
        try {
            const input = {
                storeId: String(storeInfo.id),
                code: newCoupon.code.trim().toUpperCase(),
                description: newCoupon.description.trim() || `${newCoupon.code.trim().toUpperCase()} promo`,
                discountType: newCoupon.discountType,
                discountValue: Number(newCoupon.discountValue),
                minOrderAmount: newCoupon.minOrderAmount ? Number(newCoupon.minOrderAmount) : 0,
                ...(newCoupon.maxDiscountAmount ? { maxDiscountAmount: Number(newCoupon.maxDiscountAmount) } : {}),
                ...(newCoupon.usageLimit ? { usageLimit: parseInt(newCoupon.usageLimit, 10) } : {}),
                expiresAt: new Date(`${newCoupon.expiresAt}T23:59:59Z`).toISOString(),
                isActive: true,
            }
            const res = await graphqlRequest(CREATE_COUPON_MUTATION, { input })
            if (res?.createCoupon) {
                setCoupons((prev) => [res.createCoupon, ...prev])
                setIsModalOpen(false)
                setNewCoupon({
                    code: '',
                    description: '',
                    discountValue: '',
                    discountType: 'PERCENTAGE',
                    minOrderAmount: '',
                    maxDiscountAmount: '',
                    usageLimit: '',
                    expiresAt: '',
                })
                toast.success('Coupon created and activated!', { id: toastId })
            }
        } catch (err) {
            toast.error(err.message || 'Failed to create coupon', { id: toastId })
        } finally {
            setSaving(false)
        }
    }

    const toggleStatus = async (coupon) => {
        setUpdatingId(coupon.id)
        try {
            const res = await graphqlRequest(UPDATE_COUPON_MUTATION, {
                input: {
                    id: coupon.id,
                    storeId: String(storeInfo.id),
                    isActive: !coupon.isActive,
                },
            })
            if (res?.updateCoupon) {
                setCoupons((prev) => prev.map((c) => (c.id === coupon.id ? { ...c, ...res.updateCoupon } : c)))
                toast.success(`Coupon ${res.updateCoupon.isActive ? 'activated' : 'deactivated'}`)
            }
        } catch (err) {
            toast.error(err.message || 'Failed to update coupon')
        } finally {
            setUpdatingId(null)
        }
    }

    const handleDeleteCoupon = async (coupon) => {
        const ok = await confirmDialog({
            title: 'Delete Coupon',
            description: `Delete coupon "${coupon.code}"? This cannot be undone.`,
            confirmText: 'Delete',
            variant: 'danger',
        })
        if (!ok) return
        try {
            const res = await graphqlRequest(DELETE_COUPON_MUTATION, {
                id: coupon.id,
                storeId: String(storeInfo.id),
            })
            if (res?.deleteCoupon?.success) {
                setCoupons((prev) => prev.filter((c) => c.id !== coupon.id))
                toast.success(res.deleteCoupon.message || 'Coupon deleted')
            } else {
                toast.error(res?.deleteCoupon?.message || 'Failed to delete coupon')
            }
        } catch (err) {
            toast.error(err.message || 'Failed to delete coupon')
        }
    }

    return (
        <div className="w-full text-slate-600 mb-28 space-y-8">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl text-slate-500">
                        Store <span className="text-slate-800 font-medium">Coupons &amp; Discounts</span>
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">
                        Create promo codes and discount vouchers to boost your storefront sales.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={fetchCoupons}
                        className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                        title="Refresh coupons"
                    >
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-medium shadow-sm transition cursor-pointer"
                    >
                        <Plus size={17} /> Create New Coupon
                    </button>
                </div>
            </div>

            {/* Coupons Grid */}
            {loading ? (
                <DynamicLoader preset="merchant" variant="list" count={3} />
            ) : coupons.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                    <TicketPercent className="mx-auto size-10 text-slate-300" />
                    <p className="text-base font-semibold text-slate-700">No coupons created yet</p>
                    <p className="text-xs text-slate-400">Create your first promo code to attract more shoppers.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {coupons.map((coupon) => {
                        const limit = coupon.usageLimit || 0
                        const used = coupon.usedCount || 0
                        const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0
                        return (
                            <div
                                key={coupon.id}
                                className={`relative bg-white rounded-2xl border p-5 shadow-sm space-y-4 transition-all ${
                                    coupon.isActive
                                        ? 'border-slate-200 hover:border-green-300'
                                        : 'border-slate-200 opacity-65 bg-slate-50'
                                }`}
                            >
                                {/* Top Code Badge & Status */}
                                <div className="flex items-center justify-between gap-2">
                                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 text-white font-mono font-bold text-sm tracking-wider">
                                        <Tag size={14} className="text-green-400" />
                                        {coupon.code}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                coupon.isActive
                                                    ? 'bg-green-100 text-green-700'
                                                    : 'bg-slate-200 text-slate-600'
                                            }`}
                                        >
                                            {coupon.isActive ? 'Active' : 'Disabled'}
                                        </span>
                                        <HoldToConfirmButton
                                            onConfirm={() => handleDeleteCoupon(coupon)}
                                            idleLabel="Hold"
                                            holdingLabel="Deleting..."
                                            confirmedLabel="Deleted"
                                            duration={650}
                                            variant="danger"
                                            className="px-2 py-1 rounded-lg text-[11px]"
                                        >
                                            <Trash2 size={13} />
                                        </HoldToConfirmButton>
                                    </div>
                                </div>

                                {/* Discount Value */}
                                <div className="space-y-1">
                                    <div className="text-3xl font-extrabold text-slate-800">
                                        {coupon.discountType === 'PERCENTAGE'
                                            ? `${coupon.discountValue}% OFF`
                                            : `${formatPrice(coupon.discountValue)} OFF`}
                                    </div>
                                    {coupon.description && (
                                        <p className="text-xs text-slate-500 line-clamp-1">{coupon.description}</p>
                                    )}
                                    <p className="text-xs text-slate-400">
                                        Min order: {formatPrice(coupon.minOrderAmount || 0)}
                                        {coupon.maxDiscountAmount ? ` • Max: ${formatPrice(coupon.maxDiscountAmount)}` : ''}
                                    </p>
                                </div>

                                {/* Usage Progress Bar */}
                                <div className="space-y-1 pt-1">
                                    <div className="flex justify-between text-xs text-slate-500">
                                        <span>Redeemed</span>
                                        <span className="font-semibold">
                                            {used} {limit > 0 ? `/ ${limit}` : '(Unlimited)'}
                                        </span>
                                    </div>
                                    {limit > 0 && (
                                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-green-500 rounded-full"
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* Expiration & Active Toggle */}
                                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-400">
                                    <span className="flex items-center gap-1">
                                        <Calendar size={13} /> Exp:{' '}
                                        {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString() : 'No expiry'}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={updatingId === coupon.id}
                                        onClick={() => toggleStatus(coupon)}
                                        className={`font-semibold hover:underline cursor-pointer disabled:opacity-50 ${
                                            coupon.isActive ? 'text-amber-600' : 'text-green-600'
                                        }`}
                                    >
                                        {coupon.isActive ? 'Deactivate' : 'Activate'}
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            {/* Create Coupon Modal */}
            {isModalOpen && (
                <div
                    className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setIsModalOpen(false)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative space-y-6"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                            <h3 className="text-lg font-bold text-slate-900">Create New Coupon</h3>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateCoupon} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Coupon Code
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. FLASH25"
                                    value={newCoupon.code}
                                    onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 outline-none text-slate-800 text-sm uppercase font-mono"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Description
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Weekend flash sale 25% off"
                                    value={newCoupon.description}
                                    onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 outline-none text-slate-800 text-sm"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Discount Type
                                    </label>
                                    <select
                                        value={newCoupon.discountType}
                                        onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value })}
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 outline-none text-slate-800 text-sm bg-white"
                                    >
                                        <option value="PERCENTAGE">Percentage (%)</option>
                                        <option value="FIXED_AMOUNT">Flat ({symbol})</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Discount Value
                                    </label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        max={newCoupon.discountType === 'PERCENTAGE' ? NUMERIC_LIMITS.COUPON_PERCENT_MAX : NUMERIC_LIMITS.COUPON_FIXED_MAX}
                                        step="0.01"
                                        placeholder="e.g. 20"
                                        value={newCoupon.discountValue}
                                        onChange={(e) =>
                                            setNewCoupon({
                                                ...newCoupon,
                                                discountValue: clampNumericInput(e.target.value, {
                                                    min: 1,
                                                    max: newCoupon.discountType === 'PERCENTAGE'
                                                        ? NUMERIC_LIMITS.COUPON_PERCENT_MAX
                                                        : NUMERIC_LIMITS.COUPON_FIXED_MAX,
                                                }),
                                            })
                                        }
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 outline-none text-slate-800 text-sm"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Min Order ({symbol})
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        max={NUMERIC_LIMITS.COUPON_MIN_ORDER_MAX}
                                        step="0.01"
                                        placeholder="e.g. 50"
                                        value={newCoupon.minOrderAmount}
                                        onChange={(e) =>
                                            setNewCoupon({
                                                ...newCoupon,
                                                minOrderAmount: clampNumericInput(e.target.value, {
                                                    min: 0,
                                                    max: NUMERIC_LIMITS.COUPON_MIN_ORDER_MAX,
                                                }),
                                            })
                                        }
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 outline-none text-slate-800 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Usage Limit
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        max={NUMERIC_LIMITS.COUPON_USAGE_LIMIT_MAX}
                                        placeholder="e.g. 250"
                                        value={newCoupon.usageLimit}
                                        onChange={(e) =>
                                            setNewCoupon({
                                                ...newCoupon,
                                                usageLimit: clampNumericInput(e.target.value, {
                                                    min: 1,
                                                    max: NUMERIC_LIMITS.COUPON_USAGE_LIMIT_MAX,
                                                    allowDecimal: false,
                                                }),
                                            })
                                        }
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 outline-none text-slate-800 text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Expiration Date <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={newCoupon.expiresAt}
                                    onChange={(e) => setNewCoupon({ ...newCoupon, expiresAt: e.target.value })}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 outline-none text-slate-800 text-sm"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={saving}
                                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm rounded-xl shadow-md transition cursor-pointer disabled:opacity-50"
                            >
                                {saving ? 'Creating...' : 'Save & Activate Coupon'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

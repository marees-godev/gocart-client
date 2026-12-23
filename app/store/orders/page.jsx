'use client'

import React, { Suspense, useEffect, useState, useMemo } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useSelector } from 'react-redux'
import DynamicLoader from '@/components/DynamicLoader'
import { graphqlRequest, invalidateGraphqlCache } from '@/lib/apiClient'
import { GET_STORE_ORDERS_QUERY, GET_ORDER_QUERY, UPDATE_ORDER_STATUS_MUTATION, CANCEL_ORDER_MUTATION, CONFIRM_ORDER_MUTATION } from '@/lib/graphql/order'
import { GET_DELIVERY_BY_ORDER_QUERY, CANCEL_DELIVERY_MUTATION } from '@/lib/graphql/delivery'
import { connectDeliveryTrackingSocket } from '@/lib/deliveryTrackingWs'
import DeliveryTrackingTimeline from '@/components/DeliveryTrackingTimeline'
import { GET_PAYMENT_BY_ORDER_QUERY, CREATE_REFUND_MUTATION } from '@/lib/graphql/payment'
import { useStore } from '@/components/store/StoreLayout'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { useDialog } from '@/components/DialogProvider'
import toast from 'react-hot-toast'
import {
    Package,
    ShoppingBag,
    Search,
    RefreshCw,
    Eye,
    Copy,
    Check,
    Calendar,
    MapPin,
    Phone,
    CreditCard,
    Printer,
    X,
    AlertCircle,
    CheckCircle2,
    Clock,
    Truck,
    ExternalLink,
    DollarSign,
    Download
} from 'lucide-react'

const ORDER_STATUS_OPTIONS = [
    { value: 'CREATED', label: 'Order Placed', color: 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30', dot: 'bg-blue-500' },
    { value: 'PENDING_PAYMENT', label: 'Pending Payment', color: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30', dot: 'bg-amber-500' },
    { value: 'PAID', label: 'Paid', color: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30', dot: 'bg-emerald-500' },
    { value: 'CONFIRMED', label: 'Confirmed', color: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30', dot: 'bg-amber-500' },
    { value: 'PROCESSING', label: 'Processing', color: 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30', dot: 'bg-indigo-500' },
    { value: 'SHIPPED', label: 'Shipped', color: 'bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-500/30', dot: 'bg-purple-500' },
    { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', color: 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border-cyan-200 dark:border-cyan-500/30', dot: 'bg-cyan-500' },
    { value: 'DELIVERED', label: 'Delivered', color: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30', dot: 'bg-emerald-500' },
    { value: 'CANCELLED', label: 'Cancelled', color: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30', dot: 'bg-rose-500' },
    { value: 'PAYMENT_FAILED', label: 'Payment Failed', color: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30', dot: 'bg-rose-500' },
    { value: 'RETURN_REQUESTED', label: 'Return Requested', color: 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30', dot: 'bg-orange-500' },
    { value: 'RETURNED', label: 'Returned', color: 'bg-slate-100 dark:bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-500/30', dot: 'bg-slate-400' },
    { value: 'REFUNDED', label: 'Refunded', color: 'bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-500/30', dot: 'bg-teal-500' },
]

function parseAddress(shippingAddress) {
    if (!shippingAddress) return null
    if (typeof shippingAddress === 'object') return shippingAddress
    try {
        return JSON.parse(shippingAddress)
    } catch {
        return { street: String(shippingAddress) }
    }
}

function StoreOrdersContent() {
    const searchParams = useSearchParams()
    const targetOrderId = searchParams.get('orderId')
    const { formatPrice } = useCurrency()
    const { storeInfo, storeOrders, ensureStoreOrders } = useStore()
    const { prompt: promptDialog } = useDialog()
    const products = useSelector(state => state.product?.list || [])

    const [orders, setOrders] = useState(() => storeOrders || [])
    const [loading, setLoading] = useState(() => !storeOrders)
    const [refreshing, setRefreshing] = useState(false)
    const [updatingId, setUpdatingId] = useState(null)
    const [selectedOrder, setSelectedOrder] = useState(null)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [handledQueryOrderId, setHandledQueryOrderId] = useState(null)
    const [searchQuery, setSearchQuery] = useState('')
    const [activeTab, setActiveTab] = useState('ALL') // 'ALL' | 'PENDING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
    const [orderTypeFilter, setOrderTypeFilter] = useState('ALL') // 'ALL' | 'ONLINE' | 'COD'
    const [copiedId, setCopiedId] = useState(null)
    const [copiedAddress, setCopiedAddress] = useState(false)
    const [orderDelivery, setOrderDelivery] = useState(null)
    const [loadingDelivery, setLoadingDelivery] = useState(false)
    const [orderPayment, setOrderPayment] = useState(null)
    const [refunding, setRefunding] = useState(false)
    const [cancellingOrder, setCancellingOrder] = useState(false)

    const fetchOrders = async (silent = false) => {
        try {
            if (!silent && !storeOrders) setLoading(true)
            else if (silent) {
                setRefreshing(true)
                invalidateGraphqlCache('storeOrders')
            }

            if (!storeInfo?.id) {
                setOrders([])
                return
            }
            const list = await ensureStoreOrders({ force: silent, limit: 100 })
            setOrders(Array.isArray(list) ? list : [])
        } catch (err) {
            console.error('Failed to fetch store orders:', err)
            setOrders([])
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }

    useEffect(() => {
        fetchOrders()
    }, [storeInfo?.id])

    useEffect(() => {
        if (!targetOrderId || loading || handledQueryOrderId === targetOrderId) return
        setHandledQueryOrderId(targetOrderId)
        const matched = orders.find((o) => String(o.id) === String(targetOrderId))
        if (matched) {
            openModal(matched)
            return
        }
        graphqlRequest(GET_ORDER_QUERY, { id: String(targetOrderId) })
            .then((res) => {
                if (res?.order) {
                    openModal(res.order)
                }
            })
            .catch(() => {})
    }, [targetOrderId, loading, orders, handledQueryOrderId])

    const handleUpdateStatus = async (orderId, newStatus) => {
        setUpdatingId(orderId)
        const prevOrders = [...orders]

        // Optimistic UI update
        setOrders(prev => prev.map(o => {
            if (o.id === orderId) {
                return { ...o, status: newStatus, orderStatus: newStatus }
            }
            return o
        }))

        if (selectedOrder?.id === orderId) {
            setSelectedOrder(prev => ({ ...prev, status: newStatus, orderStatus: newStatus }))
        }

        try {
            await graphqlRequest(UPDATE_ORDER_STATUS_MUTATION, {
                id: String(orderId),
                status: String(newStatus),
            })
            toast.success(`Order marked as ${newStatus}!`)
            fetchOrders(true)
        } catch (err) {
            console.error('Failed to update order status:', err)
            toast.error(err.message || 'Failed to update order status')
            setOrders(prevOrders)
        } finally {
            setUpdatingId(null)
        }
    }

    const handleCopy = (text, id) => {
        if (!text) return
        navigator.clipboard?.writeText(text)
        setCopiedId(id)
        toast.success('Copied to clipboard!')
        setTimeout(() => setCopiedId(null), 2000)
    }

    const openModal = async (order) => {
        setSelectedOrder(order)
        setIsModalOpen(true)
        setOrderDelivery(null)
        setOrderPayment(null)
        setLoadingDelivery(true)
        try {
            const [delRes, payRes] = await Promise.allSettled([
                graphqlRequest(GET_DELIVERY_BY_ORDER_QUERY, { orderId: String(order.id) }),
                graphqlRequest(GET_PAYMENT_BY_ORDER_QUERY, { orderId: String(order.id) }),
            ])
            if (delRes.status === 'fulfilled' && delRes.value?.deliveryByOrder) {
                setOrderDelivery(delRes.value.deliveryByOrder)
            }
            if (payRes.status === 'fulfilled' && payRes.value?.paymentByOrderId) {
                setOrderPayment(payRes.value.paymentByOrderId)
            }
        } finally {
            setLoadingDelivery(false)
        }
    }

    useEffect(() => {
        if (!isModalOpen || !selectedOrder?.id || !orderDelivery?.id) return
        return connectDeliveryTrackingSocket({
            orderId: String(selectedOrder.id),
            onEvent: (evt) => {
                setOrderDelivery((prev) => {
                    if (!prev) return prev
                    return {
                        ...prev,
                        status: evt.status || prev.status,
                        estimatedDeliveryAt: evt.estimatedDeliveryAt || prev.estimatedDeliveryAt,
                        deliveredAt: evt.deliveredAt || prev.deliveredAt,
                        trackingUpdates: Array.isArray(evt.trackingUpdates) && evt.trackingUpdates.length > 0
                            ? evt.trackingUpdates
                            : prev.trackingUpdates,
                    }
                })
            },
        })
    }, [isModalOpen, selectedOrder?.id, orderDelivery?.id])

    const handleCancelDelivery = async (deliveryId) => {
        const reason = await promptDialog({
            title: 'Cancel Delivery Dispatch',
            description: 'Provide a reason for cancelling this delivery dispatch.',
            label: 'Cancellation reason',
            placeholder: 'e.g. Order cancelled, Courier delay...',
            suggestions: ['Order cancelled', 'Courier delay', 'Incorrect address'],
            confirmText: 'Cancel Dispatch',
            variant: 'danger',
        })
        if (!reason) return
        const toastId = toast.loading('Cancelling delivery dispatch...')
        try {
            const res = await graphqlRequest(CANCEL_DELIVERY_MUTATION, { id: String(deliveryId), reason })
            if (res?.cancelDelivery) {
                setOrderDelivery(prev => prev ? { ...prev, status: res.cancelDelivery.status || 'CANCELLED' } : prev)
                toast.success('Delivery dispatch cancelled', { id: toastId })
            }
        } catch (err) {
            toast.error(err.message || 'Failed to cancel delivery', { id: toastId })
        }
    }

    const handleCancelOrder = async (orderId) => {
        const reason = await promptDialog({
            title: 'Cancel Order',
            description: 'Let the customer know why this order is being cancelled.',
            label: 'Cancellation reason',
            placeholder: 'e.g. Out of stock, Unable to fulfill...',
            suggestions: ['Out of stock', 'Customer requested', 'Unable to fulfill'],
            confirmText: 'Cancel Order',
            variant: 'danger',
        })
        if (!reason) return
        setCancellingOrder(true)
        const toastId = toast.loading('Cancelling order...')
        try {
            const res = await graphqlRequest(CANCEL_ORDER_MUTATION, { id: String(orderId), reason })
            if (res?.cancelOrder) {
                setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'CANCELLED', orderStatus: 'CANCELLED' } : o))
                setSelectedOrder(prev => prev ? { ...prev, status: 'CANCELLED', orderStatus: 'CANCELLED' } : prev)
                toast.success('Order cancelled!', { id: toastId })
            }
        } catch (err) {
            toast.error(err.message || 'Failed to cancel order', { id: toastId })
        } finally {
            setCancellingOrder(false)
        }
    }

    const handleIssueRefund = async () => {
        if (!orderPayment?.id) {
            toast.error('No payment record found for this order')
            return
        }
        const amtStr = await promptDialog({
            title: 'Issue Refund',
            description: `Enter the amount to refund to the customer (up to ${orderPayment.amount}).`,
            label: `Refund amount (max ${orderPayment.amount})`,
            defaultValue: String(orderPayment.amount),
            inputType: 'number',
            min: 0.01,
            max: orderPayment.amount,
            step: '0.01',
            confirmText: 'Next',
            variant: 'warning',
        })
        if (!amtStr) return
        const amount = parseFloat(amtStr)
        if (isNaN(amount) || amount <= 0) {
            toast.error('Invalid refund amount')
            return
        }
        const reasonInput = await promptDialog({
            title: 'Refund Reason',
            description: `Refunding ${formatPrice(amount)}. Add a brief reason for your records.`,
            label: 'Refund reason',
            defaultValue: 'Merchant initiated refund',
            required: false,
            suggestions: ['Customer returned item', 'Out of stock', 'Order cancelled', 'Damaged item'],
            confirmText: 'Issue Refund',
            variant: 'warning',
        })
        if (reasonInput === null) return
        const reason = reasonInput.trim() || 'Merchant initiated refund'
        setRefunding(true)
        const toastId = toast.loading('Processing refund...')
        try {
            const res = await graphqlRequest(CREATE_REFUND_MUTATION, {
                paymentId: String(orderPayment.id),
                amount,
                reason,
                idempotencyKey: crypto.randomUUID(),
            })
            if (res?.createRefund) {
                toast.success(`Refund ${res.createRefund.status}: ${formatPrice(res.createRefund.amount)}`, { id: toastId })
            }
        } catch (err) {
            toast.error(err.message || 'Failed to issue refund', { id: toastId })
        } finally {
            setRefunding(false)
        }
    }

    const closeModal = () => {
        setSelectedOrder(null)
        setIsModalOpen(false)
        setCopiedAddress(false)
        setOrderDelivery(null)
        setOrderPayment(null)
    }

    // KPI Metrics calculation
    const metrics = useMemo(() => {
        let totalRevenue = 0
        let pendingDispatch = 0
        let completed = 0

        orders.forEach(o => {
            const amt = typeof o.totalAmount === 'number' ? o.totalAmount : (parseFloat(o.totalAmount) || 0)
            totalRevenue += amt

            const st = (o.orderStatus || o.status || 'CREATED').toUpperCase()
            if (st === 'CREATED' || st === 'ORDER_PLACED' || st === 'PENDING_PAYMENT' || st === 'PAID' || st === 'CONFIRMED' || st === 'PROCESSING') {
                pendingDispatch++
            } else if (st === 'DELIVERED') {
                completed++
            }
        })

        return {
            totalOrders: orders.length,
            totalRevenue,
            pendingDispatch,
            completed,
        }
    }, [orders])

    // Filtered orders list
    const filteredOrders = useMemo(() => {
        return orders.filter(order => {
            const st = (order.orderStatus || order.status || 'CREATED').toUpperCase()

            // Tab filtering
            if (activeTab === 'PENDING') {
                if (st !== 'CREATED' && st !== 'ORDER_PLACED' && st !== 'PENDING_PAYMENT' && st !== 'PAID' && st !== 'CONFIRMED' && st !== 'PROCESSING') return false
            } else if (activeTab === 'SHIPPED') {
                if (st !== 'SHIPPED' && st !== 'OUT_FOR_DELIVERY') return false
            } else if (activeTab === 'DELIVERED') {
                if (st !== 'DELIVERED') return false
            } else if (activeTab === 'CANCELLED') {
                if (st !== 'CANCELLED' && st !== 'PAYMENT_FAILED') return false
            }

            if (orderTypeFilter !== 'ALL') {
                const ot = String(order.orderType || 'ONLINE').toUpperCase()
                if (ot !== orderTypeFilter) return false
            }

            // Search query filtering
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase().trim()
                const orderNum = (order.orderNumber || order.id || '').toLowerCase()
                const addr = parseAddress(order.shippingAddress)
                const customerName = (addr?.name || '').toLowerCase()
                const customerPhone = (addr?.phone || '').toLowerCase()
                const itemsMatch = (order.items || order.orderItems || []).some(item => 
                    (item.productName || item.product?.name || '').toLowerCase().includes(query)
                )

                return orderNum.includes(query) || customerName.includes(query) || customerPhone.includes(query) || itemsMatch
            }

            return true
        })
    }, [orders, activeTab, orderTypeFilter, searchQuery])

    if (loading) {
        return <DynamicLoader preset="orders" variant="list" count={5} />
    }

    return (
        <div className="space-y-6">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                        <span>Store Orders & Fulfillment</span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                            {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
                        </span>
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Manage incoming customer orders, review delivery addresses, update fulfillment status, and print manifests.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                        {['ALL', 'ONLINE', 'COD'].map((ot) => (
                            <button
                                key={ot}
                                type="button"
                                onClick={() => setOrderTypeFilter(ot)}
                                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                                    orderTypeFilter === ot ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                {ot === 'ALL' ? 'All Types' : ot}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            const rows = [
                                ['Order Number', 'Status', 'Order Type', 'Payment Status', 'Total Amount', 'Created At'],
                                ...filteredOrders.map(o => [
                                    `"${String(o.orderNumber || o.id).replace(/"/g, '""')}"`,
                                    o.orderStatus || o.status || '',
                                    o.orderType || 'ONLINE',
                                    o.paymentStatus || '',
                                    o.totalAmount ?? 0,
                                    o.createdAt || '',
                                ])
                            ]
                            const csv = rows.map(r => r.join(',')).join('\n')
                            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
                            const url = URL.createObjectURL(blob)
                            const a = document.createElement('a')
                            a.href = url
                            a.download = `store-orders-${new Date().toISOString().slice(0, 10)}.csv`
                            a.click()
                            URL.revokeObjectURL(url)
                            toast.success('Orders CSV exported!')
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs transition cursor-pointer"
                    >
                        <Download size={13} /> Export
                    </button>
                    <button
                        type="button"
                        onClick={() => fetchOrders(true)}
                        disabled={refreshing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw size={13} className={`text-slate-500 ${refreshing ? 'animate-spin' : ''}`} />
                        <span>{refreshing ? 'Updating...' : 'Refresh'}</span>
                    </button>
                </div>
            </div>

            {/* Merchant KPI Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                <div className="relative overflow-hidden bg-gradient-to-br from-white to-indigo-50/40 p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-violet-400" />
                    <div className="flex items-center justify-between text-slate-400 pt-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Orders</span>
                        <ShoppingBag size={16} className="text-indigo-600" />
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900">{metrics.totalOrders}</p>
                    <p className="text-[11px] text-slate-500">All-time store volume</p>
                </div>

                <div className="relative overflow-hidden bg-gradient-to-br from-white to-amber-50/40 p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-orange-400" />
                    <div className="flex items-center justify-between text-amber-600 pt-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Needs Action</span>
                        <Clock size={16} />
                    </div>
                    <p className="text-2xl font-extrabold text-amber-600">{metrics.pendingDispatch}</p>
                    <p className="text-[11px] text-slate-500">Awaiting packing/dispatch</p>
                </div>

                <div className="relative overflow-hidden bg-gradient-to-br from-white to-emerald-50/40 p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
                    <div className="flex items-center justify-between text-emerald-600 pt-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Fulfilled</span>
                        <CheckCircle2 size={16} />
                    </div>
                    <p className="text-2xl font-extrabold text-emerald-600">{metrics.completed}</p>
                    <p className="text-[11px] text-slate-500">Successfully delivered</p>
                </div>

                <div className="relative overflow-hidden bg-gradient-to-br from-white to-teal-50/40 p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-500 to-cyan-400" />
                    <div className="flex items-center justify-between text-slate-500 pt-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Gross Sales</span>
                        <DollarSign size={16} className="text-emerald-600" />
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900">{formatPrice(metrics.totalRevenue)}</p>
                    <p className="text-[11px] text-slate-500">Total customer spend</p>
                </div>
            </div>

            {/* Filter Tabs & Search Bar */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                    <button
                        type="button"
                        onClick={() => setActiveTab('ALL')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                            activeTab === 'ALL'
                                ? 'bg-slate-900 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                        }`}
                    >
                        All ({orders.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('PENDING')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                            activeTab === 'PENDING'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                        }`}
                    >
                        Needs Action ({metrics.pendingDispatch})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('SHIPPED')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                            activeTab === 'SHIPPED'
                                ? 'bg-purple-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                        }`}
                    >
                        In Transit
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('DELIVERED')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                            activeTab === 'DELIVERED'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                        }`}
                    >
                        Delivered ({metrics.completed})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('CANCELLED')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                            activeTab === 'CANCELLED'
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                        }`}
                    >
                        Cancelled
                    </button>
                </div>

                <div className="relative min-w-[240px]">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by Order #, Customer, or Phone..."
                        className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                            <X size={13} />
                        </button>
                    )}
                </div>
            </div>

            {/* Orders Table Manifest */}
            {filteredOrders.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-3 shadow-xs">
                    <div className="size-14 rounded-2xl bg-slate-50 border border-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                        <ShoppingBag size={26} />
                    </div>
                    <h2 className="text-base font-bold text-slate-800">No Store Orders Found</h2>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                        {searchQuery ? `No orders matched your search "${searchQuery}".` : "When shoppers order products from your store, their orders will appear here with full details."}
                    </p>
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => { setSearchQuery(''); setActiveTab('ALL') }}
                            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                        >
                            Clear Filter
                        </button>
                    )}
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left text-slate-600">
                            <thead className="bg-slate-50/90 text-slate-500 text-[11px] font-bold uppercase tracking-wider border-b border-slate-200/80">
                                <tr>
                                    <th className="px-4 py-3.5">Order & Date</th>
                                    <th className="px-4 py-3.5">Customer & Shipping</th>
                                    <th className="px-4 py-3.5">Ordered Items</th>
                                    <th className="px-4 py-3.5 text-right">Total Amount</th>
                                    <th className="px-4 py-3.5 text-center">Payment</th>
                                    <th className="px-4 py-3.5">Fulfillment Status</th>
                                    <th className="px-4 py-3.5 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredOrders.map((order) => {
                                    const displayOrderNumber = order.orderNumber 
                                        ? order.orderNumber 
                                        : (order.id ? `#${order.id.slice(0, 8).toUpperCase()}` : 'Order')

                                    const address = parseAddress(order.shippingAddress)
                                    const items = order.items || order.orderItems || []
                                    const rawStatus = (order.orderStatus || order.status || 'CREATED').toUpperCase()
                                    const currentStatusOption = ORDER_STATUS_OPTIONS.find(o => o.value === rawStatus) || {
                                        value: rawStatus,
                                        label: rawStatus.replace(/_/g, ' '),
                                        color: 'bg-slate-100 text-slate-700 border-slate-200',
                                    }

                                    const formattedDate = order.createdAt 
                                        ? new Date(order.createdAt).toLocaleDateString('en-US', {
                                            month: 'short',
                                            day: 'numeric',
                                            year: 'numeric',
                                            hour: 'numeric',
                                            minute: 'numeric',
                                            hour12: true
                                        })
                                        : 'Recent'

                                    return (
                                        <tr
                                            key={order.id}
                                            className="hover:bg-slate-50/80 transition-colors duration-150 cursor-pointer group"
                                            onClick={() => openModal(order)}
                                        >
                                            {/* 1. Order Number & Date */}
                                            <td className="px-4 py-4 align-top">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                                                            {displayOrderNumber}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                handleCopy(order.id || displayOrderNumber, order.id)
                                                            }}
                                                            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                                                            title="Copy actual Order ID"
                                                        >
                                                            {copiedId === order.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                                        </button>
                                                    </div>
                                                    {order.id && (
                                                        <div className="flex items-center gap-1 text-[11px] font-mono text-slate-500">
                                                            <span className="truncate max-w-[170px]" title={order.id}>
                                                                ID: {order.id}
                                                            </span>
                                                        </div>
                                                    )}
                                                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                                                        <Calendar size={11} />
                                                        <span>{formattedDate}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* 2. Customer & Shipping Info */}
                                            <td className="px-4 py-4 align-top max-w-[220px]">
                                                {address ? (
                                                    <div className="space-y-0.5">
                                                        <p className="font-semibold text-slate-900 truncate">
                                                            {address.name || 'Shopper'}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 line-clamp-1" title={address.street}>
                                                            {address.street}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500">
                                                            {[address.city, address.state].filter(Boolean).join(', ')} {address.postal_code || address.zip || ''}
                                                        </p>
                                                        {address.phone && (
                                                            <div className="flex items-center gap-1 text-[11px] text-emerald-700 font-medium pt-0.5">
                                                                <Phone size={10} />
                                                                <span>{address.phone}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400 italic">No address provided</span>
                                                )}
                                            </td>

                                            {/* 3. Items Manifest */}
                                            <td className="px-4 py-4 align-top max-w-[260px]">
                                                <div className="space-y-1.5">
                                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                                        {items.length} {items.length === 1 ? 'Product' : 'Products'}
                                                    </span>
                                                    <div className="space-y-1">
                                                        {items.slice(0, 2).map((item, i) => {
                                                            const catalogProd = products.find(p => String(p.id) === String(item.productId))
                                                            const thumb = catalogProd?.images?.[0] || catalogProd?.imageUrl || '/favicon.ico'

                                                            return (
                                                                <div key={item.id || i} className="flex items-center gap-2">
                                                                    <div className="size-6 rounded-md bg-[#F7F5F0] dark:bg-[#EAE5DC] border border-[#E4DFD6] dark:border-[#393630] p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
                                                                        <Image
                                                                            src={thumb}
                                                                            alt={item.productName || 'Product'}
                                                                            width={24}
                                                                            height={24}
                                                                            className="object-contain mix-blend-multiply"
                                                                            unoptimized
                                                                        />
                                                                    </div>
                                                                    <span className="text-slate-800 truncate text-[11px] flex-1 font-medium" title={item.productName}>
                                                                        {item.productName}
                                                                    </span>
                                                                    <span className="text-[10px] text-slate-400 font-bold shrink-0">
                                                                        ×{item.quantity}
                                                                    </span>
                                                                </div>
                                                            )
                                                        })}
                                                        {items.length > 2 && (
                                                            <span className="text-[10px] text-emerald-600 font-bold block">
                                                                +{items.length - 2} more items
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            {/* 4. Total Amount */}
                                            <td className="px-4 py-4 align-top text-right">
                                                <div className="space-y-0.5">
                                                    <span className="font-extrabold text-slate-900 text-sm block">
                                                        {formatPrice(order.totalAmount ?? order.total ?? 0)}
                                                    </span>
                                                    {order.discountAmount > 0 && (
                                                        <span className="text-[10px] text-emerald-600 font-semibold block">
                                                            Discount: -{formatPrice(order.discountAmount)}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* 5. Payment Status */}
                                            <td className="px-4 py-4 align-top text-center">
                                                <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                                    (order.paymentStatus || '').toUpperCase() === 'PAID' || (order.paymentStatus || '').toUpperCase() === 'COMPLETED'
                                                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                                                        : (order.paymentStatus || '').toUpperCase() === 'PENDING'
                                                            ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                                                            : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                                                }`}>
                                                    <span className={`size-1.5 rounded-full ${
                                                        (order.paymentStatus || '').toUpperCase() === 'PAID' || (order.paymentStatus || '').toUpperCase() === 'COMPLETED'
                                                            ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)]'
                                                            : (order.paymentStatus || '').toUpperCase() === 'PENDING'
                                                                ? 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.75)]'
                                                                : 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.75)]'
                                                    }`} />
                                                    {order.paymentStatus || 'Pending'}
                                                </span>
                                            </td>

                                            {/* 6. Fulfillment Status Dropdown */}
                                            <td className="px-4 py-4 align-top" onClick={(e) => e.stopPropagation()}>
                                                <div className={`inline-flex items-center gap-1.5 pl-2.5 pr-1 py-0.5 rounded-xl border transition ${currentStatusOption.color}`}>
                                                    <span className={`size-1.5 rounded-full shrink-0 ${currentStatusOption.dot || 'bg-current'}`} />
                                                    <select
                                                        value={rawStatus}
                                                        disabled={updatingId === order.id}
                                                        onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                                                        className={`text-xs font-bold bg-transparent pr-1.5 py-0.5 cursor-pointer focus:outline-none ${
                                                            updatingId === order.id ? 'opacity-50' : ''
                                                        }`}
                                                    >
                                                        {ORDER_STATUS_OPTIONS.map(opt => (
                                                            <option key={opt.value} value={opt.value} className="text-slate-800 dark:text-[#F0EEE9] bg-white dark:bg-[#22211F]">
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </td>

                                            {/* 7. Action Button */}
                                            <td className="px-4 py-4 align-top text-center" onClick={(e) => e.stopPropagation()}>
                                                <button
                                                    type="button"
                                                    onClick={() => openModal(order)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
                                                    title="Inspect order details"
                                                >
                                                    <Eye size={12} className="text-slate-500" />
                                                    <span>Details</span>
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

            {/* Merchant Detailed Order Inspection Modal */}
            {isModalOpen && selectedOrder && (
                <div 
                    onClick={closeModal} 
                    className="fixed inset-0 flex items-center justify-center bg-slate-900/60 text-slate-700 text-sm backdrop-blur-xs z-50 p-4 animate-[fade-in_0.15s_ease-out]"
                >
                    <div 
                        onClick={e => e.stopPropagation()} 
                        className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto border border-slate-100"
                    >
                        {/* Modal Header */}
                        <div className="flex items-start justify-between pb-4 border-b border-slate-200">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                                        {selectedOrder.orderNumber || `#${selectedOrder.id?.slice(0, 8).toUpperCase()}`}
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => handleCopy(selectedOrder.id || selectedOrder.orderNumber, 'modal')}
                                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                                        title="Copy actual Order ID"
                                    >
                                        {copiedId === 'modal' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                                    </button>
                                </div>
                                {selectedOrder.id && (
                                    <p className="text-[11px] font-mono text-slate-500 mt-0.5 select-all">
                                        Order ID: {selectedOrder.id}
                                    </p>
                                )}
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Placed on {new Date(selectedOrder.createdAt).toLocaleString()}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
                                    title="Print Packing Slip"
                                >
                                    <Printer size={13} />
                                    <span>Print</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {/* Customer & Shipping Details */}
                        {(() => {
                            const address = parseAddress(selectedOrder.shippingAddress)
                            const fullAddrStr = address 
                                ? `${address.name ? address.name + ', ' : ''}${address.street || ''}, ${address.city || ''}, ${address.state || ''} ${address.postal_code || address.zip || ''}, Phone: ${address.phone || 'N/A'}`
                                : ''

                            return (
                                <div className="my-5 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                            <MapPin size={14} className="text-emerald-600" />
                                            Customer Delivery Address
                                        </span>
                                        {fullAddrStr && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    navigator.clipboard?.writeText(fullAddrStr)
                                                    setCopiedAddress(true)
                                                    toast.success('Full address copied for shipping courier!')
                                                    setTimeout(() => setCopiedAddress(false), 2000)
                                                }}
                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                                            >
                                                {copiedAddress ? <Check size={12} /> : <Copy size={12} />}
                                                <span>{copiedAddress ? 'Address Copied' : 'Copy Address for Courier'}</span>
                                            </button>
                                        )}
                                    </div>

                                    {address ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                            <div>
                                                <span className="text-slate-400 font-medium block text-[10px]">Recipient Name</span>
                                                <p className="font-bold text-slate-900 text-sm">{address.name || 'Customer'}</p>
                                                {address.phone && (
                                                    <p className="text-emerald-700 font-semibold mt-0.5">Phone: {address.phone}</p>
                                                )}
                                            </div>
                                            <div>
                                                <span className="text-slate-400 font-medium block text-[10px]">Destination</span>
                                                <p className="text-slate-700 leading-snug">{address.street}</p>
                                                <p className="text-slate-600 font-medium">
                                                    {[address.city, address.state].filter(Boolean).join(', ')} {address.postal_code || address.zip || ''}
                                                </p>
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-400 italic">No delivery address recorded.</p>
                                    )}
                                </div>
                            )
                        })()}

                        {/* Ordered Products Table */}
                        {(() => {
                            const modalItems = selectedOrder.items || selectedOrder.orderItems || []
                            const computedSubtotal = modalItems.reduce((acc, it) => acc + ((it.unitPrice ?? it.price ?? 0) * (it.quantity || 1)), 0)
                            const orderSubtotal = (typeof selectedOrder.subtotal === 'number' && selectedOrder.subtotal > 0) ? selectedOrder.subtotal : computedSubtotal
                            const shippingFee = typeof selectedOrder.shippingFee === 'number' ? selectedOrder.shippingFee : (parseFloat(selectedOrder.shippingFee) || 0)
                            const platformFee = typeof selectedOrder.platformFee === 'number' ? selectedOrder.platformFee : (selectedOrder.platformFee !== undefined && selectedOrder.platformFee !== null ? (parseFloat(selectedOrder.platformFee) || 0) : 7.00)
                            const discountAmount = typeof selectedOrder.discountAmount === 'number' ? selectedOrder.discountAmount : (parseFloat(selectedOrder.discountAmount) || 0)
                            const totalAmount = typeof selectedOrder.totalAmount === 'number' ? selectedOrder.totalAmount : (parseFloat(selectedOrder.totalAmount) || selectedOrder.total || (orderSubtotal + shippingFee + platformFee - discountAmount))
                            const taxAmount = (typeof selectedOrder.taxAmount === 'number' && selectedOrder.taxAmount > 0)
                                ? selectedOrder.taxAmount
                                : Math.max(0, Math.round((totalAmount - orderSubtotal - shippingFee - platformFee + discountAmount) * 100) / 100)

                            return (
                                <div className="mb-5 space-y-2">
                                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                        <Package size={14} className="text-emerald-600" />
                                        Items to Dispatch ({modalItems.length})
                                    </h3>
                                    <div className="border border-slate-200 rounded-2xl overflow-hidden">
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                                                <tr>
                                                    <th className="p-3">Product</th>
                                                    <th className="p-3 text-center">Quantity</th>
                                                    <th className="p-3 text-right">Unit Price</th>
                                                    <th className="p-3 text-right">Line Total</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {modalItems.map((item, idx) => {
                                                    const catalogProd = products.find(p => String(p.id) === String(item.productId))
                                                    const thumb = catalogProd?.images?.[0] || catalogProd?.imageUrl || '/favicon.ico'
                                                    const unitPrice = item.unitPrice ?? item.price ?? 0
                                                    const qty = item.quantity || 1
                                                    const lineTotal = unitPrice * qty

                                                    return (
                                                        <tr key={idx} className="hover:bg-slate-50/50">
                                                            <td className="p-3 flex items-center gap-3">
                                                                <div className="size-10 rounded-lg bg-slate-50 border border-slate-200/80 p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
                                                                    <Image
                                                                        src={thumb}
                                                                        alt={item.productName || 'Product'}
                                                                        width={40}
                                                                        height={40}
                                                                        className="object-contain"
                                                                        unoptimized
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <p className="font-bold text-slate-900 line-clamp-1">{item.productName}</p>
                                                                    <p className="text-[10px] text-slate-400">ID: {item.productId || 'N/A'}</p>
                                                                </div>
                                                            </td>
                                                            <td className="p-3 text-center font-bold text-slate-800 text-sm">
                                                                {qty}
                                                            </td>
                                                            <td className="p-3 text-right text-slate-600 font-medium">
                                                                {formatPrice(unitPrice)}
                                                            </td>
                                                            <td className="p-3 text-right font-bold text-slate-900">
                                                                {formatPrice(lineTotal)}
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                            <tfoot className="bg-slate-50/80 border-t border-slate-200 font-semibold text-slate-700">
                                                <tr>
                                                    <td colSpan={3} className="px-3 py-1.5 text-right text-slate-500">Subtotal:</td>
                                                    <td className="px-3 py-1.5 text-right font-medium">{formatPrice(orderSubtotal)}</td>
                                                </tr>
                                                {taxAmount > 0 && (
                                                    <tr>
                                                        <td colSpan={3} className="px-3 py-1.5 text-right text-slate-500">Taxes & Fees (GST/VAT):</td>
                                                        <td className="px-3 py-1.5 text-right font-medium">{formatPrice(taxAmount)}</td>
                                                    </tr>
                                                )}
                                                {platformFee > 0 && (
                                                    <tr>
                                                        <td colSpan={3} className="px-3 py-1.5 text-right text-slate-500">Platform Fee:</td>
                                                        <td className="px-3 py-1.5 text-right font-medium">{formatPrice(platformFee)}</td>
                                                    </tr>
                                                )}
                                                {shippingFee > 0 && (
                                                    <tr>
                                                        <td colSpan={3} className="px-3 py-1.5 text-right text-slate-500">Shipping Fee:</td>
                                                        <td className="px-3 py-1.5 text-right font-medium">{formatPrice(shippingFee)}</td>
                                                    </tr>
                                                )}
                                                {discountAmount > 0 && (
                                                    <tr>
                                                        <td colSpan={3} className="px-3 py-1.5 text-right text-emerald-600">Discount:</td>
                                                        <td className="px-3 py-1.5 text-right text-emerald-600">-{formatPrice(discountAmount)}</td>
                                                    </tr>
                                                )}
                                                <tr className="border-t border-slate-200 text-slate-900 text-sm font-extrabold bg-slate-100/60">
                                                    <td colSpan={3} className="px-3 py-2.5 text-right">Order Grand Total:</td>
                                                    <td className="px-3 py-2.5 text-right text-emerald-700">
                                                        {formatPrice(totalAmount)}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>
                            )
                        })()}

                        {/* Delivery Agent & Tracking Assignment */}
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3 mb-5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <Truck size={14} className="text-emerald-600" />
                                    Delivery Partner & Dispatch Assignment
                                </span>
                                {orderDelivery && orderDelivery.status !== 'DELIVERED' && orderDelivery.status !== 'CANCELLED' && (
                                    <button
                                        type="button"
                                        onClick={() => handleCancelDelivery(orderDelivery.id)}
                                        className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                                    >
                                        Cancel Delivery
                                    </button>
                                )}
                            </div>

                            {loadingDelivery ? (
                                <p className="text-xs text-slate-400">Checking delivery assignment...</p>
                            ) : orderDelivery ? (
                                <div className="space-y-2.5">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-white p-3 rounded-xl border border-slate-200/70">
                                        <div>
                                            <span className="text-[10px] text-slate-400 block">Assigned Partner</span>
                                            <span className="font-bold text-slate-800">{orderDelivery.deliveryPartner || 'Carrier'}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block">Tracking Number</span>
                                            <span className="font-mono font-bold text-slate-800">{orderDelivery.trackingNumber || 'Pending'}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block">Delivery Status</span>
                                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                {orderDelivery.status}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block">
                                                {orderDelivery.deliveredAt ? 'Delivered At' : 'Est. Delivery'}
                                            </span>
                                            <span className="font-medium text-slate-700">
                                                {orderDelivery.deliveredAt
                                                    ? new Date(orderDelivery.deliveredAt).toLocaleDateString()
                                                    : orderDelivery.estimatedDeliveryAt
                                                        ? new Date(orderDelivery.estimatedDeliveryAt).toLocaleDateString()
                                                        : 'Scheduled'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                                        <DeliveryTrackingTimeline delivery={orderDelivery} />
                                    </div>
                                </div>
                            ) : (
                                <div className="text-xs text-slate-600 bg-white p-3 rounded-xl border border-dashed border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <p className="font-semibold text-slate-700">Awaiting Carrier Dispatch</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            Share Order ID <span className="font-mono text-slate-600">{selectedOrder.id}</span>
                                            {selectedOrder.shippingAddressId && (
                                                <> &amp; Address ID <span className="font-mono text-slate-600">{selectedOrder.shippingAddressId}</span></>
                                            )} with the assigned delivery partner.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleCopy(selectedOrder.id, 'dispatch-order-id')}
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] shrink-0 cursor-pointer"
                                    >
                                        {copiedId === 'dispatch-order-id' ? 'Copied Order ID' : 'Copy Order ID'}
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Quick Fulfillment Status Changer */}
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 mb-6">
                            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                                Change Order Lifecycle Status
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                {ORDER_STATUS_OPTIONS.map(opt => {
                                    const currentSt = (selectedOrder.orderStatus || selectedOrder.status || 'CREATED').toUpperCase()
                                    const isCurrent = currentSt === opt.value

                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            disabled={isCurrent || updatingId === selectedOrder.id}
                                            onClick={() => handleUpdateStatus(selectedOrder.id, opt.value)}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
                                                isCurrent
                                                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                                            }`}
                                        >
                                            {isCurrent && <Check size={12} className="inline mr-1 text-emerald-400" />}
                                            {opt.label}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>

                        {/* Footer Actions & Close */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                {(selectedOrder.orderStatus || selectedOrder.status) === 'CREATED' && (
                                    <button
                                        type="button"
                                        disabled={updatingId === selectedOrder.id}
                                        onClick={async () => {
                                            setUpdatingId(selectedOrder.id)
                                            try {
                                                const res = await graphqlRequest(CONFIRM_ORDER_MUTATION, { id: String(selectedOrder.id) })
                                                if (res?.confirmOrder) {
                                                    setOrders(prev => prev.map(o => o.id === selectedOrder.id ? { ...o, ...res.confirmOrder } : o))
                                                    setSelectedOrder(prev => prev ? { ...prev, ...res.confirmOrder } : prev)
                                                    toast.success('Order confirmed!')
                                                }
                                            } catch (err) {
                                                toast.error(err.message || 'Failed to confirm order')
                                            } finally {
                                                setUpdatingId(null)
                                            }
                                        }}
                                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                    >
                                        Confirm Order
                                    </button>
                                )}
                                {(selectedOrder.merchantCanCancel !== undefined
                                    ? selectedOrder.merchantCanCancel
                                    : ((selectedOrder.orderStatus || selectedOrder.status) !== 'CANCELLED' &&
                                       (selectedOrder.orderStatus || selectedOrder.status) !== 'DELIVERED')) && (
                                    <button
                                        type="button"
                                        disabled={cancellingOrder}
                                        onClick={() => handleCancelOrder(selectedOrder.id)}
                                        className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                    >
                                        {cancellingOrder ? 'Cancelling...' : 'Cancel Order'}
                                    </button>
                                )}
                                {orderPayment && (
                                    <button
                                        type="button"
                                        disabled={refunding}
                                        onClick={handleIssueRefund}
                                        className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                    >
                                        {refunding ? 'Refunding...' : `Issue Refund (${orderPayment.status})`}
                                    </button>
                                )}
                            </div>
                            <button 
                                type="button"
                                onClick={closeModal} 
                                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
                            >
                                Close Inspection
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default function StoreOrders() {
    return (
        <Suspense fallback={<DynamicLoader preset="orders" variant="list" count={5} />}>
            <StoreOrdersContent />
        </Suspense>
    )
}

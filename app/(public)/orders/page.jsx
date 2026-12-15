'use client'

import React, { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import PageTitle from '@/components/PageTitle'
import OrderItem from '@/components/OrderItem'
import DynamicLoader from '@/components/DynamicLoader'
import { graphqlRequest, invalidateGraphqlCache } from '@/lib/apiClient'
import { LIST_MY_ORDERS_QUERY } from '@/lib/graphql/order'
import { RETURN_ORDERS_BY_ORDER_QUERY } from '@/lib/graphql/return'
import { promptLoginModal } from '@/components/AuthModalContext'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { 
    PackageOpen, 
    ShoppingBag, 
    ArrowRight, 
    RefreshCw, 
    Search, 
    SlidersHorizontal,
    PackageCheck,
    Clock,
    X,
    Sparkles
} from 'lucide-react'

export default function Orders() {
    const [orders, setOrders] = useState([])
    const [returnsByOrder, setReturnsByOrder] = useState({})
    const [loading, setLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [activeTab, setActiveTab] = useState('ALL') // 'ALL' | 'ACTIVE' | 'DELIVERED' | 'RETURNS' | 'CANCELLED'

    const { isAuthenticated } = useSelector(state => state.auth)
    const catalogProducts = useSelector(state => state.product?.list || [])
    const { formatPrice } = useCurrency()

    const fetchOrders = async (silent = false) => {
        if (!isAuthenticated) {
            setOrders([])
            setLoading(false)
            return
        }

        try {
            if (!silent) setLoading(true)
            else {
                setIsRefreshing(true)
                invalidateGraphqlCache('listMyOrders')
                invalidateGraphqlCache('returnOrdersByOrder')
            }

            const res = await graphqlRequest(LIST_MY_ORDERS_QUERY, { limit: 50, offset: 0 }, { fresh: silent })
            const fetchedOrders = res?.listMyOrders?.orders
            if (Array.isArray(fetchedOrders)) {
                setOrders(fetchedOrders)
                // Fetch return/refund requests for delivered/completed orders in parallel
                const eligibleOrders = fetchedOrders.filter(o => {
                    const st = (o.orderStatus || o.status || '').toUpperCase()
                    return st === 'DELIVERED' || st === 'RETURNED' || st === 'REFUNDED'
                })
                if (eligibleOrders.length > 0) {
                    const retResults = await Promise.allSettled(
                        eligibleOrders.map(o =>
                            graphqlRequest(RETURN_ORDERS_BY_ORDER_QUERY, { orderId: String(o.id) })
                                .then(r => ({ orderId: o.id, list: r?.returnOrdersByOrder || [] }))
                        )
                    )
                    const nextMap = {}
                    retResults.forEach(r => {
                        if (r.status === 'fulfilled' && Array.isArray(r.value?.list) && r.value.list.length > 0) {
                            nextMap[r.value.orderId] = r.value.list
                        }
                    })
                    setReturnsByOrder(nextMap)
                } else {
                    setReturnsByOrder({})
                }
            } else {
                setOrders([])
                setReturnsByOrder({})
            }
        } catch (err) {
            console.warn('Failed to fetch orders from backend:', err)
            setOrders([])
        } finally {
            setLoading(false)
            setIsRefreshing(false)
        }
    }

    useEffect(() => {
        fetchOrders()
    }, [isAuthenticated])

    const buyAgainItems = useMemo(() => {
        if (!orders.length || !catalogProducts.length) return []
        const countsMap = new Map()
        for (const ord of orders) {
            if (String(ord.orderStatus || ord.status || '').toUpperCase() === 'CANCELLED') continue
            for (const it of ord.items || []) {
                const pid = String(it.productId)
                countsMap.set(pid, (countsMap.get(pid) || 0) + (Number(it.quantity) || 1))
            }
        }
        return Array.from(countsMap.entries())
            .slice(0, 6)
            .map(([pid, purchaseCount]) => {
                const prod = catalogProducts.find((p) => String(p.id) === pid)
                return prod ? { ...prod, purchaseCount } : null
            })
            .filter(Boolean)
    }, [orders, catalogProducts])

    // Compute category counts
    const counts = useMemo(() => {
        let active = 0
        let delivered = 0
        let cancelled = 0
        let totalSpend = 0

        orders.forEach(order => {
            const st = (order.orderStatus || order.status || 'CONFIRMED').toUpperCase()
            const amt = order.totalAmount ?? order.total ?? 0
            totalSpend += amt

            if (st === 'DELIVERED') {
                delivered++
            } else if (st === 'CANCELLED' || st === 'PAYMENT_FAILED') {
                cancelled++
            } else if (st !== 'RETURN_REQUESTED' && st !== 'RETURNED' && st !== 'REFUNDED') {
                active++
            }
        })

        return {
            all: orders.length,
            active,
            delivered,
            returns: Object.keys(returnsByOrder).filter(id => (returnsByOrder[id] || []).length > 0).length,
            cancelled,
            totalSpend
        }
    }, [orders, returnsByOrder])

    // Filtered orders based on activeTab and searchQuery
    const filteredOrders = useMemo(() => {
        return orders.filter(order => {
            const st = (order.orderStatus || order.status || 'CONFIRMED').toUpperCase()

            // 1. Tab check
            const isReturnState = st === 'RETURN_REQUESTED' || st === 'RETURNED' || st === 'REFUNDED'
            if (activeTab === 'ACTIVE' && (st === 'DELIVERED' || st === 'CANCELLED' || st === 'PAYMENT_FAILED' || isReturnState)) return false
            if (activeTab === 'DELIVERED' && st !== 'DELIVERED') return false
            if (activeTab === 'RETURNS' && !(returnsByOrder[order.id]?.length > 0 || isReturnState)) return false
            if (activeTab === 'CANCELLED' && st !== 'CANCELLED' && st !== 'PAYMENT_FAILED') return false

            // 2. Search check
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase().trim()
                const orderNum = (order.orderNumber || order.id || '').toLowerCase()
                const itemMatch = (order.items || order.orderItems || []).some(item => 
                    (item.productName || item.product?.name || '').toLowerCase().includes(query)
                )

                let addressStr = ''
                if (typeof order.shippingAddress === 'string') {
                    addressStr = order.shippingAddress.toLowerCase()
                } else if (order.shippingAddress && typeof order.shippingAddress === 'object') {
                    addressStr = `${order.shippingAddress.name || ''} ${order.shippingAddress.city || ''}`.toLowerCase()
                }

                return orderNum.includes(query) || itemMatch || addressStr.includes(query)
            }

            return true
        })
        }, [orders, returnsByOrder, activeTab, searchQuery])

    if (!isAuthenticated) {
        return (
            <div className="min-h-[70vh] mx-6 flex flex-col items-center justify-center text-center py-20">
                <div className="size-16 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mb-4 shadow-xs">
                    <ShoppingBag size={30} />
                </div>
                <h1 className="text-2xl font-bold text-slate-800 mb-2">Track Your Orders</h1>
                <p className="text-slate-500 text-sm max-w-md mb-6 leading-relaxed">
                    Please sign in to view your live order history, delivery status, and rate your purchased products.
                </p>
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => promptLoginModal('Sign in to view orders', 'Please sign in to view your live orders and status updates.')}
                        className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-md shadow-emerald-600/20 transition cursor-pointer"
                    >
                        Sign In Now
                    </button>
                    <Link
                        href="/"
                        className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium transition"
                    >
                        Continue Browsing
                    </Link>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-[70vh] px-4 sm:px-6 py-8">
            {loading ? (
                <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
                    <DynamicLoader preset="orders" variant="list" count={4} />
                </div>
            ) : orders.length > 0 ? (
                <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                    {/* Header Bar */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
                        <div>
                            <div className="flex items-center gap-3">
                                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                                    My Orders
                                </h1>
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-500 mt-1">
                                Track packages, review previous purchases, and download official invoices.
                            </p>
                        </div>

                        <div className="flex items-center gap-2 self-start md:self-auto">
                            <button
                                type="button"
                                onClick={() => fetchOrders(true)}
                                disabled={isRefreshing}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition cursor-pointer disabled:opacity-50"
                                title="Refresh order status"
                            >
                                <RefreshCw size={13} className={`text-slate-500 ${isRefreshing ? 'animate-spin' : ''}`} />
                                <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
                            </button>
                            <Link
                                href="/shop"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 transition"
                            >
                                <span>Continue Shopping</span>
                                <ArrowRight size={13} />
                            </Link>
                        </div>
                    </div>

                    {/* Stats & Search Toolbar */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3.5">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                            {/* Filter Tabs */}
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
                                    All ({counts.all})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('ACTIVE')}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                                        activeTab === 'ACTIVE'
                                            ? 'bg-emerald-600 text-white shadow-xs'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                                    }`}
                                >
                                    In Progress ({counts.active})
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
                                    Delivered ({counts.delivered})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('RETURNS')}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                                        activeTab === 'RETURNS'
                                            ? 'bg-amber-600 text-white shadow-xs'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                                    }`}
                                >
                                    Returns &amp; Refunds ({counts.returns})
                                </button>
                                {counts.cancelled > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('CANCELLED')}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                                            activeTab === 'CANCELLED'
                                                ? 'bg-rose-600 text-white shadow-xs'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                                        }`}
                                    >
                                        Cancelled ({counts.cancelled})
                                    </button>
                                )}
                            </div>

                            {/* Search Bar */}
                            <div className="relative min-w-[240px]">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search by order ID or item..."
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
                    </div>

                    {/* Orders List Container */}
                    {filteredOrders.length > 0 ? (
                        <div className="space-y-5">
                            {filteredOrders.map((order) => (
                                <OrderItem 
                                    order={order} 
                                    key={order.id}
                                    initialReturns={returnsByOrder[order.id]}
                                    onReturnUpdated={(orderId, list) => {
                                        setReturnsByOrder(prev => ({ ...prev, [orderId]: list }))
                                    }}
                                    onRatingSubmitted={() => fetchOrders(true)} 
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3 shadow-xs">
                            <div className="size-14 rounded-2xl bg-slate-50 border border-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                                <Search size={24} />
                            </div>
                            <h3 className="text-base font-bold text-slate-800">No orders found</h3>
                            <p className="text-xs text-slate-500 max-w-sm mx-auto">
                                We couldn&apos;t find any orders matching &ldquo;{searchQuery || activeTab}&rdquo;. Try clearing your search or filters.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('')
                                    setActiveTab('ALL')
                                }}
                                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                            >
                                Clear All Filters
                            </button>
                        </div>
                    )}

                    {/* Buy Again (from personalization-service purchasedProducts) */}
                    {buyAgainItems.length > 0 && (
                        <div className="mt-10 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                        <Sparkles size={16} className="text-emerald-600" /> Buy Again
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">Items you&apos;ve previously purchased</p>
                                </div>
                                <Link href="/shop" className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1">
                                    Browse Catalog <ArrowRight size={12} />
                                </Link>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                                {buyAgainItems.map((item) => (
                                    <Link
                                        key={item.id}
                                        href={`/product/${item.id}`}
                                        className="group p-2.5 rounded-2xl border border-slate-200/80 hover:border-emerald-300 hover:bg-emerald-50/20 transition flex flex-col gap-2"
                                    >
                                        <div className="aspect-square rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center">
                                            {item.imageUrl || item.images?.[0] ? (
                                                <img
                                                    src={item.imageUrl || item.images[0]}
                                                    alt={item.name}
                                                    className="w-full h-full object-contain p-2 group-hover:scale-105 transition"
                                                />
                                            ) : (
                                                <ShoppingBag size={20} className="text-slate-300" />
                                            )}
                                        </div>
                                        <div className="space-y-0.5">
                                            <p className="text-xs font-semibold text-slate-800 line-clamp-1">{item.name}</p>
                                            <p className="text-xs font-bold text-emerald-700">{formatPrice(item.price || 0)}</p>
                                            <p className="text-[10px] text-slate-400">Bought {item.purchaseCount}×</p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <div className="min-h-[70vh] mx-6 flex flex-col items-center justify-center text-center py-20">
                    <div className="size-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mb-4 shadow-2xs">
                        <PackageOpen size={30} />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800 mb-2">You have no orders yet</h2>
                    <p className="text-sm text-slate-500 max-w-sm mb-6 leading-relaxed">
                        Looks like you haven&apos;t placed any orders yet. Discover our trending catalog and enjoy great discounts!
                    </p>
                    <Link
                        href="/shop"
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-md shadow-emerald-600/20 transition"
                    >
                        Explore Marketplace <ArrowRight size={15} />
                    </Link>
                </div>
            )}
        </div>
    )
}

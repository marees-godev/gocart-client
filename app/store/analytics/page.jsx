'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
    TrendingUp,
    TrendingDown,
    DollarSign,
    ShoppingBag,
    Users,
    ArrowUpRight,
    Calendar,
    Download,
    Package,
    Eye
} from 'lucide-react'
import OrdersAreaChart from '@/components/OrdersAreaChart'
import Loading from '@/components/Loading'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { useStore } from '@/components/store/StoreLayout'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_PRODUCTS_QUERY } from '@/lib/graphql/product'
import { GET_STORE_ORDERS_QUERY } from '@/lib/graphql/order'
import { GET_STORE_ANALYTICS_QUERY } from '@/lib/graphql/store'

export default function MerchantAnalytics() {
    const { formatPrice } = useCurrency()
    const { storeInfo } = useStore()
    const [timeframe, setTimeframe] = useState('month') // 'week' | 'month' | 'year'
    const [orders, setOrders] = useState([])
    const [products, setProducts] = useState([])
    const [analyticsData, setAnalyticsData] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (!storeInfo?.id) return
        let cancelled = false
        const fetchAnalyticsData = async () => {
            setLoading(true)
            try {
                const days = timeframe === 'week' ? 7 : timeframe === 'month' ? 30 : 365
                const endDate = new Date().toISOString()
                const startDate = new Date(Date.now() - days * 86400000).toISOString()

                const [prodRes, ordRes, analyticsRes] = await Promise.allSettled([
                    graphqlRequest(GET_PRODUCTS_QUERY, { filter: { storeId: storeInfo.id, limit: 100 } }),
                    graphqlRequest(GET_STORE_ORDERS_QUERY, { storeId: storeInfo.id, limit: 100, offset: 0 }),
                    graphqlRequest(GET_STORE_ANALYTICS_QUERY, { storeId: storeInfo.id, startDate, endDate }),
                ])
                if (cancelled) return
                const storeProducts = prodRes.status === 'fulfilled' ? (prodRes.value?.products?.products || []) : []
                const storeOrders = ordRes.status === 'fulfilled' ? (ordRes.value?.storeOrders?.orders || []) : []
                if (analyticsRes.status === 'fulfilled' && analyticsRes.value?.storeAnalytics) {
                    setAnalyticsData(analyticsRes.value.storeAnalytics)
                }
                setProducts(storeProducts)
                setOrders(storeOrders)
            } catch (err) {
                console.warn('Analytics fetch error:', err)
            } finally {
                if (!cancelled) setLoading(false)
            }
        }
        fetchAnalyticsData()
        return () => { cancelled = true }
    }, [storeInfo?.id, timeframe])

    const filteredOrders = useMemo(() => {
        const now = Date.now()
        const days = timeframe === 'week' ? 7 : timeframe === 'month' ? 30 : 365
        const cutoff = now - days * 86400000
        return orders.filter(o => {
            if (!o.createdAt) return true
            const ts = new Date(o.createdAt).getTime()
            return isNaN(ts) || ts >= cutoff
        })
    }, [orders, timeframe])

    const { metrics, topProducts } = useMemo(() => {
        let grossRevenue = 0
        let unitsSold = 0
        const productSalesMap = new Map()

        filteredOrders.forEach(o => {
            const st = String(o.orderStatus || o.status || '').toUpperCase()
            if (st === 'CANCELLED') return
            grossRevenue += Number(o.totalAmount ?? o.total ?? 0)
            const items = o.items || o.orderItems || []
            items.forEach(it => {
                const qty = Number(it.quantity) || 1
                const lineRev = Number(it.totalPrice ?? (Number(it.unitPrice ?? it.price ?? 0) * qty))
                unitsSold += qty
                const pid = String(it.productId || it.id || it.productName || 'unknown')
                const prev = productSalesMap.get(pid) || {
                    id: pid,
                    name: it.productName || 'Product',
                    category: 'Catalog',
                    sales: 0,
                    revenueRaw: 0,
                    stock: null,
                }
                prev.sales += qty
                prev.revenueRaw += lineRev
                productSalesMap.set(pid, prev)
            })
        })

        // Enrich with catalog product details (category, stock)
        products.forEach(p => {
            const existing = productSalesMap.get(String(p.id))
            const totalStock = Array.isArray(p.variants) && p.variants.length > 0
                ? p.variants.reduce((s, v) => s + (Number(v.stock) || 0), 0)
                : (p.stock ?? 0)
            if (existing) {
                existing.name = p.name || existing.name
                existing.category = p.category?.name || p.category || existing.category
                existing.stock = totalStock
            }
        })

        const validOrdersCount = analyticsData
            ? analyticsData.totalOrders
            : filteredOrders.filter(o => String(o.orderStatus || o.status || '').toUpperCase() !== 'CANCELLED').length
        const totalRev = analyticsData ? Number(analyticsData.totalRevenue || 0) : grossRevenue
        const aov = analyticsData ? Number(analyticsData.averageOrderValue || 0) : (validOrdersCount > 0 ? grossRevenue / validOrdersCount : 0)
        const deliveredCount = analyticsData
            ? Number(analyticsData.completedOrders || 0)
            : filteredOrders.filter(o => String(o.orderStatus || o.status || '').toUpperCase() === 'DELIVERED').length
        const fulfillmentRate = validOrdersCount > 0 ? ((deliveredCount / validOrdersCount) * 100).toFixed(1) : '0.0'

        const computedMetrics = [
            {
                title: 'Total Gross Revenue',
                value: formatPrice(totalRev),
                change: `${validOrdersCount} orders`,
                isPositive: true,
                subtitle: `in selected ${timeframe === 'week' ? '7 days' : timeframe === 'month' ? '30 days' : '12 months'}`
            },
            {
                title: 'Total Units Sold',
                value: String(unitsSold || (analyticsData?.topProducts || []).reduce((s, p) => s + (p.totalQuantity || 0), 0)),
                change: `${analyticsData?.totalProducts ?? products.length} products`,
                isPositive: true,
                subtitle: `${analyticsData?.activeCoupons ?? 0} active coupons`
            },
            {
                title: 'Average Order Value (AOV)',
                value: formatPrice(aov),
                change: `${deliveredCount} completed`,
                isPositive: true,
                subtitle: 'per order'
            },
            {
                title: 'Order Fulfillment Rate',
                value: `${fulfillmentRate}%`,
                change: `${deliveredCount} delivered`,
                isPositive: Number(fulfillmentRate) >= 50 || validOrdersCount === 0,
                subtitle: `avg rating ${(analyticsData?.avgStoreRating ?? storeInfo?.avgStoreRating ?? 0).toFixed(1)}★`
            }
        ]

        const sortedTop = (analyticsData?.topProducts?.length > 0)
            ? analyticsData.topProducts.slice(0, 8).map(item => {
                const matched = products.find(p => String(p.id) === String(item.productId))
                const totalStock = matched && Array.isArray(matched.variants) && matched.variants.length > 0
                    ? matched.variants.reduce((s, v) => s + (Number(v.stock) || 0), 0)
                    : (matched?.stock ?? '—')
                return {
                    id: item.productId,
                    name: item.productName || matched?.name || 'Product',
                    category: matched?.category?.name || matched?.category || 'Catalog',
                    sales: item.totalQuantity || 0,
                    revenue: formatPrice(item.totalRevenue || 0),
                    stock: totalStock,
                }
            })
            : Array.from(productSalesMap.values())
                .sort((a, b) => b.revenueRaw - a.revenueRaw)
                .slice(0, 8)
                .map(item => ({
                    ...item,
                    revenue: formatPrice(item.revenueRaw),
                    stock: item.stock ?? '—',
                }))

        return { metrics: computedMetrics, topProducts: sortedTop }
    }, [filteredOrders, products, analyticsData, storeInfo?.avgStoreRating, formatPrice, timeframe])

    if (loading) {
        return <Loading variant="merchant" title="Loading Sales Analytics" subtitle="Calculating live revenue, order trends & product performance..." />
    }

    return (
        <div className="w-full text-slate-600 mb-28 space-y-8">
            
            {/* Header & Filter Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl text-slate-500">
                        Sales <span className="text-slate-800 font-medium">Analytics</span>
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">
                        Track your store earnings, performance trends, and top converting products.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {/* Timeframe Selector */}
                    <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-medium text-slate-600">
                        <button
                            onClick={() => setTimeframe('week')}
                            className={`px-3 py-1.5 rounded-lg transition ${
                                timeframe === 'week' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
                            }`}
                        >
                            7 Days
                        </button>
                        <button
                            onClick={() => setTimeframe('month')}
                            className={`px-3 py-1.5 rounded-lg transition ${
                                timeframe === 'month' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
                            }`}
                        >
                            30 Days
                        </button>
                        <button
                            onClick={() => setTimeframe('year')}
                            className={`px-3 py-1.5 rounded-lg transition ${
                                timeframe === 'year' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
                            }`}
                        >
                            12 Months
                        </button>
                    </div>

                    <button
                        type="button"
                        className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-medium hover:bg-slate-50 transition shadow-xs"
                    >
                        <Download size={14} /> Export CSV
                    </button>
                </div>
            </div>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {metrics.map((item, index) => (
                    <div
                        key={index}
                        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
                    >
                        <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                            <span>{item.title}</span>
                            <span
                                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                    item.isPositive
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-red-100 text-red-700'
                                }`}
                            >
                                {item.isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                                {item.change}
                            </span>
                        </div>
                        <h3 className="text-2xl font-bold text-slate-800">{item.value}</h3>
                        <p className="text-[11px] text-slate-400">{item.subtitle}</p>
                    </div>
                ))}
            </div>

            {/* Revenue Trend Area Chart */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-slate-800">Revenue & Orders Growth</h3>
                        <p className="text-xs text-slate-400">Monthly sales progression chart.</p>
                    </div>
                </div>

                <div className="w-full pt-4">
                    <OrdersAreaChart allOrders={filteredOrders} />
                </div>
            </div>

            {/* Top Performing Products Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-4 p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-slate-800">Top Selling Products</h3>
                        <p className="text-xs text-slate-400">Highest grossing items in your inventory.</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-600">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-xs tracking-wider border-y border-slate-100">
                            <tr>
                                <th className="py-3 px-4">Product Name</th>
                                <th className="py-3 px-4">Category</th>
                                <th className="py-3 px-4 text-center">Units Sold</th>
                                <th className="py-3 px-4 text-center">Total Revenue</th>
                                <th className="py-3 px-4 text-center">Remaining Stock</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {topProducts.map((prod) => (
                                <tr key={prod.id} className="hover:bg-slate-50/80 transition">
                                    <td className="py-3.5 px-4 font-medium text-slate-800">
                                        {prod.name}
                                    </td>
                                    <td className="py-3.5 px-4 text-xs text-slate-500">
                                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                                            {prod.category}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                                        {prod.sales}
                                    </td>
                                    <td className="py-3.5 px-4 text-center font-bold text-green-600">
                                        {prod.revenue}
                                    </td>
                                    <td className="py-3.5 px-4 text-center">
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                                prod.stock <= 20
                                                    ? 'bg-amber-100 text-amber-800'
                                                    : 'bg-green-100 text-green-800'
                                            }`}
                                        >
                                            {prod.stock} units
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

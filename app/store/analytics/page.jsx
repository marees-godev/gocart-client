'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
    DollarSign,
    ShoppingBag,
    Download,
    RefreshCw,
    PieChart as PieChartIcon,
    BarChart3,
    Layers,
    CreditCard,
    Banknote,
    Star,
    CheckCircle2,
    ArrowUpRight,
    ArrowDownRight,
    SlidersHorizontal,
    Calendar,
    Sparkles,
    Search,
    Eye,
    EyeOff,
    RotateCcw,
    Activity,
    AlertTriangle,
    Trophy
} from 'lucide-react'
import {
    ResponsiveContainer,
    ComposedChart,
    Area,
    Bar,
    Line,
    BarChart,
    PieChart,
    Pie,
    Cell,
    Sector,
    Rectangle,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ReferenceLine
} from 'recharts'
import DynamicLoader, { SectionLoader } from '@/components/DynamicLoader'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { useStore } from '@/components/store/StoreLayout'
import { graphqlRequest, invalidateGraphqlCache } from '@/lib/apiClient'
import { GET_STORE_ANALYTICS_QUERY } from '@/lib/graphql/store'
import toast from 'react-hot-toast'
import { SkeletonHandoff, StageFocusGroup, VelocityTiltCard, TapPillGlide } from '@/components/motion'

const STATUS_COLORS = {
    CREATED: '#3b82f6',
    PENDING_PAYMENT: '#f59e0b',
    PAID: '#10b981',
    CONFIRMED: '#8b5cf6',
    PROCESSING: '#6366f1',
    SHIPPED: '#0ea5e9',
    OUT_FOR_DELIVERY: '#06b6d4',
    DELIVERED: '#16a34a',
    CANCELLED: '#f43f5e',
    PAYMENT_FAILED: '#e11d48',
    RETURN_REQUESTED: '#f97316',
    RETURNED: '#64748b',
    REFUNDED: '#14b8a6',
}

const PALETTE = ['#10b981', '#6366f1', '#f59e0b', '#0ea5e9', '#ec4899', '#8b5cf6', '#14b8a6']

const THEMES = {
    emerald: {
        label: 'Emerald Pulse',
        hero: 'from-slate-950 via-emerald-950 to-teal-900',
        glowA: 'bg-emerald-400/20',
        glowB: 'bg-cyan-400/15',
        primary: '#10b981',
        secondary: '#6366f1',
        btn: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950',
        badge: 'bg-emerald-500/20 border-emerald-400/30 text-emerald-300',
    },
    indigo: {
        label: 'Indigo Nova',
        hero: 'from-slate-950 via-indigo-950 to-violet-900',
        glowA: 'bg-indigo-400/25',
        glowB: 'bg-fuchsia-400/15',
        primary: '#6366f1',
        secondary: '#ec4899',
        btn: 'bg-indigo-400 hover:bg-indigo-300 text-slate-950',
        badge: 'bg-indigo-500/20 border-indigo-400/30 text-indigo-200',
    },
    amber: {
        label: 'Solar Gold',
        hero: 'from-slate-950 via-amber-950 to-orange-950',
        glowA: 'bg-amber-400/20',
        glowB: 'bg-rose-400/15',
        primary: '#f59e0b',
        secondary: '#10b981',
        btn: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
        badge: 'bg-amber-500/20 border-amber-400/30 text-amber-200',
    },
    ocean: {
        label: 'Oceanic Cyan',
        hero: 'from-slate-950 via-sky-950 to-cyan-950',
        glowA: 'bg-cyan-400/20',
        glowB: 'bg-blue-400/15',
        primary: '#0ea5e9',
        secondary: '#8b5cf6',
        btn: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950',
        badge: 'bg-cyan-500/20 border-cyan-400/30 text-cyan-200',
    },
}

const DEFAULT_PREFS = {
    theme: 'emerald',
    widgets: {
        insights: true,
        kpis: true,
        trends: true,
        statusPie: true,
        paymentSplit: true,
        categories: true,
        products: true,
    },
    trendChartStyle: 'area_bar',
    trendMetric: 'combined',
    trendCumulative: false,
    categoryChartStyle: 'bar',
    productChartMetric: 'revenue',
}

function getStorageKey(storeId) {
    return `gocart_analytics_prefs_${storeId || 'default'}`
}

function CustomDarkTooltip({ active, payload, label, formatPrice }) {
    if (!active || !payload || payload.length === 0) return null
    const rowData = payload[0]?.payload
    return (
        <div className="rounded-2xl bg-slate-900/95 backdrop-blur-md text-white px-3.5 py-2.5 shadow-2xl border border-white/10 text-xs space-y-1.5 animate-in fade-in zoom-in-95 duration-150 min-w-[165px]">
            {label && <p className="font-bold text-slate-100 border-b border-white/10 pb-1">{label}</p>}
            {payload.map((entry, idx) => {
                const isMoney = String(entry.name || '').toLowerCase().includes('revenue')
                const dotColor =
                    entry.payload?.fill ||
                    (entry.color && entry.color !== '#808080' ? entry.color : null) ||
                    entry.fill ||
                    '#10b981'
                return (
                    <div key={idx} className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-slate-300">
                            <span className="size-2 rounded-full ring-2 ring-white/20" style={{ backgroundColor: dotColor }} />
                            {entry.name}
                        </span>
                        <span className="font-bold text-white tabular-nums">
                            {isMoney ? formatPrice(entry.value) : entry.value}
                        </span>
                    </div>
                )
            })}
            {rowData?.rawOrders > 0 && rowData?.rawRevenue > 0 && (
                <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/10 text-[11px] text-slate-400">
                    <span>Avg / order</span>
                    <span className="font-semibold text-slate-200 tabular-nums">
                        {formatPrice(rowData.rawRevenue / rowData.rawOrders)}
                    </span>
                </div>
            )}
        </div>
    )
}

function renderActivePieShape(props) {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload } = props
    const sliceColor = payload?.fill || fill
    return (
        <g>
            <Sector
                cx={cx}
                cy={cy}
                innerRadius={innerRadius}
                outerRadius={outerRadius + 6}
                startAngle={startAngle}
                endAngle={endAngle}
                fill={sliceColor}
                style={{ filter: 'drop-shadow(0 6px 14px rgba(15, 23, 42, 0.18))', transition: 'all 180ms ease-out' }}
            />
            <Sector
                cx={cx}
                cy={cy}
                startAngle={startAngle}
                endAngle={endAngle}
                innerRadius={outerRadius + 9}
                outerRadius={outerRadius + 12}
                fill={sliceColor}
                fillOpacity={0.3}
            />
        </g>
    )
}

function renderActiveBar(props) {
    const { payload, fill, ...rest } = props
    const barColor = payload?.fill || fill
    return (
        <Rectangle
            {...rest}
            fill={barColor}
            stroke="#ffffff"
            strokeWidth={2}
            style={{ filter: 'drop-shadow(0 6px 14px rgba(15, 23, 42, 0.18))', transition: 'all 150ms ease-out' }}
        />
    )
}

export default function MerchantAnalytics() {
    const { formatPrice, symbol } = useCurrency()
    const { storeInfo, storeProducts, storeOrders, ensureStoreProducts, ensureStoreOrders } = useStore()

    const [timeframe, setTimeframe] = useState('month')
    const [customStart, setCustomStart] = useState(() => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10))
    const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10))

    const [prefs, setPrefs] = useState(DEFAULT_PREFS)
    const [showCustomizer, setShowCustomizer] = useState(false)

    const [productSearch, setProductSearch] = useState('')
    const [productSort, setProductSort] = useState('revenue')

    const [orders, setOrders] = useState(() => storeOrders || [])
    const [products, setProducts] = useState(() => storeProducts || [])
    const [analyticsData, setAnalyticsData] = useState(null)
    const [analyticsLoading, setAnalyticsLoading] = useState(true)
    const [loading, setLoading] = useState(() => !(storeProducts && storeOrders))
    const [refreshing, setRefreshing] = useState(false)

    useEffect(() => {
        if (typeof window === 'undefined' || !storeInfo?.id) return
        try {
            const raw = localStorage.getItem(getStorageKey(storeInfo.id))
            if (raw) {
                const parsed = JSON.parse(raw)
                setPrefs((prev) => ({
                    ...DEFAULT_PREFS,
                    ...parsed,
                    widgets: { ...DEFAULT_PREFS.widgets, ...(parsed.widgets || {}) },
                }))
            }
        } catch {}
    }, [storeInfo?.id])

    const updatePrefs = (updater) => {
        setPrefs((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
            if (typeof window !== 'undefined' && storeInfo?.id) {
                try {
                    localStorage.setItem(getStorageKey(storeInfo.id), JSON.stringify(next))
                } catch {}
            }
            return next
        })
    }

    const toggleWidget = (key) => {
        updatePrefs((prev) => ({
            ...prev,
            widgets: { ...prev.widgets, [key]: !prev.widgets[key] },
        }))
    }

    const activeTheme = THEMES[prefs.theme] || THEMES.emerald

    const { startMs, endMs } = useMemo(() => {
        if (timeframe === 'custom') {
            const s = customStart ? new Date(`${customStart}T00:00:00Z`).getTime() : Date.now() - 30 * 86400000
            const e = customEnd ? new Date(`${customEnd}T23:59:59Z`).getTime() : Date.now()
            return { startMs: Math.min(s, e), endMs: Math.max(s, e) }
        }
        const days = timeframe === 'week' ? 7 : timeframe === 'month' ? 30 : timeframe === 'quarter' ? 90 : 365
        // Round to 5-minute buckets so startDate/endDate remain stable for request caching
        const bucketMs = 5 * 60 * 1000
        const now = Math.floor(Date.now() / bucketMs) * bucketMs
        return { startMs: now - days * 86400000, endMs: now }
    }, [timeframe, customStart, customEnd])

    const fetchAnalyticsData = useCallback(async (silent = false) => {
        if (!storeInfo?.id) return
        if (!silent && !(storeProducts && storeOrders)) setLoading(true)
        else if (silent) {
            setRefreshing(true)
            invalidateGraphqlCache('storeAnalytics')
        }
        setAnalyticsLoading(true)

        try {
            const startDate = new Date(startMs).toISOString()
            const endDate = new Date(endMs).toISOString()

            const [loadedProducts, loadedOrders, analyticsRes] = await Promise.all([
                ensureStoreProducts({ force: silent, limit: 100 }),
                ensureStoreOrders({ force: silent, limit: 200 }),
                graphqlRequest(
                    GET_STORE_ANALYTICS_QUERY,
                    { storeId: storeInfo.id, startDate, endDate },
                    { fresh: silent, cacheTtlMs: 60 * 1000 }
                ).catch(() => null),
            ])

            setProducts(Array.isArray(loadedProducts) ? loadedProducts : [])
            setOrders(Array.isArray(loadedOrders) ? loadedOrders : [])
            setAnalyticsData(analyticsRes?.storeAnalytics || null)
        } catch (err) {
            console.warn('Analytics fetch error:', err)
        } finally {
            setLoading(false)
            setAnalyticsLoading(false)
            setRefreshing(false)
        }
    }, [storeInfo?.id, startMs, endMs, ensureStoreProducts, ensureStoreOrders, storeProducts, storeOrders])

    useEffect(() => {
        fetchAnalyticsData()
    }, [fetchAnalyticsData])

    const filteredOrders = useMemo(() => {
        return orders.filter((o) => {
            if (!o.createdAt) return true
            const ts = new Date(o.createdAt).getTime()
            return isNaN(ts) || (ts >= startMs && ts <= endMs)
        })
    }, [orders, startMs, endMs])

    const {
        metrics,
        topProducts,
        salesTrendData,
        statusPieData,
        totalPieOrders,
        categoryData,
        paymentComparison,
        insights,
        fulfillmentRateNum,
        totalRevNum,
        validOrdersCountNum,
        revDeltaPct,
        ordDeltaPct,
    } = useMemo(() => {
        let grossRevenue = 0
        let unitsSold = 0
        const productSalesMap = new Map()
        const statusCountMap = new Map()
        const trendMap = new Map()

        let onlineCount = 0
        let onlineRev = 0
        let codCount = 0
        let codRev = 0
        let paidCount = 0
        let pendingPayCount = 0
        let failedPayCount = 0

        filteredOrders.forEach((o) => {
            const st = String(o.orderStatus || o.status || 'CREATED').toUpperCase()
            statusCountMap.set(st, (statusCountMap.get(st) || 0) + 1)

            const paySt = String(o.paymentStatus || '').toUpperCase()
            if (paySt === 'PAID' || paySt === 'SUCCESS' || paySt === 'COMPLETED') paidCount++
            else if (paySt === 'FAILED' || paySt === 'PAYMENT_FAILED') failedPayCount++
            else pendingPayCount++

            const amt = Number(o.totalAmount ?? o.total ?? 0)
            const orderType = String(o.orderType || '').toUpperCase()
            if (st !== 'CANCELLED' && st !== 'PAYMENT_FAILED') {
                if (orderType === 'COD') {
                    codCount++
                    codRev += amt
                } else {
                    onlineCount++
                    onlineRev += amt
                }
                grossRevenue += amt

                if (o.createdAt) {
                    const dayKey = new Date(o.createdAt).toISOString().slice(0, 10)
                    const prevT = trendMap.get(dayKey) || { date: dayKey, orders: 0, revenue: 0 }
                    prevT.orders += 1
                    prevT.revenue += amt
                    trendMap.set(dayKey, prevT)
                }
            }

            if (st === 'CANCELLED') return
            const items = o.items || o.orderItems || []
            items.forEach((it) => {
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

        let lowOrOutCount = 0
        products.forEach((p) => {
            const activeVars = Array.isArray(p.variants) ? p.variants.filter((v) => !v.deletedAt && v.status !== 'DELETED') : []
            const totalStock = activeVars.length > 0
                ? activeVars.reduce((s, v) => s + (Number(v.stock) || 0), 0)
                : (p.stock ?? null)
            if (totalStock !== null && totalStock < 10) lowOrOutCount++

            const existing = productSalesMap.get(String(p.id))
            if (existing) {
                existing.name = p.name || existing.name
                existing.category = p.category?.name || p.category || existing.category
                existing.stock = totalStock
            }
        })

        const validOrdersCount = analyticsData
            ? analyticsData.totalOrders
            : filteredOrders.filter((o) => String(o.orderStatus || o.status || '').toUpperCase() !== 'CANCELLED').length
        const totalRev = analyticsData ? Number(analyticsData.totalRevenue || 0) : grossRevenue
        const aov = analyticsData ? Number(analyticsData.averageOrderValue || 0) : (validOrdersCount > 0 ? grossRevenue / validOrdersCount : 0)
        const completedCount = analyticsData
            ? Number(analyticsData.completedOrders || 0)
            : filteredOrders.filter((o) => String(o.orderStatus || o.status || '').toUpperCase() === 'DELIVERED').length
        const cancelledCount = analyticsData
            ? Number(analyticsData.cancelledOrders || 0)
            : filteredOrders.filter((o) => String(o.orderStatus || o.status || '').toUpperCase() === 'CANCELLED').length
        const pendingCount = analyticsData
            ? Number(analyticsData.pendingOrders || 0)
            : filteredOrders.filter((o) => {
                const s = String(o.orderStatus || o.status || '').toUpperCase()
                return s !== 'DELIVERED' && s !== 'CANCELLED'
            }).length
        const fulfillmentRate = validOrdersCount > 0 ? Number(((completedCount / validOrdersCount) * 100).toFixed(1)) : 0

        const durationMs = Math.max(86400000, endMs - startMs)
        const prevStartMs = startMs - durationMs
        let prevRev = 0
        let prevOrders = 0
        orders.forEach((o) => {
            if (!o.createdAt) return
            const ts = new Date(o.createdAt).getTime()
            if (isNaN(ts) || ts < prevStartMs || ts >= startMs) return
            const st = String(o.orderStatus || o.status || '').toUpperCase()
            if (st === 'CANCELLED' || st === 'PAYMENT_FAILED') return
            prevOrders += 1
            prevRev += Number(o.totalAmount ?? o.total ?? 0)
        })
        const revDelta = prevRev > 0 ? Number((((totalRev - prevRev) / prevRev) * 100).toFixed(1)) : null
        const ordDelta = prevOrders > 0 ? Number((((validOrdersCount - prevOrders) / prevOrders) * 100).toFixed(1)) : null

        const totalUnits = unitsSold || (analyticsData?.topProducts || []).reduce((s, p) => s + (p.totalQuantity || 0), 0)

        const computedMetrics = [
            {
                title: 'Total Gross Revenue',
                value: formatPrice(totalRev),
                change: revDelta !== null ? `${revDelta >= 0 ? '+' : ''}${revDelta}% vs prior` : `${validOrdersCount} orders`,
                isPositive: revDelta !== null ? revDelta >= 0 : true,
                subtitle: `${pendingCount} pending • ${cancelledCount} cancelled`,
                icon: DollarSign,
                topBar: 'from-emerald-500 to-teal-400',
                cardBg: 'from-white to-emerald-50/40',
                iconStyle: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25 shadow-md',
            },
            {
                title: 'Average Order Value',
                value: formatPrice(aov),
                change: ordDelta !== null ? `${ordDelta >= 0 ? '+' : ''}${ordDelta}% orders` : `${completedCount} delivered`,
                isPositive: ordDelta !== null ? ordDelta >= 0 : true,
                subtitle: `${totalUnits} total units sold`,
                icon: ShoppingBag,
                topBar: 'from-indigo-500 to-violet-400',
                cardBg: 'from-white to-indigo-50/40',
                iconStyle: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-indigo-500/25 shadow-md',
            },
            {
                title: 'Fulfillment Rate',
                value: `${fulfillmentRate.toFixed(1)}%`,
                change: `${completedCount} / ${validOrdersCount} completed`,
                isPositive: fulfillmentRate >= 50 || validOrdersCount === 0,
                subtitle: `${analyticsData?.activeCoupons ?? 0} active store coupons`,
                icon: CheckCircle2,
                topBar: 'from-sky-500 to-cyan-400',
                cardBg: 'from-white to-sky-50/40',
                iconStyle: 'bg-gradient-to-br from-sky-500 to-cyan-600 text-white shadow-sky-500/25 shadow-md',
            },
            {
                title: 'Store Rating & Catalog',
                value: `${(analyticsData?.avgStoreRating ?? storeInfo?.avgStoreRating ?? 0).toFixed(1)} ★`,
                change: `${analyticsData?.totalProducts ?? products.length} products`,
                isPositive: true,
                subtitle: lowOrOutCount > 0 ? `${lowOrOutCount} low/out of stock` : 'Healthy stock levels',
                icon: Star,
                topBar: 'from-amber-500 to-orange-400',
                cardBg: 'from-white to-amber-50/40',
                iconStyle: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-amber-500/25 shadow-md',
            },
        ]

        const sortedTop = (analyticsData?.topProducts?.length > 0)
            ? analyticsData.topProducts.map((item) => {
                const matched = products.find((p) => String(p.id) === String(item.productId))
                const activeVars = matched && Array.isArray(matched.variants) ? matched.variants.filter((v) => !v.deletedAt && v.status !== 'DELETED') : []
                const totalStock = activeVars.length > 0
                    ? activeVars.reduce((s, v) => s + (Number(v.stock) || 0), 0)
                    : (matched?.stock ?? null)
                return {
                    id: item.productId,
                    name: item.productName || matched?.name || 'Product',
                    category: matched?.category?.name || matched?.category || 'Catalog',
                    sales: Number(item.totalQuantity) || 0,
                    revenueRaw: Number(item.totalRevenue || 0),
                    revenue: formatPrice(item.totalRevenue || 0),
                    stock: totalStock,
                }
            })
            : Array.from(productSalesMap.values())
                .sort((a, b) => b.revenueRaw - a.revenueRaw)
                .map((item) => ({
                    ...item,
                    revenue: formatPrice(item.revenueRaw),
                    stock: item.stock ?? null,
                }))

        const rawTrends = (analyticsData?.salesTrends?.length > 0)
            ? analyticsData.salesTrends
            : Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date))

        let runningRev = 0
        let runningOrd = 0
        const formattedTrends = rawTrends.map((pt) => {
            const ord = Number(pt.orders) || 0
            const rev = Number(Number(pt.revenue || 0).toFixed(2))
            runningOrd += ord
            runningRev = Number((runningRev + rev).toFixed(2))
            return {
                date: pt.date,
                label: new Date(pt.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                orders: prefs.trendCumulative ? runningOrd : ord,
                revenue: prefs.trendCumulative ? runningRev : rev,
                rawOrders: ord,
                rawRevenue: rev,
            }
        })

        const rawStatuses = (analyticsData?.ordersByStatus?.length > 0)
            ? analyticsData.ordersByStatus.map((s) => ({
                name: String(s.status || 'UNKNOWN').replace(/_/g, ' '),
                rawStatus: String(s.status || 'UNKNOWN').toUpperCase(),
                value: Number(s.count) || 0,
            }))
            : Array.from(statusCountMap.entries()).map(([k, v]) => ({
                name: k.replace(/_/g, ' '),
                rawStatus: k,
                value: v,
            }))
        const filteredStatuses = rawStatuses
            .filter((s) => s.value > 0)
            .map((s, idx) => ({
                ...s,
                fill: STATUS_COLORS[s.rawStatus] || PALETTE[idx % PALETTE.length],
            }))
        const totalPie = filteredStatuses.reduce((sum, s) => sum + s.value, 0)

        const categoriesList = (analyticsData?.topCategories?.length > 0)
            ? analyticsData.topCategories.map((c, idx) => ({
                id: c.categoryId,
                name: c.categoryName || 'General',
                units: Number(c.totalQuantity) || 0,
                revenue: Number(Number(c.totalRevenue || 0).toFixed(2)),
                fill: PALETTE[idx % PALETTE.length],
            }))
            : []

        const computedInsights = []
        if (formattedTrends.length > 0) {
            const peak = [...formattedTrends].sort((a, b) => b.rawRevenue - a.rawRevenue)[0]
            if (peak && peak.rawRevenue > 0) {
                computedInsights.push({
                    type: 'positive',
                    title: 'Peak Sales Day',
                    text: `${peak.label} generated ${formatPrice(peak.rawRevenue)} across ${peak.rawOrders} order${peak.rawOrders === 1 ? '' : 's'}.`,
                })
            }
        }
        if (categoriesList.length > 0) {
            const topCat = categoriesList[0]
            computedInsights.push({
                type: 'info',
                title: 'Leading Category',
                text: `${topCat.name} leads with ${formatPrice(topCat.revenue)} (${topCat.units} units).`,
            })
        }
        if (onlineCount + codCount > 0) {
            const onlineShare = Math.round((onlineCount / (onlineCount + codCount)) * 100)
            computedInsights.push({
                type: 'accent',
                title: 'Checkout Preference',
                text: `${onlineShare}% Online (${formatPrice(onlineRev)}) vs ${100 - onlineShare}% Cash on Delivery.`,
            })
        }
        if (lowOrOutCount > 0) {
            computedInsights.push({
                type: 'warning',
                title: 'Inventory Alert',
                text: `${lowOrOutCount} catalog product${lowOrOutCount === 1 ? ' is' : 's are'} running low or out of stock.`,
            })
        }

        return {
            metrics: computedMetrics,
            topProducts: sortedTop,
            salesTrendData: formattedTrends,
            statusPieData: filteredStatuses,
            totalPieOrders: totalPie,
            categoryData: categoriesList,
            paymentComparison: {
                onlineCount,
                onlineRev,
                codCount,
                codRev,
                paidCount,
                pendingPayCount,
                failedPayCount,
                chartData: [
                    { method: 'Online (Razorpay)', orders: onlineCount, revenue: Number(onlineRev.toFixed(2)), fill: '#10b981' },
                    { method: 'Cash on Delivery', orders: codCount, revenue: Number(codRev.toFixed(2)), fill: '#f59e0b' },
                ],
            },
            insights: computedInsights,
            fulfillmentRateNum: fulfillmentRate,
            totalRevNum: totalRev,
            validOrdersCountNum: validOrdersCount,
            revDeltaPct: revDelta,
            ordDeltaPct: ordDelta,
        }
    }, [filteredOrders, orders, products, analyticsData, storeInfo?.avgStoreRating, formatPrice, prefs.trendCumulative, startMs, endMs])

    const visibleProducts = useMemo(() => {
        const q = productSearch.trim().toLowerCase()
        const filtered = q
            ? topProducts.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
            : [...topProducts]

        filtered.sort((a, b) => {
            if (productSort === 'units') return b.sales - a.sales
            if (productSort === 'stock') return (a.stock ?? 999999) - (b.stock ?? 999999)
            return b.revenueRaw - a.revenueRaw
        })
        return filtered
    }, [topProducts, productSearch, productSort])

    const maxProductRevenue = useMemo(
        () => Math.max(1, ...visibleProducts.map((p) => p.revenueRaw || 0)),
        [visibleProducts]
    )

    const handleExportCSV = (mode = 'products') => {
        let rows = []
        if (mode === 'trends') {
            rows = [
                ['Date', 'Orders', 'Revenue'],
                ...salesTrendData.map((t) => [t.date, t.rawOrders, t.rawRevenue]),
            ]
        } else {
            rows = [
                ['Product Name', 'Category', 'Units Sold', 'Total Revenue', 'Remaining Stock'],
                ...visibleProducts.map((p) => [
                    `"${String(p.name).replace(/"/g, '""')}"`,
                    `"${String(p.category).replace(/"/g, '""')}"`,
                    p.sales,
                    p.revenueRaw,
                    p.stock ?? 'N/A',
                ]),
            ]
        }
        const csv = rows.map((r) => r.join(',')).join('\n')
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `gocart-${mode}-${new Date().toISOString().slice(0, 10)}.csv`
        a.click()
        URL.revokeObjectURL(url)
        toast.success(`Exported ${mode} CSV!`)
    }

    if (loading) {
        return <DynamicLoader preset="analytics" variant="analytics" />
    }

    const totalSplitOrders = Math.max(1, paymentComparison.onlineCount + paymentComparison.codCount)
    const onlinePct = Math.round((paymentComparison.onlineCount / totalSplitOrders) * 100)
    const codPct = 100 - onlinePct
    const ringCircumference = 2 * Math.PI * 26
    const ringOffset = ringCircumference - (Math.min(100, fulfillmentRateNum) / 100) * ringCircumference

    return (
        <div className="w-full text-slate-600 mb-28 space-y-6">
            {/* Executive Merchant Command Hero */}
            <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${activeTheme.hero} text-white p-6 sm:p-8 shadow-xl border border-white/10`}>
                <div
                    className="absolute inset-0 opacity-25 pointer-events-none"
                    style={{
                        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.18) 1px, transparent 0)',
                        backgroundSize: '22px 22px',
                    }}
                />
                <div className={`absolute -right-16 -top-16 size-72 rounded-full ${activeTheme.glowA} blur-3xl pointer-events-none`} />
                <div className={`absolute -left-12 -bottom-20 size-64 rounded-full ${activeTheme.glowB} blur-3xl pointer-events-none`} />

                <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        {/* Live Fulfillment Ring */}
                        <div className="hidden sm:flex relative size-18 shrink-0 items-center justify-center">
                            <svg className="size-18 -rotate-90" viewBox="0 0 64 64">
                                <circle cx="32" cy="32" r="26" stroke="rgba(255,255,255,0.12)" strokeWidth="6" fill="none" />
                                <circle
                                    cx="32"
                                    cy="32"
                                    r="26"
                                    stroke={activeTheme.primary}
                                    strokeWidth="6"
                                    strokeLinecap="round"
                                    fill="none"
                                    strokeDasharray={ringCircumference}
                                    strokeDashoffset={ringOffset}
                                    className="transition-all duration-700"
                                />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-xs font-extrabold text-white">{Math.round(fulfillmentRateNum)}%</span>
                                <span className="text-[9px] text-slate-300 uppercase">Fulfilled</span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[11px] font-bold tracking-wide uppercase ${activeTheme.badge}`}>
                                <Activity size={12} /> {storeInfo?.name || 'Merchant'} Analytics Studio
                            </div>
                            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                                {formatPrice(totalRevNum)}{' '}
                                <span className="text-sm font-medium text-slate-300">
                                    • {validOrdersCountNum} order{validOrdersCountNum === 1 ? '' : 's'}
                                </span>
                            </h1>
                            <div className="flex flex-wrap items-center gap-2.5 text-xs">
                                {revDeltaPct !== null && (
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                                        revDeltaPct >= 0 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/20' : 'bg-rose-500/20 text-rose-300 border border-rose-400/20'
                                    }`}>
                                        {revDeltaPct >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                                        {revDeltaPct >= 0 ? '+' : ''}{revDeltaPct}% Revenue
                                    </span>
                                )}
                                {ordDeltaPct !== null && (
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                                        ordDeltaPct >= 0 ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/20' : 'bg-rose-500/20 text-rose-300 border border-rose-400/20'
                                    }`}>
                                        {ordDeltaPct >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                                        {ordDeltaPct >= 0 ? '+' : ''}{ordDeltaPct}% Orders
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Controls */}
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                        <TapPillGlide
                            activeId={timeframe}
                            onChange={(tf) => setTimeframe(tf)}
                            className="bg-white/10 backdrop-blur-md p-1 rounded-xl text-xs font-medium border border-white/10 gap-0.5"
                            pillClassName="bg-white shadow-xs rounded-lg"
                            activeTextClass="text-slate-900 font-bold"
                            inactiveTextClass="text-slate-300 hover:text-white font-medium"
                            itemClassName="px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                            items={[
                                { id: 'week', label: '7D' },
                                { id: 'month', label: '30D' },
                                { id: 'quarter', label: '90D' },
                                { id: 'year', label: '12M' },
                                { id: 'custom', label: 'Custom' },
                            ]}
                        />

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setShowCustomizer((v) => !v)}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                                    showCustomizer
                                        ? 'bg-white text-slate-900 border-white'
                                        : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
                                }`}
                            >
                                <SlidersHorizontal size={13} /> Customize
                            </button>
                            {analyticsLoading && !refreshing && (
                                <SectionLoader label="Syncing live analytics..." variant="inline" className="!bg-white/10 !border-white/20 !text-white [&_span]:!text-white" />
                            )}
                            <button
                                type="button"
                                onClick={() => fetchAnalyticsData(true)}
                                disabled={refreshing}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white/10 text-white border border-white/15 hover:bg-white/20 transition cursor-pointer disabled:opacity-50"
                                title="Refresh analytics"
                            >
                                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
                            </button>
                            <button
                                type="button"
                                onClick={() => handleExportCSV('products')}
                                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer shadow-md ${activeTheme.btn}`}
                            >
                                <Download size={13} /> Export
                            </button>
                        </div>
                    </div>
                </div>

                {timeframe === 'custom' && (
                    <div className="relative z-10 mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-3 text-xs">
                        <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
                            <Calendar size={14} /> Custom Range:
                        </span>
                        <input
                            type="date"
                            value={customStart}
                            onChange={(e) => setCustomStart(e.target.value)}
                            className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white outline-none focus:border-white"
                        />
                        <span className="text-slate-400">to</span>
                        <input
                            type="date"
                            value={customEnd}
                            onChange={(e) => setCustomEnd(e.target.value)}
                            className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white outline-none focus:border-white"
                        />
                    </div>
                )}
            </div>

            {/* Dashboard Customizer Panel */}
            {showCustomizer && (
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-md space-y-5 animate-in fade-in">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <SlidersHorizontal size={15} className="text-emerald-600" /> Customize Analytics Studio
                            </h3>
                            <p className="text-xs text-slate-400">Pick your color theme and toggle widgets — saved automatically for this store.</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => updatePrefs(DEFAULT_PREFS)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                            <RotateCcw size={12} /> Reset Default
                        </button>
                    </div>

                    <div className="space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Accent Theme</p>
                        <div className="flex flex-wrap gap-2">
                            {Object.entries(THEMES).map(([key, th]) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => updatePrefs({ theme: key })}
                                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                                        prefs.theme === key
                                            ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                    }`}
                                >
                                    <span className="size-3 rounded-full" style={{ backgroundColor: th.primary }} />
                                    {th.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Visible Widgets</p>
                        <div className="flex flex-wrap gap-2">
                            {[
                                { key: 'insights', label: 'Smart Insights' },
                                { key: 'kpis', label: 'KPI Cards' },
                                { key: 'trends', label: 'Sales & Order Velocity' },
                                { key: 'statusPie', label: 'Order Status Breakdown' },
                                { key: 'paymentSplit', label: 'Payment & COD Split' },
                                { key: 'categories', label: 'Category Performance' },
                                { key: 'products', label: 'Product Leaderboard' },
                            ].map((w) => {
                                const active = prefs.widgets[w.key]
                                return (
                                    <button
                                        key={w.key}
                                        type="button"
                                        onClick={() => toggleWidget(w.key)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                                            active
                                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                                : 'bg-slate-50 text-slate-400 border-slate-200'
                                        }`}
                                    >
                                        {active ? <Eye size={13} /> : <EyeOff size={13} />}
                                        {w.label}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Smart Insights Strip (with Partial Skeleton Loading) */}
            {prefs.widgets.insights && (analyticsLoading || refreshing || insights.length > 0) && (
                <SkeletonHandoff
                    loading={analyticsLoading || refreshing}
                    skeleton={
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                            {[0, 1, 2, 3].map((i) => (
                                <div key={i} className="p-4 rounded-2xl border border-slate-200/80 bg-white flex items-start gap-3 overflow-hidden relative">
                                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-slate-100/80 to-transparent pointer-events-none" />
                                    <div className="size-8 rounded-xl bg-slate-200/80 animate-pulse shrink-0" />
                                    <div className="flex-1 space-y-2 py-0.5">
                                        <div className="h-3 w-24 rounded bg-slate-200/90 animate-pulse" />
                                        <div className="h-2.5 w-full rounded bg-slate-100 animate-pulse" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    }
                >
                    <StageFocusGroup className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                        {insights.map((ins, i) => (
                            <div
                                key={i}
                                className={`motion-stage-item p-4 rounded-2xl border flex items-start gap-3 text-xs shadow-2xs transition hover:-translate-y-0.5 ${
                                    ins.type === 'warning'
                                        ? 'bg-gradient-to-br from-amber-50 to-orange-50/70 border-amber-200 text-amber-950'
                                        : ins.type === 'positive'
                                        ? 'bg-gradient-to-br from-emerald-50 to-teal-50/70 border-emerald-200 text-emerald-950'
                                        : ins.type === 'accent'
                                        ? 'bg-gradient-to-br from-sky-50 to-indigo-50/70 border-sky-200 text-sky-950'
                                        : 'bg-gradient-to-br from-indigo-50 to-violet-50/70 border-indigo-200 text-indigo-950'
                                }`}
                            >
                                <div className={`p-2 rounded-xl shrink-0 ${
                                    ins.type === 'warning'
                                        ? 'bg-amber-500 text-white'
                                        : ins.type === 'positive'
                                        ? 'bg-emerald-500 text-white'
                                        : ins.type === 'accent'
                                        ? 'bg-sky-500 text-white'
                                        : 'bg-indigo-500 text-white'
                                }`}>
                                    {ins.type === 'warning' ? <AlertTriangle size={14} /> : <Sparkles size={14} />}
                                </div>
                                <div className="space-y-0.5">
                                    <p className="font-extrabold">{ins.title}</p>
                                    <p className="opacity-85 leading-relaxed">{ins.text}</p>
                                </div>
                            </div>
                        ))}
                    </StageFocusGroup>
                </SkeletonHandoff>
            )}

            {/* KPI Cards Grid (with Partial Skeleton Loading + Velocity Tilt) */}
            {prefs.widgets.kpis && (
                <SkeletonHandoff
                    loading={analyticsLoading || refreshing}
                    skeleton={
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                            {[0, 1, 2, 3].map((i) => (
                                <div key={i} className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
                                    <div className="absolute top-0 left-0 right-0 h-1 bg-slate-200" />
                                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-slate-100/80 to-transparent pointer-events-none" />
                                    <div className="flex items-center justify-between pt-1">
                                        <div className="size-10 rounded-xl bg-slate-200/80 animate-pulse" />
                                        <div className="h-5 w-20 rounded-full bg-slate-100 animate-pulse" />
                                    </div>
                                    <div className="space-y-2">
                                        <div className="h-3 w-28 rounded bg-slate-100 animate-pulse" />
                                        <div className="h-7 w-32 rounded-lg bg-slate-200/90 animate-pulse" />
                                    </div>
                                    <div className="h-2.5 w-36 rounded bg-slate-100 animate-pulse" />
                                </div>
                            ))}
                        </div>
                    }
                >
                    <StageFocusGroup className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        {metrics.map((item, idx) => {
                            const Icon = item.icon
                            return (
                                <VelocityTiltCard key={idx} maxTilt={5} className="motion-stage-item">
                                    <div
                                        className={`relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br ${item.cardBg} p-5 shadow-xs hover:shadow-md transition-all h-full`}
                                    >
                                        <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${item.topBar}`} />
                                        <div className="flex items-center justify-between gap-2 pt-1">
                                            <div className={`p-2.5 rounded-xl ${item.iconStyle}`}>
                                                <Icon size={17} />
                                            </div>
                                            <span className={`inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                                item.isPositive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                            }`}>
                                                {item.isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                                                {item.change}
                                            </span>
                                        </div>
                                        <div className="mt-4">
                                            <p className="text-xs text-slate-500 font-semibold">{item.title}</p>
                                            <h3 className="text-2xl font-extrabold text-slate-900 mt-0.5 tracking-tight">{item.value}</h3>
                                        </div>
                                        <p className="text-[11px] text-slate-500 mt-2">{item.subtitle}</p>
                                    </div>
                                </VelocityTiltCard>
                            )
                        })}
                    </StageFocusGroup>
                </SkeletonHandoff>
            )}

            {/* Row 1: Sales & Order Velocity + Order Status Breakdown */}
            {(prefs.widgets.trends || prefs.widgets.statusPie) && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    {prefs.widgets.trends && (
                        <div className={`${prefs.widgets.statusPie ? 'xl:col-span-8' : 'xl:col-span-12'} bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4`}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                        <BarChart3 size={18} style={{ color: activeTheme.primary }} /> Sales &amp; Order Velocity
                                    </h3>
                                    <p className="text-xs text-slate-400">
                                        {prefs.trendCumulative ? 'Cumulative revenue & order trajectory' : 'Daily revenue & order volume'}
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => updatePrefs({ trendCumulative: !prefs.trendCumulative })}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                                            prefs.trendCumulative
                                                ? 'bg-slate-900 text-white border-slate-900'
                                                : 'bg-slate-50 text-slate-600 border-slate-200'
                                        }`}
                                    >
                                        {prefs.trendCumulative ? 'Cumulative' : 'Daily'}
                                    </button>

                                    <div className="flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-semibold">
                                        {[
                                            { id: 'area_bar', label: 'Area+Bar' },
                                            { id: 'line', label: 'Line' },
                                            { id: 'bar', label: 'Bars' },
                                        ].map((st) => (
                                            <button
                                                key={st.id}
                                                type="button"
                                                onClick={() => updatePrefs({ trendChartStyle: st.id })}
                                                className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                                                    prefs.trendChartStyle === st.id ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500'
                                                }`}
                                            >
                                                {st.label}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-semibold">
                                        {[
                                            { id: 'combined', label: 'Both' },
                                            { id: 'revenue', label: 'Revenue' },
                                            { id: 'orders', label: 'Orders' },
                                        ].map((m) => (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => updatePrefs({ trendMetric: m.id })}
                                                className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                                                    prefs.trendMetric === m.id ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500'
                                                }`}
                                            >
                                                {m.label}
                                            </button>
                                        ))}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => handleExportCSV('trends')}
                                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
                                        title="Export trend CSV"
                                    >
                                        <Download size={13} />
                                    </button>
                                </div>
                            </div>

                            {analyticsLoading && salesTrendData.length === 0 ? (
                                <div className="h-[300px] flex items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/50 px-6">
                                    <SectionLoader label="Loading sales trend..." variant="cards" count={3} className="w-full" />
                                </div>
                            ) : salesTrendData.length === 0 ? (
                                <div className="h-[300px] flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                                    No sales trend data recorded in this timeframe yet.
                                </div>
                            ) : (() => {
                                const totalTrendRev = salesTrendData.reduce((sum, d) => sum + (d.rawRevenue || 0), 0)
                                const totalTrendOrders = salesTrendData.reduce((sum, d) => sum + (d.rawOrders || 0), 0)
                                const avgDailyRev = salesTrendData.length > 0 ? totalTrendRev / salesTrendData.length : 0
                                const peakDay = [...salesTrendData].sort((a, b) => (b.rawRevenue || 0) - (a.rawRevenue || 0))[0]
                                const formatCompactAxis = (v) => {
                                    if (v >= 1000000) return `${symbol}${(v / 1000000).toFixed(1).replace(/\.0$/, '')}M`
                                    if (v >= 1000) return `${symbol}${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`
                                    return `${symbol}${v}`
                                }
                                const dynamicBarSize = salesTrendData.length > 24 ? 10 : salesTrendData.length > 14 ? 14 : 20

                                return (
                                    <div className="space-y-4">
                                        {/* Quick Velocity Summary Strip */}
                                        <div className="grid grid-cols-3 gap-2.5">
                                            <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2.5">
                                                <p className="text-[11px] font-semibold text-slate-500">Period Revenue</p>
                                                <p className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">{formatPrice(totalTrendRev)}</p>
                                            </div>
                                            <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2.5">
                                                <p className="text-[11px] font-semibold text-slate-500">Avg / Day</p>
                                                <p className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">{formatPrice(avgDailyRev)}</p>
                                            </div>
                                            <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2.5">
                                                <p className="text-[11px] font-semibold text-slate-500">Peak Day</p>
                                                <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                                                    {peakDay?.rawRevenue > 0 ? `${peakDay.label} • ${formatPrice(peakDay.rawRevenue)}` : `${totalTrendOrders} orders`}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="h-[290px] w-full">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <ComposedChart data={salesTrendData} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                                                    <defs>
                                                        <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="0%" stopColor={activeTheme.primary} stopOpacity={0.35} />
                                                            <stop offset="55%" stopColor={activeTheme.primary} stopOpacity={0.12} />
                                                            <stop offset="100%" stopColor={activeTheme.primary} stopOpacity={0.0} />
                                                        </linearGradient>
                                                        <linearGradient id="ordBarGradient" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="0%" stopColor={activeTheme.secondary} stopOpacity={0.92} />
                                                            <stop offset="100%" stopColor={activeTheme.secondary} stopOpacity={0.45} />
                                                        </linearGradient>
                                                    </defs>
                                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.7} />
                                                    <XAxis
                                                        dataKey="label"
                                                        tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }}
                                                        axisLine={false}
                                                        tickLine={false}
                                                        dy={6}
                                                        minTickGap={16}
                                                    />
                                                    <YAxis
                                                        yAxisId="left"
                                                        width={58}
                                                        tick={{ fontSize: 11, fill: '#64748b' }}
                                                        axisLine={false}
                                                        tickLine={false}
                                                        tickFormatter={formatCompactAxis}
                                                    />
                                                    <YAxis
                                                        yAxisId="right"
                                                        orientation="right"
                                                        width={36}
                                                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                                                        axisLine={false}
                                                        tickLine={false}
                                                        allowDecimals={false}
                                                    />
                                                    <Tooltip
                                                        content={<CustomDarkTooltip formatPrice={formatPrice} />}
                                                        cursor={{
                                                            stroke: activeTheme.primary,
                                                            strokeWidth: 1.5,
                                                            strokeDasharray: '4 4',
                                                            strokeOpacity: 0.6,
                                                        }}
                                                        wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                                                    />
                                                    <Legend
                                                        verticalAlign="top"
                                                        align="right"
                                                        iconType="circle"
                                                        iconSize={8}
                                                        wrapperStyle={{ fontSize: '11px', fontWeight: 600, paddingBottom: '10px' }}
                                                    />

                                                    {!prefs.trendCumulative && avgDailyRev > 0 && (prefs.trendMetric === 'combined' || prefs.trendMetric === 'revenue') && (
                                                        <ReferenceLine
                                                            yAxisId="left"
                                                            y={avgDailyRev}
                                                            stroke={activeTheme.primary}
                                                            strokeDasharray="4 4"
                                                            strokeOpacity={0.45}
                                                        />
                                                    )}

                                                    {(prefs.trendMetric === 'combined' || prefs.trendMetric === 'revenue') && (
                                                        prefs.trendChartStyle === 'bar' ? (
                                                            <Bar
                                                                yAxisId="left"
                                                                dataKey="revenue"
                                                                name="Revenue"
                                                                fill={activeTheme.primary}
                                                                radius={[6, 6, 0, 0]}
                                                                barSize={dynamicBarSize}
                                                                activeBar={(props) => renderActiveBar({ ...props, fill: activeTheme.primary })}
                                                            />
                                                        ) : prefs.trendChartStyle === 'line' ? (
                                                            <Line
                                                                yAxisId="left"
                                                                type="monotone"
                                                                dataKey="revenue"
                                                                name="Revenue"
                                                                stroke={activeTheme.primary}
                                                                strokeWidth={3}
                                                                dot={salesTrendData.length <= 14 ? { r: 3.5, fill: '#ffffff', stroke: activeTheme.primary, strokeWidth: 2 } : false}
                                                                activeDot={{ r: 6, strokeWidth: 3, stroke: '#ffffff', fill: activeTheme.primary }}
                                                            />
                                                        ) : (
                                                            <Area
                                                                yAxisId="left"
                                                                type="monotone"
                                                                dataKey="revenue"
                                                                name="Revenue"
                                                                stroke={activeTheme.primary}
                                                                strokeWidth={3}
                                                                fill="url(#revGradient)"
                                                                dot={salesTrendData.length <= 14 ? { r: 3, fill: '#ffffff', stroke: activeTheme.primary, strokeWidth: 2 } : false}
                                                                activeDot={{ r: 6, strokeWidth: 3, stroke: '#ffffff', fill: activeTheme.primary }}
                                                            />
                                                        )
                                                    )}

                                                    {(prefs.trendMetric === 'combined' || prefs.trendMetric === 'orders') && (
                                                        prefs.trendChartStyle === 'line' ? (
                                                            <Line
                                                                yAxisId="right"
                                                                type="monotone"
                                                                dataKey="orders"
                                                                name="Orders"
                                                                stroke={activeTheme.secondary}
                                                                strokeWidth={2.5}
                                                                dot={salesTrendData.length <= 14 ? { r: 3, fill: '#ffffff', stroke: activeTheme.secondary, strokeWidth: 2 } : false}
                                                                activeDot={{ r: 5.5, strokeWidth: 2.5, stroke: '#ffffff', fill: activeTheme.secondary }}
                                                            />
                                                        ) : (
                                                            <Bar
                                                                yAxisId="right"
                                                                dataKey="orders"
                                                                name="Orders"
                                                                fill="url(#ordBarGradient)"
                                                                radius={[6, 6, 0, 0]}
                                                                barSize={Math.max(8, dynamicBarSize - 4)}
                                                                activeBar={(props) => renderActiveBar({ ...props, fill: activeTheme.secondary })}
                                                            />
                                                        )
                                                    )}
                                                </ComposedChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </div>
                                )
                            })()}
                        </div>
                    )}

                    {prefs.widgets.statusPie && (
                        <div className={`${prefs.widgets.trends ? 'xl:col-span-4' : 'xl:col-span-12'} bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4`}>
                            <div>
                                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                    <PieChartIcon size={18} className="text-indigo-600" /> Order Status Breakdown
                                </h3>
                                <p className="text-xs text-slate-400">Live distribution across fulfillment stages.</p>
                            </div>

                            {analyticsLoading && statusPieData.length === 0 ? (
                                <div className="h-[300px] flex items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/50 px-5">
                                    <SectionLoader label="Loading order status breakdown..." variant="rows" count={4} className="w-full" />
                                </div>
                            ) : statusPieData.length === 0 ? (
                                <div className="h-[300px] flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                                    No orders to visualize yet.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div className="relative h-[215px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie
                                                    data={statusPieData}
                                                    dataKey="value"
                                                    nameKey="name"
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={58}
                                                    outerRadius={88}
                                                    paddingAngle={3}
                                                    activeShape={renderActivePieShape}
                                                >
                                                    {statusPieData.map((entry, idx) => (
                                                        <Cell
                                                            key={entry.rawStatus}
                                                            fill={STATUS_COLORS[entry.rawStatus] || PALETTE[idx % PALETTE.length]}
                                                            className="cursor-pointer outline-none"
                                                        />
                                                    ))}
                                                </Pie>
                                                <Tooltip
                                                    content={<CustomDarkTooltip formatPrice={formatPrice} />}
                                                    wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                                                />
                                            </PieChart>
                                        </ResponsiveContainer>
                                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                            <span className="text-2xl font-extrabold text-slate-900">{totalPieOrders}</span>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Orders</span>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                                        {statusPieData.map((entry, idx) => (
                                            <div key={entry.rawStatus} className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-100">
                                                <span className="flex items-center gap-1.5 min-w-0 font-semibold text-slate-700">
                                                    <span
                                                        className="size-2.5 rounded-full shrink-0"
                                                        style={{ backgroundColor: STATUS_COLORS[entry.rawStatus] || PALETTE[idx % PALETTE.length] }}
                                                    />
                                                    <span className="leading-snug">{entry.name}</span>
                                                </span>
                                                <span className="font-extrabold text-slate-900 ml-1">{entry.value}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Row 2: Payment & COD Split + Category Performance */}
            {(prefs.widgets.paymentSplit || prefs.widgets.categories) && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {prefs.widgets.paymentSplit && (
                        <div className={`${prefs.widgets.categories ? 'lg:col-span-5' : 'lg:col-span-12'} bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-5`}>
                            <div>
                                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                    <CreditCard size={18} className="text-sky-600" /> Payment &amp; Checkout Split
                                </h3>
                                <p className="text-xs text-slate-400">Online vs Cash on Delivery &amp; settlement status.</p>
                            </div>

                            <div className="space-y-2.5">
                                <div className="flex justify-between text-xs font-bold">
                                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                                        <span className="size-2 rounded-full bg-emerald-500 inline-block" />
                                        Online ({onlinePct}%) • {formatPrice(paymentComparison.onlineRev)}
                                    </span>
                                    <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                                        <span className="size-2 rounded-full bg-amber-500 inline-block" />
                                        COD ({codPct}%) • {formatPrice(paymentComparison.codRev)}
                                    </span>
                                </div>
                                <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-[var(--gc-surface)] overflow-hidden flex gap-0.5">
                                    <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${onlinePct}%` }} />
                                    <div className="h-full bg-amber-500 transition-all duration-500 flex-1" />
                                </div>
                            </div>

                            <div className="h-[175px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={paymentComparison.chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                        <XAxis dataKey="method" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${symbol}${v}`} />
                                        <Tooltip
                                            content={<CustomDarkTooltip formatPrice={formatPrice} />}
                                            cursor={{ fill: activeTheme.primary, fillOpacity: 0.08, radius: 12 }}
                                            wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                                        />
                                        <Bar
                                            dataKey="revenue"
                                            name="Revenue"
                                            radius={[10, 10, 0, 0]}
                                            barSize={42}
                                            activeBar={renderActiveBar}
                                        >
                                            <Cell fill="#10b981" />
                                            <Cell fill="#f59e0b" />
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5 pt-1 text-center text-xs">
                                <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/80">
                                    <p className="text-[11px] text-emerald-700 font-bold">Paid</p>
                                    <p className="text-lg font-extrabold text-emerald-950">{paymentComparison.paidCount}</p>
                                </div>
                                <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200/80">
                                    <p className="text-[11px] text-amber-700 font-bold">Pending</p>
                                    <p className="text-lg font-extrabold text-amber-950">{paymentComparison.pendingPayCount}</p>
                                </div>
                                <div className="p-3 rounded-2xl bg-gradient-to-br from-rose-50 to-red-50 border border-rose-200/80">
                                    <p className="text-[11px] text-rose-700 font-bold">Failed</p>
                                    <p className="text-lg font-extrabold text-rose-950">{paymentComparison.failedPayCount}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {prefs.widgets.categories && (
                        <div className={`${prefs.widgets.paymentSplit ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                        <Layers size={18} className="text-amber-500" /> Category Performance
                                    </h3>
                                    <p className="text-xs text-slate-400">Revenue &amp; unit volume across product categories.</p>
                                </div>
                                <div className="flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-semibold">
                                    {[
                                        { id: 'bar', label: 'Bar' },
                                        { id: 'pie', label: 'Pie' },
                                        { id: 'list', label: 'Cards' },
                                    ].map((st) => (
                                        <button
                                            key={st.id}
                                            type="button"
                                            onClick={() => updatePrefs({ categoryChartStyle: st.id })}
                                            className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                                                prefs.categoryChartStyle === st.id ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500'
                                            }`}
                                        >
                                            {st.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {analyticsLoading && categoryData.length === 0 ? (
                                <div className="h-[260px] flex items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/50 px-6">
                                    <SectionLoader label="Loading category performance..." variant="rows" count={4} className="w-full" />
                                </div>
                            ) : categoryData.length === 0 ? (
                                <div className="h-[260px] flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                                    No category sales data available for this timeframe.
                                </div>
                            ) : prefs.categoryChartStyle === 'list' ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                    {categoryData.map((cat, idx) => (
                                        <div key={cat.id || idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <span className="size-3 rounded-full shrink-0" style={{ backgroundColor: PALETTE[idx % PALETTE.length] }} />
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold text-slate-800 truncate">{cat.name}</p>
                                                    <p className="text-xs text-slate-500">{cat.units} units sold</p>
                                                </div>
                                            </div>
                                            <span className="text-sm font-extrabold text-emerald-700 shrink-0">{formatPrice(cat.revenue)}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : prefs.categoryChartStyle === 'pie' ? (
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                                    <div className="md:col-span-6 h-[240px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie
                                                    data={categoryData}
                                                    dataKey="revenue"
                                                    nameKey="name"
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={52}
                                                    outerRadius={88}
                                                    paddingAngle={3}
                                                    activeShape={renderActivePieShape}
                                                >
                                                    {categoryData.map((c, idx) => (
                                                        <Cell key={c.id || idx} fill={PALETTE[idx % PALETTE.length]} className="cursor-pointer outline-none" />
                                                    ))}
                                                </Pie>
                                                <Tooltip
                                                    content={<CustomDarkTooltip formatPrice={formatPrice} />}
                                                    wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                                                />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </div>
                                    <div className="md:col-span-6 space-y-2">
                                        {categoryData.slice(0, 5).map((cat, idx) => (
                                            <div key={cat.id || idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: PALETTE[idx % PALETTE.length] }} />
                                                    <p className="text-xs font-bold text-slate-800 truncate">{cat.name}</p>
                                                </div>
                                                <span className="text-xs font-extrabold text-emerald-700 shrink-0">{formatPrice(cat.revenue)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                                    <div className="md:col-span-7 h-[250px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={categoryData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${symbol}${v}`} />
                                                <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} axisLine={false} tickLine={false} />
                                                <Tooltip
                                                    content={<CustomDarkTooltip formatPrice={formatPrice} />}
                                                    cursor={{ fill: activeTheme.primary, fillOpacity: 0.08, radius: 10 }}
                                                    wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                                                />
                                                <Bar
                                                    dataKey="revenue"
                                                    name="Revenue"
                                                    radius={[0, 10, 10, 0]}
                                                    barSize={22}
                                                    activeBar={renderActiveBar}
                                                >
                                                    {categoryData.map((c, idx) => (
                                                        <Cell key={c.id || idx} fill={PALETTE[idx % PALETTE.length]} />
                                                    ))}
                                                </Bar>
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                    <div className="md:col-span-5 space-y-2">
                                        {categoryData.slice(0, 5).map((cat, idx) => (
                                            <div key={cat.id || idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: PALETTE[idx % PALETTE.length] }} />
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-bold text-slate-800 truncate">{cat.name}</p>
                                                        <p className="text-[11px] text-slate-500">{cat.units} units sold</p>
                                                    </div>
                                                </div>
                                                <span className="text-xs font-extrabold text-emerald-700 shrink-0">{formatPrice(cat.revenue)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Row 3: Product Leaderboard */}
            {prefs.widgets.products && (
                <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden space-y-5 p-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <Trophy size={18} className="text-amber-500" /> Product Leaderboard
                            </h3>
                            <p className="text-xs text-slate-400">Compare top performers by revenue or units sold, and spot low-stock risks.</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={productSearch}
                                    onChange={(e) => setProductSearch(e.target.value)}
                                    placeholder="Filter products..."
                                    className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-emerald-500"
                                />
                            </div>

                            <div className="flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-semibold">
                                {[
                                    { id: 'revenue', label: 'By Revenue' },
                                    { id: 'units', label: 'By Units' },
                                    { id: 'stock', label: 'Low Stock' },
                                ].map((s) => (
                                    <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => {
                                            setProductSort(s.id)
                                            if (s.id === 'revenue' || s.id === 'units') {
                                                updatePrefs({ productChartMetric: s.id === 'units' ? 'units' : 'revenue' })
                                            }
                                        }}
                                        className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                                            productSort === s.id ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500'
                                        }`}
                                    >
                                        {s.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {visibleProducts.length > 0 && (
                        <div className="h-[230px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={visibleProducts.slice(0, 8).map((p, idx) => ({ ...p, fill: PALETTE[idx % PALETTE.length] }))} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis
                                        dataKey="name"
                                        tick={{ fontSize: 11, fill: '#64748b' }}
                                        axisLine={false}
                                        tickLine={false}
                                        tickFormatter={(v) => (v.length > 16 ? `${v.slice(0, 14)}…` : v)}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 11, fill: '#64748b' }}
                                        axisLine={false}
                                        tickLine={false}
                                        tickFormatter={(v) => (prefs.productChartMetric === 'units' ? v : `${symbol}${v}`)}
                                        allowDecimals={prefs.productChartMetric !== 'units'}
                                    />
                                    <Tooltip
                                        content={<CustomDarkTooltip formatPrice={formatPrice} />}
                                        cursor={{ fill: activeTheme.primary, fillOpacity: 0.08, radius: 12 }}
                                        wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                                    />
                                    <Bar
                                        dataKey={prefs.productChartMetric === 'units' ? 'sales' : 'revenueRaw'}
                                        name={prefs.productChartMetric === 'units' ? 'Units Sold' : 'Revenue'}
                                        radius={[10, 10, 0, 0]}
                                        barSize={34}
                                        activeBar={renderActiveBar}
                                    >
                                        {visibleProducts.slice(0, 8).map((p, idx) => (
                                            <Cell key={p.id || idx} fill={PALETTE[idx % PALETTE.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-slate-600">
                            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold tracking-wider border-y border-slate-100">
                                <tr>
                                    <th className="py-3 px-4">Rank &amp; Product</th>
                                    <th className="py-3 px-4">Category</th>
                                    <th className="py-3 px-4 text-center">Units Sold</th>
                                    <th className="py-3 px-4">Revenue Share</th>
                                    <th className="py-3 px-4 text-center">Stock Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {analyticsLoading && visibleProducts.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-6 px-4">
                                            <SectionLoader label="Loading product performance..." variant="rows" count={4} />
                                        </td>
                                    </tr>
                                ) : visibleProducts.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                                            No matching product sales recorded in this timeframe.
                                        </td>
                                    </tr>
                                ) : (
                                    visibleProducts.map((prod, idx) => {
                                        const pct = Math.round(((prod.revenueRaw || 0) / maxProductRevenue) * 100)
                                        return (
                                            <tr key={prod.id} className="hover:bg-slate-50/80 transition">
                                                <td className="py-3.5 px-4">
                                                    <div className="flex items-center gap-2.5">
                                                        <span className={`size-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                                                            idx === 0
                                                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                                                : idx === 1
                                                                ? 'bg-slate-200 text-slate-700'
                                                                : idx === 2
                                                                ? 'bg-orange-100 text-orange-800'
                                                                : 'bg-slate-100 text-slate-500'
                                                        }`}>
                                                            {idx + 1}
                                                        </span>
                                                        <span className="font-semibold text-slate-800">{prod.name}</span>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 text-xs text-slate-500">{prod.category}</td>
                                                <td className="py-3.5 px-4 text-center font-bold text-slate-700">{prod.sales}</td>
                                                <td className="py-3.5 px-4 min-w-[160px]">
                                                    <div className="space-y-1">
                                                        <span className="font-extrabold text-emerald-700 text-xs">{prod.revenue}</span>
                                                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                                            <div
                                                                className="h-full rounded-full transition-all duration-500"
                                                                style={{
                                                                    width: `${pct}%`,
                                                                    backgroundColor: PALETTE[idx % PALETTE.length],
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    {prod.stock === null ? (
                                                        <span className="text-xs text-slate-400">—</span>
                                                    ) : prod.stock <= 0 ? (
                                                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                            Out of Stock
                                                        </span>
                                                    ) : prod.stock < 10 ? (
                                                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                            Low ({prod.stock})
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            {prod.stock} in stock
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    )
}

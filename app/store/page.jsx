'use client'
import React, { useEffect, useState } from "react"
import DynamicLoader from "@/components/DynamicLoader"
import PromoCarouselBanner from "@/components/PromoCarouselBanner"
import {
    CircleDollarSignIcon,
    ShoppingBasketIcon,
    StarIcon,
    TagsIcon,
    PackagePlus,
    Send,
    Settings,
    Clock,
    AlertCircle,
    Store as StoreIcon,
    ArrowRight,
    Flame,
    TrendingUp,
    Package,
    Boxes,
    ShieldCheck,
    ExternalLink,
    Sparkles,
    Lightbulb,
    BarChart3,
    TicketPercent,
    Warehouse,
    AlertTriangle
} from "lucide-react"
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid
} from "recharts"

function getProductStatusBadge(status) {
    const s = String(status || 'PUBLISHED').toUpperCase()
    if (s === 'PUBLISHED' || s === 'IN_STOCK') return 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    if (s === 'LOW_STOCK') return 'bg-amber-50 text-amber-700 border border-amber-200'
    if (s === 'OUT_OF_STOCK' || s === 'SUSPENDED' || s === 'DISCONTINUED') return 'bg-rose-50 text-rose-700 border border-rose-200'
    if (s === 'DRAFT' || s === 'PENDING_REVIEW') return 'bg-indigo-50 text-indigo-700 border border-indigo-200'
    return 'bg-slate-100 text-slate-700 border border-slate-200'
}

function getOrderStatusBadge(status) {
    const s = String(status || 'CREATED').toUpperCase()
    if (s === 'DELIVERED' || s === 'COMPLETED' || s === 'PAID') return 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    if (s === 'SHIPPED' || s === 'OUT_FOR_DELIVERY' || s === 'IN_TRANSIT') return 'bg-sky-50 text-sky-700 border border-sky-200'
    if (s === 'CONFIRMED' || s === 'PROCESSING' || s === 'PACKED') return 'bg-indigo-50 text-indigo-700 border border-indigo-200'
    if (s === 'CREATED' || s === 'PENDING_PAYMENT' || s === 'PENDING') return 'bg-amber-50 text-amber-700 border border-amber-200'
    if (s === 'CANCELLED' || s === 'PAYMENT_FAILED' || s === 'REFUNDED' || s === 'RETURNED' || s === 'RETURN_REQUESTED') return 'bg-rose-50 text-rose-700 border border-rose-200'
    return 'bg-slate-100 text-slate-700 border border-slate-200'
}

function getKycStatusBadge(status) {
    const s = String(status || 'NOT_SUBMITTED').toUpperCase()
    if (s === 'APPROVED' || s === 'VERIFIED') {
        return {
            pill: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
            dot: 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)]',
        }
    }
    if (s === 'PENDING' || s === 'IN_REVIEW') {
        return {
            pill: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
            dot: 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.75)]',
        }
    }
    if (s === 'REJECTED') {
        return {
            pill: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
            dot: 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.75)]',
        }
    }
    return {
        pill: 'bg-slate-100 dark:bg-amber-500/10 text-slate-600 dark:text-[#D9C39E] border-slate-200 dark:border-[#B49A70]/35',
        dot: 'bg-slate-400 dark:bg-[#B49A70]',
    }
}
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useStore } from "@/components/store/StoreLayout"
import DraftStoreReviewCard from "@/components/store/DraftStoreReviewCard"
import { graphqlRequest } from "@/lib/apiClient"
import { GET_PRODUCTS_QUERY } from "@/lib/graphql/product"
import { GET_STORE_ORDERS_QUERY } from "@/lib/graphql/order"
import { GET_STORE_ANALYTICS_QUERY } from "@/lib/graphql/store"
import { GET_PRODUCT_RATINGS_QUERY } from "@/lib/graphql/rating"
import { GET_USER_QUERY } from "@/lib/graphql/user"
import { useCurrency } from "@/lib/features/currency/useCurrency"
import { useSelector } from "react-redux"
import { VelocityTiltCard, StageFocusGroup, SkeletonHandoff } from "@/components/motion"

export default function Dashboard() {
    const { formatPrice } = useCurrency()
    const authUser = useSelector((state) => state.auth.user)
    const router = useRouter()
    const { storeInfo, setStoreInfo, submittingStatus, submitDraftStore, ensureStoreProducts, ensureStoreOrders } = useStore()

    const [loading, setLoading] = useState(true)
    const [products, setProducts] = useState([])
    const [bestSellingProducts, setBestSellingProducts] = useState([])
    const [lowestRatedProduct, setLowestRatedProduct] = useState(null)
    const [recentOrders, setRecentOrders] = useState([])
    const [analyticsState, setAnalyticsState] = useState(null)
    const [dashboardData, setDashboardData] = useState({
        totalProducts: 0,
        totalEarnings: 0,
        totalOrders: 0,
        ratings: [],
        liveAvgRating: 0,
        starBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    })

    const fetchRealDashboardData = async () => {
        if (!storeInfo?.id) {
            setLoading(false)
            return
        }

        try {
            // 1. Fetch real products, store orders (reusing StoreContext cache), and store analytics in parallel
            const [storeProducts, storeOrders, analyticsRes] = await Promise.all([
                ensureStoreProducts({ limit: 100 }),
                ensureStoreOrders({ limit: 100 }),
                graphqlRequest(GET_STORE_ANALYTICS_QUERY, {
                    storeId: storeInfo.id,
                }, { cacheTtlMs: 60 * 1000 }).catch(() => null),
            ])

            setProducts(storeProducts)

            const analytics = analyticsRes?.storeAnalytics || null
            setAnalyticsState(analytics)
            const topSalesMap = new Map(
                (analytics?.topProducts || []).map((tp, idx) => [String(tp.productId), { qty: tp.totalQuantity || 0, rank: idx + 1 }])
            )

            const rankedStoreProducts = [...storeProducts]
                .map(p => {
                    const top = topSalesMap.get(String(p.id))
                    return {
                        ...p,
                        _popularityScore: top ? top.qty : 0,
                        _popularityRank: top ? top.rank : Number.MAX_SAFE_INTEGER,
                    }
                })
                .sort((a, b) => a._popularityRank - b._popularityRank || (parseFloat(b.avgRating) || 0) - (parseFloat(a.avgRating) || 0))
                .slice(0, 5)
            setBestSellingProducts(rankedStoreProducts)

            const safeOrders = Array.isArray(storeOrders) ? storeOrders : []
            setRecentOrders(safeOrders.slice(0, 5))

            let totalEarnings = 0
            safeOrders.forEach(o => {
                const amt = typeof o.totalAmount === 'number' ? o.totalAmount : (parseFloat(o.totalAmount) || 0)
                totalEarnings += amt
            })

            setDashboardData(prev => ({
                ...prev,
                totalProducts: analytics?.totalProducts ?? storeProducts.length,
                totalEarnings: analytics?.totalRevenue ?? totalEarnings,
                totalOrders: analytics?.totalOrders ?? storeOrders.length,
            }))
            setLoading(false)

            // Fetch real ratings for the store's products in the background without blocking dashboard render
            const collectedRatings = []
            const ratingStatsByProductId = new Map()
            const starBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }

            if (storeProducts.length > 0) {
                const ratingResults = await Promise.allSettled(
                    storeProducts.slice(0, 25).map((p) =>
                        graphqlRequest(GET_PRODUCT_RATINGS_QUERY, {
                            productId: p.id,
                            limit: 20,
                            offset: 0,
                        })
                    )
                )

                ratingResults.forEach((res, idx) => {
                    if (res.status === 'fulfilled') {
                        const pr = res.value?.productRatings
                        const list = pr?.ratings || []
                        const product = storeProducts[idx]
                        const visibleList = list.filter((r) => !r.isHidden)

                        // Prefer live rating-service average/total over potentially stale product.avgRating
                        const liveCount = typeof pr?.total === 'number' ? pr.total : visibleList.length
                        const liveAvg = liveCount > 0 && typeof pr?.averageRating === 'number'
                            ? pr.averageRating
                            : (visibleList.length > 0
                                ? visibleList.reduce((acc, r) => acc + Number(r.rating || 0), 0) / visibleList.length
                                : 0)

                        ratingStatsByProductId.set(String(product.id), {
                            avg: liveAvg,
                            count: liveCount,
                        })

                        if (pr?.stars) {
                            starBreakdown[5] += pr.stars.fiveStar || 0
                            starBreakdown[4] += pr.stars.fourStar || 0
                            starBreakdown[3] += pr.stars.threeStar || 0
                            starBreakdown[2] += pr.stars.twoStar || 0
                            starBreakdown[1] += pr.stars.oneStar || 0
                        } else {
                            visibleList.forEach((r) => {
                                const rounded = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)))
                                starBreakdown[rounded] = (starBreakdown[rounded] || 0) + 1
                            })
                        }

                        visibleList.forEach((r) => {
                            collectedRatings.push({ ...r, product })
                        })
                    }
                })
            }

            // Enrich best-selling products with live ratings from rating-service
            const maxPopScore = Math.max(
                0,
                ...rankedStoreProducts.map((p) => Number(p._popularityScore) || 0)
            )
            setBestSellingProducts(
                rankedStoreProducts.map((p, idx) => {
                    const stats = ratingStatsByProductId.get(String(p.id))
                    const demandPercent = maxPopScore > 0
                        ? Math.max(15, Math.round(((Number(p._popularityScore) || 0) / maxPopScore) * 100))
                        : Math.max(20, Math.round(((rankedStoreProducts.length - idx) / Math.max(1, rankedStoreProducts.length)) * 100))
                    return {
                        ...p,
                        _liveRating: stats ? stats.avg : 0,
                        _reviewCount: stats ? stats.count : 0,
                        _demandPercent: demandPercent,
                    }
                })
            )

            // Find lowest-rated product (only among products with at least 1 review) for constructive insights
            const ratedProducts = storeProducts
                .map((p) => {
                    const stats = ratingStatsByProductId.get(String(p.id))
                    return stats && stats.count > 0
                        ? { ...p, _liveRating: stats.avg, _reviewCount: stats.count }
                        : null
                })
                .filter(Boolean)
                .sort((a, b) => a._liveRating - b._liveRating || b._reviewCount - a._reviewCount)
            setLowestRatedProduct(ratedProducts.length > 0 ? ratedProducts[0] : null)

            // Sort newest first
            collectedRatings.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))

            const totalStarsSum = collectedRatings.reduce((sum, r) => sum + Number(r.rating || 0), 0)
            const liveAvgRating = collectedRatings.length > 0
                ? totalStarsSum / collectedRatings.length
                : Number(storeInfo?.avgStoreRating || 0)

            // Resolve reviewer names & avatars (user(id) is ADMIN-only in backend)
            const userMap = new Map()
            if (String(authUser?.role || '').toUpperCase() === 'ADMIN') {
                const uniqueUserIds = [...new Set(collectedRatings.slice(0, 10).map((r) => r.userId).filter(Boolean))]
                if (uniqueUserIds.length > 0) {
                    const userResults = await Promise.allSettled(
                        uniqueUserIds.map((uid) => graphqlRequest(GET_USER_QUERY, { id: uid }))
                    )
                    userResults.forEach((res, idx) => {
                        if (res.status === 'fulfilled' && res.value?.user) {
                            const u = res.value.user
                            const fullName = [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.username || u.email || 'Customer'
                            userMap.set(uniqueUserIds[idx], { name: fullName, image: u.avatarUrl || null })
                        }
                    })
                }
            }

            const enrichedRatings = collectedRatings.map((r) => {
                if (r.user?.name) return r
                const resolved = userMap.get(r.userId)
                if (resolved) return { ...r, user: resolved }
                const cleanId = String(r.userId || '').replace(/[^a-zA-Z0-9]/g, '')
                return {
                    ...r,
                    user: {
                        name: cleanId ? `Verified Buyer #${cleanId.slice(0, 6)}` : 'Verified Buyer',
                        image: null,
                    },
                }
            })

            // Calculate metrics
            setDashboardData({
                totalProducts: storeProducts.length,
                totalEarnings,
                totalOrders: storeOrders.length,
                ratings: enrichedRatings,
                liveAvgRating,
                starBreakdown,
            })
        } catch (err) {
            console.error("Error fetching merchant dashboard data:", err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchRealDashboardData()
    }, [storeInfo?.id])

    if (loading) return <DynamicLoader preset="merchant" variant="dashboard" />

    const approvalStatus = storeInfo?.approvalStatus || 'DRAFT'
    const isApproved = approvalStatus === 'APPROVED' || approvalStatus === 'approved'
    const isDraft = approvalStatus === 'DRAFT' || approvalStatus === 'draft'
    const isPending = approvalStatus === 'PENDING' || approvalStatus === 'pending'

    const avgOrderValue = analyticsState?.averageOrderValue ?? (dashboardData.totalOrders > 0 ? dashboardData.totalEarnings / dashboardData.totalOrders : 0)
    const pendingOrdersCount = analyticsState?.pendingOrders ?? recentOrders.filter(o => {
        const s = String(o.orderStatus || o.status || '').toUpperCase()
        return s === 'CREATED' || s === 'PENDING_PAYMENT' || s === 'PAID' || s === 'CONFIRMED' || s === 'PROCESSING'
    }).length
    const lowStockProducts = products.filter(p => {
        const activeVars = Array.isArray(p.variants) ? p.variants.filter(v => !v.deletedAt && v.status !== 'DELETED') : []
        const st = activeVars.length > 0 ? activeVars.reduce((s, v) => s + (Number(v.stock) || 0), 0) : p.stock
        return typeof st === 'number' && st < 10
    })
    const trendChartData = (analyticsState?.salesTrends || []).slice(-14).map(pt => ({
        label: new Date(pt.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        revenue: Number(pt.revenue || 0),
        orders: Number(pt.orders || 0),
    }))

    const dashboardCardsData = [
        {
            title: 'Total Products',
            value: dashboardData.totalProducts,
            sub: `${products.filter(p => p.status === 'PUBLISHED' || p.status === 'IN_STOCK').length} live in catalog`,
            icon: ShoppingBasketIcon,
            topBar: 'from-[#9A7D52] to-[#B49A70]',
            cardBg: 'bg-white dark:bg-[#22211F]',
            iconStyle: 'bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]',
        },
        {
            title: 'Total Earnings',
            value: formatPrice(dashboardData.totalEarnings),
            sub: dashboardData.totalOrders > 0 ? `${formatPrice(avgOrderValue)} avg order` : 'Ready for first sale',
            icon: CircleDollarSignIcon,
            topBar: 'from-[#9A7D52] to-[#B49A70]',
            cardBg: 'bg-white dark:bg-[#22211F]',
            iconStyle: 'bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]',
        },
        {
            title: 'Total Orders',
            value: dashboardData.totalOrders,
            sub: `${pendingOrdersCount} awaiting fulfillment`,
            icon: TagsIcon,
            topBar: 'from-[#9A7D52] to-[#B49A70]',
            cardBg: 'bg-white dark:bg-[#22211F]',
            iconStyle: 'bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]',
        },
        {
            title: 'Customer Ratings',
            value: dashboardData.ratings.length,
            sub: dashboardData.ratings.length > 0
                ? `★ ${dashboardData.liveAvgRating.toFixed(1)} store average`
                : 'No verified reviews yet',
            icon: StarIcon,
            topBar: 'from-[#9A7D52] to-[#B49A70]',
            cardBg: 'bg-white dark:bg-[#22211F]',
            iconStyle: 'bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]',
        },
    ]

    return (
        <div className="w-full text-slate-600 mb-28 space-y-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl text-slate-500">
                        Seller <span className="text-slate-800 font-medium">Dashboard</span>
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">
                        Overview of <span className="font-semibold text-slate-700">{storeInfo?.name || "your store"}</span> metrics and live activity.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        href="/store/add-product"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition active:scale-95"
                    >
                        <PackagePlus size={16} /> Add Product
                    </Link>
                    <Link
                        href="/store/settings"
                        className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                        title="Store Settings"
                    >
                        <Settings size={16} />
                    </Link>
                </div>
            </div>

            {/* Informative Merchant Operations Briefing Carousel */}
            <PromoCarouselBanner
                variant="briefing"
                intervalMs={5500}
                slides={(() => {
                    const totalOrd = Math.max(1, dashboardData.totalOrders || recentOrders.length || 1)
                    const deliveredCount = recentOrders.filter((o) => ['DELIVERED', 'COMPLETED', 'PAID'].includes(String(o.status || '').toUpperCase())).length
                    const shippedCount = recentOrders.filter((o) => ['SHIPPED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT', 'CONFIRMED', 'PROCESSING', 'PACKED'].includes(String(o.status || '').toUpperCase())).length
                    const cancelledCount = recentOrders.filter((o) => ['CANCELLED', 'REFUNDED', 'RETURNED'].includes(String(o.status || '').toUpperCase())).length
                    const pipeMax = Math.max(1, pendingOrdersCount, shippedCount, deliveredCount, cancelledCount)

                    const stockPreviewItems = (lowStockProducts.length > 0 ? lowStockProducts : products)
                        .slice(0, 3)
                        .map((p) => {
                            const qty = Number(p.stockQty ?? p.stock ?? 0)
                            const isLow = qty <= 10
                            return {
                                label: p.name || 'SKU',
                                displayValue: `${qty} left`,
                                percent: Math.min(100, Math.round((qty / 50) * 100)),
                                colorClass: qty === 0 ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-emerald-500',
                                textClass: qty === 0 ? 'text-rose-600' : isLow ? 'text-amber-600' : 'text-emerald-700',
                            }
                        })

                    const sb = dashboardData.starBreakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
                    const totalReviews = (sb[5] || 0) + (sb[4] || 0) + (sb[3] || 0) + (sb[2] || 0) + (sb[1] || 0)
                    const starMax = Math.max(1, sb[5] || 0, sb[4] || 0, sb[3] || 0, sb[2] || 0, sb[1] || 0)

                    return [
                        {
                            id: 'merchant-fulfillment',
                            isLight: true,
                            badge: pendingOrdersCount > 0 ? 'Fulfillment Queue' : 'Orders Up to Date',
                            dotClass: pendingOrdersCount > 0 ? 'bg-amber-500' : 'bg-emerald-500',
                            badgeClass: pendingOrdersCount > 0
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800',
                            title: pendingOrdersCount > 0
                                ? `${pendingOrdersCount} Order${pendingOrdersCount === 1 ? '' : 's'} Awaiting Dispatch`
                                : 'All Store Orders Fulfilled',
                            subtitle: `Store revenue stands at ${formatPrice(dashboardData.totalEarnings)} across ${dashboardData.totalOrders} total orders.`,
                            ctaHref: '/store/orders',
                            ctaLabel: 'Review Orders',
                            containerClass: 'bg-white dark:bg-[#22211F] border-[#E4DFD6] dark:border-[#393630] text-[#1C1B19] dark:text-[#F0EEE9]',
                            chart: {
                                type: 'bars',
                                title: 'Order Pipeline',
                                caption: `${totalOrd} tracked`,
                                items: [
                                    { label: 'Pending', value: pendingOrdersCount, percent: Math.round((pendingOrdersCount / pipeMax) * 100), colorClass: 'bg-amber-500' },
                                    { label: 'In Transit', value: shippedCount, percent: Math.round((shippedCount / pipeMax) * 100), colorClass: 'bg-sky-500' },
                                    { label: 'Delivered', value: deliveredCount, percent: Math.round((deliveredCount / pipeMax) * 100), colorClass: 'bg-emerald-500' },
                                    { label: 'Closed', value: cancelledCount, percent: Math.round((cancelledCount / pipeMax) * 100), colorClass: 'bg-slate-400' },
                                ],
                            },
                            metrics: [
                                {
                                    label: 'Pending',
                                    value: pendingOrdersCount,
                                    valueClass: pendingOrdersCount > 0 ? 'text-amber-600' : 'text-emerald-600',
                                },
                                { label: 'Orders', value: dashboardData.totalOrders, valueClass: 'text-slate-900' },
                                { label: 'Revenue', value: formatPrice(dashboardData.totalEarnings), valueClass: 'text-emerald-700' },
                            ],
                        },
                        {
                            id: 'merchant-stock',
                            isLight: true,
                            badge: lowStockProducts.length > 0 ? 'Stock Alert' : 'Inventory Healthy',
                            dotClass: lowStockProducts.length > 0 ? 'bg-rose-500' : 'bg-emerald-500',
                            badgeClass: lowStockProducts.length > 0
                                ? 'bg-rose-50 border-rose-200 text-rose-800'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800',
                            title: lowStockProducts.length > 0
                                ? `${lowStockProducts.length} SKU${lowStockProducts.length === 1 ? '' : 's'} Running Low on Stock`
                                : 'Inventory Stock Levels Healthy',
                            subtitle: lowStockProducts.length > 0
                                ? `Lowest stock: ${lowStockProducts[0]?.name || 'Item'} — restock early to prevent out-of-stock listings.`
                                : `All ${dashboardData.totalProducts} products in your catalog are stocked and active.`,
                            ctaHref: '/store/inventory',
                            ctaLabel: 'Check Inventory',
                            containerClass: 'bg-white dark:bg-[#22211F] border-[#E4DFD6] dark:border-[#393630] text-[#1C1B19] dark:text-[#F0EEE9]',
                            chart: stockPreviewItems.length > 0 ? {
                                type: 'progress',
                                title: lowStockProducts.length > 0 ? 'Lowest Stock SKUs' : 'Catalog Stock Levels',
                                caption: `${dashboardData.totalProducts} SKUs`,
                                items: stockPreviewItems,
                            } : null,
                            metrics: [
                                {
                                    label: 'Low Stock',
                                    value: lowStockProducts.length,
                                    valueClass: lowStockProducts.length > 0 ? 'text-rose-600' : 'text-emerald-600',
                                },
                                { label: 'Listed SKUs', value: dashboardData.totalProducts, valueClass: 'text-slate-900' },
                                {
                                    label: 'Status',
                                    value: lowStockProducts.length > 0 ? 'Restock' : 'Optimal',
                                    valueClass: lowStockProducts.length > 0 ? 'text-amber-600' : 'text-emerald-700',
                                },
                            ],
                        },
                        {
                            id: 'merchant-demand',
                            isLight: true,
                            badge: 'Ratings & Demand',
                            dotClass: 'bg-sky-500',
                            badgeClass: 'bg-sky-50 border-sky-200 text-sky-800',
                            title: bestSellingProducts[0]
                                ? `Top Seller: ${bestSellingProducts[0].name}`
                                : 'Store Performance Summary',
                            subtitle: bestSellingProducts[0]
                                ? `Leading store demand at ${bestSellingProducts[0]._demandPercent || 100}% popularity across ${totalReviews} verified reviews.`
                                : 'Monitor product demand, customer ratings, and order trends in Analytics.',
                            ctaHref: '/store/analytics',
                            ctaLabel: 'View Analytics',
                            containerClass: 'bg-white dark:bg-[#22211F] border-[#E4DFD6] dark:border-[#393630] text-[#1C1B19] dark:text-[#F0EEE9]',
                            chart: {
                                type: 'bars',
                                title: 'Customer Rating Spread',
                                caption: `${totalReviews} reviews`,
                                items: [
                                    { label: '5★', value: sb[5] || 0, percent: Math.round(((sb[5] || 0) / starMax) * 100), colorClass: 'bg-emerald-500' },
                                    { label: '4★', value: sb[4] || 0, percent: Math.round(((sb[4] || 0) / starMax) * 100), colorClass: 'bg-teal-500' },
                                    { label: '3★', value: sb[3] || 0, percent: Math.round(((sb[3] || 0) / starMax) * 100), colorClass: 'bg-amber-400' },
                                    { label: '2★', value: sb[2] || 0, percent: Math.round(((sb[2] || 0) / starMax) * 100), colorClass: 'bg-orange-400' },
                                    { label: '1★', value: sb[1] || 0, percent: Math.round(((sb[1] || 0) / starMax) * 100), colorClass: 'bg-rose-500' },
                                ],
                            },
                            metrics: [
                                {
                                    label: 'Avg Rating',
                                    value: dashboardData.liveAvgRating > 0 ? `${Number(dashboardData.liveAvgRating).toFixed(1)}★` : '—',
                                    valueClass: 'text-amber-600',
                                },
                                {
                                    label: 'Top Demand',
                                    value: bestSellingProducts[0] ? `${bestSellingProducts[0]._demandPercent || 100}%` : '—',
                                    valueClass: 'text-sky-700',
                                },
                                { label: 'Reviews', value: totalReviews, valueClass: 'text-slate-900' },
                            ],
                        },
                    ]
                })()}
            />

            {/* If in DRAFT: comprehensive review card before submitting to admin */}
            {isDraft && (
                <DraftStoreReviewCard
                    store={storeInfo}
                    onSubmitted={(newApproval, updatedStore) => {
                        if (setStoreInfo) {
                            setStoreInfo(prev => ({
                                ...prev,
                                approvalStatus: newApproval,
                                ...(updatedStore || {})
                            }))
                        }
                        fetchRealDashboardData()
                    }}
                />
            )}

            {/* If in PENDING: info card */}
            {isPending && (
                <div className="p-6 rounded-3xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 shadow-sm space-y-3">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                            <Clock size={22} />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-base font-bold text-blue-900">
                                Store Application Under Review
                            </h2>
                            <p className="text-xs sm:text-sm text-blue-800 leading-relaxed max-w-2xl">
                                Your store application is currently in the admin review queue. Platform administrators have been notified and can now approve or reject your store. You can manage your draft catalog in the meantime.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* Metrics Grid (with Partial Skeleton Loading) */}
            <SkeletonHandoff
                loading={loading}
                skeleton={
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="relative overflow-hidden flex items-center justify-between border border-slate-200/80 bg-white p-5 rounded-2xl shadow-xs">
                                <div className="absolute top-0 left-0 right-0 h-1 bg-slate-200" />
                                <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-slate-100/80 to-transparent pointer-events-none" />
                                <div className="flex flex-col gap-2 pt-0.5 flex-1">
                                    <div className="h-3 w-24 rounded bg-slate-100 animate-pulse" />
                                    <div className="h-7 w-28 rounded-lg bg-slate-200/90 animate-pulse" />
                                    <div className="h-2.5 w-32 rounded bg-slate-100 animate-pulse" />
                                </div>
                                <div className="w-12 h-12 rounded-2xl bg-slate-200/80 animate-pulse shrink-0" />
                            </div>
                        ))}
                    </div>
                }
            >
                <StageFocusGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {dashboardCardsData.map((card, index) => (
                        <VelocityTiltCard key={index} maxTilt={5} className="motion-stage-item">
                            <div className={`relative overflow-hidden flex items-center justify-between border border-[#E4DFD6] dark:border-[#393630] ${card.cardBg} p-5 rounded-2xl shadow-xs hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition-all h-full`}>
                                <div className={`absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r ${card.topBar}`} />
                                <div className="flex flex-col gap-1 pt-0.5">
                                    <p className="text-xs font-semibold text-[#66625B] dark:text-[#B8B4AB]">{card.title}</p>
                                    <b className="text-2xl font-extrabold text-[#1C1B19] dark:text-[#F0EEE9] tracking-tight">{card.value}</b>
                                    <span className="text-[11px] text-[#66625B] dark:text-[#B8B4AB] font-medium">{card.sub}</span>
                                </div>
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${card.iconStyle}`}>
                                    <card.icon size={21} />
                                </div>
                            </div>
                        </VelocityTiltCard>
                    ))}
                </StageFocusGroup>
            </SkeletonHandoff>

            {/* Store Banner & Quick Actions */}
            <div className="relative overflow-hidden bg-[#1C1B19] dark:bg-[#22211F] text-[#F0EEE9] rounded-2xl p-6 sm:p-7 border border-[#393630] flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
                <div className="relative z-10 flex items-center gap-4">
                    <div className="w-14 h-14 rounded-xl bg-[#2C2A26] border border-[#393630] flex items-center justify-center overflow-hidden shrink-0">
                        {storeInfo?.logoUrl && !storeInfo.logoUrl.startsWith('blob:') ? (
                            <img src={storeInfo.logoUrl} alt={storeInfo.name} className="w-full h-full object-cover" />
                        ) : (
                            <StoreIcon size={24} className="text-[#B49A70]" />
                        )}
                    </div>
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-[#F0EEE9]">{storeInfo?.name || 'Your Store'}</h3>
                            <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                                storeInfo?.isPublished
                                    ? 'bg-[#B49A70]/15 text-[#B49A70] border border-[#B49A70]/35'
                                    : 'bg-[#2C2A26] text-[#B8B4AB] border border-[#393630]'
                            }`}>
                                {storeInfo?.isPublished ? 'Live Storefront' : 'Hidden'}
                            </span>
                            {dashboardData.ratings.length > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#2C2A26] border border-[#393630] text-[#B49A70] text-[10px] font-bold">
                                    ★ {dashboardData.liveAvgRating.toFixed(1)} ({dashboardData.ratings.length} reviews)
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-[#B8B4AB]">
                            @{storeInfo?.slug || 'store'} • {storeInfo?.address || 'Configure your store address in Settings'}
                        </p>
                    </div>
                </div>

                <div className="relative z-10 flex flex-wrap items-center gap-2.5">
                    {storeInfo?.slug && (
                        <Link
                            href={`/shop/${storeInfo.slug}`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B49A70] hover:bg-[#c4aa80] text-[#171716] text-xs font-bold transition-colors"
                        >
                            <ExternalLink size={13} /> View Storefront
                        </Link>
                    )}
                    <Link
                        href="/store/analytics"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition border border-white/15"
                    >
                        <BarChart3 size={13} /> Analytics Studio
                    </Link>
                    <Link
                        href="/store/manage-product"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition border border-white/15"
                    >
                        Catalog ({dashboardData.totalProducts})
                    </Link>
                    <Link
                        href="/store/orders"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition border border-white/15"
                    >
                        Orders ({dashboardData.totalOrders})
                    </Link>
                </div>
            </div>

            {/* Revenue Pulse Chart & Actionable Store Alerts */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-8 bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4">
                    <div className="flex items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <TrendingUp size={18} className="text-emerald-600" /> Recent Revenue Pulse
                            </h2>
                            <p className="text-xs text-slate-400">Live sales trend from your store analytics.</p>
                        </div>
                        <Link href="/store/analytics" className="text-xs font-bold text-emerald-600 hover:underline inline-flex items-center gap-1">
                            Open Full Studio <ArrowRight size={13} />
                        </Link>
                    </div>
                    {trendChartData.length === 0 ? (
                        <div className="h-[190px] flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                            Revenue trend will appear here as orders come in.
                        </div>
                    ) : (
                        <div className="h-[190px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={trendChartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="dashRevGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '12px', border: '1px solid #1e293b', backgroundColor: '#0f172a', color: '#fff', fontSize: '12px' }}
                                        formatter={(val, name) => [name === 'Revenue' ? formatPrice(val) : val, name]}
                                    />
                                    <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#10b981" strokeWidth={2.5} fill="url(#dashRevGrad)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                <div className="xl:col-span-4 bg-white dark:bg-[#22211F] border border-[#E4DFD6] dark:border-[#393630] rounded-2xl p-6 space-y-3">
                    <h2 className="text-base font-bold text-[#1C1B19] dark:text-[#F0EEE9] flex items-center gap-2">
                        <Sparkles size={17} className="text-[#9A7D52] dark:text-[#B49A70]" /> Action Center
                    </h2>
                    <div className="space-y-2.5 text-xs">
                        <Link
                            href="/store/orders"
                            className="flex items-center justify-between p-3 rounded-xl bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition-colors"
                        >
                            <div>
                                <p className="font-semibold text-[#1C1B19] dark:text-[#F0EEE9]">Orders Awaiting Action</p>
                                <p className="text-[11px] text-[#66625B] dark:text-[#B8B4AB]">Confirm or dispatch pending orders</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-[#1C1B19] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] font-bold">
                                {pendingOrdersCount}
                            </span>
                        </Link>

                        <Link
                            href="/store/inventory"
                            className="flex items-center justify-between p-3 rounded-xl bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition-colors"
                        >
                            <div>
                                <p className="font-semibold text-[#1C1B19] dark:text-[#F0EEE9]">Low / Out-of-Stock Items</p>
                                <p className="text-[11px] text-[#66625B] dark:text-[#B8B4AB]">Restock products before they sell out</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-[#9A7D52] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] font-bold">
                                {lowStockProducts.length}
                            </span>
                        </Link>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                            <Link
                                href="/store/coupons"
                                className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] font-semibold text-[#1C1B19] dark:text-[#F0EEE9] transition-colors"
                            >
                                <TicketPercent size={14} className="text-[#9A7D52] dark:text-[#B49A70]" />
                                <span>{analyticsState?.activeCoupons ?? 0} Coupons</span>
                            </Link>
                            <Link
                                href="/store/warehouses"
                                className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] font-semibold text-[#1C1B19] dark:text-[#F0EEE9] transition-colors"
                            >
                                <Warehouse size={14} className="text-[#9A7D52] dark:text-[#B49A70]" />
                                <span>Warehouses</span>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            {/* Best Sellers & Recent Orders Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Best Selling Products in Store */}
                <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Flame size={18} className="text-amber-500" />
                            <h2 className="text-lg font-bold text-slate-800">Best Selling Products</h2>
                        </div>
                        <div className="flex items-center gap-3">
                            <Link href="/best-selling" className="text-xs font-semibold text-emerald-600 hover:underline">
                                Marketplace Leaderboard
                            </Link>
                            <Link href="/store/manage-product" className="text-xs font-semibold text-slate-600 hover:underline">
                                Manage All
                            </Link>
                        </div>
                    </div>

                    {bestSellingProducts.length === 0 ? (
                        <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-xl">
                            <Package size={24} className="mx-auto text-slate-400" />
                            <p className="text-xs font-semibold text-slate-700">No products in catalog yet</p>
                            <Link
                                href="/store/add-product"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:underline"
                            >
                                <PackagePlus size={14} /> Add your first product
                            </Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {bestSellingProducts.map((item, idx) => {
                                const thumb = item.imageUrl || (Array.isArray(item.images) && item.images[0]) || null
                                return (
                                    <div key={item.id || idx} className="py-3 flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${idx === 0
                                                    ? 'bg-amber-100 text-amber-800'
                                                    : idx === 1
                                                        ? 'bg-slate-200 text-slate-700'
                                                        : idx === 2
                                                            ? 'bg-orange-100 text-orange-800'
                                                            : 'bg-slate-100 text-slate-500'
                                                }`}>
                                                #{idx + 1}
                                            </span>
                                            <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                                                {thumb ? (
                                                    <img src={thumb} alt={item.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <Package size={16} className="text-slate-400" />
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <Link href={`/product/${item.id}`} className="text-sm font-semibold text-slate-800 hover:text-emerald-700 truncate block">
                                                    {item.name}
                                                </Link>
                                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                                                    <span>SKU: {item.sku || 'N/A'}</span>
                                                    <span>•</span>
                                                    {item._reviewCount > 0 ? (
                                                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                                                            ★ {item._liveRating.toFixed(1)} ({item._reviewCount})
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">No reviews yet</span>
                                                    )}
                                                    {item._popularityScore > 0 && (
                                                        <>
                                                            <span>•</span>
                                                            <span className="inline-flex items-center gap-0.5 text-emerald-600 font-semibold">
                                                                <TrendingUp size={11} /> {item._popularityScore.toFixed(1)} demand
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="mt-2 flex items-center gap-2.5 max-w-[260px]">
                                                    <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap">
                                                        Demand Share
                                                    </span>
                                                    <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                                                            style={{ width: `${item._demandPercent || 20}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-[10px] font-bold text-emerald-700 tabular-nums">
                                                        {item._demandPercent || 20}%
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="text-right shrink-0 space-y-1">
                                            <p className="text-sm font-bold text-slate-900">{formatPrice(item.price || 0)}</p>
                                            <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full ${getProductStatusBadge(item.status)}`}>
                                                {item.status || 'PUBLISHED'}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

                {/* Recent Orders & Store Health */}
                <div className="xl:col-span-5 space-y-6">
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-bold text-slate-800">Recent Store Orders</h2>
                            <Link href="/store/orders" className="text-xs font-semibold text-emerald-600 hover:underline">
                                View Orders
                            </Link>
                        </div>

                        {recentOrders.length === 0 ? (
                            <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                                No orders placed for this store yet.
                            </p>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {recentOrders.map((order) => (
                                    <div key={order.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                        <div className="min-w-0">
                                            <p className="font-semibold text-slate-800 truncate">
                                                #{order.orderNumber || String(order.id).slice(0, 8)}
                                            </p>
                                            <p className="text-[11px] text-slate-400">
                                                {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Recent'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2.5 shrink-0">
                                            <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${getOrderStatusBadge(order.orderStatus || order.status)}`}>
                                                {order.orderStatus || order.status || 'PENDING'}
                                            </span>
                                            <span className="font-bold text-slate-900">{formatPrice(order.totalAmount || 0)}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Store Health & Quick Links */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
                        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                            <ShieldCheck size={16} className="text-emerald-600" /> Store Health & Shortcuts
                        </h3>
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                <p className="text-[11px] text-slate-400">Live Store Rating</p>
                                <p className="font-bold text-slate-800 mt-0.5">
                                    {dashboardData.ratings.length > 0
                                        ? `★ ${dashboardData.liveAvgRating.toFixed(1)} (${dashboardData.ratings.length})`
                                        : 'No reviews yet'}
                                </p>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#2C2A26] border border-slate-100 dark:border-[#393630]">
                                <p className="text-[11px] text-slate-400 dark:text-[#B8B4AB]">KYC Status</p>
                                {(() => {
                                    const kycBadge = getKycStatusBadge(storeInfo?.kycStatus)
                                    return (
                                        <span className={`inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${kycBadge.pill}`}>
                                            <span className={`size-1.5 rounded-full ${kycBadge.dot}`} />
                                            {String(storeInfo?.kycStatus || 'NOT_SUBMITTED').replace(/_/g, ' ')}
                                        </span>
                                    )
                                })()}
                            </div>
                        </div>

                        {lowestRatedProduct && (
                            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-[#2C2A26] border border-amber-200/80 dark:border-[#B49A70]/35 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-[#D9C39E]">
                                        <Lightbulb size={13} className="text-amber-600 dark:text-[#B49A70]" /> Opportunity to Improve
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#22211F] text-amber-700 dark:text-[#D9C39E] border border-amber-200 dark:border-[#393630] text-[10px] font-bold">
                                        ★ {lowestRatedProduct._liveRating.toFixed(1)} ({lowestRatedProduct._reviewCount})
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-slate-800 dark:text-[#F0EEE9] truncate">{lowestRatedProduct.name}</p>
                                        <p className="text-[11px] text-slate-500 dark:text-[#B8B4AB]">
                                            Review buyer feedback to see what can make this item shine.
                                        </p>
                                    </div>
                                    <Link
                                        href="/store/reviews"
                                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#22211F] hover:bg-amber-100 dark:hover:bg-[#35322D] text-amber-800 dark:text-[#D9C39E] border border-amber-200 dark:border-[#393630] text-[11px] font-semibold shrink-0 transition"
                                    >
                                        Feedback
                                    </Link>
                                </div>
                            </div>
                        )}

                        {dashboardData.ratings.length > 0 && (
                            <div className="space-y-1.5 pt-2 border-t border-slate-100">
                                <p className="text-[11px] font-semibold text-slate-500">Rating Distribution</p>
                                {[5, 4, 3, 2, 1].map((star) => {
                                    const count = dashboardData.starBreakdown?.[star] || 0
                                    const totalStarVotes = Object.values(dashboardData.starBreakdown || {}).reduce((a, b) => a + b, 0)
                                    const pct = totalStarVotes > 0 ? Math.round((count / totalStarVotes) * 100) : 0
                                    return (
                                        <div key={star} className="flex items-center gap-2 text-[11px]">
                                            <span className="w-7 text-slate-600 font-semibold">{star}★</span>
                                            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                                            </div>
                                            <span className="w-7 text-right text-slate-400">{count}</span>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                        <div className="flex flex-wrap gap-2 pt-1">
                            <Link
                                href="/store/inventory"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
                            >
                                <Boxes size={13} /> Inventory & Warehouses
                            </Link>
                            <Link
                                href="/store/settings"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
                            >
                                <Settings size={13} /> Store Settings
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            {/* Reviews Section */}
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <h2 className="text-lg font-bold text-slate-800">Recent Customer Reviews</h2>
                        {dashboardData.ratings.length > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                {dashboardData.ratings.length} {dashboardData.ratings.length === 1 ? 'review' : 'reviews'}
                            </span>
                        )}
                    </div>
                    {dashboardData.ratings.length > 0 && (
                        <Link
                            href="/store/reviews"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
                        >
                            View All Reviews <ArrowRight size={13} />
                        </Link>
                    )}
                </div>

                {dashboardData.ratings.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3 shadow-sm">
                        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                            <StarIcon size={24} />
                        </div>
                        <h3 className="text-sm font-semibold text-slate-800">No Customer Reviews Yet</h3>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                            When customers order products from your store and share their feedback, their verified ratings and reviews will be displayed here.
                        </p>
                        {dashboardData.totalProducts === 0 && (
                            <div className="pt-2">
                                <Link
                                    href="/store/add-product"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-semibold transition"
                                >
                                    <PackagePlus size={15} /> Add Your First Product
                                </Link>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {dashboardData.ratings.slice(0, 6).map((review, index) => {
                            const ratingVal = Number(review.rating || 0)
                            const isPositive = ratingVal >= 4
                            const isNeutral = ratingVal === 3
                            const ratingPillClass = isPositive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : isNeutral
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            const starFill = isPositive ? '#10B981' : isNeutral ? '#F59E0B' : '#F43F5E'
                            const prodThumb = review.product?.imageUrl || (Array.isArray(review.product?.images) && review.product.images[0]) || null
                            const formattedDate = review.createdAt
                                ? new Date(review.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                                : 'Recent'

                            return (
                                <div
                                    key={review.id || index}
                                    className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-4 shadow-2xs hover:shadow-sm transition flex flex-col justify-between gap-4"
                                >
                                    <div className="space-y-3">
                                        {/* Top Row: Rating Pill + Stars + Date */}
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border ${ratingPillClass}`}>
                                                    {ratingVal.toFixed(1)} ★
                                                </span>
                                                <div className="flex items-center gap-0.5">
                                                    {Array(5).fill('').map((_, idx) => (
                                                        <StarIcon
                                                            key={idx}
                                                            size={13}
                                                            className="text-transparent"
                                                            fill={ratingVal >= idx + 1 ? starFill : '#E2E8F0'}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                            <span className="text-[11px] text-slate-400 font-medium">{formattedDate}</span>
                                        </div>

                                        {/* Review Comment */}
                                        <p className="text-xs text-slate-700 leading-relaxed line-clamp-3 min-h-[3.25rem]">
                                            {review.review?.trim()
                                                ? `“${review.review.trim()}”`
                                                : <span className="italic text-slate-400">Rated without a written comment.</span>}
                                        </p>

                                        {/* Optional Review Proof Photos */}
                                        {Array.isArray(review.images) && review.images.length > 0 && (
                                            <div className="flex items-center gap-1.5 pt-0.5">
                                                {review.images.slice(0, 3).map((imgUrl, i) => (
                                                    <img
                                                        key={i}
                                                        src={imgUrl}
                                                        alt="Customer photo"
                                                        className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                                                    />
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Footer: Product Link + Reviewer */}
                                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                                        {review.product && (
                                            <Link
                                                href={review.product.id ? `/product/${review.product.id}` : '/store/reviews'}
                                                className="group flex items-center justify-between gap-2.5 p-2 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/60 transition"
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                                                        {prodThumb ? (
                                                            <img src={prodThumb} alt={review.product.name} className="w-full h-full object-contain p-0.5" />
                                                        ) : (
                                                            <Package size={14} className="text-slate-400" />
                                                        )}
                                                    </div>
                                                    <span className="text-xs font-semibold text-slate-800 truncate group-hover:text-emerald-700 transition">
                                                        {review.product.name}
                                                    </span>
                                                </div>
                                                <ExternalLink size={12} className="text-slate-400 group-hover:text-emerald-600 shrink-0" />
                                            </Link>
                                        )}

                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                {review.user?.image ? (
                                                    <img
                                                        src={review.user.image}
                                                        alt={review.user?.name || 'Reviewer'}
                                                        className="w-6 h-6 object-cover rounded-full border border-slate-200 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                                                        {review.user?.name?.charAt(0) || 'V'}
                                                    </div>
                                                )}
                                                <span className="text-[11px] font-semibold text-slate-700 truncate">
                                                    {review.user?.name || 'Verified Buyer'}
                                                </span>
                                            </div>
                                            {review.isVerifiedPurchase !== false && (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/70 shrink-0">
                                                    <ShieldCheck size={10} /> Verified
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}

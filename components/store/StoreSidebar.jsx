'use client'
import { usePathname, useRouter } from "next/navigation"
import {
    HomeIcon,
    LayoutListIcon,
    SquarePenIcon,
    SquarePlusIcon,
    BarChart3Icon,
    TicketPercentIcon,
    StarIcon,
    SettingsIcon,
    Store as StoreIcon,
    ExternalLink,
    Boxes,
    Warehouse,
    RotateCcw
} from "lucide-react"
import Link from "next/link"
import { useResizableSidebar } from "@/lib/hooks/useResizableSidebar"
import { TapPillGlide } from "@/components/motion"

const StoreSidebar = ({ storeInfo, sidebar: externalSidebar }) => {
    const pathname = usePathname()
    const router = useRouter()
    const internalSidebar = useResizableSidebar({
        storageKey: 'gocart_store_sidebar_width',
        defaultWidth: 256,
        minWidth: 200,
        maxWidth: 450
    })

    const sidebar = externalSidebar || internalSidebar
    const { width, isResizing, isCollapsed, startResizing, resetWidth, collapse } = sidebar

    const sidebarLinks = [
        { name: 'Dashboard', href: '/store', icon: HomeIcon },
        { name: 'Add Product', href: '/store/add-product', icon: SquarePlusIcon },
        { name: 'Manage Product', href: '/store/manage-product', icon: SquarePenIcon },
        { name: 'Inventory', href: '/store/inventory', icon: Boxes },
        { name: 'Warehouses', href: '/store/warehouses', icon: Warehouse },
        { name: 'Orders', href: '/store/orders', icon: LayoutListIcon },
        { name: 'Returns', href: '/store/returns', icon: RotateCcw },
        { name: 'Analytics', href: '/store/analytics', icon: BarChart3Icon },
        { name: 'Coupons', href: '/store/coupons', icon: TicketPercentIcon },
        { name: 'Reviews', href: '/store/reviews', icon: StarIcon },
        { name: 'Store Settings', href: '/store/settings', icon: SettingsIcon },
    ]

    const storeLogo = storeInfo?.logoUrl || storeInfo?.logo
    const storeName = storeInfo?.name || "Merchant Store"
    const approvalStatus = storeInfo?.approvalStatus || 'DRAFT'

    return (
        <aside
            style={{ width: isCollapsed ? '0px' : `${width}px` }}
            aria-hidden={isCollapsed}
            className={`relative inline-flex h-full flex-col gap-5 bg-white dark:bg-[#1C1B19] shrink-0 overflow-hidden ${isCollapsed
                    ? 'border-r-0 max-sm:!w-0 pointer-events-none'
                    : 'border-r border-[#E4DFD6] dark:border-[#393630] max-sm:!w-auto'
                } ${isResizing ? 'transition-none select-none' : 'transition-[width] duration-200 ease-in-out'
                }`}
        >
            <div className="flex flex-col gap-2.5 justify-center items-center pt-6 px-4 max-sm:hidden text-center">
                {storeLogo && typeof storeLogo === 'string' && storeLogo.startsWith('http') ? (
                    <img
                        className="w-14 h-14 rounded-2xl shadow-sm object-cover border border-[#E4DFD6] dark:border-[#393630]"
                        src={storeLogo}
                        alt={storeName}
                        onError={(e) => { e.currentTarget.style.display = 'none' }}
                    />
                ) : (
                    <div className="w-14 h-14 rounded-2xl bg-[#1C1B19] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] flex items-center justify-center font-bold text-lg shadow-sm">
                        {storeName.charAt(0).toUpperCase()}
                    </div>
                )}

                <div className="w-full">
                    <p className="text-[#1C1B19] dark:text-[#F0EEE9] font-semibold text-sm break-words leading-snug" title={storeName}>
                        {storeName}
                    </p>
                    <div className="mt-1 flex items-center justify-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${(approvalStatus === 'APPROVED' || approvalStatus === 'approved')
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : (approvalStatus === 'DRAFT' || approvalStatus === 'draft')
                                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                    : (approvalStatus === 'REJECTED' || approvalStatus === 'rejected')
                                        ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                        : 'bg-blue-100 text-blue-800 border border-blue-200'
                            }`}>
                            {approvalStatus}
                        </span>
                    </div>
                </div>

                {storeInfo?.slug && (approvalStatus === 'APPROVED' || approvalStatus === 'approved') && (
                    <Link
                        href={`/shop/${storeInfo.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A7D52] dark:text-[#B49A70] hover:underline transition"
                    >
                        View Storefront <ExternalLink size={11} />
                    </Link>
                )}
            </div>

            <div className="max-sm:mt-4 px-2 flex-1 min-h-0 overflow-y-auto custom-scrollbar pb-4">
                <TapPillGlide
                    orientation="vertical"
                    activeId={pathname}
                    onChange={(href) => router.push(href)}
                    className="w-full gap-1"
                    pillClassName="bg-[#9A7D52]/14 dark:bg-[#B49A70]/16 border border-[#9A7D52]/35 dark:border-[#B49A70]/45 rounded-xl"
                    activeTextClass="text-[#1C1B19] dark:text-[#F0EEE9] font-semibold"
                    inactiveTextClass="text-[#66625B] dark:text-[#B8B4AB] hover:text-[#1C1B19] dark:hover:text-[#F0EEE9] hover:bg-[#F3F0EA]/70 dark:hover:bg-[#22211F] font-medium"
                    itemClassName="w-full !justify-start gap-3 px-3 py-2.5 rounded-xl text-sm cursor-pointer"
                    items={sidebarLinks.map((link) => ({
                        id: link.href,
                        label: <span className="max-sm:hidden leading-snug">{link.name}</span>,
                        icon: <link.icon size={18} className="shrink-0" />,
                    }))}
                />
            </div>

            {/* Resizer Handle */}
            {!isCollapsed && (
                <div
                    onMouseDown={startResizing}
                    onDoubleClick={resetWidth}
                    className={`absolute top-0 right-0 bottom-0 w-2 -mr-1 cursor-col-resize select-none z-30 flex items-center justify-center transition-colors group max-sm:hidden ${isResizing ? 'bg-emerald-500' : 'hover:bg-emerald-500/40'
                        }`}
                    title="Drag to resize sidebar • Double-click to reset"
                >
                    <div
                        className={`w-0.5 h-8 rounded-full transition-opacity ${isResizing ? 'bg-white opacity-100' : 'bg-slate-300 opacity-0 group-hover:opacity-100 group-hover:bg-emerald-600'
                            }`}
                    />
                </div>
            )}
        </aside>
    )
}

export default StoreSidebar

'use client'

import React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useResizableSidebar } from '@/lib/hooks/useResizableSidebar'
import { TapPillGlide } from '@/components/motion'
import {
    Home,
    Truck,
    Warehouse,
    RotateCcw,
    Calculator,
    Settings,
    ShieldCheck,
    Clock,
    AlertCircle,
    Building2
} from 'lucide-react'

export default function DeliverySidebar({ profile, sidebar: externalSidebar }) {
    const pathname = usePathname()
    const router = useRouter()
    const internalSidebar = useResizableSidebar({
        storageKey: 'gocart_delivery_sidebar_width',
        defaultWidth: 260,
        minWidth: 200,
        maxWidth: 450
    })

    const sidebar = externalSidebar || internalSidebar
    const { width, isResizing, isCollapsed, startResizing, resetWidth, collapse } = sidebar

    const sidebarLinks = [
        { name: 'Dashboard', href: '/delivery', icon: Home },
        { name: 'Dispatch & Shipments', href: '/delivery/dispatch', icon: Truck },
        { name: 'Warehouse Hubs', href: '/delivery/warehouses', icon: Warehouse },
        { name: 'Return Pickups', href: '/delivery/returns', icon: RotateCcw },
        { name: 'Rate Calculator', href: '/delivery/calculator', icon: Calculator },
        { name: 'Partner Settings', href: '/delivery/settings', icon: Settings },
    ]

    const partnerName = profile?.companyName || 'Logistics Carrier'
    const approvalStatus = profile?.approvalStatus || 'PENDING'

    return (
        <aside
            style={{ width: isCollapsed ? '0px' : `${width}px` }}
            aria-hidden={isCollapsed}
            className={`relative inline-flex h-full flex-col gap-5 bg-white dark:bg-[#1C1B19] shrink-0 overflow-hidden ${
                isCollapsed
                    ? 'border-r-0 max-sm:!w-0 pointer-events-none'
                    : 'border-r border-[#E4DFD6] dark:border-[#393630] max-sm:!w-auto'
            } ${
                isResizing ? 'transition-none select-none' : 'transition-[width] duration-200 ease-in-out'
            }`}
        >
            <div className="flex flex-col gap-2.5 justify-center items-center pt-6 px-4 max-sm:hidden text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#1C1B19] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] flex items-center justify-center font-bold text-lg shadow-sm">
                    <Truck size={25} />
                </div>

                <div className="w-full">
                    <p className="text-[#1C1B19] dark:text-[#F0EEE9] font-semibold text-sm break-words leading-snug" title={partnerName}>
                        {partnerName}
                    </p>
                    <div className="mt-1 flex items-center justify-center gap-1.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${
                            approvalStatus === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : approvalStatus === 'PENDING'
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : approvalStatus === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : 'bg-blue-100 text-blue-800 border border-blue-200'
                        }`}>
                            {approvalStatus}
                        </span>

                        <span className={`size-2 rounded-full ${profile?.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`} title={profile?.isActive ? 'Online' : 'Paused'} />
                    </div>
                </div>

                {profile?.partnerId && (
                    <p className="text-[10px] font-mono text-slate-400 truncate max-w-[180px]">
                        ID: {profile.partnerId}
                    </p>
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

            <div className="mt-auto p-4 max-sm:hidden">
                <div className="p-3.5 rounded-xl bg-[#F3F0EA] dark:bg-[#22211F] border border-[#E4DFD6] dark:border-[#393630] text-xs text-[#1C1B19] dark:text-[#F0EEE9] space-y-1.5">
                    <p className="font-semibold flex items-center gap-1.5">
                        <ShieldCheck size={14} className="text-[#9A7D52] dark:text-[#B49A70]" /> Doorstep SLA Target
                    </p>
                    <p className="text-[11px] text-[#66625B] dark:text-[#B8B4AB] leading-relaxed">
                        Prompt status sync automatically updates buyers &amp; merchant orders in real-time.
                    </p>
                </div>
            </div>

            {/* Resizer Handle */}
            {!isCollapsed && (
                <div
                    onMouseDown={startResizing}
                    onDoubleClick={resetWidth}
                    className={`absolute top-0 right-0 bottom-0 w-2 -mr-1 cursor-col-resize select-none z-30 flex items-center justify-center transition-colors group max-sm:hidden ${
                        isResizing ? 'bg-amber-500' : 'hover:bg-amber-500/40'
                    }`}
                    title="Drag to resize sidebar • Double-click to reset"
                >
                    <div
                        className={`w-0.5 h-8 rounded-full transition-opacity ${
                            isResizing ? 'bg-white opacity-100' : 'bg-slate-300 opacity-0 group-hover:opacity-100 group-hover:bg-amber-600'
                        }`}
                    />
                </div>
            )}
        </aside>
    )
}

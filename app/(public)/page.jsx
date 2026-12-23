'use client'

import Hero from "@/components/Hero"
import TrustBar from "@/components/TrustBar"
import LatestProducts from "@/components/LatestProducts"
import SpotlightBanners from "@/components/SpotlightBanners"
import PromoBanner from "@/components/PromoBanner"
import BestSelling from "@/components/BestSelling"
import RecommendedForYou from "@/components/RecommendedForYou"
import RecentlyViewed from "@/components/RecentlyViewed"
import OurSpecs from "@/components/OurSpec"
import Newsletter from "@/components/Newsletter"
import { SlidersHorizontal } from "lucide-react"
import { useUICustomization } from "@/components/UICustomizationContext"

const SECTION_COMPONENTS = {
    hero: Hero,
    trust: TrustBar,
    latest: LatestProducts,
    spotlight: SpotlightBanners,
    promo: PromoBanner,
    bestSelling: BestSelling,
    recommendedForYou: RecommendedForYou,
    recentlyViewed: RecentlyViewed,
    specs: OurSpecs,
    newsletter: Newsletter,
}

export default function Home() {
    const { sections, compactDensity, setIsCustomizerOpen } = useUICustomization()
    const visibleSections = sections.filter((s) => s.visible && SECTION_COMPONENTS[s.id])

    return (
        <div className={`${compactDensity ? 'space-y-3 sm:space-y-4 pb-6' : 'space-y-6 sm:space-y-8 pb-10'}`}>
            {visibleSections.length > 0 ? (
                visibleSections.map((sec) => {
                    const SectionComponent = SECTION_COMPONENTS[sec.id]
                    return <SectionComponent key={sec.id} />
                })
            ) : (
                <div className="max-w-xl mx-auto my-16 px-6 py-10 text-center rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-4">
                    <div className="size-12 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <SlidersHorizontal size={22} />
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        All homepage sections are hidden
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        Use the UI Customizer to turn on the sections you want to see on your homepage.
                    </p>
                    <button
                        type="button"
                        onClick={() => setIsCustomizerOpen(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                    >
                        <SlidersHorizontal size={14} />
                        Customize Sections
                    </button>
                </div>
            )}
        </div>
    )
}

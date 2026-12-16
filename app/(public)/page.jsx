'use client'

import Hero from "@/components/Hero"
import TrustBar from "@/components/TrustBar"
import LatestProducts from "@/components/LatestProducts"
import SpotlightBanners from "@/components/SpotlightBanners"
import PromoBanner from "@/components/PromoBanner"
import BestSelling from "@/components/BestSelling"
import RecentlyViewed from "@/components/RecentlyViewed"
import OurSpecs from "@/components/OurSpec"
import Newsletter from "@/components/Newsletter"

export default function Home() {
    return (
        <div className="space-y-6 sm:space-y-8 pb-10">
            <Hero />
            <TrustBar />
            <LatestProducts />
            <SpotlightBanners />
            <PromoBanner />
            <BestSelling />
            <RecentlyViewed />
            <OurSpecs />
            <Newsletter />
        </div>
    )
}

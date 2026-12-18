'use client'

import React from 'react'
import { ourSpecsData } from '@/assets/assets'
import { ShieldCheck, Truck, Headphones, Sparkles } from 'lucide-react'

export default function OurSpecs() {
    return (
        <div className='max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-4 select-none'>
            {/* Section Header */}
            <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-20 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F0EA] dark:bg-[#22211F] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70] text-xs font-bold uppercase tracking-wider">
                    <Sparkles size={12} className="text-[#9A7D52] dark:text-[#B49A70]" />
                    Guaranteed Excellence
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold text-[#1C1B19] dark:text-[#F0EEE9] tracking-tight">
                    The GoCart Shopping Advantage
                </h2>
                <p className="text-sm text-[#66625B] dark:text-[#B8B4AB] leading-relaxed">
                    Designed for speed, buyer security, and total peace of mind on every single purchase.
                </p>
            </div>

            {/* Feature Cards Grid */}
            <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8'>
                {ourSpecsData.map((spec, index) => {
                    const Icon = spec.icon
                    return (
                        <div 
                            key={index}
                            className='relative pt-10 pb-8 px-8 flex flex-col items-center justify-center w-full text-center bg-white dark:bg-[#22211F] rounded-3xl border border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70] hover:shadow-xl transition-all duration-300 group hover:-translate-y-1'
                        >
                            {/* Floating Top Icon */}
                            <div 
                                className='absolute -top-6 size-12 flex items-center justify-center rounded-2xl bg-[#1C1B19] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] shadow-lg group-hover:scale-110 transition-transform duration-300' 
                            >
                                <Icon size={22} strokeWidth={2.2} />
                            </div>

                            <h3 className='text-[#1C1B19] dark:text-[#F0EEE9] font-bold text-base mt-2 group-hover:text-[#9A7D52] dark:group-hover:text-[#B49A70] transition-colors'>
                                {spec.title}
                            </h3>
                            <p className='text-xs sm:text-sm text-[#66625B] dark:text-[#B8B4AB] mt-2.5 leading-relaxed font-normal'>
                                {spec.description}
                            </p>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

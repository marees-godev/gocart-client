'use client'
import React from 'react'
import toast from 'react-hot-toast';

export default function Banner() {

    const [isOpen, setIsOpen] = React.useState(true);

    const handleClaim = () => {
        setIsOpen(false);
        toast.success('Coupon copied to clipboard!');
        navigator.clipboard.writeText('NEW20');
    };

    return isOpen && (
        <div className="w-full py-1.5 text-xs sm:text-sm text-white bg-gradient-to-r from-black via-neutral-900 to-green-900 border-b border-green-700/50">
            <div className='max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3'>
                <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-green-600 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                        NEW20
                    </span>
                    <p className="font-medium text-slate-100 truncate">Unlock 20% OFF your first order — use code NEW20 at checkout</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                    <button
                        onClick={handleClaim}
                        type="button"
                        className="font-bold text-xs text-neutral-950 bg-green-500 hover:bg-green-400 px-4 py-1.5 rounded-full shadow-xs transition active:scale-95 cursor-pointer max-sm:hidden"
                    >
                        Claim Offer
                    </button>
                    <button
                        onClick={() => setIsOpen(false)}
                        type="button"
                        aria-label="Dismiss offer banner"
                        className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/15 transition cursor-pointer"
                    >
                        <svg width="12" height="12" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <rect y="12.532" width="17.498" height="2.1" rx="1.05" transform="rotate(-45.74 0 12.532)" fill="currentColor" />
                            <rect x="12.533" y="13.915" width="17.498" height="2.1" rx="1.05" transform="rotate(-135.74 12.533 13.915)" fill="currentColor" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
};
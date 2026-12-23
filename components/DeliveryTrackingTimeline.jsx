'use client'

import React from 'react'
import { MapPin, Clock, ShieldCheck, Radio } from 'lucide-react'

export default function DeliveryTrackingTimeline({
    delivery,
    updates,
    wsStatus = 'disconnected',
}) {
    const list = Array.isArray(updates)
        ? updates
        : Array.isArray(delivery?.trackingUpdates)
            ? delivery.trackingUpdates
            : []

    const sorted = [...list].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    )

    return (
        <div className="space-y-2.5">
            {(delivery?.isEstimatedDeliveryGuaranteed || delivery?.estimatedDeliveryNote || wsStatus === 'connected') && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {wsStatus === 'connected' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold border border-emerald-200">
                            <Radio size={11} className="animate-pulse" /> Live Updates
                        </span>
                    )}
                    {delivery?.isEstimatedDeliveryGuaranteed && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200">
                            <ShieldCheck size={11} /> Guaranteed Delivery
                        </span>
                    )}
                    {delivery?.estimatedDeliveryNote && (
                        <span className="text-slate-600 italic">{delivery.estimatedDeliveryNote}</span>
                    )}
                </div>
            )}

            {sorted.length > 0 ? (
                <div className="space-y-2 pl-2 border-l-2 border-emerald-200/80">
                    {sorted.map((item, idx) => (
                        <div key={item.id || `${item.status}-${idx}`} className="relative pl-3 text-xs">
                            <span
                                className={`absolute -left-[5px] top-1.5 size-2 rounded-full ${
                                    idx === 0 ? 'bg-emerald-600 ring-2 ring-emerald-200' : 'bg-slate-300'
                                }`}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-slate-800">
                                    {String(item.status || '').replace(/_/g, ' ')}
                                </span>
                                {item.createdAt && (
                                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                        <Clock size={10} />
                                        {new Date(item.createdAt).toLocaleString()}
                                    </span>
                                )}
                            </div>
                            {item.location && (
                                <p className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                                    <MapPin size={10} className="text-slate-400 shrink-0" />
                                    <span>{item.location}</span>
                                </p>
                            )}
                            {item.notes && (
                                <p className="text-[11px] text-slate-500 mt-0.5">{item.notes}</p>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-[11px] text-slate-400 italic">No tracking checkpoints recorded yet.</p>
            )}
        </div>
    )
}

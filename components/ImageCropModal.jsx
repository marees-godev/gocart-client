'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { X, ZoomIn, ZoomOut, RotateCw, RotateCcw, Check, Crop } from 'lucide-react'

const DEFAULT_ASPECT_OPTIONS = [
    { label: '1:1', value: 1 },
    { label: '4:3', value: 4 / 3 },
    { label: '16:9', value: 16 / 9 },
]

export default function ImageCropModal({
    file,
    title = 'Crop Image',
    shape = 'rect', // 'rect' | 'circle'
    aspect = 1,
    aspectOptions = null,
    outputWidth = 800,
    onCancel,
    onCrop,
}) {
    const [imageSrc, setImageSrc] = useState(null)
    const [imgNatural, setImgNatural] = useState({ width: 0, height: 0 })
    const [zoom, setZoom] = useState(1)
    const [rotation, setRotation] = useState(0)
    const [offset, setOffset] = useState({ x: 0, y: 0 })
    const [activeAspect, setActiveAspect] = useState(aspect)
    const [isDragging, setIsDragging] = useState(false)
    const [processing, setProcessing] = useState(false)

    const dragStartRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 })
    const imgRef = useRef(null)

    const frameWidth = 300
    const frameHeight = activeAspect ? Math.round(frameWidth / activeAspect) : 300

    useEffect(() => {
        if (!file) return
        if (typeof file === 'string') {
            setImageSrc(file)
            return
        }
        const url = URL.createObjectURL(file)
        setImageSrc(url)
        return () => URL.revokeObjectURL(url)
    }, [file])

    useEffect(() => {
        setZoom(1)
        setRotation(0)
        setOffset({ x: 0, y: 0 })
    }, [file])

    useEffect(() => {
        const handleKey = (e) => {
            if (e.key === 'Escape') onCancel?.()
        }
        window.addEventListener('keydown', handleKey)
        return () => window.removeEventListener('keydown', handleKey)
    }, [onCancel])

    const handleImageLoad = (e) => {
        const { naturalWidth, naturalHeight } = e.currentTarget
        setImgNatural({ width: naturalWidth, height: naturalHeight })
    }

    // Compute base scale so image covers the crop frame at zoom = 1
    const getBaseScale = useCallback(() => {
        if (!imgNatural.width || !imgNatural.height) return 1
        const isRotated90 = Math.abs(rotation % 180) === 90
        const w = isRotated90 ? imgNatural.height : imgNatural.width
        const h = isRotated90 ? imgNatural.width : imgNatural.height
        return Math.max(frameWidth / w, frameHeight / h)
    }, [imgNatural, rotation, frameWidth, frameHeight])

    const handlePointerDown = (e) => {
        e.preventDefault()
        setIsDragging(true)
        dragStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            offsetX: offset.x,
            offsetY: offset.y,
        }
        e.currentTarget.setPointerCapture?.(e.pointerId)
    }

    const handlePointerMove = (e) => {
        if (!isDragging) return
        const dx = e.clientX - dragStartRef.current.x
        const dy = e.clientY - dragStartRef.current.y
        setOffset({
            x: dragStartRef.current.offsetX + dx,
            y: dragStartRef.current.offsetY + dy,
        })
    }

    const handlePointerUp = () => {
        setIsDragging(false)
    }

    const handleApplyCrop = async () => {
        if (!imgRef.current || !imgNatural.width) return
        setProcessing(true)
        try {
            const targetW = outputWidth
            const targetH = activeAspect ? Math.round(outputWidth / activeAspect) : outputWidth
            const canvas = document.createElement('canvas')
            canvas.width = targetW
            canvas.height = targetH
            const ctx = canvas.getContext('2d')
            if (!ctx) return

            ctx.fillStyle = '#ffffff'
            ctx.fillRect(0, 0, targetW, targetH)

            const baseScale = getBaseScale()
            const totalScale = baseScale * zoom
            const outputRatio = targetW / frameWidth

            ctx.save()
            ctx.translate(targetW / 2 + offset.x * outputRatio, targetH / 2 + offset.y * outputRatio)
            ctx.rotate((rotation * Math.PI) / 180)
            ctx.scale(totalScale * outputRatio, totalScale * outputRatio)
            ctx.drawImage(
                imgRef.current,
                -imgNatural.width / 2,
                -imgNatural.height / 2,
                imgNatural.width,
                imgNatural.height
            )
            ctx.restore()

            const blob = await new Promise((resolve) =>
                canvas.toBlob(resolve, 'image/jpeg', 0.92)
            )
            if (!blob) return

            const originalName = typeof file === 'object' && file?.name
                ? file.name.replace(/\.[^.]+$/, '.jpg')
                : `cropped-${Date.now()}.jpg`
            const croppedFile = new File([blob], originalName, { type: 'image/jpeg' })
            const previewUrl = URL.createObjectURL(blob)
            onCrop?.(croppedFile, previewUrl)
        } finally {
            setProcessing(false)
        }
    }

    const handleUseOriginal = () => {
        if (!file) return
        if (typeof file === 'string') {
            onCancel?.()
            return
        }
        const previewUrl = URL.createObjectURL(file)
        onCrop?.(file, previewUrl)
    }

    const baseScale = getBaseScale()
    const displayScale = baseScale * zoom

    return (
        <div
            className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => onCancel?.()}
            role="dialog"
            aria-modal="true"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-150"
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Crop size={17} />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-900">{title}</h3>
                            <p className="text-[11px] text-slate-500">Drag to reposition • Use slider to zoom</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => onCancel?.()}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                        aria-label="Close cropper"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Aspect Ratio Pills (optional) */}
                {Array.isArray(aspectOptions) && aspectOptions.length > 0 && (
                    <div className="flex items-center justify-center gap-2">
                        {aspectOptions.map((opt) => (
                            <button
                                key={opt.label}
                                type="button"
                                onClick={() => {
                                    setActiveAspect(opt.value)
                                    setOffset({ x: 0, y: 0 })
                                }}
                                className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                                    activeAspect === opt.value
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                )}

                {/* Crop Viewport */}
                <div className="flex items-center justify-center bg-slate-950 rounded-2xl p-4 overflow-hidden select-none">
                    <div
                        style={{ width: `${frameWidth}px`, height: `${frameHeight}px` }}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        className={`relative overflow-hidden bg-slate-900 border-2 border-white/80 shadow-lg touch-none ${
                            isDragging ? 'cursor-grabbing' : 'cursor-grab'
                        } ${shape === 'circle' ? 'rounded-full' : 'rounded-xl'}`}
                    >
                        {imageSrc && (
                            <img
                                ref={imgRef}
                                src={imageSrc}
                                alt="Crop preview"
                                onLoad={handleImageLoad}
                                draggable={false}
                                style={{
                                    position: 'absolute',
                                    left: '50%',
                                    top: '50%',
                                    maxWidth: 'none',
                                    maxHeight: 'none',
                                    transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${displayScale})`,
                                    transformOrigin: 'center center',
                                }}
                            />
                        )}
                    </div>
                </div>

                {/* Zoom & Rotate Controls */}
                <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-2.5">
                    <ZoomOut size={15} className="text-slate-400 shrink-0" />
                    <input
                        type="range"
                        min={1}
                        max={3}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(parseFloat(e.target.value))}
                        className="flex-1 accent-emerald-600 cursor-pointer"
                        aria-label="Zoom level"
                    />
                    <ZoomIn size={15} className="text-slate-400 shrink-0" />

                    <div className="h-5 w-px bg-slate-200 mx-1" />

                    <button
                        type="button"
                        onClick={() => setRotation((r) => (r + 90) % 360)}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition cursor-pointer"
                        title="Rotate 90°"
                    >
                        <RotateCw size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setZoom(1)
                            setRotation(0)
                            setOffset({ x: 0, y: 0 })
                        }}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition cursor-pointer"
                        title="Reset"
                    >
                        <RotateCcw size={15} />
                    </button>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2 pt-1">
                    {typeof file !== 'string' ? (
                        <button
                            type="button"
                            onClick={handleUseOriginal}
                            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                        >
                            Skip Crop (Use Original)
                        </button>
                    ) : (
                        <div />
                    )}
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => onCancel?.()}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={processing || !imgNatural.width}
                            onClick={handleApplyCrop}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition active:scale-95 disabled:opacity-50 cursor-pointer"
                        >
                            <Check size={14} />
                            {processing ? 'Cropping...' : 'Apply Crop'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

export { DEFAULT_ASPECT_OPTIONS }

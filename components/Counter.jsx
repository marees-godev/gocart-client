'use client'
import { addToCart, removeFromCart } from "@/lib/features/cart/cartSlice";
import { enqueueCartSync } from "@/lib/features/cart/cartSync";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { graphqlRequest } from "@/lib/apiClient";
import { ADD_TO_CART_MUTATION, REMOVE_FROM_CART_MUTATION } from "@/lib/graphql/cart";
import { PulseConfirm, usePulseConfirm } from "./motion";
import { NUMERIC_LIMITS } from "@/lib/numericLimits";

const Counter = ({ productId, variantId = null, maxStock = null }) => {

    const { cartItems, items } = useSelector(state => state.cart);
    const { isAuthenticated, user } = useSelector(state => state.auth);
    const { pulsing, trigger: triggerPulse } = usePulseConfirm();

    const dispatch = useDispatch();
    const router = useRouter();

    const normVariantId = variantId ? String(variantId) : null
    const matchedItem = Array.isArray(items)
        ? items.find((it) => String(it.productId) === String(productId) && (it.variantId ? String(it.variantId) : null) === normVariantId)
        : null
    const currentQty = matchedItem ? matchedItem.quantity : (cartItems[productId] || 0)
    const effectiveMax = typeof maxStock === 'number' && maxStock > 0
        ? Math.min(NUMERIC_LIMITS.CART_MAX_QUANTITY, maxStock)
        : NUMERIC_LIMITS.CART_MAX_QUANTITY

    const addToCartHandler = () => {
        if (currentQty >= effectiveMax) {
            toast.error(`Maximum ${effectiveMax} units allowed per item`)
            return
        }
        triggerPulse()
        // Optimistic UI update for both guests and authenticated users
        dispatch(addToCart({ productId, variantId: normVariantId }))

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                    input: {
                        productId: String(productId),
                        ...(normVariantId ? { variantId: normVariantId } : {}),
                        quantity: 1,
                    },
                })
                return res?.addToCart
            })
        }
    }

    const removeFromCartHandler = () => {
        triggerPulse()
        // Optimistic UI update
        dispatch(removeFromCart({ productId, variantId: normVariantId }))

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                if (currentQty <= 1) {
                    const res = await graphqlRequest(REMOVE_FROM_CART_MUTATION, {
                        productId: String(productId),
                        ...(normVariantId ? { variantId: normVariantId } : {}),
                        userId: user?.id ? String(user.id) : undefined,
                    })
                    return res?.removeFromCart
                }
                const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                    input: {
                        productId: String(productId),
                        ...(normVariantId ? { variantId: normVariantId } : {}),
                        quantity: -1,
                    },
                }).catch(() => null)
                return res?.addToCart
            })
        }
    }

    return (
        <PulseConfirm active={pulsing}>
            <div className="inline-flex items-center gap-1 sm:gap-2 px-1.5 py-1 rounded-xl border border-[#E4DFD6] dark:border-[#393630] bg-[#F3F0EA] dark:bg-[#2C2A26] max-sm:text-sm text-[#1C1B19] dark:text-[#F0EEE9]">
                <button
                    type="button"
                    onClick={removeFromCartHandler}
                    aria-label="Decrease quantity"
                    className="size-8 sm:size-7 rounded-lg bg-white dark:bg-[#22211F] hover:bg-[#FAF8F4] dark:hover:bg-[#393630] border border-[#E4DFD6] dark:border-[#393630] text-[#1C1B19] dark:text-[#F0EEE9] flex items-center justify-center font-bold select-none cursor-pointer motion-press"
                >
                    -
                </button>
                <p className="min-w-[24px] text-center font-bold text-[#1C1B19] dark:text-[#F0EEE9]">{currentQty}</p>
                <button
                    type="button"
                    onClick={addToCartHandler}
                    disabled={currentQty >= effectiveMax}
                    aria-label="Increase quantity"
                    title={currentQty >= effectiveMax ? `Max ${effectiveMax} units` : "Increase quantity"}
                    className="size-8 sm:size-7 rounded-lg bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] disabled:opacity-45 disabled:cursor-not-allowed text-[#FAF8F4] dark:text-[#171716] flex items-center justify-center font-bold select-none cursor-pointer motion-press"
                >
                    +
                </button>
            </div>
        </PulseConfirm>
    )
}

export default Counter

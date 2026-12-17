'use client'
import { addToCart, removeFromCart } from "@/lib/features/cart/cartSlice";
import { enqueueCartSync } from "@/lib/features/cart/cartSync";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { graphqlRequest } from "@/lib/apiClient";
import { ADD_TO_CART_MUTATION, REMOVE_FROM_CART_MUTATION } from "@/lib/graphql/cart";
import { PulseConfirm, usePulseConfirm } from "./motion";

const Counter = ({ productId, variantId = null }) => {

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

    const addToCartHandler = () => {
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
            <div className="inline-flex items-center gap-1 sm:gap-2 px-1.5 py-1 rounded-xl border border-slate-200 bg-slate-50/70 max-sm:text-sm text-slate-700">
                <button
                    type="button"
                    onClick={removeFromCartHandler}
                    aria-label="Decrease quantity"
                    className="size-8 sm:size-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-200/70 flex items-center justify-center font-bold select-none cursor-pointer motion-press"
                >
                    -
                </button>
                <p className="min-w-[24px] text-center font-bold text-slate-800">{currentQty}</p>
                <button
                    type="button"
                    onClick={addToCartHandler}
                    aria-label="Increase quantity"
                    className="size-8 sm:size-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center font-bold select-none cursor-pointer motion-press"
                >
                    +
                </button>
            </div>
        </PulseConfirm>
    )
}

export default Counter

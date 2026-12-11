'use client'
import { addToCart, removeFromCart } from "@/lib/features/cart/cartSlice";
import { enqueueCartSync } from "@/lib/features/cart/cartSync";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { graphqlRequest } from "@/lib/apiClient";
import { ADD_TO_CART_MUTATION, REMOVE_FROM_CART_MUTATION } from "@/lib/graphql/cart";

const Counter = ({ productId, variantId = null }) => {

    const { cartItems, items } = useSelector(state => state.cart);
    const { isAuthenticated, user } = useSelector(state => state.auth);

    const dispatch = useDispatch();
    const router = useRouter();

    const normVariantId = variantId ? String(variantId) : null
    const matchedItem = Array.isArray(items)
        ? items.find((it) => String(it.productId) === String(productId) && (it.variantId ? String(it.variantId) : null) === normVariantId)
        : null
    const currentQty = matchedItem ? matchedItem.quantity : (cartItems[productId] || 0)

    const addToCartHandler = () => {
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
        <div className="inline-flex items-center gap-1 sm:gap-3 px-3 py-1 rounded border border-slate-200 max-sm:text-sm text-slate-600">
            <button onClick={removeFromCartHandler} className="p-1 select-none cursor-pointer">-</button>
            <p className="p-1">{currentQty}</p>
            <button onClick={addToCartHandler} className="p-1 select-none cursor-pointer">+</button>
        </div>
    )
}

export default Counter

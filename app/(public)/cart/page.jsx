'use client'
import Counter from "@/components/Counter";
import OrderSummary from "@/components/OrderSummary";
import PageTitle from "@/components/PageTitle";
import { promptLoginModal } from "@/components/AuthModalContext";
import { deleteItemFromCart, clearCart, setCart } from "@/lib/features/cart/cartSlice";
import { Trash2Icon, LogIn, ShoppingCart, ArrowRight, UserCheck, Sparkles, CheckCircle2, XCircle, Clock, Package, MapPin, Truck, CreditCard } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { assets } from "@/assets/assets";
import { useCurrency } from "@/lib/features/currency/useCurrency";
import { graphqlRequest } from "@/lib/apiClient";
import { REMOVE_FROM_CART_MUTATION, CLEAR_CART_MUTATION } from "@/lib/graphql/cart";
import { GET_PRODUCT_QUERY } from "@/lib/graphql/product";
import { normalizeProduct } from "@/lib/features/product/productSlice";

export default function Cart() {
    const { formatPrice } = useCurrency();

    const { cartItems, items: cartItemList } = useSelector(state => state.cart);
    const { isAuthenticated, user } = useSelector(state => state.auth);
    const products = useSelector(state => state.product.list);

    const dispatch = useDispatch();

    const [cartArray, setCartArray] = useState([]);
    const [totalPrice, setTotalPrice] = useState(0);
    const [orderOutcome, setOrderOutcome] = useState(null);
    const [fetchedCartProducts, setFetchedCartProducts] = useState({});
    const [loadingMissing, setLoadingMissing] = useState(false);

    // Fetch any cart items that aren't in the Redux product slice (e.g. beyond first 100 catalog items)
    useEffect(() => {
        const cartIds = Object.keys(cartItems || {});
        if (cartIds.length === 0) return;
        const missingIds = cartIds.filter(
            (id) =>
                !products.some((p) => String(p.id) === String(id)) &&
                !fetchedCartProducts[String(id)]
        );
        if (missingIds.length === 0) return;

        let cancelled = false;
        setLoadingMissing(true);
        Promise.allSettled(
            missingIds.map((id) => graphqlRequest(GET_PRODUCT_QUERY, { id: String(id) }))
        )
            .then((results) => {
                if (cancelled) return;
                const nextMap = {};
                results.forEach((res, idx) => {
                    if (res.status === 'fulfilled' && res.value?.product) {
                        const normalized = normalizeProduct(res.value.product);
                        if (normalized) {
                            nextMap[String(missingIds[idx])] = normalized;
                        }
                    }
                });
                if (Object.keys(nextMap).length > 0) {
                    setFetchedCartProducts((prev) => ({ ...prev, ...nextMap }));
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingMissing(false);
            });

        return () => {
            cancelled = true;
        };
    }, [cartItems, products]);

    const createCartArray = () => {
        let runningTotal = 0;
        const nextArray = [];

        if (Array.isArray(cartItemList) && cartItemList.length > 0) {
            for (const cartRow of cartItemList) {
                const product =
                    products.find((p) => String(p.id) === String(cartRow.productId)) ||
                    fetchedCartProducts[String(cartRow.productId)];
                if (product) {
                    const matchedVariant = cartRow.variantId && Array.isArray(product.variants)
                        ? product.variants.find((v) => String(v.id) === String(cartRow.variantId))
                        : null;
                    const effectivePrice = Number(cartRow.unitPrice) || Number(matchedVariant?.price) || Number(product.price) || 0;
                    const qty = Number(cartRow.quantity) || 0;
                    if (qty > 0) {
                        nextArray.push({
                            ...product,
                            variantId: cartRow.variantId || null,
                            variantName: matchedVariant?.name || null,
                            price: effectivePrice,
                            quantity: qty,
                        });
                        runningTotal += effectivePrice * qty;
                    }
                }
            }
        } else {
            for (const [key, value] of Object.entries(cartItems || {})) {
                const product =
                    products.find((p) => String(p.id) === String(key)) ||
                    fetchedCartProducts[String(key)];
                if (product) {
                    nextArray.push({
                        ...product,
                        variantId: null,
                        variantName: null,
                        quantity: value,
                    });
                    runningTotal += (Number(product.price) || 0) * (Number(value) || 0);
                }
            }
        }
        setTotalPrice(runningTotal);
        setCartArray(nextArray);
    };

    const handleDeleteItemFromCart = async (productId, variantId = null) => {
        dispatch(deleteItemFromCart({ productId, variantId }));
        if (isAuthenticated) {
            try {
                const res = await graphqlRequest(REMOVE_FROM_CART_MUTATION, {
                    productId: String(productId),
                    ...(variantId ? { variantId: String(variantId) } : {}),
                    userId: user?.id ? String(user.id) : undefined,
                });
                if (res?.removeFromCart) {
                    dispatch(setCart(res.removeFromCart));
                }
            } catch (err) {
                console.warn('Backend removeFromCart notice:', err);
            }
        }
    };

    const handleClearCart = async () => {
        dispatch(clearCart());
        if (isAuthenticated) {
            try {
                await graphqlRequest(CLEAR_CART_MUTATION, {
                    userId: user?.id ? String(user.id) : undefined,
                });
            } catch (err) {
                console.warn('Backend clearCart notice:', err);
            }
        }
    };

    useEffect(() => {
        createCartArray();
    }, [cartItems, cartItemList, products, fetchedCartProducts]);

    return (
        <>
            {orderOutcome ? (
                <div className="min-h-[75vh] mx-6 py-10 flex items-center justify-center text-slate-800">
                    <div className="w-full max-w-2xl bg-white border border-slate-200/90 rounded-3xl shadow-lg p-6 sm:p-8 space-y-6">
                        {/* Status Header */}
                        <div className="flex flex-col items-center text-center space-y-3">
                            <div
                                className={`w-16 h-16 rounded-2xl flex items-center justify-center border ${
                                    orderOutcome.status === 'success'
                                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                                        : orderOutcome.status === 'pending'
                                        ? 'bg-amber-50 text-amber-600 border-amber-200'
                                        : 'bg-rose-50 text-rose-600 border-rose-200'
                                }`}
                            >
                                {orderOutcome.status === 'success' ? (
                                    <CheckCircle2 size={34} />
                                ) : orderOutcome.status === 'pending' ? (
                                    <Clock size={34} />
                                ) : (
                                    <XCircle size={34} />
                                )}
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-slate-900">
                                    {orderOutcome.status === 'success'
                                        ? 'Order Placed Successfully!'
                                        : orderOutcome.status === 'pending'
                                        ? 'Order Created — Payment Pending'
                                        : 'Order Could Not Be Completed'}
                                </h1>
                                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                                    {orderOutcome.status === 'success'
                                        ? 'Thank you for shopping with GoCart. Your order has been confirmed and is being prepared.'
                                        : orderOutcome.message || 'Something went wrong while placing your order.'}
                                </p>
                            </div>
                        </div>

                        {/* Order Details Summary */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-xs">
                            <div>
                                <p className="text-slate-400 font-medium">Order Number</p>
                                <p className="font-bold text-slate-800 mt-0.5 font-mono truncate">
                                    {orderOutcome.order?.orderNumber
                                        ? `#${orderOutcome.order.orderNumber}`
                                        : orderOutcome.order?.id
                                        ? `#${String(orderOutcome.order.id).slice(0, 8)}`
                                        : 'Not Created'}
                                </p>
                            </div>
                            <div>
                                <p className="text-slate-400 font-medium flex items-center gap-1">
                                    <CreditCard size={12} /> Payment
                                </p>
                                <p className="font-bold text-slate-800 mt-0.5">
                                    {orderOutcome.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Razorpay'}
                                </p>
                            </div>
                            <div>
                                <p className="text-slate-400 font-medium flex items-center gap-1">
                                    <Truck size={12} /> Delivery
                                </p>
                                <p className="font-bold text-slate-800 mt-0.5 truncate">
                                    {orderOutcome.deliveryPartner?.name || 'Standard Delivery'}
                                </p>
                            </div>
                            <div>
                                <p className="text-slate-400 font-medium">Total Amount</p>
                                <p className="font-bold text-emerald-700 mt-0.5">
                                    {formatPrice(orderOutcome.order?.totalAmount ?? orderOutcome.totalAmount ?? 0)}
                                </p>
                            </div>
                        </div>

                        {/* Shipping Address */}
                        {orderOutcome.shippingAddress && (
                            <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50/60 border border-slate-200/70 rounded-2xl px-4 py-3">
                                <MapPin size={15} className="text-slate-400 shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-semibold text-slate-800">
                                        {orderOutcome.shippingAddress.name}
                                    </span>
                                    {' — '}
                                    {[
                                        orderOutcome.shippingAddress.street,
                                        orderOutcome.shippingAddress.city,
                                        orderOutcome.shippingAddress.state,
                                        orderOutcome.shippingAddress.zip,
                                    ]
                                        .filter(Boolean)
                                        .join(', ')}
                                </div>
                            </div>
                        )}

                        {/* Ordered Items with Product Images */}
                        {orderOutcome.items?.length > 0 && (
                            <div className="space-y-2.5">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                    Order Items ({orderOutcome.items.length})
                                </p>
                                <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                                    {orderOutcome.items.map((item, idx) => (
                                        <div key={item.id || idx} className="flex items-center justify-between gap-3 p-3.5 bg-white">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <Link
                                                    href={`/product/${item.id}`}
                                                    className="flex items-center justify-center bg-[#F7F5F0] dark:bg-[#EAE5DC] border border-[#E4DFD6] dark:border-[#393630] size-14 rounded-xl p-1 shrink-0 overflow-hidden hover:border-[#B49A70] transition"
                                                >
                                                    <Image
                                                        src={item.image || assets.product_img1}
                                                        alt={item.name || 'Product'}
                                                        width={48}
                                                        height={48}
                                                        className="w-full h-full object-contain mix-blend-multiply"
                                                        unoptimized
                                                    />
                                                </Link>
                                                <div className="min-w-0">
                                                    <Link
                                                        href={`/product/${item.id}`}
                                                        className="text-sm font-semibold text-slate-800 hover:text-emerald-700 transition truncate block"
                                                    >
                                                        {item.name}
                                                    </Link>
                                                    <p className="text-xs text-slate-500">
                                                        {item.category ? `${item.category} • ` : ''}Qty: {item.quantity}
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="text-sm font-bold text-slate-800 shrink-0">
                                                {formatPrice(item.price * item.quantity)}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Action Buttons */}
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                            <Link
                                href="/orders"
                                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm shadow-sm transition active:scale-95"
                            >
                                <Package size={16} /> Go to My Orders
                            </Link>
                            {orderOutcome.status === 'error' && cartArray.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => setOrderOutcome(null)}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition cursor-pointer"
                                >
                                    Back to Cart & Retry
                                </button>
                            ) : (
                                <Link
                                    href="/shop"
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition"
                                >
                                    Continue Shopping <ArrowRight size={15} />
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            ) : (cartArray.length > 0 || loadingMissing) ? (
                <div className="min-h-screen max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 pb-16 text-[#1C1B19] dark:text-[#F0EEE9]">
                    <div className="w-full">
                        {/* Guest Notice Banner */}
                        {!isAuthenticated && (
                            <div className="mt-4 p-3.5 rounded-xl bg-[#F3F0EA] dark:bg-[#22211F] border border-[#E4DFD6] dark:border-[#393630] flex items-center justify-between text-xs text-[#66625B] dark:text-[#B8B4AB]">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-1.5 rounded-lg bg-white dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#9A7D52] dark:text-[#B49A70]">
                                        <Sparkles size={14} />
                                    </div>
                                    <span>
                                        You are currently <strong className="text-[#1C1B19] dark:text-[#F0EEE9]">browsing as a guest</strong>. Your items are saved in this browser.
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => promptLoginModal('Sign in to your account')}
                                    className="px-3.5 py-1.5 bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] font-semibold rounded-lg text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0 ml-3"
                                >
                                    <LogIn size={13} /> Sign In
                                </button>
                            </div>
                        )}

                        {/* Title */}
                        <PageTitle heading="My Bag" text={`${cartArray.length} ${cartArray.length === 1 ? 'item' : 'items'} in your bag`} linkText="Add more" />

                        <div className="flex items-start justify-between gap-6 lg:gap-8 max-lg:flex-col">
                            {/* Structured Cart Items Card */}
                            <div className="w-full flex-1 bg-white dark:bg-[#22211F] border border-[#E4DFD6] dark:border-[#393630] rounded-2xl overflow-hidden">
                                {/* Desktop Table Header */}
                                <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-5 py-3.5 bg-[#F3F0EA] dark:bg-[#2C2A26] border-b border-[#E4DFD6] dark:border-[#393630] text-[11px] font-semibold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB]">
                                    <div className="col-span-6">Product</div>
                                    <div className="col-span-3 text-center">Quantity</div>
                                    <div className="col-span-2 text-right">Total</div>
                                    <div className="col-span-1 text-right">Action</div>
                                </div>

                                {/* Cart Item Rows */}
                                <div className="divide-y divide-[#E4DFD6] dark:divide-[#393630]">
                                    {cartArray.map((item, index) => (
                                        <div
                                            key={`${item.id}-${item.variantId || 'base'}-${index}`}
                                            className="p-4 sm:px-5 sm:py-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center"
                                        >
                                            {/* Product Info */}
                                            <div className="sm:col-span-6 flex items-center gap-3.5 min-w-0">
                                                <Link
                                                    href={`/product/${item.id}`}
                                                    className="flex items-center justify-center bg-[#FAF8F4] dark:bg-[#F3F0EA] border border-[#E4DFD6] dark:border-[#393630] size-20 rounded-xl p-2 shrink-0 overflow-hidden hover:border-[#9A7D52] dark:hover:border-[#B49A70] transition"
                                                >
                                                    <Image
                                                        src={(Array.isArray(item.images) && item.images[0]) || item.imageUrl || assets.product_img1}
                                                        className="w-full h-full object-contain"
                                                        alt={item.name || ""}
                                                        width={72}
                                                        height={72}
                                                        unoptimized
                                                    />
                                                </Link>
                                                <div className="min-w-0 flex-1 space-y-1">
                                                    <Link
                                                        href={`/product/${item.id}`}
                                                        className="text-sm font-semibold text-[#1C1B19] dark:text-[#F0EEE9] hover:text-[#9A7D52] dark:hover:text-[#B49A70] transition line-clamp-2 block"
                                                    >
                                                        {item.name}
                                                    </Link>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        {item.variantName && (
                                                            <span className="text-[11px] font-medium text-[#9A7D52] dark:text-[#B49A70] bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] px-2 py-0.5 rounded-md">
                                                                {item.variantName}
                                                            </span>
                                                        )}
                                                        {item.category && (
                                                            <span className="text-xs text-[#66625B] dark:text-[#B8B4AB]">
                                                                {typeof item.category === 'string' ? item.category : item.category?.name}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs font-medium text-[#66625B] dark:text-[#B8B4AB]">
                                                        {formatPrice(item.price)} each
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Quantity & Mobile Total/Remove */}
                                            <div className="sm:col-span-3 flex items-center justify-between sm:justify-center">
                                                <Counter productId={item.id} variantId={item.variantId || null} />
                                                <div className="flex items-center gap-3 sm:hidden">
                                                    <span className="font-semibold text-sm text-[#1C1B19] dark:text-[#F0EEE9]">
                                                        {formatPrice(item.price * item.quantity)}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteItemFromCart(item.id, item.variantId || null)}
                                                        className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 p-2 rounded-lg transition cursor-pointer"
                                                        title="Remove item"
                                                    >
                                                        <Trash2Icon size={16} />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Desktop Line Total */}
                                            <div className="hidden sm:block sm:col-span-2 text-right font-semibold text-sm text-[#1C1B19] dark:text-[#F0EEE9]">
                                                {formatPrice(item.price * item.quantity)}
                                            </div>

                                            {/* Desktop Remove */}
                                            <div className="hidden sm:flex sm:col-span-1 justify-end">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteItemFromCart(item.id, item.variantId || null)}
                                                    className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 p-2 rounded-lg transition cursor-pointer"
                                                    title="Remove item"
                                                >
                                                    <Trash2Icon size={17} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Card Footer */}
                                <div className="flex justify-between items-center px-5 py-3.5 bg-[#FAF8F4] dark:bg-[#2C2A26] border-t border-[#E4DFD6] dark:border-[#393630]">
                                    <Link href="/shop" className="text-xs text-[#9A7D52] dark:text-[#B49A70] hover:underline font-medium inline-flex items-center gap-1">
                                        ← Continue Shopping
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={handleClearCart}
                                        className="text-xs text-white bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 border border-rose-700 dark:border-rose-500 font-bold inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl shadow-xs transition cursor-pointer"
                                    >
                                        <Trash2Icon size={14} /> Clear entire bag
                                    </button>
                                </div>
                            </div>

                            <OrderSummary totalPrice={totalPrice} items={cartArray} onOrderComplete={setOrderOutcome} />
                        </div>
                    </div>
                </div>
            ) : (
                <div className="min-h-[75vh] mx-6 flex flex-col items-center justify-center text-center px-4">
                    <div className="w-16 h-16 rounded-full bg-[#F3F0EA] dark:bg-[#22211F] border border-[#E4DFD6] dark:border-[#393630] flex items-center justify-center mb-4 text-[#9A7D52] dark:text-[#B49A70]">
                        <ShoppingCart size={28} />
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1B19] dark:text-[#F0EEE9]">Your bag is empty</h1>
                    <p className="text-[#66625B] dark:text-[#B8B4AB] text-sm mt-2 max-w-md">
                        Looks like you haven't added anything to your bag yet. Explore our collection!
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                        <Link
                            href="/shop"
                            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] font-medium rounded-lg text-sm transition cursor-pointer"
                        >
                            Browse Products <ArrowRight size={16} />
                        </Link>
                        {!isAuthenticated && (
                            <button
                                type="button"
                                onClick={() => promptLoginModal('Sign in to your account')}
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F3F0EA] dark:bg-[#22211F] hover:bg-[#E4DFD6] dark:hover:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] text-[#1C1B19] dark:text-[#F0EEE9] font-medium rounded-lg text-sm transition cursor-pointer"
                            >
                                <LogIn size={15} /> Sign In
                            </button>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}

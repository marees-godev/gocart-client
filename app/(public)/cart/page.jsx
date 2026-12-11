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
                                                    className="flex items-center justify-center bg-slate-50 border border-slate-200/80 size-14 rounded-xl p-1 shrink-0 overflow-hidden hover:border-emerald-300 transition"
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
                <div className="min-h-screen max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 text-slate-800">
                    <div className="w-full">
                        {/* Guest Notice Banner */}
                        {!isAuthenticated && (
                            <div className="mt-4 p-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-green-50 to-teal-50 border border-green-200/70 flex items-center justify-between text-xs text-slate-700 shadow-xs">
                                <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-lg bg-green-100 text-green-700">
                                        <Sparkles size={14} />
                                    </div>
                                    <span>
                                        You are currently <strong>browsing as a guest</strong>. Your items are saved in this browser.
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => promptLoginModal('Sign in to your account')}
                                    className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition active:scale-95 cursor-pointer flex items-center gap-1.5 shadow-xs shrink-0 ml-3"
                                >
                                    <LogIn size={13} /> Sign In
                                </button>
                            </div>
                        )}

                        {/* Title */}
                        <PageTitle heading="My Cart" text="items in your cart" linkText="Add more" />

                        <div className="flex items-start justify-between gap-5 max-lg:flex-col">
                            <div className="w-full max-w-4xl">
                                <table className="w-full text-slate-600 table-auto">
                                    <thead>
                                        <tr className="max-sm:text-sm">
                                            <th className="text-left">Product</th>
                                            <th>Quantity</th>
                                            <th>Total Price</th>
                                            <th className="max-md:hidden">Remove</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {cartArray.map((item, index) => (
                                            <tr key={index} className="space-x-2">
                                                <td className="flex gap-3 my-4">
                                                    <Link
                                                        href={`/product/${item.id}`}
                                                        className="flex items-center justify-center bg-white border border-slate-200/80 size-18 rounded-xl p-1.5 shadow-2xs shrink-0 overflow-hidden hover:border-emerald-400 transition"
                                                    >
                                                        <Image 
                                                            src={(Array.isArray(item.images) && item.images[0]) || item.imageUrl || assets.product_img1} 
                                                            className="w-full h-full object-contain mix-blend-multiply" 
                                                            alt={item.name || ""} 
                                                            width={60} 
                                                            height={60} 
                                                            unoptimized 
                                                        />
                                                    </Link>
                                                    <div>
                                                        <Link
                                                            href={`/product/${item.id}`}
                                                            className="max-sm:text-sm font-medium text-slate-800 hover:text-emerald-700 hover:underline transition block"
                                                        >
                                                            {item.name}
                                                        </Link>
                                                        {item.variantName && (
                                                            <p className="text-[11px] font-medium text-emerald-700 bg-emerald-50 inline-block px-2 py-0.5 rounded-full mt-0.5">
                                                                {item.variantName}
                                                            </p>
                                                        )}
                                                        <p className="text-xs text-slate-500">{item.category}</p>
                                                        <p className="text-slate-700 font-medium">{formatPrice(item.price)}</p>
                                                    </div>
                                                </td>
                                                <td className="text-center">
                                                    <Counter productId={item.id} variantId={item.variantId || null} />
                                                </td>
                                                <td className="text-center font-medium">{formatPrice(item.price * item.quantity)}</td>
                                                <td className="text-center max-md:hidden">
                                                    <button 
                                                        onClick={() => handleDeleteItemFromCart(item.id, item.variantId || null)} 
                                                        className="text-red-500 hover:bg-red-50 p-2.5 rounded-full active:scale-95 transition-all cursor-pointer"
                                                        title="Remove item"
                                                    >
                                                        <Trash2Icon size={18} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                <div className="flex justify-between items-center mt-4 pt-3 border-t border-slate-100">
                                    <Link href="/shop" className="text-xs text-indigo-600 hover:text-indigo-700 font-medium inline-flex items-center gap-1">
                                        ← Continue Shopping
                                    </Link>
                                    <button
                                        onClick={handleClearCart}
                                        className="text-xs text-red-500 hover:text-red-700 font-medium inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-red-50 transition cursor-pointer"
                                    >
                                        <Trash2Icon size={14} /> Clear entire cart
                                    </button>
                                </div>
                            </div>
                            <OrderSummary totalPrice={totalPrice} items={cartArray} onOrderComplete={setOrderOutcome} />
                        </div>
                    </div>
                </div>
            ) : (
                <div className="min-h-[75vh] mx-6 flex flex-col items-center justify-center text-center px-4">
                    <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4 text-slate-400">
                        <ShoppingCart size={28} />
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-700">Your cart is empty</h1>
                    <p className="text-slate-400 text-sm mt-2 max-w-md">
                        Looks like you haven't added anything to your cart yet. Explore our marketplace!
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                        <Link
                            href="/shop"
                            className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-full text-sm transition cursor-pointer"
                        >
                            Browse Products <ArrowRight size={16} />
                        </Link>
                        {!isAuthenticated && (
                            <button
                                type="button"
                                onClick={() => promptLoginModal('Sign in to your account')}
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-full text-sm transition cursor-pointer"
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

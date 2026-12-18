import { 
    PlusIcon, 
    MapPin, 
    ChevronDown, 
    Truck, 
    CreditCard, 
    Banknote, 
    CheckCircle2, 
    Loader2, 
    XIcon,
    Lock,
    Sparkles,
    Tag
} from 'lucide-react';
import React, { useState, useEffect } from 'react';
import AddressModal, { resolveUserId } from './AddressModal';
import CustomSelect from './CustomSelect';
import { promptLoginModal } from './AuthModalContext';
import { useSelector, useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { graphqlRequest } from '@/lib/apiClient';
import { GET_USER_ADDRESSES_QUERY } from '@/lib/graphql/address';
import { CREATE_ORDER_MUTATION } from '@/lib/graphql/order';
import { PROCESS_PAYMENT_MUTATION, VERIFY_PAYMENT_MUTATION } from '@/lib/graphql/payment';
import { CALCULATE_SHIPPING_FEE_QUERY } from '@/lib/graphql/delivery';
import { VALIDATE_COUPON_QUERY } from '@/lib/graphql/store';
import { ButtonToProgress, ConfettiBurst, PulseConfirm, RevealMask, MagneticButton, HoldToConfirmButton } from './motion';
import { ADD_TO_CART_MUTATION, CLEAR_CART_MUTATION, GET_CART_QUERY } from '@/lib/graphql/cart';
import { clearCart, setCart } from '@/lib/features/cart/cartSlice';
import { waitForCartSync } from '@/lib/features/cart/cartSync';
import { setAddresses, normalizeAddress } from '@/lib/features/address/addressSlice';
import { useCurrency } from '@/lib/features/currency/useCurrency';

const DELIVERY_PARTNERS = [
    {
        id: 'del-partner-default',
        name: 'Standard Delivery',
        eta: '3–5 Business Days',
        badge: 'Standard',
        defaultFee: 0,
    },
    {
        id: 'del-partner-express',
        name: 'Express Priority',
        eta: '1–2 Business Days',
        badge: 'Fastest',
        defaultFee: 49,
    },
];

const generateIdempotencyKey = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
};

let razorpayLoadPromise = null;

const loadRazorpayScript = () => {
    if (typeof window === 'undefined') return Promise.resolve(false);
    if (typeof window.Razorpay === 'function') return Promise.resolve(true);
    if (razorpayLoadPromise) return razorpayLoadPromise;

    razorpayLoadPromise = new Promise((resolve) => {
        const existingScript = document.querySelector('script[src*="checkout.razorpay.com/v1/checkout.js"]');
        if (existingScript) {
            if (existingScript.dataset.loaded === 'true' && typeof window.Razorpay === 'function') {
                return resolve(true);
            }
            const onExistingLoad = () => {
                existingScript.dataset.loaded = 'true';
                resolve(typeof window.Razorpay === 'function');
            };
            const onExistingError = () => {
                razorpayLoadPromise = null;
                resolve(false);
            };
            existingScript.addEventListener('load', onExistingLoad, { once: true });
            existingScript.addEventListener('error', onExistingError, { once: true });
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;

        const timeout = setTimeout(() => {
            console.error('Timed out loading Razorpay SDK');
            const ok = typeof window.Razorpay === 'function';
            if (!ok) razorpayLoadPromise = null;
            resolve(ok);
        }, 12000);

        script.onload = () => {
            clearTimeout(timeout);
            script.dataset.loaded = 'true';
            resolve(typeof window.Razorpay === 'function');
        };
        script.onerror = () => {
            clearTimeout(timeout);
            razorpayLoadPromise = null;
            console.error('Failed to load Razorpay SDK');
            resolve(false);
        };
        document.body.appendChild(script);
    });

    return razorpayLoadPromise;
};

const OrderSummary = ({ totalPrice, items = [], onOrderComplete }) => {
    const { formatPrice, code = 'INR' } = useCurrency();
    const currencyCode = code;

    const router = useRouter();
    const dispatch = useDispatch();

    const reduxUser = useSelector(state => state.auth?.user);
    const isAuthenticated = useSelector(state => state.auth?.isAuthenticated);
    const addressList = useSelector(state => state.address.list);
    const cartId = useSelector(state => state.cart?.id);
    const userId = resolveUserId(null, reduxUser);

    const [paymentMethod, setPaymentMethod] = useState('RAZORPAY'); // 'RAZORPAY' | 'COD'
    const [selectedDeliveryPartner, setSelectedDeliveryPartner] = useState(DELIVERY_PARTNERS[0].id);
    const [shippingFee, setShippingFee] = useState(0);
    const [platformFee, setPlatformFee] = useState(7.00);
    const [isCalculatingShipping, setIsCalculatingShipping] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [selectedAddress, setSelectedAddress] = useState(null);
    const [isChangingAddress, setIsChangingAddress] = useState(false);
    const [showAddressModal, setShowAddressModal] = useState(false);
    const [couponCodeInput, setCouponCodeInput] = useState('');
    const [coupon, setCoupon] = useState('');
    const [validatingCoupon, setValidatingCoupon] = useState(false);
    const [couponCelebrate, setCouponCelebrate] = useState(false);
    const [couponShake, setCouponShake] = useState(false);

    // Preload Razorpay SDK immediately on checkout mount so modal opens without delay
    useEffect(() => {
        loadRazorpayScript();
    }, []);

    // Fetch user addresses from BE if user is logged in and list is empty
    useEffect(() => {
        const fetchAddresses = async () => {
            if (!userId) return;
            try {
                const res = await graphqlRequest(GET_USER_ADDRESSES_QUERY, { userId });
                if (res?.userAddresses && res.userAddresses.length > 0) {
                    const normalized = res.userAddresses.map(normalizeAddress);
                    dispatch(setAddresses(normalized));
                }
            } catch (err) {
                console.warn('Could not fetch addresses for checkout:', err);
            }
        };

        if (addressList.length === 0 && userId) {
            fetchAddresses();
        }
    }, [userId, addressList.length, dispatch]);

    useEffect(() => {
        if (addressList.length > 0 && !isChangingAddress) {
            if (!selectedAddress || !addressList.some(a => String(a.id) === String(selectedAddress.id))) {
                const defaultAddr = addressList.find(addr => addr.isDefault) || addressList[0];
                setSelectedAddress(defaultAddr);
            }
        }
    }, [addressList, selectedAddress, isChangingAddress]);

    // Dynamic shipping fee calculation via delivery-service
    useEffect(() => {
        let isCancelled = false;
        const fetchShippingFee = async () => {
            const partner = DELIVERY_PARTNERS.find(p => p.id === selectedDeliveryPartner) || DELIVERY_PARTNERS[0];
            
            if (!selectedAddress || !items || items.length === 0) {
                setShippingFee(partner.defaultFee);
                return;
            }

            setIsCalculatingShipping(true);
            try {
                const addrPayload = JSON.stringify({
                    street: selectedAddress.street || '',
                    city: selectedAddress.city || '',
                    state: selectedAddress.state || '',
                    postal_code: selectedAddress.zip || '',
                    country: selectedAddress.country || 'India',
                });

                const res = await graphqlRequest(CALCULATE_SHIPPING_FEE_QUERY, {
                    input: {
                        deliveryPartnerId: selectedDeliveryPartner,
                        destinationPostalCode: selectedAddress.zip || '',
                        destinationCity: selectedAddress.city || '',
                        destinationState: selectedAddress.state || '',
                        shippingAddress: addrPayload,
                        items: items.map(it => ({
                            productId: String(it.id || it.productId),
                            quantity: Number(it.quantity) || 1,
                            weightGrams: Number(it.weight || 500),
                        })),
                    }
                });

                if (!isCancelled && res?.calculateShippingFee) {
                    if (res.calculateShippingFee.shippingFee !== undefined) {
                        setShippingFee(res.calculateShippingFee.shippingFee);
                    }
                    if (res.calculateShippingFee.platformFee !== undefined && res.calculateShippingFee.platformFee !== null) {
                        setPlatformFee(Number(res.calculateShippingFee.platformFee));
                    }
                }
            } catch (err) {
                // Graceful fallback to partner default if delivery service unavailable
                if (!isCancelled) {
                    setShippingFee(partner.defaultFee);
                }
            } finally {
                if (!isCancelled) {
                    setIsCalculatingShipping(false);
                }
            }
        };

        fetchShippingFee();

        return () => {
            isCancelled = true;
        };
    }, [selectedAddress, selectedDeliveryPartner, items]);

    const handleCouponCode = async (event) => {
        event.preventDefault();
        if (!couponCodeInput.trim()) {
            toast.error('Please enter a coupon code');
            return;
        }
        if (!isAuthenticated) {
            promptLoginModal('Sign in to apply coupon', 'Please sign in to validate and apply store coupons.');
            return;
        }
        const code = couponCodeInput.trim().toUpperCase();
        const primaryStoreId = items?.find(it => it.storeId)?.storeId;

        if (!primaryStoreId) {
            toast.error('Store information missing for coupon validation');
            return;
        }

        setValidatingCoupon(true);
        try {
            const res = await graphqlRequest(VALIDATE_COUPON_QUERY, {
                storeId: String(primaryStoreId),
                code,
                orderAmount: Number(totalPrice) || 0,
            });
            const result = res?.validateCoupon;
            if (result?.valid) {
                setCoupon({
                    code: result.coupon?.code || code,
                    discountAmount: Number(result.discountAmount) || 0,
                    description: result.coupon?.description || result.message || 'Coupon applied',
                    storeId: String(primaryStoreId),
                });
                setCouponCelebrate(true);
                setTimeout(() => setCouponCelebrate(false), 950);
                toast.success(result.message || `Coupon ${code} applied!`);
                setCouponCodeInput('');
            } else {
                setCouponShake(true);
                setTimeout(() => setCouponShake(false), 400);
                toast.error(result?.message || 'Invalid or inapplicable coupon code');
            }
        } catch (err) {
            setCouponShake(true);
            setTimeout(() => setCouponShake(false), 400);
            toast.error(err?.message || 'Could not validate coupon code');
        } finally {
            setValidatingCoupon(false);
        }
    };

    const handlePlaceOrder = async (e) => {
        e?.preventDefault();

        if (!isAuthenticated) {
            toast.custom((t) => (
                <div className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-sm w-full bg-white shadow-xl rounded-2xl pointer-events-auto flex ring-1 ring-black/5 p-3.5 border border-emerald-200/90 items-center justify-between gap-3 text-slate-700`}>
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl shrink-0">
                            <Lock size={16} />
                        </div>
                        <div className="text-xs">
                            <p className="font-bold text-slate-800">Checkout Notice</p>
                            <p className="text-slate-500 mt-0.5">Please sign in to place your order, or continue browsing as a guest.</p>
                        </div>
                    </div>
                    <button 
                        type="button"
                        onClick={() => toast.dismiss(t.id)}
                        className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                    >
                        <XIcon size={15} />
                    </button>
                </div>
            ), { duration: 4000 });

            promptLoginModal('Sign in to checkout', 'Please sign in to place your order, or continue browsing as a guest.');
            return;
        }

        if (!selectedAddress) {
            toast.error('Please select or add a delivery address');
            setShowAddressModal(true);
            return;
        }

        const orderSnapshot = {
            items: (items || []).map(it => ({
                id: it.id || it.productId,
                name: it.name,
                category: it.category,
                price: Number(it.price) || 0,
                quantity: Number(it.quantity) || 1,
                image: (Array.isArray(it.images) && it.images[0]) || it.imageUrl || it.image || null,
            })),
            paymentMethod,
            totalAmount: finalTotal,
            shippingAddress: selectedAddress,
            deliveryPartner: DELIVERY_PARTNERS.find(p => p.id === selectedDeliveryPartner) || DELIVERY_PARTNERS[0],
        };

        let createdOrder = null;
        setIsSubmitting(true);
        let activeToastId = toast.loading(paymentMethod === 'RAZORPAY' ? 'Opening Razorpay checkout...' : 'Creating order...');
        // Overlap Razorpay SDK readiness with cart sync & order creation
        const razorpaySdkPromise = paymentMethod === 'RAZORPAY' ? loadRazorpayScript() : Promise.resolve(true);

        try {
            // Ensure any in-flight Buy Now / Add-to-Cart mutations have settled before creating order
            await waitForCartSync();

            let resolvedCartId = cartId;
            if (isAuthenticated && !resolvedCartId && items.length > 0) {
                try {
                    const cartRes = await graphqlRequest(GET_CART_QUERY);
                    let backendCart = cartRes?.cart;
                    if (!backendCart?.items?.length) {
                        const addResults = await Promise.all(
                            items.map((item) => {
                                const resolvedVariantId = item.variantId || (Array.isArray(item.variants) && item.variants.length > 0 ? item.variants[0].id : undefined);
                                return graphqlRequest(ADD_TO_CART_MUTATION, {
                                    input: {
                                        productId: String(item.id || item.productId),
                                        ...(resolvedVariantId ? { variantId: String(resolvedVariantId) } : {}),
                                        quantity: Number(item.quantity) || 1,
                                    },
                                }).catch(() => null);
                            })
                        );
                        const lastGood = [...addResults].reverse().find((r) => r?.addToCart);
                        if (lastGood?.addToCart) {
                            backendCart = lastGood.addToCart;
                        }
                    }
                    if (backendCart) {
                        dispatch(setCart(backendCart));
                        resolvedCartId = backendCart.id || resolvedCartId;
                    }
                } catch (syncErr) {
                    console.warn('Cart pre-checkout sync notice:', syncErr);
                }
            }

            // Check for valid UUID for shippingAddressId
            const isValidUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(selectedAddress.id || ''));
            const shippingAddressId = isValidUUID ? String(selectedAddress.id) : undefined;

            const shippingAddressStr = JSON.stringify({
                name: selectedAddress.name || '',
                street: selectedAddress.street || '',
                city: selectedAddress.city || '',
                state: selectedAddress.state || '',
                postal_code: selectedAddress.zip || '',
                country: selectedAddress.country || 'India',
                phone: selectedAddress.phone || '',
            });

            const discountAmount = coupon
                ? (coupon.discountAmount !== undefined ? Number(coupon.discountAmount) : (coupon.discount / 100 * totalPrice))
                : 0;
            const orderIdempotencyKey = generateIdempotencyKey();
            const primaryStoreId = coupon?.storeId || items?.find(it => it.storeId)?.storeId;
            const resolvedContact = String(selectedAddress?.phone || reduxUser?.phone || '').trim();

            const orderInput = {
                shippingAddress: shippingAddressStr,
                idempotencyKey: orderIdempotencyKey,
                currency: currencyCode,
                orderType: paymentMethod === 'COD' ? 'COD' : 'ONLINE',
                discountAmount: Number(discountAmount.toFixed(2)),
                platformFee: Number((platformFee || 7.00).toFixed(2)),
                shippingFee: Number((shippingFee || 0).toFixed(2)),
                ...(resolvedContact ? { contactNumber: resolvedContact } : {}),
                ...(coupon?.code ? { couponCode: coupon.code } : {}),
                ...(primaryStoreId ? { storeId: String(primaryStoreId) } : {}),
                ...(shippingAddressId ? { shippingAddressId } : {}),
                ...(resolvedCartId ? { cartId: String(resolvedCartId) } : {}),
            };

            // 1. Create authoritative order on backend
            const createOrderRes = await graphqlRequest(CREATE_ORDER_MUTATION, { input: orderInput });
            createdOrder = createOrderRes?.createOrder;

            if (!createdOrder?.id) {
                throw new Error('Order creation did not return a valid order ID');
            }

            toast.dismiss(activeToastId);
            activeToastId = null;

            // Handle Multi-vendor info if linked by parentOrderId
            if (createdOrder.parentOrderId && createdOrder.parentOrderId !== createdOrder.id) {
                console.info('Multi-vendor order linked by parentOrderId:', createdOrder.parentOrderId);
            }

            // 2. Handle Payment Flow based on selection
            if (paymentMethod === 'COD') {
                activeToastId = toast.loading('Confirming Cash on Delivery order...');
                const codPaymentRes = await graphqlRequest(PROCESS_PAYMENT_MUTATION, {
                    input: {
                        orderId: createdOrder.id,
                        paymentMethod: 'COD',
                        idempotencyKey: generateIdempotencyKey(),
                    }
                });

                toast.dismiss(activeToastId);
                activeToastId = null;

                if (codPaymentRes?.processPayment) {
                    dispatch(clearCart());
                    try {
                        await graphqlRequest(CLEAR_CART_MUTATION, { userId: userId ? String(userId) : undefined });
                    } catch {}
                    toast.success(`Order placed successfully! Order #${createdOrder.orderNumber || createdOrder.id.slice(0, 8)}`);
                    if (onOrderComplete) {
                        onOrderComplete({
                            status: 'success',
                            order: createdOrder,
                            ...orderSnapshot,
                        });
                    } else {
                        router.push('/orders');
                    }
                } else {
                    throw new Error('Failed to confirm Cash on Delivery payment');
                }
            } else if (paymentMethod === 'RAZORPAY') {
                // Run Razorpay SDK check & backend payment session init in parallel
                activeToastId = toast.loading('Initializing Razorpay payment...');
                const [sdkLoaded, initRes] = await Promise.all([
                    razorpaySdkPromise,
                    graphqlRequest(PROCESS_PAYMENT_MUTATION, {
                        input: {
                            orderId: createdOrder.id,
                            paymentMethod: 'RAZORPAY',
                            idempotencyKey: generateIdempotencyKey(),
                        }
                    }),
                ]);
                toast.dismiss(activeToastId);
                activeToastId = null;

                if (!sdkLoaded || typeof window.Razorpay !== 'function') {
                    throw new Error('Unable to load Razorpay payment gateway. Please check your network or ad-blocker and try again.');
                }

                const payInit = initRes?.processPayment;
                if (!payInit) {
                    throw new Error('Failed to initialize payment session');
                }
                if (payInit.status === 'FAILED') {
                    throw new Error(payInit.failureReason || 'Payment initialization failed');
                }

                // Get Razorpay Key from environment or active test key
                const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_Tl2mmKdW70Yml2';

                // Authoritative amount in smallest currency unit (paise)
                const authoritativeAmountSubunits = Math.max(100, Math.round(Number(createdOrder.totalAmount || totalPrice) * 100));

                // Clean phone number for Razorpay prefill
                const rawPhone = (selectedAddress?.phone || reduxUser?.phone || '').replace(/\D/g, '');
                const contactNumber = rawPhone.length >= 10 ? rawPhone.slice(-10) : '9876543210';

                // Domestic Razorpay accounts require INR
                const paymentCurrency = 'INR';

                const gatewayOrderId = payInit.gatewayTransactionId && String(payInit.gatewayTransactionId).startsWith('order_')
                    ? payInit.gatewayTransactionId
                    : undefined;

                const razorpayOptions = {
                    key: razorpayKey,
                    amount: authoritativeAmountSubunits,
                    currency: paymentCurrency,
                    ...(gatewayOrderId ? { order_id: gatewayOrderId } : {}),
                    name: 'GoCart Marketplace',
                    description: `Order #${createdOrder.orderNumber || createdOrder.id.slice(0, 8)}`,
                    prefill: {
                        name: selectedAddress?.name || reduxUser?.name || 'Customer',
                        email: reduxUser?.email || selectedAddress?.email || 'customer@example.com',
                        contact: contactNumber,
                    },
                    notes: {
                        order_id: createdOrder.id,
                        payment_id: payInit.id || '',
                        parent_order_id: createdOrder.parentOrderId || '',
                    },
                    theme: {
                        color: '#16a34a',
                    },
                    handler: async function (response) {
                        const verifyToastId = toast.loading('Verifying Razorpay payment...');
                        try {
                            let verified = payInit;
                            if (payInit.status !== 'SUCCESS') {
                                const verifyRes = await graphqlRequest(VERIFY_PAYMENT_MUTATION, {
                                    input: {
                                        paymentId: payInit.id || undefined,
                                        orderId: createdOrder.id,
                                        gatewayOrderId: response.razorpay_order_id || gatewayOrderId || undefined,
                                        gatewayPaymentId: response.razorpay_payment_id,
                                        gatewaySignature: response.razorpay_signature || '',
                                    }
                                });
                                verified = verifyRes?.verifyPayment;
                            }

                            toast.dismiss(verifyToastId);

                            if (verified?.status === 'SUCCESS' || verified?.status === 'PENDING') {
                                dispatch(clearCart());
                                try {
                                    await graphqlRequest(CLEAR_CART_MUTATION, { userId: userId ? String(userId) : undefined });
                                } catch {}
                                toast.success('Payment verified! Order placed successfully.');
                                if (onOrderComplete) {
                                    onOrderComplete({
                                        status: 'success',
                                        order: createdOrder,
                                        ...orderSnapshot,
                                    });
                                } else {
                                    router.push('/orders');
                                }
                            } else {
                                const errMsg = verified?.failureReason || 'Payment verification failed';
                                toast.error(errMsg);
                                onOrderComplete?.({
                                    status: 'error',
                                    message: errMsg,
                                    order: createdOrder,
                                    ...orderSnapshot,
                                });
                            }
                        } catch (err) {
                            toast.dismiss(verifyToastId);
                            console.error('Razorpay verifyPayment error:', err);
                            const errMsg = err.message || 'Payment verification failed';
                            toast.error(errMsg);
                            onOrderComplete?.({
                                status: 'error',
                                message: errMsg,
                                order: createdOrder,
                                ...orderSnapshot,
                            });
                        }
                    },
                    modal: {
                        ondismiss: function () {
                            const msg = 'Payment window was closed before completion. You can complete payment anytime from My Orders.';
                            toast(msg, { icon: 'ℹ️' });
                            if (onOrderComplete) {
                                onOrderComplete({
                                    status: 'pending',
                                    message: msg,
                                    order: createdOrder,
                                    ...orderSnapshot,
                                });
                            } else {
                                router.push('/orders');
                            }
                        }
                    }
                };

                const rzp = new window.Razorpay(razorpayOptions);
                rzp.on('payment.failed', function (resp) {
                    const desc = resp.error?.description || resp.error?.reason || 'Transaction declined';
                    console.error('Razorpay payment failed:', resp.error);
                    toast.error(`Razorpay: ${desc}`);
                    onOrderComplete?.({
                        status: 'error',
                        message: `Payment failed: ${desc}`,
                        order: createdOrder,
                        ...orderSnapshot,
                    });
                });
                rzp.open();
            }
        } catch (error) {
            if (activeToastId) {
                toast.dismiss(activeToastId);
            }
            console.error('Checkout error:', error);
            const errMsg = error.message || 'Failed to complete order. Please try again.';
            toast.error(errMsg);
            onOrderComplete?.({
                status: 'error',
                message: errMsg,
                order: createdOrder,
                ...orderSnapshot,
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const estimatedTax = React.useMemo(() => {
        return (items || []).reduce((sum, item) => {
            const price = typeof item.price === 'number' ? item.price : parseFloat(item.price) || 0;
            const qty = item.quantity || 1;
            const taxRate = typeof item.tax === 'number' ? item.tax : parseFloat(item.tax) || 0;
            const itemSub = price * qty;
            let t = 0;
            if (taxRate > 1.0) {
                t = itemSub * (taxRate / 100.0);
            } else if (taxRate > 0) {
                t = itemSub * taxRate;
            }
            return sum + t;
        }, 0);
    }, [items]);

    const couponDiscount = coupon
        ? (coupon.discountAmount !== undefined ? Number(coupon.discountAmount) : (coupon.discount / 100 * totalPrice))
        : 0;
    const finalTotal = Math.max(0, Math.round((totalPrice + estimatedTax + (platformFee || 0) - couponDiscount + (shippingFee || 0)) * 100) / 100);

    return (
        <div className='w-full max-w-lg lg:max-w-[390px] bg-white dark:bg-[#22211F] border border-[#E4DFD6] dark:border-[#393630] shadow-xs text-[#66625B] dark:text-[#B8B4AB] text-sm rounded-2xl p-6'>
            <h2 className='text-lg font-bold text-[#1C1B19] dark:text-[#F0EEE9] tracking-tight'>Payment &amp; Order Summary</h2>
            
            {/* Delivery Partner Selection Flow */}
            <div className='mt-4'>
                <div className='flex items-center justify-between mb-2'>
                    <p className='text-xs font-semibold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB] flex items-center gap-1.5'>
                        <Truck size={14} className='text-[#9A7D52] dark:text-[#B49A70]' /> Delivery Speed &amp; Partner
                    </p>
                    {isCalculatingShipping && (
                        <span className='text-[10px] text-[#66625B] dark:text-[#B8B4AB] flex items-center gap-1'>
                            <Loader2 size={10} className='animate-spin' /> Calculating...
                        </span>
                    )}
                </div>
                <div className='grid grid-cols-2 gap-2'>
                    {DELIVERY_PARTNERS.map(partner => {
                        const isSelected = selectedDeliveryPartner === partner.id;
                        return (
                            <button
                                key={partner.id}
                                type="button"
                                onClick={() => setSelectedDeliveryPartner(partner.id)}
                                className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                                    isSelected 
                                        ? 'border-[#9A7D52] dark:border-[#B49A70] bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#1C1B19] dark:text-[#F0EEE9] font-medium' 
                                        : 'border-[#E4DFD6] dark:border-[#393630] hover:bg-[#FAF8F4] dark:hover:bg-[#2C2A26] text-[#66625B] dark:text-[#B8B4AB]'
                                }`}
                            >
                                <div className='flex items-center justify-between gap-1'>
                                    <span className='text-xs font-bold'>{partner.name}</span>
                                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${
                                        isSelected ? 'bg-[#1C1B19] text-[#FAF8F4] dark:bg-[#B49A70] dark:text-[#171716]' : 'bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#66625B] dark:text-[#B8B4AB]'
                                    }`}>
                                        {partner.badge}
                                    </span>
                                </div>
                                <span className='text-[11px] text-[#66625B] dark:text-[#B8B4AB] block mt-1'>{partner.eta}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Payment Method Selector */}
            <div className='mt-5'>
                <p className='text-xs font-semibold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB] mb-2'>Payment Method</p>
                <div className='space-y-2'>
                    <label className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition ${
                        paymentMethod === 'RAZORPAY' 
                            ? 'border-[#9A7D52] dark:border-[#B49A70] bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#1C1B19] dark:text-[#F0EEE9] font-medium' 
                            : 'border-[#E4DFD6] dark:border-[#393630] hover:bg-[#FAF8F4] dark:hover:bg-[#2C2A26] text-[#66625B] dark:text-[#B8B4AB]'
                    }`}>
                        <div className='flex items-center gap-2.5'>
                            <input 
                                type="radio" 
                                id="RAZORPAY" 
                                name="paymentMethod" 
                                onChange={() => setPaymentMethod('RAZORPAY')} 
                                checked={paymentMethod === 'RAZORPAY'} 
                                className='accent-[#9A7D52] dark:accent-[#B49A70]' 
                            />
                            <div className='flex items-center gap-2'>
                                <CreditCard size={15} className='text-[#9A7D52] dark:text-[#B49A70]' />
                                <span className='text-xs font-medium'>Razorpay / Online</span>
                            </div>
                        </div>
                        <span className='text-[10px] font-semibold bg-[#FAF8F4] dark:bg-[#171716] text-[#9A7D52] dark:text-[#B49A70] border border-[#E4DFD6] dark:border-[#393630] px-2 py-0.5 rounded-full'>
                            UPI / Cards
                        </span>
                    </label>

                    <label className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition ${
                        paymentMethod === 'COD' 
                            ? 'border-[#9A7D52] dark:border-[#B49A70] bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#1C1B19] dark:text-[#F0EEE9] font-medium' 
                            : 'border-[#E4DFD6] dark:border-[#393630] hover:bg-[#FAF8F4] dark:hover:bg-[#2C2A26] text-[#66625B] dark:text-[#B8B4AB]'
                    }`}>
                        <div className='flex items-center gap-2.5'>
                            <input 
                                type="radio" 
                                id="COD" 
                                name="paymentMethod" 
                                onChange={() => setPaymentMethod('COD')} 
                                checked={paymentMethod === 'COD'} 
                                className='accent-[#9A7D52] dark:accent-[#B49A70]' 
                            />
                            <div className='flex items-center gap-2'>
                                <Banknote size={15} className='text-[#9A7D52] dark:text-[#B49A70]' />
                                <span className='text-xs font-medium'>Cash On Delivery</span>
                            </div>
                        </div>
                        <span className='text-[10px] text-[#66625B] dark:text-[#B8B4AB]'>Pay at doorstep</span>
                    </label>
                </div>
            </div>

            {/* Address Selection Card */}
            <div className='my-5 py-4 border-y border-[#E4DFD6] dark:border-[#393630]'>
                <div className='flex items-center justify-between mb-2.5'>
                    <div className='flex items-center gap-1.5'>
                        <MapPin size={15} className='text-[#9A7D52] dark:text-[#B49A70]' />
                        <span className='text-xs font-semibold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB]'>Delivery Address</span>
                    </div>
                    {selectedAddress && !isChangingAddress ? (
                        <button 
                            type="button"
                            onClick={() => setIsChangingAddress(true)} 
                            className='text-xs font-semibold text-[#9A7D52] dark:text-[#B49A70] hover:underline cursor-pointer'
                        >
                            Change
                        </button>
                    ) : isChangingAddress && selectedAddress ? (
                        <button
                            type="button"
                            onClick={() => setIsChangingAddress(false)}
                            className='text-xs font-semibold text-[#66625B] dark:text-[#B8B4AB] hover:underline cursor-pointer'
                        >
                            Cancel
                        </button>
                    ) : null}
                </div>

                {
                    selectedAddress && !isChangingAddress ? (
                        <div className='p-3 rounded-xl bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] space-y-1 text-xs'>
                            <div className='flex items-center justify-between'>
                                <span className='font-bold text-[#1C1B19] dark:text-[#F0EEE9] text-sm'>{selectedAddress.name}</span>
                                {selectedAddress.title && (
                                    <span className='px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white dark:bg-[#22211F] text-[#9A7D52] dark:text-[#B49A70] border border-[#E4DFD6] dark:border-[#393630]'>
                                        {selectedAddress.title}
                                    </span>
                                )}
                            </div>
                            <p className='text-[#1C1B19] dark:text-[#F0EEE9]'>{selectedAddress.street}</p>
                            <p className='text-[#66625B] dark:text-[#B8B4AB]'>{selectedAddress.city}, {selectedAddress.state} {selectedAddress.zip}</p>
                            {selectedAddress.phone && <p className='text-[#66625B] dark:text-[#B8B4AB] pt-0.5'>Phone: {selectedAddress.phone}</p>}
                        </div>
                    ) : (
                        <div className='space-y-2.5'>
                            {
                                addressList.length > 0 && (
                                    <CustomSelect
                                        variant="field"
                                        placeholder="Select a saved address..."
                                        value={selectedAddress ? String(addressList.findIndex(a => String(a.id) === String(selectedAddress.id))) : ""}
                                        onChange={(idx) => {
                                            const picked = addressList[Number(idx)];
                                            if (picked) {
                                                setSelectedAddress(picked);
                                                setIsChangingAddress(false);
                                            }
                                        }}
                                        options={addressList.map((addr, index) => ({
                                            value: String(index),
                                            label: `${addr.title ? `[${addr.title}] ` : ''}${addr.name} - ${addr.street}, ${addr.city}`,
                                        }))}
                                    />
                                )
                            }
                            <button 
                                type="button"
                                className='w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-dashed border-[#9A7D52] dark:border-[#B49A70] bg-[#F3F0EA]/60 dark:bg-[#2C2A26] hover:bg-[#F3F0EA] dark:hover:bg-[#393630] text-[#9A7D52] dark:text-[#B49A70] font-semibold text-xs transition active:scale-98 cursor-pointer' 
                                onClick={() => {
                                    setIsChangingAddress(false);
                                    setShowAddressModal(true);
                                }}
                            >
                                <PlusIcon size={15} className='stroke-[2.5]' /> Add New Delivery Address
                            </button>
                        </div>
                    )
                }
            </div>

            {/* Price Breakdown */}
            <div className='pb-4 border-b border-[#E4DFD6] dark:border-[#393630] space-y-2 text-xs'>
                <div className='flex justify-between text-[#66625B] dark:text-[#B8B4AB]'>
                    <span>Subtotal:</span>
                    <span className='font-semibold text-[#1C1B19] dark:text-[#F0EEE9]'>{formatPrice(totalPrice)}</span>
                </div>
                {estimatedTax > 0 && (
                    <div className='flex justify-between text-[#66625B] dark:text-[#B8B4AB]'>
                        <span>Estimated Taxes &amp; Fees (GST/VAT):</span>
                        <span className='font-semibold text-[#1C1B19] dark:text-[#F0EEE9]'>{formatPrice(estimatedTax)}</span>
                    </div>
                )}
                <div className='flex justify-between text-[#66625B] dark:text-[#B8B4AB]'>
                    <span className='flex items-center gap-1.5'>
                        <span>Platform Fee:</span>
                        <span className='text-[10px] bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#66625B] dark:text-[#B8B4AB] px-1.5 py-0.5 rounded-full font-medium'>Standard</span>
                    </span>
                    <span className='font-semibold text-[#1C1B19] dark:text-[#F0EEE9]'>{formatPrice(platformFee || 7.00)}</span>
                </div>
                <div className='flex justify-between text-[#66625B] dark:text-[#B8B4AB]'>
                    <span>Shipping Fee:</span>
                    <span className={`font-medium ${shippingFee === 0 ? 'text-[#9A7D52] dark:text-[#B49A70]' : 'text-[#1C1B19] dark:text-[#F0EEE9]'}`}>
                        {shippingFee === 0 ? 'Free' : formatPrice(shippingFee)}
                    </span>
                </div>
                {coupon && (
                    <div className='flex justify-between text-[#9A7D52] dark:text-[#B49A70] font-medium'>
                        <span>Coupon ({coupon.code}):</span>
                        <span>{`-${formatPrice(couponDiscount)}`}</span>
                    </div>
                )}

                <div className='relative pt-2'>
                    <ConfettiBurst active={couponCelebrate} />
                    {
                        !coupon ? (
                            <form onSubmit={handleCouponCode} className={`flex gap-2 ${couponShake ? 'motion-shake' : ''}`}>
                                <div className='relative flex-1'>
                                    <Tag size={13} className='absolute left-3 top-1/2 -translate-y-1/2 text-[#66625B] dark:text-[#B8B4AB]' />
                                    <input 
                                        onChange={(e) => setCouponCodeInput(e.target.value)} 
                                        value={couponCodeInput} 
                                        type="text" 
                                        placeholder='Enter store coupon code' 
                                        className={`border pl-8 pr-3 py-2 rounded-xl w-full text-xs bg-[#FAF8F4] dark:bg-[#171716] text-[#1C1B19] dark:text-[#F0EEE9] outline-none transition ${
                                            couponShake
                                                ? 'border-rose-400 ring-2 ring-rose-500/20'
                                                : 'border-[#E4DFD6] dark:border-[#393630] focus:border-[#9A7D52] dark:focus:border-[#B49A70]'
                                        }`} 
                                    />
                                </div>
                                <ButtonToProgress
                                    type="submit"
                                    loading={validatingCoupon}
                                    loadingLabel="Checking"
                                    className='bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 shrink-0'
                                >
                                    Apply
                                </ButtonToProgress>
                            </form>
                        ) : (
                            <PulseConfirm active={couponCelebrate} className='w-full'>
                                <RevealMask className='w-full flex items-center justify-between gap-2 bg-[#F3F0EA] dark:bg-[#2C2A26] border border-dashed border-[#9A7D52] dark:border-[#B49A70] text-[#1C1B19] dark:text-[#F0EEE9] p-3 rounded-xl text-xs'>
                                    <div className='flex items-center gap-2.5 min-w-0'>
                                        <div className='size-7 rounded-lg bg-[#1C1B19] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] flex items-center justify-center shrink-0'>
                                            <Sparkles size={14} />
                                        </div>
                                        <div className='min-w-0'>
                                            <div className='flex items-center gap-1.5 flex-wrap'>
                                                <span className='font-extrabold uppercase tracking-wider text-[#1C1B19] dark:text-[#F0EEE9]'>{coupon.code}</span>
                                                <span className='px-1.5 py-0.5 rounded-full bg-[#9A7D52] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] text-[10px] font-bold'>
                                                    Saved {formatPrice(couponDiscount)}!
                                                </span>
                                            </div>
                                            <span className='text-[11px] text-[#66625B] dark:text-[#B8B4AB] block truncate mt-0.5'>{coupon.description}</span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setCoupon('')}
                                        aria-label="Remove coupon"
                                        className='p-1 rounded-lg text-[#66625B] dark:text-[#B8B4AB] hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer shrink-0'
                                    >
                                        <XIcon size={15} />
                                    </button>
                                </RevealMask>
                            </PulseConfirm>
                        )
                    }
                </div>
            </div>

            {couponDiscount > 0 && (
                <RevealMask className='mt-3 px-3 py-2 rounded-xl bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] flex items-center justify-between text-xs'>
                    <span className='font-semibold text-[#1C1B19] dark:text-[#F0EEE9] flex items-center gap-1.5'>
                        <Sparkles size={13} className='text-[#9A7D52] dark:text-[#B49A70]' /> Total Savings Unlocked
                    </span>
                    <span className='font-extrabold text-[#9A7D52] dark:text-[#B49A70]'>{formatPrice(couponDiscount)}</span>
                </RevealMask>
            )}

            <div className='flex items-baseline justify-between py-4'>
                <span className='text-sm font-semibold text-[#1C1B19] dark:text-[#F0EEE9]'>Total Amount:</span>
                <span className='text-xl font-bold text-[#1C1B19] dark:text-[#F0EEE9]'>
                    {formatPrice(finalTotal)}
                </span>
            </div>

            <div className='space-y-2'>
                <HoldToConfirmButton
                    onConfirm={handlePlaceOrder}
                    duration={750}
                    variant="primary"
                    loading={isSubmitting}
                    loadingLabel="Processing Checkout..."
                    idleLabel="Hold to Place Order & Pay"
                    holdingLabel="Keep holding to confirm..."
                    confirmedLabel="Order Confirmed!"
                    className="w-full py-3.5 rounded-xl text-sm font-bold !border-transparent !bg-[#1C1B19] hover:!bg-[#33312D] dark:!bg-[#B49A70] dark:hover:!bg-[#c4aa80] !text-[#FAF8F4] dark:!text-[#171716]"
                >
                    <CheckCircle2 size={16} /> <span>Hold to Place Order &amp; Pay</span>
                </HoldToConfirmButton>
                <p className='text-[11px] text-center text-[#66625B] dark:text-[#B8B4AB] font-medium'>
                    Hold briefly to confirm
                </p>
            </div>

            {showAddressModal && (
                <AddressModal 
                    setShowAddressModal={setShowAddressModal}
                    userId={userId}
                    onSuccess={(newAddr) => setSelectedAddress(newAddr)}
                />
            )}
        </div>
    );
};

export default OrderSummary;

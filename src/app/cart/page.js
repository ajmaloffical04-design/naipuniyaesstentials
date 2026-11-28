"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/context/CartContext";

export default function CartPage() {
  const { cart, cartCount, cartTotal, updateQuantity, removeFromCart, clearCart, isLoaded } = useCart();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    pincode: ""
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cartCount === 0) return;
    
    setLoading(true);
    setErrorMsg("");

    if (!formData.name || !formData.email || !formData.phone || !formData.address || !formData.pincode) {
      setErrorMsg("Please fill in all checkout fields.");
      setLoading(false);
      return;
    }

    const res = await loadRazorpayScript();
    if (!res) {
      setErrorMsg("Razorpay SDK failed to load. Are you online?");
      setLoading(false);
      return;
    }

    try {
      if (cartTotal <= 0) throw new Error("Invalid cart total");

      const orderResponse = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Math.round(cartTotal * 100) }), 
      });
      
      const orderData = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(orderData.error || "Failed to create order");

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, 
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Naipunya Essentials",
        description: `Cart Checkout - ${cartCount} items`,
        order_id: orderData.id,
        handler: async function (response) {
          try {
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            
            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              alert(`Payment successful! Payment ID: ${response.razorpay_payment_id}`);
              clearCart();
            } else {
              alert(`Payment verification failed: ${verifyData.error}`);
            }
          } catch (err) {
            console.error(err);
            alert("An error occurred during payment verification.");
          }
        },
        prefill: {
          name: formData.name,
          email: formData.email,
          contact: formData.phone,
        },
        theme: {
          color: "#0051ff",
        },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.on("payment.failed", function (response) {
        alert(`Payment Failed: ${response.error.description}`);
      });
      paymentObject.open();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen pt-[130px] flex items-center justify-center bg-[#fcfdfd]">
        <div className="w-8 h-8 border-4 border-[#0051ff] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (cartCount === 0) {
    return (
      <div className="min-h-screen pt-[130px] flex flex-col items-center bg-[#fcfdfd] px-4 pb-20">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-[#eef2f6] p-10 text-center mt-10">
          <div className="w-20 h-20 bg-[#f0f5fa] rounded-full flex items-center justify-center mx-auto mb-6 text-[#102a45]">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
          </div>
          <h1 className="text-2xl font-extrabold text-[#133261] mb-2">Your cart is empty</h1>
          <p className="text-gray-500 text-sm mb-8">Looks like you haven't added anything to your cart yet.</p>
          <Link href="/" className="inline-flex items-center justify-center bg-[#0051ff] hover:bg-[#003ec7] text-white font-bold text-sm px-8 py-3.5 rounded-xl transition-all duration-200 shadow-sm">
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-[130px] bg-[#fcfdfd] pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold text-[#133261] mb-8">Shopping Cart</h1>

        <div className="flex flex-col lg:flex-row gap-8 lg:gap-12">
          {/* Cart Items List */}
          <div className="flex-1">
            <div className="bg-white rounded-2xl shadow-sm border border-[#eef2f6] overflow-hidden">
              <div className="hidden sm:grid grid-cols-12 gap-4 p-5 bg-gray-50 border-b border-[#eef2f6] text-xs font-bold text-[#133261] uppercase tracking-wider">
                <div className="col-span-6">Product</div>
                <div className="col-span-3 text-center">Quantity</div>
                <div className="col-span-3 text-right">Total</div>
              </div>
              
              <div className="divide-y divide-[#eef2f6]">
                {cart.map((item) => (
                  <div key={`${item.id}-${item.variant.size}`} className="p-5 flex flex-col sm:grid sm:grid-cols-12 gap-4 items-center">
                    
                    {/* Product Info */}
                    <div className="col-span-6 flex items-center gap-4 w-full">
                      <div className="relative w-20 h-20 bg-[#f0f5fa] rounded-xl flex-shrink-0 flex items-center justify-center border border-gray-100 p-2">
                        <Image src={item.image} alt={item.name} fill className="object-contain" />
                      </div>
                      <div>
                        <h3 className="font-bold text-[#133261] text-sm md:text-base leading-tight mb-1">{item.name}</h3>
                        <p className="text-xs text-gray-500 font-medium">{item.variant.size}</p>
                        <p className="text-sm font-bold text-[#102a45] mt-1 sm:hidden">₹{item.variant.price}</p>
                      </div>
                    </div>

                    {/* Quantity Controls */}
                    <div className="col-span-3 flex items-center justify-between sm:justify-center w-full sm:w-auto mt-4 sm:mt-0">
                      <div className="flex items-center border border-gray-200 rounded-lg bg-white overflow-hidden shadow-sm h-9">
                        <button 
                          onClick={() => updateQuantity(item.id, item.variant.size, item.quantity - 1)}
                          className="w-9 h-full flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:text-[#0051ff] transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" /></svg>
                        </button>
                        <div className="w-10 h-full flex items-center justify-center font-bold text-[#133261] text-sm bg-gray-50/50">
                          {item.quantity}
                        </div>
                        <button 
                          onClick={() => updateQuantity(item.id, item.variant.size, item.quantity + 1)}
                          className="w-9 h-full flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:text-[#0051ff] transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                        </button>
                      </div>
                      <button 
                        onClick={() => removeFromCart(item.id, item.variant.size)}
                        className="sm:hidden text-xs font-bold text-red-500 hover:text-red-600 bg-red-50 px-3 py-2 rounded-lg"
                      >
                        Remove
                      </button>
                    </div>

                    {/* Total & Remove Desktop */}
                    <div className="hidden sm:flex col-span-3 items-center justify-end gap-6 w-full">
                      <span className="font-extrabold text-[#133261] text-base">₹{item.variant.price * item.quantity}</span>
                      <button 
                        onClick={() => removeFromCart(item.id, item.variant.size)}
                        className="text-gray-400 hover:text-red-500 transition-colors w-8 h-8 flex items-center justify-center bg-gray-50 hover:bg-red-50 rounded-full"
                        title="Remove item"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Checkout Section */}
          <div className="w-full lg:w-[400px]">
            <div className="bg-white rounded-2xl shadow-sm border border-[#eef2f6] p-6 sticky top-24">
              <h2 className="text-lg font-bold text-[#133261] mb-5 pb-4 border-b border-gray-100">Order Summary</h2>
              
              <div className="space-y-3 text-sm text-[#102a45] font-medium mb-6">
                <div className="flex justify-between">
                  <span className="text-gray-500">Subtotal ({cartCount} items)</span>
                  <span>₹{cartTotal}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Shipping</span>
                  <span className="text-green-600">Free</span>
                </div>
                <div className="pt-4 mt-2 border-t border-gray-100 flex justify-between items-end">
                  <span className="font-bold text-base text-[#133261]">Total Amount</span>
                  <span className="font-extrabold text-2xl text-[#0051ff]">₹{cartTotal}</span>
                </div>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 mb-6">
                <h3 className="font-bold text-[#133261] text-xs uppercase tracking-wide mb-3">Shipping Details</h3>
                <form onSubmit={handleCheckout} className="space-y-3" id="checkout-form">
                  <input 
                    type="text" name="name" value={formData.name} onChange={handleInputChange} placeholder="Full Name" required
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0051ff]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input 
                      type="tel" name="phone" value={formData.phone} onChange={handleInputChange} placeholder="Phone Number" required
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0051ff]"
                    />
                    <input 
                      type="text" name="pincode" value={formData.pincode} onChange={handleInputChange} placeholder="Pin Code" required
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0051ff]"
                    />
                  </div>
                  <input 
                    type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="Email Address" required
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0051ff]"
                  />
                  <textarea 
                    name="address" value={formData.address} onChange={handleInputChange} placeholder="Full Shipping Address" rows="2" required
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0051ff]"
                  ></textarea>
                </form>
                {errorMsg && <p className="text-red-500 text-[11px] font-medium mt-2">{errorMsg}</p>}
              </div>

              <button
                type="submit"
                form="checkout-form"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-[#0051ff] hover:bg-[#003ec7] text-white font-bold text-sm px-6 py-3.5 rounded-xl transition-all duration-200 shadow-sm disabled:opacity-50"
              >
                {loading ? "Processing..." : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                    Pay Securely
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

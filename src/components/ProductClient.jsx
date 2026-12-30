"use client";
import { useState } from "react";
import Image from "next/image";
import { useCart } from "@/context/CartContext";

export default function ProductClient({ product, children }) {
  const { addToCart } = useCart();
  const [selectedSizeObj, setSelectedSizeObj] = useState(
    product.sizeOptions
      ? (product.sizeOptions.find((opt) => opt.available !== false) || product.sizeOptions[0])
      : null
  );
  const [showModal, setShowModal] = useState(false);
  const [quantity, setQuantity] = useState(2);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    district: "",
    state: "",
    address: "",
    pincode: ""
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState(null);

  const toggleFaq = (index) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const normalizedDistrict = formData.district.trim().toLowerCase();
  const normalizedState = formData.state.trim().toLowerCase();
  const isPalakkad = normalizedDistrict === "palakkad" && (!normalizedState || normalizedState === "kerala");
  const isKerala = normalizedState === "kerala";
  const isOtherState = Boolean(normalizedState) && !isKerala;

  const shippingRatesByQty = {
    2: { kerala: 95, other: 135 },
    4: { kerala: 145, other: 210 },
    6: { kerala: 185, other: 275 },
  };
  const { kerala: keralaRate, other: otherStateRate } =
    shippingRatesByQty[quantity] || shippingRatesByQty[6];
  const deliveryCharge = isPalakkad ? 0 : isOtherState ? otherStateRate : isKerala ? keralaRate : 0;
  const deliveryLabel = isPalakkad
    ? "Local - Palakkad"
    : isOtherState
    ? "Other State"
    : isKerala
    ? "Within State - Kerala"
    : "Pending Location";

  const unitPrice = selectedSizeObj?.price ?? product.price;
  const subtotal = unitPrice * quantity;
  const totalPrice = subtotal + deliveryCharge;

  const handleWhatsAppOrder = (e) => {
    e.preventDefault();
    const orderId = `NP${String(Date.now()).slice(-4)}`;
    const phoneLine = formData.phone.trim() ? `*Phone:* ${formData.phone.trim()}\n` : "";
    const deliveryText = deliveryCharge === 0 ? "Free" : `₹${deliveryCharge}`;

    const message = `*New Order Request - Naipunya Coconut Oil*\n\nHello *Naipunya*,\n\nI would like to place the following order:\n\n*Order ID:* ${orderId}\n*Customer Name:* ${formData.name.trim()}\n${phoneLine}*Product:* ${product.name} (${selectedSizeObj?.size})\n*Quantity:* ${quantity}\n*Items Total:* ₹${subtotal} (₹${unitPrice} × ${quantity})\n*Delivery (${deliveryLabel}):* ${deliveryText}\n*Grand Total:* ₹${totalPrice}\n*Delivery Address:* ${formData.address.trim()}\n*Location:* ${formData.district.trim()}, ${formData.state.trim()}\n\nPlease confirm this order and share payment/delivery details.\n\n_Thank you._`;
    const url = `https://wa.me/919074342300?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setShowModal(false);
  };

  const handleAddToCart = () => {
    try {
      const newItem = {
        id: product.id || product.name,
        name: product.name,
        image: product.image,
        variant: selectedSizeObj,
        quantity: 1
      };
      addToCart(newItem);
      
      alert("Added to cart successfully!");
    } catch (e) {
      console.error(e);
      alert("Failed to add to cart");
    }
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

  const handlePayNow = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    if (!formData.name || !formData.email || !formData.phone || !formData.address || !formData.pincode) {
      setErrorMsg("Please fill in all fields.");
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
      const amount = selectedSizeObj?.price || 0;
      if (amount <= 0) throw new Error("Invalid price");

      const orderResponse = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Math.round(amount * 100) }), 
      });
      
      const orderData = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(orderData.error || "Failed to create order");

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, 
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Naipunya Essentials",
        description: `Order: ${product.name} - ${selectedSizeObj?.size}`,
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
              setShowModal(false);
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


  return (
    <div className="space-y-8">
      {/* Header Info */}
      <div>
        {/* Badge & Title */}
        <div className="flex items-center gap-2 mb-2">
          <span className="bg-[#12b963] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wide">
            Best Seller
          </span>
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-[#133261] mb-1.5 leading-tight tracking-tight">
          {product.name}
        </h1>
        <p className="text-[#133261] text-sm font-semibold mb-3">
          Pure by Nature, Trusted for Generations
        </p>

        {/* Rating */}
        <div className="flex items-center gap-1.5 mb-2">
          <div className="flex text-[#f5a623]">
            {[1, 2, 3, 4, 5].map((star) => (
              <svg key={star} className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
              </svg>
            ))}
          </div>
          <span className="text-[#133261] font-semibold text-xs">
            ({product.rating}) <span className="text-gray-400 font-normal ml-1">|</span> {product.reviews} reviews
          </span>
        </div>
      </div>

      {/* Choose Your Size */}
      {product.sizeOptions && (
        <div>
          <h2 className="text-lg font-bold text-[#133261] mb-4">Choose Your Size</h2>
          <div className="grid grid-cols-3 gap-3">
            {product.sizeOptions.map((opt) => {
              const isAvailable = opt.available !== false;
              const isSelected = isAvailable && selectedSizeObj?.size === opt.size;
              return (
                <div
                  key={opt.size}
                  onClick={() => {
                    if (isAvailable) setSelectedSizeObj(opt);
                  }}
                  className={`relative rounded-xl border-2 transition-all duration-200 overflow-hidden flex flex-col items-center p-3 bg-white ${
                    !isAvailable
                      ? "border-[#eaeaea] opacity-80 cursor-default"
                      : isSelected
                      ? "border-[#0051ff] shadow-sm scale-[1.02] cursor-pointer"
                      : "border-[#eaeaea] hover:border-[#133261]/30 hover:bg-gray-50 cursor-pointer"
                  }`}
                >
                  {/* Popular Badge */}
                  {isAvailable && opt.popular && (
                    <div className="absolute top-0 left-0 bg-[#0051ff] text-white text-[8px] font-bold px-1.5 py-0.5 rounded-br-md uppercase tracking-wide">
                      Popular
                    </div>
                  )}

                  {/* Checkmark Icon (only for available variants) */}
                  {isAvailable && (
                    <div className={`absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center transition-colors ${
                      isSelected ? "bg-[#0051ff] text-white" : "border-2 border-gray-200 bg-white"
                    }`}>
                      {isSelected && (
                        <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                      )}
                    </div>
                  )}

                  <div className="relative w-16 h-24 my-2 rounded-lg overflow-hidden">
                    <Image src={opt.image || product.image} alt={`${product.name} ${opt.size}`} fill className="object-cover" />
                  </div>
                  
                  <span className={`font-semibold text-xs mb-0.5 ${isSelected ? "text-[#0051ff]" : "text-[#133261]"}`}>
                    {opt.size}
                  </span>
                  {opt.price !== undefined ? (
                    <>
                      <span className="font-bold text-base text-[#133261] mb-0.5">
                        ₹{opt.price}
                      </span>
                      {opt.originalPrice && (
                        <span className="text-[11px] text-red-600 font-semibold">
                          MRP <span className="line-through">₹{opt.originalPrice}</span>
                        </span>
                      )}
                    </>
                  ) : opt.originalPrice !== undefined ? (
                    <span className="font-bold text-sm text-[#133261]">
                      MRP ₹{opt.originalPrice}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Banner */}
      <div className="bg-[#fcfdfd] border border-[#eef2f6] rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-center sm:text-left">
          <h3 className="text-base font-bold text-[#133261] mb-1">Ready to order?</h3>
          <p className="text-xs text-gray-600">Order securely via WhatsApp • Min. order 2 bottles (1 Litre).</p>
        </div>
        <div className="w-full sm:w-auto flex flex-col items-center">
          <button
            onClick={() => setShowModal(true)}
            className="w-full sm:w-64 flex items-center justify-center gap-2 bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm px-6 py-3 rounded-lg transition-all duration-200 shadow-sm hover:-translate-y-0.5"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.188.109-1.922-.125-.453-.141-1.031-.344-1.766-.656-3.078-1.328-5.094-4.438-5.25-4.641-.156-.203-1.25-1.656-1.25-3.156 0-1.5.781-2.234 1.063-2.547.281-.313.609-.391.813-.391.203 0 .406.016.578.016.188 0 .438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.375-.422.5-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.469.297.156.469.125.641-.078.172-.203.734-.859.938-1.156.203-.297.406-.25.688-.141.281.109 1.781.844 2.094 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
            </svg>
            Order on WhatsApp
          </button>
          <div className="flex items-center justify-center gap-2 text-[10px] font-semibold text-gray-500 mt-3 uppercase tracking-wide">
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
              SECURE &bull; FAST &bull; RELIABLE
            </span>
          </div>
        </div>
      </div>

      {/* Inserted Children (like Benefits Grid) */}
      {children && (
        <div className="pt-2">
          {children}
        </div>
      )}

      {/* Description & Feature Icons */}
      <div className="pt-6 border-t border-gray-100">
        <h2 className="text-lg font-bold text-[#133261] mb-2">About this product</h2>
        <p className="text-gray-600 text-sm leading-relaxed max-w-xl mb-6">
          {product.longDescription}
        </p>

        {/* Feature Icons */}
        <div className="flex flex-wrap items-center gap-6 sm:gap-8 pb-4">
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-10 h-10 rounded-full bg-[#133261]/5 flex items-center justify-center text-[#133261]">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
            </div>
            <span className="text-[10px] font-bold text-[#133261] text-center leading-tight">100% Natural<br/><span className="font-normal text-gray-500">Pure ingredients</span></span>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-10 h-10 rounded-full bg-[#133261]/5 flex items-center justify-center text-[#133261]">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
            </div>
            <span className="text-[10px] font-bold text-[#133261] text-center leading-tight">Cold Pressed<br/><span className="font-normal text-gray-500">Traditional extract</span></span>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-10 h-10 rounded-full bg-[#133261]/5 flex items-center justify-center text-[#133261]">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
            </div>
            <span className="text-[10px] font-bold text-[#133261] text-center leading-tight">Cruelty Free<br/><span className="font-normal text-gray-500">Kind to nature</span></span>
          </div>
        </div>
      </div>

      {/* Product Details Table */}
      {product.productDetails && (
        <div className="pt-2">
          <h2 className="text-lg font-bold text-[#133261] mb-4">Product Details</h2>
          <div className="bg-[#fcfdfd] border border-[#eef2f6] rounded-2xl overflow-hidden shadow-sm">
            <div className="p-5">
              <ul className="space-y-2">
                {product.benefits.map((ben) => (
                  <li key={ben} className="flex items-center gap-2.5 text-xs text-[#133261] font-medium">
                    <div className="bg-[#0051ff] text-white rounded-full p-0.5 flex-shrink-0">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                    </div>
                    {ben}
                  </li>
                ))}
              </ul>
            </div>
            
            <div className="border-t border-[#eef2f6]">
              {product.productDetails.map((detail, index) => (
                <div key={detail.label} className={`flex flex-col sm:flex-row sm:items-center py-3 px-5 gap-1 sm:gap-4 ${index % 2 === 0 ? "bg-white" : "bg-[#fcfdfd]"}`}>
                  <div className="sm:w-1/3 flex items-center gap-2.5 text-[#133261] font-semibold text-xs">
                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                    {detail.label}
                  </div>
                  <div className="sm:w-2/3 text-xs text-gray-600 font-medium">
                    {detail.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* FAQs */}
      {product.faqs && (
        <div className="pt-2">
          <h2 className="text-lg font-bold text-[#133261] mb-4">Frequently Asked Questions</h2>
          <div className="space-y-2.5">
            {product.faqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={index} className="bg-[#fcfdfd] border border-[#eef2f6] rounded-xl overflow-hidden transition-all duration-200">
                  <button 
                    onClick={() => toggleFaq(index)}
                    className="w-full flex items-center justify-between p-4 text-left focus:outline-none"
                  >
                    <span className="font-semibold text-[#133261] text-xs">{faq.question}</span>
                    <svg className={`w-4 h-4 flex-shrink-0 text-[#0051ff] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-0.5 text-xs text-gray-600 leading-relaxed animate-in slide-in-from-top-2 fade-in duration-200">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#102a45]/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl relative animate-in fade-in zoom-in duration-200 my-8">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute top-3 right-3 text-gray-400 hover:text-gray-700 bg-gray-100 hover:bg-gray-200 w-7 h-7 rounded-full flex items-center justify-center transition-colors z-10"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            
            <div className="p-5 sm:p-6 max-h-[85vh] overflow-y-auto">
              <h2 className="text-xl font-bold text-[#102a45] mb-1.5">Order Details</h2>
              <p className="text-gray-500 text-xs mb-5">Please fill in your details to complete your order via WhatsApp.</p>
              
              <form onSubmit={handleWhatsAppOrder} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#102a45] mb-1">Product</label>
                  <div className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-[#102a45] text-xs font-medium">
                    {product.name}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#102a45] mb-1">Variant Selected</label>
                    <div className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-[#102a45] text-xs font-medium">
                      {selectedSizeObj?.size} - ₹{unitPrice} × {quantity} = ₹{subtotal}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#102a45] mb-1">Quantity (Min. 2) *</label>
                    <select
                      name="quantity"
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-[#102a45] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#16a34a] focus:border-[#16a34a] transition-shadow"
                    >
                      {[2, 4, 6].map((num) => (
                        <option key={num} value={num}>
                          {num}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#102a45] mb-1">Your Name *</label>
                  <input 
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="Enter your full name"
                    className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-[#102a45] text-xs focus:outline-none focus:ring-2 focus:ring-[#16a34a] focus:border-[#16a34a] transition-shadow"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#102a45] mb-1">Phone Number (Optional)</label>
                  <input 
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="Enter your phone number"
                    className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-[#102a45] text-xs focus:outline-none focus:ring-2 focus:ring-[#16a34a] focus:border-[#16a34a] transition-shadow"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#102a45] mb-1">District *</label>
                    <input 
                      type="text"
                      name="district"
                      value={formData.district}
                      onChange={handleInputChange}
                      placeholder="e.g. Ernakulam"
                      className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-[#102a45] text-xs focus:outline-none focus:ring-2 focus:ring-[#16a34a] focus:border-[#16a34a] transition-shadow"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#102a45] mb-1">State *</label>
                    <input 
                      type="text"
                      name="state"
                      value={formData.state}
                      onChange={handleInputChange}
                      placeholder="e.g. Kerala"
                      className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-[#102a45] text-xs focus:outline-none focus:ring-2 focus:ring-[#16a34a] focus:border-[#16a34a] transition-shadow"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#102a45] mb-1">Delivery Address *</label>
                  <textarea 
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    rows="2"
                    placeholder="House name/no, street, landmark, pincode"
                    className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-[#102a45] text-xs focus:outline-none focus:ring-2 focus:ring-[#16a34a] focus:border-[#16a34a] transition-shadow"
                    required
                  ></textarea>
                </div>

                <div className="text-[11px] text-gray-700 bg-blue-50/70 border border-blue-100 rounded-lg px-3 py-2.5 space-y-1 leading-relaxed">
                  <div className="flex justify-between font-medium">
                    <span>Items ({quantity} × ₹{unitPrice}):</span>
                    <span>₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span>Delivery ({deliveryLabel}):</span>
                    <span>
                      {isPalakkad ? (
                        <span className="text-green-700 font-semibold">Free</span>
                      ) : isKerala || isOtherState ? (
                        `₹${deliveryCharge}`
                      ) : (
                        "Enter District & State"
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-[#102a45] pt-1 border-t border-blue-100">
                    <span>Total Payable:</span>
                    <span>₹{totalPrice}</span>
                  </div>
                  <p className="text-[10px] text-gray-500 pt-1">
                    Min. order: 2 bottles (1L) • Local (Palakkad): Free • Within Kerala: ₹{keralaRate} • Other States: ₹{otherStateRate}
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full mt-2 flex items-center justify-center gap-2 bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm px-6 py-3 rounded-lg transition-all duration-200 shadow-sm"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.188.109-1.922-.125-.453-.141-1.031-.344-1.766-.656-3.078-1.328-5.094-4.438-5.25-4.641-.156-.203-1.25-1.656-1.25-3.156 0-1.5.781-2.234 1.063-2.547.281-.313.609-.391.813-.391.203 0 .406.016.578.016.188 0 .438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.375-.422.5-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.469.297.156.469.125.641-.078.172-.203.734-.859.938-1.156.203-.297.406-.25.688-.141.281.109 1.781.844 2.094 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
                  </svg>
                  Send to WhatsApp
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

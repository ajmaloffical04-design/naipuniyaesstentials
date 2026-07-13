"use client";
import { useState } from "react";

export default function RazorpayCheckout({ amount, buttonText = "Pay Now" }) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePayment = async () => {
    setLoading(true);
    setErrorMsg("");
    
    // 1. Load the script
    const res = await loadRazorpayScript();
    if (!res) {
      setErrorMsg("Razorpay SDK failed to load. Are you online?");
      setLoading(false);
      return;
    }

    // 2. Create the order on your backend
    try {
      const orderResponse = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: amount }), // e.g., 500 for ₹500
      });
      
      const orderData = await orderResponse.json();

      if (!orderResponse.ok) {
        throw new Error(orderData.error || "Failed to create order");
      }

      // 3. Open Razorpay Checkout Modal
      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, // Public key
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Naipunya Essentials",
        description: "Test Transaction",
        order_id: orderData.id,
        handler: async function (response) {
          // 4. Verify Payment Signature on backend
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
            } else {
              alert(`Payment verification failed: ${verifyData.error}`);
            }
          } catch (err) {
            console.error(err);
            alert("An error occurred during payment verification.");
          }
        },
        prefill: {
          name: "John Doe",
          email: "john@example.com",
          contact: "9999999999",
        },
        theme: {
          color: "#3399cc",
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
    <div className="flex flex-col items-center">
      <button
        onClick={handlePayment}
        disabled={loading}
        className="bg-blue-600 text-white px-8 py-3 rounded-md hover:bg-blue-700 disabled:opacity-50 font-semibold transition-colors"
      >
        {loading ? "Processing..." : buttonText}
      </button>
      {errorMsg && <p className="text-red-500 mt-2 text-sm">{errorMsg}</p>}
    </div>
  );
}

import { apiRequest } from '../services/api';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Opens the official Razorpay Checkout Popup for a SaaS subscription plan.
 * Verifies the payment signature server-side via HMAC-SHA256 before resolving.
 */
export async function openRazorpayPlanCheckout({
  planId,
  clinicName = 'ZhanX DentalCare',
  email = '',
  contact = '',
  auth = true,
}) {
  const sdkLoaded = await loadRazorpayScript();
  if (!sdkLoaded || !window.Razorpay) {
    throw new Error('Could not load Razorpay Checkout SDK. Check your internet connection.');
  }

  // 1. Create order on backend (uses RAZORPAY_KEY_SECRET securely on server)
  const orderRes = await apiRequest('/payments/razorpay/order', {
    method: 'POST',
    auth,
    body: { planId, clinicName, email, contact },
  });
  const order = orderRes?.data;
  if (!order?.orderId || !order?.keyId) {
    throw new Error('Failed to initialize Razorpay order.');
  }

  // 2. Launch official Razorpay Checkout Popup
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency || 'INR',
      name: 'ZhanX DentalCare',
      description: `${order.planName} Subscription (ZNS Solution)`,
      order_id: order.orderId,
      prefill: {
        name: clinicName,
        email,
        contact,
      },
      theme: {
        color: '#063B7E',
      },
      config: {
        display: {
          blocks: {
            upi_block: {
              name: 'Pay using UPI ID',
              instruments: [
                {
                  method: 'upi',
                  flows: ['collect', 'qr'],
                },
              ],
            },
          },
          preferences: {
            show_default_blocks: true,
          },
        },
      },
      handler: async (response) => {
        try {
          const verifyPath = auth ? '/payments/razorpay/verify' : '/payments/razorpay/verify-onboarding';
          const verifyRes = await apiRequest(verifyPath, {
            method: 'POST',
            auth,
            body: {
              ...response,
              planId,
              email,
              clinicName,
            },
          });
          resolve(verifyRes?.data || verifyRes);
        } catch (err) {
          reject(err);
        }
      },
      modal: {
        ondismiss: () => {
          reject(new Error('Payment cancelled by user.'));
        },
      },
    });
    rzp.on('payment.failed', (resp) => {
      reject(new Error(resp?.error?.description || 'Razorpay payment failed.'));
    });
    rzp.open();
  });
}

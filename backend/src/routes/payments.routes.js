import crypto from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env.js';
import { query, withTransaction } from '../database/db.js';
import { requireClinicAuth } from '../middleware/auth.js';
import { generateId } from '../utils/password.js';
import { badRequest, notFoundErr } from '../utils/errors.js';
import { logAudit } from '../services/audit.service.js';
import { sendEmail, buildPaymentReceiptEmail } from '../services/email.service.js';

const router = express.Router();

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
});

function addMonthsISO(months) {
  const d = new Date();
  d.setMonth(d.getMonth() + Number(months || 1));
  return d.toISOString().split('T')[0];
}

// Server-authoritative Sub-Branch Add-On Plans (50% off main clinic plan)
const SUB_BRANCH_PLANS = {
  'PLAN-BRANCH-MONTHLY': { id: 'PLAN-BRANCH-MONTHLY', name: 'Sub-Branch Monthly Add-On', price: 1499, billing_cycle: 'Monthly', durationMonths: 1 },
  'PLAN-BRANCH-YEARLY': { id: 'PLAN-BRANCH-YEARLY', name: 'Sub-Branch Yearly Add-On', price: 12999, billing_cycle: 'Yearly', durationMonths: 12 },
};

async function resolvePlanRow(clientOrQuery, planId) {
  if (SUB_BRANCH_PLANS[planId]) {
    return SUB_BRANCH_PLANS[planId];
  }
  const { rows } = await clientOrQuery('SELECT * FROM saas_plans WHERE id = $1', [planId]);
  return rows[0] || null;
}

// Public read-only config endpoint (exposes ONLY keyId — NEVER keySecret!)
router.get('/config', (_req, res) => {
  res.json({
    ok: true,
    enabled: Boolean(config.razorpay.keyId && config.razorpay.keySecret),
    keyId: config.razorpay.keyId || '',
    mode: config.razorpay.keyId.startsWith('rzp_live_') ? 'live' : 'test',
  });
});

// Create a Razorpay Order for a SaaS subscription plan (authenticated clinic OR public onboarding)
router.post('/razorpay/order', paymentLimiter, async (req, res, next) => {
  try {
    if (!config.razorpay.keyId || !config.razorpay.keySecret) {
      throw badRequest('Razorpay is not configured on the server.');
    }

    const { planId, clinicName = 'Dental Clinic', branchId = '', branchName = '', email = '', contact = '' } = req.body || {};
    if (!planId) throw badRequest('planId is required');

    const plan = await resolvePlanRow(query, planId);
    if (!plan) throw notFoundErr('Subscription plan not found');

    const amountINR = Number(plan.price || 0);
    if (amountINR <= 0) {
      throw badRequest('Free Trial plan does not require payment.');
    }

    const amountPaise = Math.round(amountINR * 100);
    const receipt = `rcpt_${Date.now()}`;
    const authHeader = Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');

    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          planId: plan.id,
          planName: plan.name,
          clinicName,
          email,
          contact,
        },
      }),
    });

    const order = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !order?.id) {
      throw badRequest(order?.error?.description || 'Failed to create Razorpay order');
    }

    res.json({
      ok: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency || 'INR',
        keyId: config.razorpay.keyId,
        planId: plan.id,
        planName: plan.name,
        amountINR,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Verify Razorpay payment signature server-side (HMAC-SHA256) & activate plan + record invoice + email receipt
router.post('/razorpay/verify', paymentLimiter, requireClinicAuth, async (req, res, next) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planId,
    } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !planId) {
      throw badRequest('Missing Razorpay payment verification fields');
    }
    if (!config.razorpay.keySecret) {
      throw badRequest('Razorpay secret not configured on server');
    }

    // Timing-safe HMAC-SHA256 signature verification
    const expected = crypto
      .createHmac('sha256', config.razorpay.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(razorpay_signature));
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw badRequest('Invalid Razorpay payment signature verification failed');
    }

    const result = await withTransaction(async (client) => {
      const [planRes, clinicRes, setRes] = await Promise.all([
        client.query('SELECT * FROM saas_plans WHERE id = $1', [planId]),
        client.query('SELECT * FROM clinics WHERE id = $1', [req.clinicId]),
        client.query("SELECT value FROM platform_settings WHERE key='global'"),
      ]);
      const plan = planRes.rows[0];
      const clinic = clinicRes.rows[0];
      if (!plan) throw notFoundErr('Plan not found');

      const durationMonths = Number(
        plan.data?.durationMonths || (plan.billing_cycle === 'Yearly' ? 12 : plan.billing_cycle === 'Half-Yearly' ? 6 : 1)
      );
      const startDate = new Date().toISOString().split('T')[0];
      const expiryDate = addMonthsISO(durationMonths);
      const amount = Number(plan.price || 0);
      const gstPct = Number(setRes.rows[0]?.value?.gstPercentage || 18);
      const gstAmount = Math.round(amount - amount / (1 + gstPct / 100));

      // Upsert subscription
      const existingSub = await client.query(
        'SELECT id FROM saas_subscriptions WHERE clinic_id = $1 ORDER BY updated_at DESC LIMIT 1',
        [req.clinicId]
      );
      const subId = existingSub.rows[0]?.id || generateId('SUB');
      const subData = {
        id: subId,
        clinicId: req.clinicId,
        clinicName: clinic?.name || 'Clinic',
        planId: plan.id,
        planName: plan.name,
        billingAmount: amount,
        startDate,
        expiryDate,
        endDate: expiryDate,
        paymentStatus: 'Paid',
        status: 'Active',
        razorpayPaymentId: razorpay_payment_id,
      };
      if (existingSub.rows[0]) {
        await client.query(
          "UPDATE saas_subscriptions SET plan_id=$1, status='Active', start_date=$2, end_date=$3, data=$4, updated_at=NOW() WHERE id=$5",
          [plan.id, startDate, expiryDate, subData, subId]
        );
      } else {
        await client.query(
          "INSERT INTO saas_subscriptions (id, clinic_id, plan_id, status, start_date, end_date, data) VALUES ($1,$2,$3,'Active',$4,$5,$6)",
          [subId, req.clinicId, plan.id, startDate, expiryDate, subData]
        );
      }

      // Update clinic plan & status
      await client.query(
        "UPDATE clinics SET plan_id=$1, status='Active', updated_at=NOW() WHERE id=$2",
        [plan.id, req.clinicId]
      );

      // Record SaaS transaction
      const txnId = generateId('TXN');
      const invoiceNo = `INV-${new Date().getFullYear()}-${txnId.replace('TXN-', '')}`;
      const paidAt = new Date().toISOString();
      const txData = {
        id: txnId,
        clinicId: req.clinicId,
        clinicName: clinic?.name || 'Clinic',
        planId: plan.id,
        planName: plan.name,
        paymentDate: startDate,
        paidAt,
        paymentMethod: 'Razorpay',
        amount,
        status: 'Successful',
        invoiceNo,
        invoiceSent: false,
        gstAmount,
        payerName: req.user.name || '',
        payerEmail: req.user.email || '',
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        upiRef: razorpay_payment_id,
        notes: `Online payment via Razorpay (${razorpay_payment_id}) by ${req.user.name || req.user.email}`,
      };
      await client.query(
        "INSERT INTO saas_transactions (id, clinic_id, amount, status, date, data) VALUES ($1,$2,$3,'Successful',$4,$5)",
        [txnId, req.clinicId, amount, startDate, txData]
      );

      return { subscription: subData, transaction: txData, clinicEmail: clinic?.email || req.user.email, clinicName: clinic?.name };
    });

    await logAudit({
      scope: 'clinic',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'Subscriptions',
      action: `Paid ${result.transaction.planName} (₹${result.transaction.amount}) via Razorpay (${razorpay_payment_id})`,
    });

    // Send confirmation receipt email via Resend & update invoiceSent flag
    const recipient = result.clinicEmail || req.user.email;
    const receiptEmail = buildPaymentReceiptEmail({
      clinicName: result.clinicName,
      planName: result.transaction.planName,
      amount: result.transaction.amount,
      paymentId: razorpay_payment_id,
      invoiceNo: result.transaction.invoiceNo,
      expiryDate: result.subscription.expiryDate,
    });
    const emailResult = await sendEmail({ to: recipient, ...receiptEmail });
    const emailSent = Boolean(emailResult?.ok);
    if (emailSent) {
      await query(
        "UPDATE saas_transactions SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{invoiceSent}', 'true'::jsonb) WHERE id = $1",
        [result.transaction.id]
      );
      result.transaction.invoiceSent = true;
    }

    await logAudit({
      scope: 'admin',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'Payments',
      action: `${result.clinicName || req.clinicId} paid ₹${result.transaction.amount} for ${result.transaction.planName} via Razorpay (${razorpay_payment_id}) · Invoice ${result.transaction.invoiceNo} · Email ${emailSent ? 'Sent' : 'Pending'}`,
    });

    res.json({
      ok: true,
      data: {
        ...result,
        emailSent,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Public verification for onboarding plan payments (returns receipt summary — clinic still pending Super Admin approval)
router.post('/razorpay/verify-onboarding', paymentLimiter, async (req, res, next) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planId,
      email = '',
      clinicName = 'Dental Clinic',
    } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw badRequest('Missing Razorpay verification fields');
    }

    const expected = crypto
      .createHmac('sha256', config.razorpay.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(razorpay_signature));
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw badRequest('Invalid Razorpay payment signature');
    }

    const planRes = await query('SELECT name, price FROM saas_plans WHERE id = $1', [planId]);
    const plan = planRes.rows[0] || { name: planId || 'Paid Plan', price: 0 };
    const txnId = generateId('TXN');
    const today = new Date().toISOString().split('T')[0];
    const invoiceNo = `INV-${new Date().getFullYear()}-${txnId.replace('TXN-', '')}`;
    const txData = {
      id: txnId,
      clinicId: null,
      clinicName,
      planId,
      planName: plan.name,
      paymentDate: today,
      paymentMethod: 'Razorpay',
      amount: Number(plan.price || 0),
      status: 'Successful',
      invoiceNo,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      notes: `Onboarding payment via Razorpay (${email})`,
    };
    await query(
      "INSERT INTO saas_transactions (id, clinic_id, amount, status, date, data) VALUES ($1,NULL,$2,'Successful',$3,$4)",
      [txnId, txData.amount, today, txData]
    );

    if (email) {
      const receipt = buildPaymentReceiptEmail({
        clinicName,
        planName: plan.name,
        amount: txData.amount,
        paymentId: razorpay_payment_id,
        invoiceNo,
        expiryDate: 'Pending Onboarding Activation',
      });
      sendEmail({ to: email, ...receipt }).catch(() => {});
    }

    res.json({ ok: true, data: txData });
  } catch (err) {
    next(err);
  }
});

// Record PhonePe UPI QR subscription payment in PostgreSQL (visible immediately in Super Admin + Audit Logs)
router.post('/upi-record', paymentLimiter, requireClinicAuth, async (req, res, next) => {
  try {
    const { planId, upiRef, branchId = '', branchName = '' } = req.body || {};
    const cleanRef = String(upiRef || '').trim();
    if (!planId) throw badRequest('planId is required');
    if (cleanRef.length < 3) throw badRequest('UPI number / transaction reference is required');

    const isSubBranchPlan = Boolean(SUB_BRANCH_PLANS[planId] || (branchId && branchId !== 'BR-01'));

    const result = await withTransaction(async (client) => {
      const [plan, clinicRes, setRes] = await Promise.all([
        resolvePlanRow((sql, params) => client.query(sql, params), planId),
        client.query('SELECT * FROM clinics WHERE id = $1', [req.clinicId]),
        client.query("SELECT value FROM platform_settings WHERE key='global'"),
      ]);
      const clinic = clinicRes.rows[0];
      if (!plan) throw notFoundErr('Plan not found');

      const durationMonths = Number(
        plan.durationMonths || plan.data?.durationMonths || (plan.billing_cycle === 'Yearly' ? 12 : plan.billing_cycle === 'Half-Yearly' ? 6 : 1)
      );
      const startDate = new Date().toISOString().split('T')[0];
      const paidAt = new Date().toISOString();
      const expiryDate = addMonthsISO(durationMonths);
      const amount = Number(plan.price || 0);
      const gstPct = Number(setRes.rows[0]?.value?.gstPercentage || 18);
      const gstAmount = Math.round(amount - amount / (1 + gstPct / 100));

      let updatedBranches = null;
      if (isSubBranchPlan && branchId) {
        const existingBranches = Array.isArray(clinic?.branches) ? clinic.branches : [];
        updatedBranches = existingBranches.map((b) =>
          b.id === branchId
            ? {
                ...b,
                planId: plan.id,
                planName: plan.name,
                planPrice: amount,
                planStatus: 'Active',
                paidAt,
                expiryDate,
                upiRef: cleanRef,
              }
            : b
        );
        await client.query(
          'UPDATE clinics SET branches = $1::jsonb, updated_at = NOW() WHERE id = $2',
          [JSON.stringify(updatedBranches), req.clinicId]
        );
      }

      const existingSub = await client.query(
        'SELECT id FROM saas_subscriptions WHERE clinic_id = $1 ORDER BY updated_at DESC LIMIT 1',
        [req.clinicId]
      );
      const subId = existingSub.rows[0]?.id || generateId('SUB');
      let subData = {
        id: subId,
        clinicId: req.clinicId,
        clinicName: clinic?.name || 'Clinic',
        planId: plan.id,
        planName: plan.name,
        billingAmount: amount,
        startDate,
        expiryDate,
        endDate: expiryDate,
        paymentStatus: 'Paid',
        paymentMethod: 'PhonePe UPI QR',
        status: 'Active',
        upiRef: cleanRef,
        paidAt,
      };

      if (!isSubBranchPlan) {
        if (existingSub.rows[0]) {
          await client.query(
            "UPDATE saas_subscriptions SET plan_id=$1, status='Active', start_date=$2, end_date=$3, data=$4, updated_at=NOW() WHERE id=$5",
            [plan.id, startDate, expiryDate, subData, subId]
          );
        } else {
          await client.query(
            "INSERT INTO saas_subscriptions (id, clinic_id, plan_id, status, start_date, end_date, data) VALUES ($1,$2,$3,'Active',$4,$5,$6)",
            [subId, req.clinicId, plan.id, startDate, expiryDate, subData]
          );
        }
        await client.query(
          "UPDATE clinics SET plan_id=$1, status='Active', updated_at=NOW() WHERE id=$2",
          [plan.id, req.clinicId]
        );
      }

      const txnId = generateId('TXN');
      const invoiceNo = `INV-${new Date().getFullYear()}-${txnId.replace('TXN-', '')}`;
      const txData = {
        id: txnId,
        clinicId: req.clinicId,
        branchId: branchId || 'BR-01',
        branchName: branchName || '',
        clinicName: clinic?.name || 'Clinic',
        planId: plan.id,
        planName: branchName ? `${plan.name} (${branchName})` : plan.name,
        paymentDate: startDate,
        paidAt,
        paymentMethod: 'PhonePe UPI QR',
        amount,
        status: 'Successful',
        invoiceNo,
        invoiceSent: false,
        gstAmount,
        upiRef: cleanRef,
        payerName: req.user.name || '',
        payerEmail: req.user.email || '',
        notes: `PhonePe UPI QR payment (${cleanRef})${branchName ? ` for branch ${branchName}` : ''} by ${req.user.name || req.user.email}`,
      };
      await client.query(
        "INSERT INTO saas_transactions (id, clinic_id, amount, status, date, data) VALUES ($1,$2,$3,'Successful',$4,$5)",
        [txnId, req.clinicId, amount, startDate, txData]
      );

      return { subscription: subData, transaction: txData, branches: updatedBranches, clinicEmail: clinic?.email || req.user.email, clinicName: clinic?.name };
    });

    const recipient = result.clinicEmail || req.user.email;
    const receiptEmail = buildPaymentReceiptEmail({
      clinicName: result.clinicName,
      planName: result.transaction.planName,
      amount: result.transaction.amount,
      paymentId: cleanRef,
      invoiceNo: result.transaction.invoiceNo,
      expiryDate: result.subscription.expiryDate,
    });
    const emailResult = await sendEmail({ to: recipient, ...receiptEmail });
    const emailSent = Boolean(emailResult?.ok);
    if (emailSent) {
      await query(
        "UPDATE saas_transactions SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{invoiceSent}', 'true'::jsonb) WHERE id = $1",
        [result.transaction.id]
      );
      result.transaction.invoiceSent = true;
    }

    await Promise.all([
      logAudit({
        scope: 'clinic',
        clinicId: req.clinicId,
        actorId: req.user.id,
        actorName: req.user.name,
        module: 'Subscriptions',
        action: `Paid ${result.transaction.planName} (₹${result.transaction.amount}) via PhonePe UPI QR (${cleanRef})`,
      }),
      logAudit({
        scope: 'admin',
        clinicId: req.clinicId,
        actorId: req.user.id,
        actorName: req.user.name,
        module: 'Payments',
        action: `${result.clinicName || req.clinicId} paid ₹${result.transaction.amount} for ${result.transaction.planName} via PhonePe UPI QR (${cleanRef}) · Invoice ${result.transaction.invoiceNo} · Email ${emailSent ? 'Sent' : 'Pending'}`,
      }),
    ]);

    res.status(201).json({ ok: true, data: { ...result, emailSent } });
  } catch (err) {
    next(err);
  }
});

export default router;

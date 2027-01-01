import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import ZHANX_LOGO from '../../assets/zhanx-official-logo.png';
import PRIVACY_ILLUSTRATION from '../../assets/privacy-policy-illustration.png';

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F1F7FF] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl rounded-[24px] border border-slate-200 bg-white p-6 sm:p-10 shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <img src={ZHANX_LOGO} alt="ZhanX DentalCare" className="h-11 w-auto object-contain" />
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-[#063B7E] hover:bg-blue-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
          </Link>
        </div>

        <div className="mt-6 flex flex-col-reverse items-center justify-between gap-6 rounded-2xl border border-blue-100 bg-[#F4F9FF] p-5 sm:flex-row">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <ShieldCheck className="h-4 w-4" /> Data Protection &amp; Privacy
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#0B1930]">
              Privacy Policy
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Last updated: January 2027 · Aligned with India DPDP Act 2023 principles
            </p>
          </div>
          <img
            src={PRIVACY_ILLUSTRATION}
            alt="Privacy Policy Illustration"
            className="h-36 w-auto shrink-0 rounded-xl object-contain sm:h-40"
          />
        </div>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-700">
          <section>
            <h2 className="text-base font-bold text-[#0B1930]">1. Information We Collect</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li><strong>Clinic &amp; Onboarding Data:</strong> Clinic name, owner/doctor details, contact email/phone, address, DCI/registration certificates.</li>
              <li><strong>Clinical &amp; Operational Records:</strong> Patient profiles, appointments, dental charts, prescriptions, X-rays, invoices, and inventory entered by authorized clinic staff.</li>
              <li><strong>Security &amp; Audit Logs:</strong> Login timestamps, role changes, and key operational actions stored in tamper-resistant audit logs.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">2. How We Protect Your Data</h2>
            <p className="mt-1">
              All passwords are hashed with <strong>bcrypt</strong>. Sessions use signed JWT access tokens with rotating SHA-256 hashed refresh tokens. Every clinic is strictly isolated by server-side <code>clinic_id</code> checks and multi-branch permissions.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">3. Payments (Razorpay) &amp; Emails (Resend)</h2>
            <p className="mt-1">
              Subscription payments are processed securely by <strong>Razorpay</strong>. We do <strong>not</strong> store your card numbers, CVV, or UPI PINs on our servers — we verify payment signatures via HMAC-SHA256 and retain only transaction IDs and invoice summaries. Transactional receipt emails are delivered via <strong>Resend</strong>.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">4. Data Sharing &amp; Retention</h2>
            <p className="mt-1">
              We never sell or rent clinic or patient data to advertisers or third parties. Data is shared only with essential infrastructure/payment processors required to run the service, or when required by applicable law.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">5. Your Rights &amp; Contact</h2>
            <p className="mt-1">
              Authorized clinic administrators may request data export, correction, or account deactivation (subject to the 15-day grace period and statutory medical/tax record retention). Reach us at{' '}
              <span className="font-semibold text-[#063B7E]">support@dentflow.in</span>.
            </p>
          </section>
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} ZNS Solution · ZhanX DentalCare</span>
          <Link to="/terms" className="font-semibold text-[#0284C7] hover:underline">
            View Terms &amp; Conditions →
          </Link>
        </div>
      </div>
    </div>
  );
}

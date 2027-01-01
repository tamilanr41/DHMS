import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import ZHANX_LOGO from '../../assets/zhanx-official-logo.png';

export function TermsPage() {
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

        <div className="mt-6 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
          <FileText className="h-4 w-4" /> Legal Agreement
        </div>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#0B1930]">
          Terms &amp; Conditions
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Last updated: January 2027 · Operated by ZNS Solution (ZhanX DentalCare SaaS)
        </p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-700">
          <section>
            <h2 className="text-base font-bold text-[#0B1930]">1. Acceptance of Terms</h2>
            <p className="mt-1">
              By accessing or using the ZhanX DentalCare SaaS platform, you agree to be bound by these Terms &amp; Conditions. If you represent a dental clinic or organization, you confirm you are authorized to accept these terms on its behalf.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">2. Subscription, Free Trial &amp; Payments</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>Eligible newly approved clinics receive a <strong>30-day Free Trial</strong> to evaluate core platform features.</li>
              <li>Paid subscriptions (Monthly, Half-Yearly, Yearly) are billed in INR via <strong>Razorpay</strong>. Applicable GST is calculated as shown on your tax invoice.</li>
              <li>Subscriptions nearing expiry receive reminders 7 days prior. After a 3-day grace period, unpaid accounts are marked <strong>Expired</strong> until renewed.</li>
              <li>Fees paid for active subscription periods are non-refundable except in cases of verified duplicate charges.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">3. Clinic Data, Multi-Branch &amp; Medical Compliance</h2>
            <p className="mt-1">
              Your clinic retains full ownership of its patient records, prescriptions, X-rays, and billing invoices. You are solely responsible for maintaining accurate clinical entries, safeguarding staff credentials, and complying with applicable Indian healthcare and GST regulations.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">4. Account Deactivation &amp; 15-Day Grace Period</h2>
            <p className="mt-1">
              Staff or clinic profile deletion requests enter a <strong>15-day grace period</strong> during which logging back in cancels the request. After 15 days, personal login credentials are deactivated/anonymized; however, statutory medical records and GST invoices are retained securely for clinic continuity and legal compliance.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">5. Acceptable Use &amp; Security</h2>
            <p className="mt-1">
              Users may not attempt to bypass tenant/branch isolation, reverse-engineer APIs, upload malicious files, or share login credentials across unauthorized personnel. All actions are logged in an immutable audit trail.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0B1930]">6. Contact</h2>
            <p className="mt-1">
              For billing, legal, or support inquiries, contact <strong>ZNS Solution</strong> at{' '}
              <span className="font-semibold text-[#063B7E]">support@dentflow.in</span>.
            </p>
          </section>
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} ZNS Solution · ZhanX DentalCare</span>
          <Link to="/privacy" className="font-semibold text-[#0284C7] hover:underline">
            View Privacy Policy →
          </Link>
        </div>
      </div>
    </div>
  );
}

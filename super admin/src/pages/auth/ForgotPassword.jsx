import { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, KeyRound, CheckCircle2, Lock } from 'lucide-react';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { NotificationContext } from '../../context/NotificationContext';
import { validateEmail, validateRequired } from '../../utils/validation';

export function ForgotPassword() {
  const navigate = useNavigate();
  const notif = useContext(NotificationContext);
  const [step, setStep] = useState(1); // 1: Email, 2: OTP verify, 3: Reset Password, 4: Done
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const err = validateEmail(email);
    if (err) return setError(err);
    setError('');
    setLoading(true);
    await new Promise((r) => setTimeout(r, 400));
    setLoading(false);
    setStep(2);
    notif?.showToast('Demo verification code sent: use 123456', 'info');
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.trim().length < 4) return setError('Enter the 6-digit verification code (demo: 123456).');
    setError('');
    setLoading(true);
    await new Promise((r) => setTimeout(r, 350));
    setLoading(false);
    setStep(3);
  };

  const handleReset = async (e) => {
    e.preventDefault();
    const err = validateRequired(newPassword, 'New password');
    if (err) return setError(err);
    if (newPassword.length < 6) return setError('Password must be at least 6 characters.');
    if (newPassword !== confirmPassword) return setError('Passwords do not match.');
    setError('');
    setLoading(true);
    await new Promise((r) => setTimeout(r, 450));
    setLoading(false);
    setStep(4);
    notif?.showToast('Password reset simulated successfully (demo mode).', 'success');
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-[18px] border border-[#E7ECF2] shadow-[0_10px_30px_rgba(11,25,48,0.05)] p-7 sm:p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#8492A6] hover:text-[#142B4A] mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Login
        </Link>

        {/* Step Indicator */}
        {step < 4 && (
          <div className="flex items-center gap-2 mb-6">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  step >= s ? 'bg-[#142B4A]' : 'bg-[#E7ECF2]'
                }`}
              />
            ))}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <h1 className="text-2xl font-bold text-[#0B1930]">Forgot Password</h1>
            <p className="text-sm text-[#8492A6]">
              Enter your registered administrator email. We will simulate sending a verification code.
            </p>
            {error && <p className="text-xs text-[#E56B70] bg-[#FDEEEF] px-3 py-2 rounded-[8px]">{error}</p>}
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="superadmin@dentflow.in"
              icon={Mail}
              required
            />
            <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
              Send Verification Code
            </Button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <h1 className="text-2xl font-bold text-[#0B1930]">Verify Email</h1>
            <p className="text-sm text-[#8492A6]">
              Enter the verification code sent to <strong className="text-[#172B4D]">{email}</strong>. (Demo code: <strong>123456</strong>)
            </p>
            {error && <p className="text-xs text-[#E56B70] bg-[#FDEEEF] px-3 py-2 rounded-[8px]">{error}</p>}
            <Input
              label="Verification Code"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
              icon={KeyRound}
              required
            />
            <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
              Verify Code
            </Button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleReset} className="space-y-4">
            <h1 className="text-2xl font-bold text-[#0B1930]">Reset Password</h1>
            <p className="text-sm text-[#8492A6]">Choose a strong new password for your admin account.</p>
            {error && <p className="text-xs text-[#E56B70] bg-[#FDEEEF] px-3 py-2 rounded-[8px]">{error}</p>}
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              icon={Lock}
              required
            />
            <Input
              label="Confirm Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              icon={Lock}
              required
            />
            <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
              Update Password
            </Button>
          </form>
        )}

        {step === 4 && (
          <div className="text-center py-4">
            <div className="h-14 w-14 rounded-full bg-[#E9F7F2] text-[#24A47F] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-bold text-[#0B1930]">Password Reset Complete</h1>
            <p className="text-sm text-[#8492A6] mt-2">
              In this demo environment your password was not modified on a live server. Click below to sign in.
            </p>
            <Button
              variant="primary"
              size="lg"
              className="w-full mt-6"
              onClick={() => navigate('/login')}
            >
              Return to Sign In
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

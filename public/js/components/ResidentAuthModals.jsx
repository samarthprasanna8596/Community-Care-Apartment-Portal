// Shared 3-Step Email OTP Password Reset Flow Component
window.ForgotPasswordFlow = function({
  initialEmail = '',
  placeholderEmail = 'e.g. ananya.sharma@silverline.com',
  onBackToLogin,
  onResetComplete,
  setParentError,
  setParentSuccess
}) {
  const [step, setStep] = React.useState(1); // 1: Email, 2: 6-digit OTP, 3: New Password
  const [email, setEmail] = React.useState(initialEmail);
  const [otp, setOtp] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const Spinner = () => (
    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 inline-block" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setParentError('');
    setParentSuccess('');
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setParentError('Please enter a valid registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await API.auth.sendOtp(normalized, 'reset_password');
      if (res.success) {
        setEmail(normalized);
        setStep(2);
        setCooldown(30);
        setParentSuccess(res.message || 'OTP sent to your email. Please check your inbox.');
      }
    } catch (err) {
      setParentError(err.message || 'Failed to send OTP. Please check your email and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setParentError('');
    setParentSuccess('');
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setParentError('Please enter a valid 6-digit numeric OTP.');
      return;
    }

    setLoading(true);
    try {
      const res = await API.auth.verifyOtp(email, cleanOtp);
      if (res.success) {
        setStep(3);
        setParentSuccess(res.message || 'OTP verified. Please set your new password.');
      }
    } catch (err) {
      setParentError(err.message || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setParentError('');
    setParentSuccess('');

    if (newPassword.length < 6) {
      setParentError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setParentError('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setLoading(true);
    try {
      const res = await API.auth.resetPassword(email, otp.trim(), newPassword);
      if (res.success) {
        onResetComplete(email, res.message || 'Password updated successfully. You can now log in.');
      }
    } catch (err) {
      setParentError(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Step Progress Indicator */}
      <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 px-1">
        <span className={step >= 1 ? 'text-[#2C1810]' : ''}>1. Email</span>
        <span className="flex-1 h-0.5 mx-2 bg-gray-200">
          <span className={`block h-full bg-[#D4AF37] transition-all duration-300 ${step >= 2 ? 'w-full' : 'w-0'}`}></span>
        </span>
        <span className={step >= 2 ? 'text-[#2C1810]' : ''}>2. Verify OTP</span>
        <span className="flex-1 h-0.5 mx-2 bg-gray-200">
          <span className={`block h-full bg-[#D4AF37] transition-all duration-300 ${step >= 3 ? 'w-full' : 'w-0'}`}></span>
        </span>
        <span className={step >= 3 ? 'text-[#2C1810]' : ''}>3. New Password</span>
      </div>

      {/* STEP 1: ENTER EMAIL */}
      {step === 1 && (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <p className="text-xs text-gray-600 leading-relaxed">
            Enter your registered email address. We will send a 6-digit verification OTP valid for 10 minutes.
          </p>
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Registered Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={placeholderEmail}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-md transition disabled:opacity-60 cursor-pointer shadow-sm"
          >
            {loading ? (
              <span className="inline-flex items-center justify-center">
                <Spinner />
                Sending OTP...
              </span>
            ) : (
              'Send OTP'
            )}
          </button>
        </form>
      )}

      {/* STEP 2: ENTER 6-DIGIT OTP */}
      {step === 2 && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="p-3 rounded-xl bg-[#FAF2EC] border border-[#E8DFD8] text-xs text-[#2C1810] flex items-center justify-between">
            <span>
              Sent to <strong className="font-bold">{email}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setOtp('');
                setParentError('');
                setParentSuccess('');
              }}
              className="text-[#AA7C11] font-bold hover:underline cursor-pointer"
            >
              Change
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Enter 6-Digit OTP
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-center text-lg font-black tracking-[0.4em] text-[#2C1810] font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full py-3 rounded-xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-md transition disabled:opacity-60 cursor-pointer shadow-sm"
          >
            {loading ? (
              <span className="inline-flex items-center justify-center">
                <Spinner />
                Verifying OTP...
              </span>
            ) : (
              'Verify OTP'
            )}
          </button>

          <div className="flex items-center justify-center text-xs pt-1">
            {cooldown > 0 ? (
              <span className="text-gray-500 font-medium">
                Resend OTP available in <strong className="text-[#2C1810]">{cooldown}s</strong>
              </span>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSendOtp()}
                className="font-bold text-[#AA7C11] hover:text-[#2C1810] hover:underline cursor-pointer disabled:opacity-50"
              >
                Resend OTP
              </button>
            )}
          </div>
        </form>
      )}

      {/* STEP 3: SET NEW PASSWORD */}
      {step === 3 && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-xs text-gray-600 leading-relaxed">
            Create a strong new password (minimum 6 characters) for <strong>{email}</strong>.
          </p>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              New Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-md transition disabled:opacity-60 cursor-pointer shadow-sm"
          >
            {loading ? (
              <span className="inline-flex items-center justify-center">
                <Spinner />
                Updating Password...
              </span>
            ) : (
              'Reset & Save New Password'
            )}
          </button>
        </form>
      )}

      <div className="text-center pt-2 border-t border-gray-100">
        <button
          type="button"
          onClick={onBackToLogin}
          className="text-xs font-semibold text-gray-600 hover:text-[#2C1810] cursor-pointer"
        >
          ← Back to Login
        </button>
      </div>
    </div>
  );
};

// Resident Authentication Modals (Login, Register, Forgot Password) - Clean, Minimal Interface
window.ResidentAuthModals = function({ isOpen, initialMode = 'login', onClose, onSuccess }) {
  const [mode, setMode] = React.useState(initialMode); // 'login', 'register', 'forgot'
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [successMsg, setSuccessMsg] = React.useState('');

  // Form states
  const [loginEmail, setLoginEmail] = React.useState('');
  const [loginPassword, setLoginPassword] = React.useState('');

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode === 'forgot' ? 'forgot' : 'login');
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  // Quick autofill demo resident
  const fillDemoResident = (email, pwd) => {
    setLoginEmail(email);
    setLoginPassword(pwd);
    setError('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await API.auth.login({
        email: loginEmail,
        password: loginPassword,
        role: 'resident'
      });
      if (res.success) {
        onSuccess(res.user);
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetComplete = (resetEmail, msg) => {
    setMode('login');
    setLoginEmail(resetEmail);
    setLoginPassword('');
    setError('');
    setSuccessMsg(msg || 'Password updated successfully. You can now log in.');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#E8DFD8] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header with Luxury Brand Banner */}
        <div className="bg-gradient-to-r from-[#2C1810] to-[#3D2419] p-6 text-white text-center relative border-b border-[#D4AF37]/40">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-400 hover:text-white text-lg w-8 h-8 rounded-full bg-black/20 flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
          <div className="w-12 h-12 mx-auto rounded-2xl bg-white/10 border border-[#D4AF37] flex items-center justify-center text-xl font-bold text-[#D4AF37] mb-2 shadow">
            SSL
          </div>
          <h3 className="text-xl font-extrabold text-white tracking-tight">
            Resident Portal
          </h3>
          <p className="text-xs text-[#EADBC8]">
            Shivaganga Silverline Apartments
          </p>

          {/* Mode Switch Tabs */}
          <div className="mt-4 flex rounded-xl bg-black/30 p-1 border border-white/10">
            <button
              onClick={() => { setMode('login'); setError(''); setSuccessMsg(''); }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${mode === 'login' ? 'bg-[#D4AF37] text-[#2C1810] shadow' : 'text-gray-300 hover:text-white'}`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setMode('forgot'); setError(''); setSuccessMsg(''); }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${mode === 'forgot' ? 'bg-[#D4AF37] text-[#2C1810] shadow' : 'text-gray-300 hover:text-white'}`}
            >
              First-Time / Reset Password
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center space-x-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center space-x-2">
              <span>✓</span>
              <span>{successMsg}</span>
            </div>
          )}

          {/* 1. LOGIN MODE */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Registered Email Address
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="e.g. ananya.sharma@silverline.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setError(''); setSuccessMsg(''); }}
                    className="text-xs font-semibold text-[#AA7C11] hover:text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    Forgot Password? / First-Time Password Setup
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-md transition disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {loading ? 'Authenticating...' : 'Sign In to Resident Dashboard'}
              </button>

              <p className="text-[11px] text-center text-gray-500 leading-relaxed pt-1">
                New or returning resident? Use{' '}
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(''); setSuccessMsg(''); }}
                  className="font-bold text-[#AA7C11] hover:underline cursor-pointer"
                >
                  Forgot Password? / First-Time Password Setup
                </button>{' '}
                with your registered email to receive an OTP and set your password.
              </p>

              {/* Demo Accounts Quick Pick */}
              <div className="pt-4 border-t border-gray-100">
                <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2 text-center">
                  Quick Demo Resident Logins:
                </p>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => fillDemoResident('ananya.sharma@silverline.com', 'resident123')}
                    className="p-2 rounded-lg bg-gray-50 hover:bg-amber-50 border border-gray-200 hover:border-[#D4AF37] text-left transition cursor-pointer"
                  >
                    <p className="font-bold text-gray-800">Flat A-204</p>
                    <p className="text-[10px] text-gray-500 truncate">Ananya S.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoResident('vikram.rao@silverline.com', 'resident123')}
                    className="p-2 rounded-lg bg-gray-50 hover:bg-amber-50 border border-gray-200 hover:border-[#D4AF37] text-left transition cursor-pointer"
                  >
                    <p className="font-bold text-gray-800">Flat B-402</p>
                    <p className="text-[10px] text-gray-500 truncate">Vikram Rao</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoResident('priya.nair@silverline.com', 'resident123')}
                    className="p-2 rounded-lg bg-gray-50 hover:bg-amber-50 border border-gray-200 hover:border-[#D4AF37] text-left transition cursor-pointer"
                  >
                    <p className="font-bold text-gray-800">Flat C-101</p>
                    <p className="text-[10px] text-gray-500 truncate">Priya Nair</p>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* 2. FORGOT PASSWORD / FIRST-TIME PASSWORD SETUP MODE */}
          {mode === 'forgot' && (
            <window.ForgotPasswordFlow
              initialEmail={loginEmail}
              placeholderEmail="e.g. ananya.sharma@silverline.com"
              onBackToLogin={() => { setMode('login'); setError(''); setSuccessMsg(''); }}
              onResetComplete={handleResetComplete}
              setParentError={setError}
              setParentSuccess={setSuccessMsg}
            />
          )}

        </div>

      </div>
    </div>
  );
};

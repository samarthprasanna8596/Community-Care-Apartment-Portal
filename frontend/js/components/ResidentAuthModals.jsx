// Resident Authentication Modals (Sign In, Sign Up / Request Access, Create Password after Approval)
window.ResidentAuthModals = function({ isOpen, initialMode = 'login', onClose, onSuccess }) {
  const [mode, setMode] = React.useState(initialMode === 'signup' ? 'signup' : 'login'); // 'login' | 'signup' | 'set_password'
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [infoMsg, setInfoMsg] = React.useState('');

  // Login states
  const [loginEmail, setLoginEmail] = React.useState('');
  const [loginPassword, setLoginPassword] = React.useState('');

  // Sign Up / Request Access states
  const [signupName, setSignupName] = React.useState('');
  const [signupHouseNo, setSignupHouseNo] = React.useState('');
  const [signupEmail, setSignupEmail] = React.useState('');
  const [signupPhone, setSignupPhone] = React.useState('');

  // Create Password states (for approved first-time residents)
  const [approvedEmail, setApprovedEmail] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode === 'signup' ? 'signup' : 'login');
      setError('');
      setInfoMsg('');
    }
  }, [isOpen, initialMode]);

  const handleAccessStatusResponse = (res, fallbackEmail = '') => {
    const emailVal = (res?.email || fallbackEmail || '').trim().toLowerCase();
    if (res?.status === 'pending') {
      setError('');
      setInfoMsg(res.message || 'Request sent! Please wait for manager approval before creating your password.');
      setSignupName('');
      setSignupHouseNo('');
      setSignupEmail('');
      setSignupPhone('');
      return;
    }
    if (res?.status === 'needs_password') {
      setApprovedEmail(emailVal);
      setNewPassword('');
      setConfirmPassword('');
      setMode('set_password');
      setError('');
      setInfoMsg(res.message || 'Your email is approved! Please create your password to log in.');
      return;
    }
    if (res?.status === 'ready_to_login') {
      setLoginEmail(emailVal);
      setLoginPassword('');
      setMode('login');
      setError('');
      setInfoMsg(res.message || 'Account already active. Please log in with your password.');
    }
  };

  if (!isOpen) return null;

  const handleResidentLogin = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await API.auth.residentLogin(loginEmail, loginPassword);
      if (res.status === 'needs_password') {
        handleAccessStatusResponse(res, loginEmail);
        return;
      }
      if (res.success && res.user) {
        onSuccess(res.user);
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestAccess = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await API.auth.requestAccess({
        name: signupName,
        house_no: signupHouseNo,
        email: signupEmail,
        phone: signupPhone,
        auth_provider: 'email'
      });
      handleAccessStatusResponse(res, signupEmail);
    } catch (err) {
      setError(err.message || 'Could not submit access request.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (newPassword.length < 4) {
      setError('Password must be at least 4 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setLoading(true);
    try {
      const res = await API.auth.setResidentPassword(approvedEmail, newPassword);
      if (res.success && res.user) {
        onSuccess(res.user);
        onClose();
      } else {
        setLoginEmail(approvedEmail);
        setLoginPassword('');
        setMode('login');
        setInfoMsg(res.message || 'Password created! You can now log in.');
      }
    } catch (err) {
      setError(err.message || 'Failed to create password.');
    } finally {
      setLoading(false);
    }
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
          {mode !== 'set_password' && (
            <div className="mt-4 flex rounded-xl bg-black/30 p-1 border border-white/10">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setInfoMsg(''); }}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${mode === 'login' ? 'bg-[#D4AF37] text-[#2C1810] shadow' : 'text-gray-300 hover:text-white'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(''); setInfoMsg(''); }}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${mode === 'signup' ? 'bg-[#D4AF37] text-[#2C1810] shadow' : 'text-gray-300 hover:text-white'}`}
              >
                Sign Up / Request Access
              </button>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start space-x-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start space-x-2">
              <span>✓</span>
              <span>{infoMsg}</span>
            </div>
          )}

          {/* 1. RESIDENT SIGN IN TAB */}
          {mode === 'login' && (
            <form onSubmit={handleResidentLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-md transition disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {loading ? 'Checking Account...' : 'Sign In to Resident Dashboard'}
              </button>

              <p className="text-[11px] text-center text-gray-500 leading-relaxed pt-1">
                New resident or approved without a password yet?{' '}
                <button
                  type="button"
                  onClick={() => { setMode('signup'); setError(''); setInfoMsg(''); }}
                  className="font-bold text-[#AA7C11] hover:underline cursor-pointer"
                >
                  Request Access / Check Approval
                </button>
              </p>
            </form>
          )}

          {/* 2. SIGN UP / REQUEST ACCESS TAB */}
          {mode === 'signup' && (
            <div className="space-y-4">
              <p className="text-xs text-gray-600 leading-relaxed">
                Submit your details for Estate Manager approval. Once approved, you can create your own password and sign in.
              </p>

              <form onSubmit={handleRequestAccess} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-4 py-2 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                      House / Flat No *
                    </label>
                    <input
                      type="text"
                      required
                      value={signupHouseNo}
                      onChange={(e) => setSignupHouseNo(e.target.value)}
                      placeholder="e.g. A-102"
                      className="w-full px-4 py-2 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                      Phone No *
                    </label>
                    <input
                      type="tel"
                      required
                      value={signupPhone}
                      onChange={(e) => setSignupPhone(e.target.value)}
                      placeholder="Enter your phone number"
                      className="w-full px-4 py-2 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full px-4 py-2 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-md transition disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  {loading ? 'Submitting Request...' : 'Request Resident Access'}
                </button>
              </form>
            </div>
          )}

          {/* 3. CREATE PASSWORD MODE (AFTER MANAGER APPROVAL) */}
          {mode === 'set_password' && (
            <form onSubmit={handleSetPassword} className="space-y-4">
              <div className="p-3 rounded-xl bg-[#FAF2EC] border border-[#E8DFD8] text-xs text-[#2C1810]">
                Approved Account: <strong className="font-bold">{approvedEmail}</strong>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Create Password
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-md transition disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {loading ? 'Creating Password...' : 'Save Password & Enter Dashboard'}
              </button>

              <div className="text-center pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setLoginEmail(approvedEmail); setError(''); setInfoMsg(''); }}
                  className="text-xs font-semibold text-gray-600 hover:text-[#2C1810] cursor-pointer"
                >
                  ← Back to Sign In
                </button>
              </div>
            </form>
          )}

        </div>

      </div>
    </div>
  );
};

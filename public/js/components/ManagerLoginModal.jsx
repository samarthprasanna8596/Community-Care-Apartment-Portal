// Manager Login Modal Component - Clean, Minimal Authentication Interface
window.ManagerLoginModal = function({ isOpen, onClose, onSuccess }) {
  const [mode, setMode] = React.useState('login'); // 'login' | 'forgot'
  const [email, setEmail] = React.useState('kiran96@gmail.com');
  const [password, setPassword] = React.useState('1234');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [successMsg, setSuccessMsg] = React.useState('');

  React.useEffect(() => {
    if (isOpen) {
      setMode('login');
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleManagerLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await API.auth.login({
        email,
        password,
        role: 'manager'
      });
      if (res.success) {
        onSuccess(res.user);
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Manager authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border-2 border-[#D4AF37] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Luxury Gold/Dark Brown Admin Header */}
        <div className="bg-[#1F100A] p-6 text-white text-center relative border-b border-[#D4AF37]/50">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-400 hover:text-white text-lg w-8 h-8 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
          
          <div className="w-12 h-12 mx-auto rounded-2xl bg-white/10 border border-[#D4AF37] flex items-center justify-center text-xl font-bold text-[#D4AF37] mb-2 shadow">
            SSL
          </div>
          
          <h3 className="text-xl font-black text-white tracking-tight">
            Manager Administrative Portal
          </h3>
          <p className="text-xs text-[#D4AF37] font-semibold mt-1">
            Shivaganga Silverline Apartments
          </p>
          <div className="mt-3 inline-block px-3 py-1 rounded-full bg-red-950/60 border border-red-500/40 text-[11px] text-red-300 font-bold">
            🛡️ Restricted Management Access Only
          </div>
        </div>

        {/* Modal Form */}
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

          {mode === 'login' ? (
            <form onSubmit={handleManagerLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Manager / Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kiran96@gmail.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Security Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setError(''); setSuccessMsg(''); }}
                    className="text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-lg hover:shadow-[#D4AF37]/30 transition disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Authenticating Admin...' : 'Sign In to Manager Portal'}
              </button>

              {/* Quick Demo Credentials Reminder */}
              <div className="pt-3 border-t border-gray-100 text-center">
                <p className="text-[11px] text-gray-500 mb-2 font-medium">
                  Demo Credentials:
                </p>
                <div className="p-2.5 rounded-xl bg-[#FAF2EC] border border-[#D4AF37]/30 text-xs text-[#2C1810] inline-block text-left w-full space-y-0.5">
                  <p>👤 <strong>Apartment Manager:</strong> Kiran</p>
                  <p>✉️ <strong>Email:</strong> kiran96@gmail.com</p>
                  <p>🔑 <strong>Password:</strong> 1234</p>
                </div>
              </div>
            </form>
          ) : (
            <window.ForgotPasswordFlow
              initialEmail={email}
              placeholderEmail="kiran96@gmail.com"
              onBackToLogin={() => { setMode('login'); setError(''); setSuccessMsg(''); }}
              onResetComplete={(resetEmail, msg) => {
                setMode('login');
                setEmail(resetEmail);
                setPassword('');
                setError('');
                setSuccessMsg(msg || 'Password updated successfully. You can now log in.');
              }}
              setParentError={setError}
              setParentSuccess={setSuccessMsg}
            />
          )}
        </div>

      </div>
    </div>
  );
};

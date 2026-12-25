// Navbar Component
window.Navbar = function({ user, onOpenResidentLogin, onOpenManagerLogin, onNavigate, currentPage }) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = React.useState(false);

  const handleLogout = () => {
    API.auth.logout();
    window.location.reload();
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur shadow-sm border-b border-[#E8DFD8]">
      {/* Top Notification Bar */}
      <div className="bg-[#2C1810] text-[#FDF8F5] text-xs py-2 px-4 border-b border-[#D4AF37]/30">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <div className="flex items-center space-x-2 text-[#EADBC8]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse"></span>
            <span>📍 <strong>Shivaganga Silverline:</strong> 3rd Cross Rd, Opposite To KSIT College, Raghuvanahalli, Bengaluru – 560062</span>
          </div>
          <div className="flex items-center space-x-4 text-xs font-medium">
            <a 
              href="tel:+919632881970" 
              className="text-[#D4AF37] hover:text-[#FCE08B] transition flex items-center space-x-1"
            >
              <span>📞</span>
              <span><strong>Apartment Manager (Kiran):</strong> +91 96328 81970</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20 items-center">
          {/* Logo & Branding */}
          <div 
            className="flex items-center space-x-3 cursor-pointer group"
            onClick={() => onNavigate('home')}
          >
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#3D2419] to-[#1F100A] p-2 border-2 border-[#D4AF37] shadow flex items-center justify-center transform group-hover:scale-105 transition-all">
              <span className="text-xl font-black text-[#D4AF37] tracking-tighter">SSL</span>
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="text-xl font-extrabold text-[#2C1810] tracking-tight">SHIVAGANGA</span>
                <span className="text-xl font-extrabold text-[#D4AF37] tracking-tight">SILVERLINE</span>
              </div>
              <p className="text-[10px] font-semibold text-[#8C6D58] tracking-widest uppercase">
                Community Care &amp; Apartment Portal
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links - ONLY: Home, About Us, Community Services, Emergency Contacts */}
          <div className="hidden lg:flex items-center space-x-4 xl:space-x-6">
            <button 
              onClick={() => onNavigate('home')} 
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${currentPage === 'home' ? 'text-[#D4AF37] bg-[#2C1810]' : 'text-gray-700 hover:text-[#2C1810] hover:bg-gray-100'}`}
            >
              Home
            </button>
            <a 
              href="#about" 
              onClick={(e) => { 
                e.preventDefault(); 
                onNavigate('home'); 
                setTimeout(() => document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' }), 100); 
              }} 
              className="px-3 py-2 rounded-lg text-sm font-semibold text-gray-700 hover:text-[#2C1810] hover:bg-gray-100 transition-colors"
            >
              About Us
            </a>
            <a 
              href="#services" 
              onClick={(e) => { 
                e.preventDefault(); 
                onNavigate('home'); 
                setTimeout(() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' }), 100); 
              }} 
              className="px-3 py-2 rounded-lg text-sm font-semibold text-gray-700 hover:text-[#2C1810] hover:bg-gray-100 transition-colors"
            >
              Community Services
            </a>
            <a 
              href="#emergency" 
              onClick={(e) => { 
                e.preventDefault(); 
                onNavigate('home'); 
                setTimeout(() => document.getElementById('emergency')?.scrollIntoView({ behavior: 'smooth' }), 100); 
              }} 
              className="px-3 py-2 rounded-lg text-sm font-semibold text-gray-700 hover:text-[#2C1810] hover:bg-gray-100 transition-colors"
            >
              Emergency Contacts
            </a>
          </div>

          {/* Action & Portal Access Links - ONLY: Resident Login, Manager Portal */}
          <div className="hidden md:flex items-center space-x-3">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center space-x-2 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 hover:bg-gray-100 transition cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-[#2C1810] text-[#D4AF37] font-bold text-xs flex items-center justify-center">
                    {user.name.charAt(0)}
                  </div>
                  <div className="text-left text-xs">
                    <p className="font-bold text-gray-900 leading-tight">{user.name}</p>
                    <p className="text-gray-500">{user.role === 'manager' ? 'Estate Manager' : [user.block, user.house_no || user.flat_number].filter(Boolean).join(' • ')}</p>
                  </div>
                  <span className="text-gray-400 text-xs">▼</span>
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-xs text-gray-500">Signed in as</p>
                      <p className="text-sm font-bold text-gray-900 truncate">{user.email}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-[#2C1810] text-[#D4AF37]">
                        {user.role}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onNavigate(user.role === 'manager' ? 'manager-portal' : 'resident-portal');
                      }}
                      className="w-full text-left px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-amber-50 hover:text-[#2C1810] flex items-center space-x-2"
                    >
                      <span>📊</span>
                      <span>{user.role === 'manager' ? 'Manager Dashboard' : 'Resident Dashboard'}</span>
                    </button>

                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 flex items-center space-x-2"
                    >
                      <span>🚪</span>
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => onOpenResidentLogin()}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold text-[#2C1810] bg-white border border-[#2C1810]/30 hover:bg-[#FDF8F5] transition cursor-pointer shadow-sm"
                >
                  Resident Login
                </button>
                <button
                  onClick={() => onOpenManagerLogin()}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-[#2C1810] hover:bg-[#3D2419] border border-[#D4AF37]/50 shadow-sm transition cursor-pointer"
                >
                  Manager Portal
                </button>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="lg:hidden flex items-center space-x-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-gray-700 hover:text-[#2C1810] hover:bg-gray-100 cursor-pointer"
              aria-label="Toggle Navigation Menu"
            >
              <span className="text-2xl">{mobileMenuOpen ? '✕' : '☰'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu - ONLY: Home, About Us, Community Services, Emergency Contacts, Resident Login, Manager Portal */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-4 border-t border-gray-100 space-y-2">
            <button 
              onClick={() => { onNavigate('home'); setMobileMenuOpen(false); }} 
              className={`block w-full text-left px-4 py-2.5 rounded-xl text-sm font-bold ${currentPage === 'home' ? 'text-[#D4AF37] bg-[#2C1810]' : 'text-gray-800 hover:bg-gray-100'}`}
            >
              Home
            </button>
            <a 
              href="#about" 
              onClick={() => setMobileMenuOpen(false)} 
              className="block px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              About Us
            </a>
            <a 
              href="#services" 
              onClick={() => setMobileMenuOpen(false)} 
              className="block px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              Community Services
            </a>
            <a 
              href="#emergency" 
              onClick={() => setMobileMenuOpen(false)} 
              className="block px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              Emergency Contacts
            </a>

            <div className="pt-3 border-t border-gray-200 flex flex-col gap-2">
              {user ? (
                <>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate(user.role === 'manager' ? 'manager-portal' : 'resident-portal');
                    }}
                    className="w-full py-2.5 rounded-xl text-sm font-bold bg-[#2C1810] text-[#D4AF37]"
                  >
                    Open {user.role === 'manager' ? 'Manager Dashboard' : 'Resident Dashboard'}
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full py-2 rounded-xl text-sm font-semibold text-red-600 bg-red-50"
                  >
                    Sign Out ({user.name})
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => { setMobileMenuOpen(false); onOpenResidentLogin(); }}
                    className="w-full py-2.5 rounded-xl text-sm font-bold bg-gray-100 text-[#2C1810] text-center"
                  >
                    Resident Login
                  </button>
                  <button
                    onClick={() => { setMobileMenuOpen(false); onOpenManagerLogin(); }}
                    className="w-full py-2.5 rounded-xl text-sm font-bold bg-[#2C1810] text-[#D4AF37] text-center"
                  >
                    Manager Portal
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
};

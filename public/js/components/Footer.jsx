// Footer Component
window.Footer = function({ onOpenResidentLogin, onOpenManagerLogin, onNavigate }) {
  return (
    <footer className="bg-[#1F100A] text-[#EADBC8] border-t-2 border-[#D4AF37]/50 pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-[#3D2419]">
          
          {/* Col 1: Brand & Overview (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#3D2419] to-[#140A05] p-2 border-2 border-[#D4AF37] flex items-center justify-center shadow">
                <span className="text-xl font-black text-[#D4AF37]">SSL</span>
              </div>
              <div>
                <h3 className="text-xl font-black text-white tracking-tight">
                  SHIVAGANGA <span className="text-[#D4AF37]">SILVERLINE</span>
                </h3>
                <p className="text-[11px] font-semibold text-[#D4AF37] tracking-widest uppercase">
                  Apartments • Raghuvanahalli
                </p>
              </div>
            </div>

            <p className="text-sm text-gray-400 leading-relaxed max-w-sm">
              A modern, gated community of 120 residences dedicated to peaceful living, security, and digital apartment maintenance in South Bengaluru.
            </p>

            <div className="p-3.5 rounded-2xl bg-[#2C1810] border border-[#D4AF37]/30 text-xs space-y-1">
              <p className="font-bold text-[#FCE08B]">📍 Apartment Campus Location:</p>
              <p className="text-gray-300">
                3rd Cross Road, Opposite To KSIT College,<br />
                Raghuvanahalli, Bengaluru, Karnataka – 560062
              </p>
            </div>
          </div>

          {/* Col 2: Navigation Links (3 cols) */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
              Navigation
            </h4>
            <ul className="space-y-2 text-xs text-gray-400">
              <li>
                <a 
                  href="#" 
                  onClick={(e) => { e.preventDefault(); onNavigate('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} 
                  className="hover:text-white transition"
                >
                  Home
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-white transition">
                  About Us
                </a>
              </li>
              <li>
                <a href="#services" className="hover:text-white transition">
                  Community Services
                </a>
              </li>
              <li>
                <a href="#emergency" className="hover:text-white transition">
                  Emergency Contacts
                </a>
              </li>
              <li>
                <button 
                  onClick={() => onOpenResidentLogin()} 
                  className="hover:text-[#D4AF37] transition text-left cursor-pointer"
                >
                  Resident Login
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onOpenManagerLogin()} 
                  className="hover:text-[#D4AF37] transition text-left cursor-pointer font-semibold text-white"
                >
                  Manager Portal
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Management Office & Emergency Contact (4 cols) */}
          <div className="lg:col-span-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
              Apartment Management &amp; Helpline
            </h4>
            <p className="text-xs text-gray-400">
              Monday to Saturday: 8:00 AM – 7:30 PM<br />
              Sunday: 9:00 AM – 1:00 PM (Emergency Desk 24/7)
            </p>
            <div className="pt-2 text-xs text-gray-400 space-y-2">
              <p className="text-sm font-bold text-white">
                Apartment Manager: <span className="text-[#D4AF37]">Kiran</span>
              </p>
              <p>
                <a 
                  href="tel:+919632881970" 
                  className="inline-flex items-center space-x-2 text-sm font-extrabold text-[#FCE08B] hover:text-[#D4AF37] bg-[#2C1810] px-4 py-2 rounded-xl border border-[#D4AF37]/40 shadow-sm"
                >
                  <span>📞</span>
                  <span>+91 96328 81970</span>
                </a>
              </p>
              <p className="text-[11px] text-gray-400">
                Official Email: <a href="mailto:office@silverlineapartments.in" className="text-gray-300 hover:text-[#D4AF37]">office@silverlineapartments.in</a>
              </p>
            </div>
          </div>

        </div>

        {/* Bottom Credits & Tagline */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-400 gap-4">
          <p>© {new Date().getFullYear()} Shivaganga Silverline Apartments Residents Welfare Association (RWA). All rights reserved.</p>
          <p className="text-[#D4AF37] font-semibold">
            One Community. One Platform. Better Living.
          </p>
        </div>
      </div>
    </footer>
  );
};

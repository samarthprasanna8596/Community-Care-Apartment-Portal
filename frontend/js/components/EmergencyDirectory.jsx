// Emergency Directory Component - Centered Manager Emergency Contact Card
window.EmergencyDirectory = function() {
  return (
    <section id="emergency" className="py-16 sm:py-20 bg-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-red-50 border border-red-200 text-xs font-bold text-red-700 uppercase tracking-widest">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-ping"></span>
            <span>Emergency Assistance</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#2C1810] tracking-tight">
            Help is Just One Call Away
          </h2>
          <p className="text-base text-gray-600 leading-relaxed">
            For any urgent building assistance, apartment emergencies, or maintenance escalations, contact the apartment manager directly.
          </p>
        </div>

        {/* Single Centered Attractive Emergency Contact Card */}
        <div className="max-w-md mx-auto">
          <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-b from-[#FDF8F5] via-[#FAF2EC] to-[#F5ECE5] border-2 border-[#D4AF37]/60 shadow-xl text-center space-y-6 relative overflow-hidden card-hover-effect">
            
            {/* Subtle luxury glow in background */}
            <div className="absolute top-0 right-0 w-36 h-36 bg-[#D4AF37]/15 rounded-full blur-2xl pointer-events-none"></div>

            {/* Professional Manager Icon */}
            <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-[#3D2419] to-[#1F100A] border-2 border-[#D4AF37] shadow-lg flex items-center justify-center text-[#D4AF37]">
              <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
              </svg>
            </div>

            {/* Heading & Details */}
            <div className="space-y-1.5">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#2C1810] text-[#D4AF37] border border-[#D4AF37]/40 text-xs font-bold uppercase tracking-wider mb-1">
                24/7 Helpline
              </span>
              <h3 className="text-lg font-bold text-[#8C6D58] uppercase tracking-wide">
                Apartment Manager
              </h3>
              <h4 className="text-3xl sm:text-4xl font-black text-[#2C1810] tracking-tight">
                Kiran
              </h4>
              <p className="text-xl sm:text-2xl font-black text-[#D4AF37] pt-2 tracking-wide font-mono">
                +91 96328 81970
              </p>
            </div>

            {/* Prominent Call Manager Button */}
            <div className="pt-2">
              <a
                href="tel:+919632881970"
                className="w-full inline-flex items-center justify-center space-x-3 px-8 py-4 rounded-2xl text-base font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-xl hover:shadow-[#D4AF37]/40 transform hover:-translate-y-0.5 active:translate-y-0 transition-all text-center cursor-pointer shadow-md"
              >
                <span className="text-xl">📞</span>
                <span>Call Manager</span>
              </a>
            </div>

            <p className="text-xs text-gray-500 font-medium">
              Immediate telephone dispatch for Shivaganga Silverline residents
            </p>

          </div>
        </div>

      </div>
    </section>
  );
};

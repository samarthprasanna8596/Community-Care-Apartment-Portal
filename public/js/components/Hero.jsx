// Hero Section Component - Centered Layout with Entrance Photograph Watermark
window.Hero = function ({ onOpenResidentLogin, onNavigate, user }) {
  return (
    <section
      className="relative overflow-hidden text-white pt-14 pb-20 lg:pt-20 lg:pb-28 border-b border-[#D4AF37]/30 bg-[#1F100A] hero-watermark-section flex items-center justify-center min-h-[520px] lg:min-h-[600px]"
    >
      {/* Subtle, Tasteful Entrance Photograph Background Watermark (8%-15% opacity, pointer-events: none) */}
      <div
        className="absolute inset-0 z-0 pointer-events-none select-none bg-center bg-no-repeat bg-cover filter contrast-110"
        style={{
          backgroundImage: "url('/images/shivaganga_entrance.jpg')",
          backgroundPosition: 'center center',
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
          opacity: 0.12
        }}
        aria-hidden="true"
      />

      {/* Semi-transparent dark overlay to ensure text readability while preserving watermark visibility */}
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#1F100A]/85 via-[#2C1810]/75 to-[#1F100A]/90 pointer-events-none"></div>

      {/* Subtle brand glow effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Centered Content Container */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center flex flex-col items-center space-y-6">

        {/* Tagline Pill */}
        <div className="inline-flex items-center justify-center space-x-2 px-4 py-1.5 rounded-full bg-[#1A0D07]/80 border border-[#D4AF37]/50 shadow-inner backdrop-blur-sm mx-auto">
          <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-ping"></span>
          <span className="text-xs font-bold uppercase tracking-widest text-[#FCE08B]">
            Official Community Portal
          </span>
          <span className="text-gray-400 text-xs">|</span>
          <span className="text-xs text-[#EADBC8] font-medium italic">
            "One Community. One Platform. Better Living."
          </span>
        </div>

        {/* Main Prominent Heading */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black tracking-tight leading-tight text-white text-center">
          Welcome to{' '}
          <span className="bg-gradient-to-r from-[#FFF2B2] via-[#D4AF37] to-[#F3E5AB] bg-clip-text text-transparent drop-shadow-md">
            Shivaganga Silverline
          </span>{' '}
          Apartments
        </h1>

        {/* Center-Aligned Description */}
        <p className="text-lg sm:text-xl text-[#E8DFD8] font-normal leading-relaxed max-w-2xl mx-auto text-center">
          Building a Better Community Through Smart Management and Resident Care.
        </p>

        {/* Center-Aligned Location Banner */}
        <div className="inline-flex items-center justify-center space-x-2.5 px-4 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-[#1A0D07]/70 border border-[#8C6D58]/40 text-xs sm:text-sm text-[#FDF8F5] max-w-2xl mx-auto text-center shadow-sm backdrop-blur-sm">
          <span className="text-[#D4AF37] text-base sm:text-lg">📍</span>
          <span className="font-medium text-center">
            3rd Cross Road, Opposite To KSIT College, Raghuvanahalli, Bengaluru, Karnataka – 560062.
          </span>
        </div>

        {/* Center-Aligned Statistics Cards */}
        <div className="pt-4 w-full max-w-3xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 text-center">
          <div className="p-3.5 rounded-2xl bg-black/40 backdrop-blur-sm border border-white/10 shadow flex flex-col items-center justify-center">
            <p className="text-2xl font-black text-[#D4AF37]">120</p>
            <p className="text-xs text-gray-300 font-medium mt-0.5">Flats (4 Blocks)</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-black/40 backdrop-blur-sm border border-white/10 shadow flex flex-col items-center justify-center">
            <p className="text-2xl font-black text-[#D4AF37]">24/7</p>
            <p className="text-xs text-gray-300 font-medium mt-0.5">Power Backup DG</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-black/40 backdrop-blur-sm border border-white/10 shadow flex flex-col items-center justify-center">
            <p className="text-2xl font-black text-[#D4AF37]">7</p>
            <p className="text-xs text-gray-300 font-medium mt-0.5">Service Trades</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-black/40 backdrop-blur-sm border border-white/10 shadow flex flex-col items-center justify-center">
            <p className="text-2xl font-black text-[#D4AF37]">100%</p>
            <p className="text-xs text-gray-300 font-medium mt-0.5">Digital Tracking</p>
          </div>
        </div>

      </div>
    </section>
  );
};

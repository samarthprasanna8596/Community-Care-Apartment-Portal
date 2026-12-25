// About Section Component - Clean Layout
window.AboutSection = function() {
  return (
    <section id="about" className="py-16 lg:py-20 bg-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#FAF2EC] border border-[#D4AF37]/40 text-xs font-bold text-[#8C6D58] uppercase tracking-widest">
            <span>About Our Community</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#2C1810] tracking-tight">
            A Haven of Comfort, Safety &amp; Modern Community Living
          </h2>
          <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
            Shivaganga Silverline Apartments is a premier residential enclave located right Opposite To KSIT College in Raghuvanahalli, Bengaluru. Our digital Community Care system bridges residents and estate management to guarantee rapid issue turnaround, absolute financial transparency, and harmonious living.
          </p>
        </div>

        {/* Location & Connectivity Callout */}
        <div className="rounded-3xl bg-gradient-to-r from-[#2C1810] to-[#3D2419] p-8 sm:p-10 text-white relative overflow-hidden border border-[#D4AF37]/40 shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                Prime South Bengaluru Location
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
                Opposite To KSIT College, Raghuvanahalli – 560062
              </h3>
              <p className="text-sm text-[#EADBC8] leading-relaxed">
                Seamlessly connected via Kanakapura Road and Namma Metro Green Line (Vajarahalli &amp; Thalaghattapura stations). Close proximity to leading schools, healthcare centers (Astra Hospital), and shopping hubs.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 justify-center">
              <div className="p-4 rounded-2xl bg-black/30 border border-white/10 text-center">
                <p className="text-xs text-gray-300">Namma Metro Green Line</p>
                <p className="text-lg font-bold text-[#D4AF37]">800 Meters</p>
              </div>
              <div className="p-4 rounded-2xl bg-black/30 border border-white/10 text-center">
                <p className="text-xs text-gray-300">Kanakapura Main Road</p>
                <p className="text-lg font-bold text-[#D4AF37]">2 Minutes</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};

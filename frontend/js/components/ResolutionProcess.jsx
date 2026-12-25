// Resolution Process Component
window.ResolutionProcess = function() {
  const steps = [
    {
      num: "01",
      icon: "📱",
      title: "Submit Complaint Online",
      desc: "Log in to the resident portal, choose from the 7 specialized categories, attach photo/video proof, set priority, and submit in seconds."
    },
    {
      num: "02",
      icon: "⚡",
      title: "Instant Ticket & Alert",
      desc: "A unique ticket ID (e.g. SSL-2026-1042) is generated automatically and dispatched immediately to the Estate Manager's real-time dashboard."
    },
    {
      num: "03",
      icon: "👨‍🔧",
      title: "Staff Assignment & Work",
      desc: "Management assigns the ticket to dedicated on-site personnel (plumber, electrician, Schindler technician). Resident tracks live timeline progress."
    },
    {
      num: "04",
      icon: "⭐",
      title: "Closure & Resident Rating",
      desc: "Upon on-site completion, the resident verifies the work, submits a 1-5 star quality rating, and the ticket is marked resolved."
    }
  ];

  return (
    <section className="py-16 lg:py-24 bg-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-[#FAF2EC] border border-[#D4AF37]/50 text-xs font-bold text-[#8C6D58] uppercase tracking-widest shadow-sm">
            <span>Transparent Workflow</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#2C1810] tracking-tight">
            Step-by-Step Complaint Resolution
          </h2>
          <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
            From initial reporting to final verification, our 4-stage process guarantees that no resident request is overlooked or delayed.
          </p>
        </div>

        {/* 4 Steps Timeline Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 relative">
          {steps.map((step, idx) => (
            <div 
              key={idx}
              className="p-7 rounded-3xl bg-[#FDF8F5] border border-[#E8DFD8] relative card-hover-effect flex flex-col justify-between"
            >
              <div>
                {/* Step Number & Icon */}
                <div className="flex items-center justify-between mb-6">
                  <span className="text-3xl font-black text-[#D4AF37] opacity-60">
                    {step.num}
                  </span>
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#D4AF37]/40 flex items-center justify-center text-2xl shadow-sm">
                    {step.icon}
                  </div>
                </div>

                <h3 className="text-lg font-bold text-[#2C1810] mb-2">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  {step.desc}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-gray-200/60 flex items-center space-x-2 text-xs font-bold text-[#8C6D58]">
                <span>Stage {idx + 1} of 4</span>
                <span className="text-[#D4AF37]">→</span>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};


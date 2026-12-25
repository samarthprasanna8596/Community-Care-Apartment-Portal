// Services Section Component - 7 Major Problem-Solving Modules
window.ServicesSection = function({ onOpenComplaintModal }) {
  const services = [
    {
      id: "plumbing",
      categoryName: "Plumbing and Water Supply",
      icon: "🚰",
      color: "from-blue-600 to-cyan-600",
      accent: "text-blue-700 bg-blue-50 border-blue-200",
      sla: "2 - 4 Hours",
      description: "Comprehensive management of water pressure, leaks, and dual Cauvery & borewell supplies.",
      issues: [
        "Internal water leaks & wall seepage",
        "Blocked kitchen sinks & choked drains",
        "Low water pressure & valve issues",
        "Water tanker delay coordination",
        "Pump and motor failure repairs",
        "Overhead tank cleaning & overflow"
      ]
    },
    {
      id: "electrical",
      categoryName: "Electrical and Power Backup",
      icon: "⚡",
      color: "from-amber-600 to-yellow-600",
      accent: "text-amber-800 bg-amber-50 border-amber-200",
      sla: "1 - 3 Hours",
      description: "Dedicated licensed wiremen for power distribution, DG synchronization, and common lighting.",
      issues: [
        "Unplanned power outages & phase loss",
        "125 kVA DG automatic backup failure",
        "Corridor & staircase lighting failure",
        "Internal MCB tripping & fuse faults",
        "Apartment intercom line disconnection",
        "Common area cable & wiring repairs"
      ]
    },
    {
      id: "elevators",
      categoryName: "Elevators and Common Infrastructure",
      icon: "🛗",
      color: "from-emerald-600 to-teal-600",
      accent: "text-emerald-800 bg-emerald-50 border-emerald-200",
      sla: "Immediate / 2 Hours",
      description: "Schindler elevator AMC management, safety inspections, and civil structural maintenance.",
      issues: [
        "Passenger lift breakdown or stoppage",
        "Lift door optical sensor malfunction",
        "Emergency in-cabin alarm & intercom",
        "Damaged lobby tiles & wall plastering",
        "Structural cracks & exterior paint peeling",
        "Gym & Swimming pool filtration concerns"
      ]
    },
    {
      id: "security",
      categoryName: "Security and Parking",
      icon: "🛡️",
      color: "from-indigo-600 to-purple-600",
      accent: "text-indigo-800 bg-indigo-50 border-indigo-200",
      sla: "30 Minutes",
      description: "24/7 gate surveillance, automated visitor verification, and assigned parking enforcement.",
      issues: [
        "Unauthorized parking in resident bays",
        "Delivery & courier entry verification",
        "Visitor gate pass check-in logs",
        "Boom barrier & RFID sensor delays",
        "Perimeter CCTV camera blind spots",
        "Night patrol & incident logging"
      ]
    },
    {
      id: "housekeeping",
      categoryName: "Housekeeping and Hygiene",
      icon: "🧹",
      color: "from-green-600 to-emerald-600",
      accent: "text-green-800 bg-green-50 border-green-200",
      sla: "2 - 6 Hours",
      description: "Strict daily waste segregation, scheduled corridor deep-cleaning, and mosquito fogging.",
      issues: [
        "Irregular door-to-door waste collection",
        "Basement overflow bins & bad odor",
        "Waste segregation compliance checks",
        "Dirty lift lobbies & common staircases",
        "Basement floor scrubbing & drainage",
        "Mosquito thermal fogging & pest control"
      ]
    },
    {
      id: "etiquette",
      categoryName: "Noise, Pets and Community Etiquette",
      icon: "🐾",
      color: "from-rose-600 to-pink-600",
      accent: "text-rose-800 bg-rose-50 border-rose-200",
      sla: "Confidential / 4 Hours",
      description: "Confidential dispute resolution for peaceful neighborhood living and pet welfare.",
      issues: [
        "Late-night music & disturbance past 10 PM",
        "Renovation drilling outside permitted hours",
        "Balcony water dripping & dust nuisance",
        "Improper pet waste disposal in gardens",
        "Pets off leash in corridors & lifts",
        "Misuse or obstruction of common corridors"
      ]
    },
    {
      id: "admin",
      categoryName: "Administrative and Communication Issues",
      icon: "📋",
      color: "from-[#8C6D58] to-[#5A3A2B]",
      accent: "text-[#5A3A2B] bg-[#FAF2EC] border-[#E8DFD8]",
      sla: "24 Hours",
      description: "Transparent maintenance billing, society AGM notices, and management feedback.",
      issues: [
        "Maintenance billing queries & receipt downloads",
        "Incorrect water sub-meter charge calculation",
        "Delayed complaint follow-up escalation",
        "Missing society broadcast announcements",
        "Maintenance expense transparency ledgers",
        "Resident welfare suggestions & proposals"
      ]
    }
  ];

  return (
    <section id="services" className="py-16 lg:py-24 bg-[#FDF8F5] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-white border border-[#D4AF37]/50 text-xs font-bold text-[#8C6D58] uppercase tracking-widest shadow-sm">
            <span>Problem-Solving Architecture</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#2C1810] tracking-tight">
            Seven Major Community Care Modules
          </h2>
          <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
            Every apartment challenge at Shivaganga Silverline is mapped to a dedicated resolution workflow with licensed staff, visual tracking, and strict SLA benchmarks.
          </p>
        </div>

        {/* 7 Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {services.map((svc, idx) => (
            <div
              key={svc.id}
              className={`p-7 rounded-3xl bg-white border border-[#E8DFD8] card-hover-effect flex flex-col justify-between shadow-sm ${idx === 6 ? 'md:col-span-2 lg:col-span-1' : ''}`}
            >
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="w-14 h-14 rounded-2xl bg-[#FAF2EC] border border-[#D4AF37]/40 flex items-center justify-center text-3xl shadow-sm">
                    {svc.icon}
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${svc.accent}`}>
                    SLA: {svc.sla}
                  </span>
                </div>

                {/* Title */}
                <h3 className="text-xl font-bold text-[#2C1810]">
                  {svc.categoryName}
                </h3>

                {/* Description */}
                <p className="text-sm text-gray-600 leading-relaxed">
                  {svc.description}
                </p>

                {/* Key Issues Covered */}
                <div className="pt-2">
                  <p className="text-xs font-bold text-[#8C6D58] uppercase tracking-wider mb-2">
                    Common Issues Handled:
                  </p>
                  <ul className="space-y-1.5 text-xs text-gray-600">
                    {svc.issues.map((iss, i) => (
                      <li key={i} className="flex items-start space-x-2">
                        <span className="text-[#D4AF37] font-bold">✓</span>
                        <span>{iss}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-6 mt-6 border-t border-gray-100">
                <button
                  onClick={() => onOpenComplaintModal(svc.categoryName)}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-bold text-[#2C1810] bg-[#FAF2EC] hover:bg-[#D4AF37] hover:text-white border border-[#D4AF37]/40 transition-all flex items-center justify-center space-x-2 group"
                >
                  <span>Report {svc.categoryName.split(' ')[0]} Issue</span>
                  <span className="group-hover:translate-x-1 transition-transform">→</span>
                </button>
              </div>

            </div>
          ))}
        </div>

      </div>
    </section>
  );
};


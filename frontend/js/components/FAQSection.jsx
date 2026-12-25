// FAQ Section Component
window.FAQSection = function() {
  const [openIdx, setOpenIdx] = React.useState(0);

  const faqs = [
    {
      q: "How do I raise a maintenance request and monitor its resolution?",
      a: "Residents can simply click 'Raise a Complaint' from the top bar or inside the Resident Dashboard. Select one of the 7 specialized categories (plumbing, electrical, lifts, etc.), attach an optional photo, choose the priority level, and submit. A unique tracking ID (e.g. SSL-2026-1042) is automatically generated. You can track progress across the 7 stages of our visual timeline in real-time."
    },
    {
      q: "What are the society quiet hours and renovation noise rules?",
      a: "To ensure tranquility for all families and senior residents, renovation work with heavy hammering, drilling, or tile cutting is strictly permitted between 9:00 AM and 6:00 PM on Mondays through Saturdays only. No renovation noise is permitted on Sundays or national holidays. General society quiet hours begin at 10:00 PM."
    },
    {
      q: "How is the monthly maintenance calculated and how do I pay?",
      a: "Monthly maintenance is fixed by the Residents Welfare Association general body (currently ₹3,500/month which includes basic maintenance, sinking fund reserve, and water charges). Invoices are generated on the 1st of every month and due by the 20th. You can pay securely through UPI, Netbanking, or Debit/Credit cards directly in your portal, with instant downloadable receipts."
    },
    {
      q: "How does the visitor and delivery personnel entry workflow operate?",
      a: "All visitors, cabs, and delivery agents (Swiggy, Zomato, Amazon, Blinkit) are logged at Security Gate 1 with vehicle number and destination flat. Residents can also pre-generate a digital Visitor Gate Pass from the dashboard to enable seamless entry without intercom delay."
    },
    {
      q: "What appliances are supported on the 125 kVA Cummins DG power backup?",
      a: "Our central silent diesel generator features automated phase synchronizers that kick in within 15 seconds of a BESCOM outage. The backup powers all lifts, water pumps, corridor lighting, perimeter CCTV, and up to 1.5 kVA per apartment (lighting, fans, Wi-Fi router, TV, and refrigerator). High-load appliances such as geysers and ACs are isolated from the DG line."
    },
    {
      q: "Can I report noise, pets, or community etiquette issues confidentially?",
      a: "Yes! In Module 6 (Noise, Pets and Community Etiquette), residents have the option to check 'Keep Report Confidential'. When selected, your name and flat number are hidden from public logs and only accessible to the estate manager to resolve the matter diplomatically without causing neighbor friction."
    }
  ];

  return (
    <section className="py-16 lg:py-24 bg-[#FDF8F5] relative">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center mb-12 space-y-3">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-white border border-[#D4AF37]/50 text-xs font-bold text-[#8C6D58] uppercase tracking-widest shadow-sm">
            <span>Got Questions?</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#2C1810] tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-sm sm:text-base text-gray-600">
            Answers to common queries regarding apartment maintenance, security, and community guidelines.
          </p>
        </div>

        {/* FAQ Accordion */}
        <div className="space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-[#E8DFD8] overflow-hidden transition-all shadow-sm"
              >
                <button
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full text-left px-6 py-5 flex items-center justify-between text-base font-bold text-[#2C1810] hover:text-[#D4AF37] transition"
                >
                  <span className="pr-4">{faq.q}</span>
                  <span className="w-8 h-8 rounded-full bg-[#FAF2EC] flex items-center justify-center text-sm font-bold text-[#D4AF37] flex-shrink-0">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-6 pb-6 pt-2 text-sm text-gray-600 leading-relaxed border-t border-gray-100 animate-in fade-in duration-200">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};


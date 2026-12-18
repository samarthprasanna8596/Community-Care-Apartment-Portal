// Community Statistics Component - Live Database Driven
window.StatsSection = function () {
  const [stats, setStats] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [lastUpdated, setLastUpdated] = React.useState(new Date());

  const fetchStats = async () => {
    try {
      const data = await API.stats.get();
      setStats(data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Failed to fetch live stats:", err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchStats();
    // Re-fetch every 30 seconds or on WebSocket event
    const interval = setInterval(fetchStats, 30000);
    const unsubscribe = API.subscribe((event) => {
      if (['NEW_COMPLAINT', 'COMPLAINT_STATUS_UPDATED', 'STAFF_ASSIGNED'].includes(event.type)) {
        fetchStats();
      }
    });

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  return (
    <section className="py-16 bg-[#2C1810] text-white relative overflow-hidden border-y border-[#D4AF37]/30">
      {/* Background aesthetic touches */}
      <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#D4AF37]/10 blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#D4AF37]/10 blur-3xl pointer-events-none"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#3D2419] border border-[#D4AF37]/40 text-xs font-bold text-[#FCE08B] uppercase tracking-widest mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Live Database Telemetry</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Apartment Operations &amp; Activity
            </h2>
            <p className="text-sm sm:text-base text-[#EADBC8] mt-1">
              Real-time performance metrics synchronized directly with our management database.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <span className="text-xs text-gray-400">
              Synced: {lastUpdated.toLocaleTimeString()}
            </span>
            <button
              onClick={fetchStats}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#D4AF37] transition text-sm flex items-center space-x-1"
              title="Refresh Stats"
            >
              <span>🔄</span>
              <span className="text-xs text-white">Refresh</span>
            </button>
          </div>
        </div>

        {/* 6 Key Statistics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6">

          {/* 1. Total Registered Residents */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-[#3D2419] to-[#24130A] border border-[#D4AF37]/30 shadow-md">
            <div className="flex items-center justify-between text-gray-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Residents</span>
              <span className="text-lg">👥</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white">
              {loading ? "..." : (stats?.total_residents || 0)}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Registered verified</p>
          </div>

          {/* 2. Total Complaints */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-[#3D2419] to-[#24130A] border border-[#D4AF37]/30 shadow-md">
            <div className="flex items-center justify-between text-gray-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Complaints</span>
              <span className="text-lg">📋</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#D4AF37]">
              {loading ? "..." : (stats?.total_complaints || 0)}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Lifetime total tickets</p>
          </div>

          {/* 3. Pending Complaints */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-[#3D2419] to-[#24130A] border border-amber-500/30 shadow-md">
            <div className="flex items-center justify-between text-gray-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300">Pending</span>
              <span className="text-lg">⏳</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-amber-400">
              {loading ? "..." : (stats?.pending_complaints || 0)}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Awaiting triage/assign</p>
          </div>

          {/* 4. Complaints In Progress */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-[#3D2419] to-[#24130A] border border-blue-500/30 shadow-md">
            <div className="flex items-center justify-between text-gray-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-300">In Progress</span>
              <span className="text-lg">⚙️</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-blue-400">
              {loading ? "..." : (stats?.in_progress_complaints || 0)}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Work underway on-site</p>
          </div>

          {/* 5. Successfully Resolved */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-[#3D2419] to-[#24130A] border border-emerald-500/30 shadow-md">
            <div className="flex items-center justify-between text-gray-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">Resolved</span>
              <span className="text-lg">✅</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-emerald-400">
              {loading ? "..." : (stats?.resolved_complaints || 0)}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Successfully closed</p>
          </div>

          {/* 6. Average Resolution Time */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-[#3D2419] to-[#24130A] border border-[#D4AF37]/40 shadow-md">
            <div className="flex items-center justify-between text-gray-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FCE08B]">Avg SLA</span>
              <span className="text-lg">⚡</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white">
              {loading ? "..." : `${stats?.avg_resolution_time_hours ?? 0}h`}
            </p>
            <p className="text-[11px] text-[#D4AF37] font-semibold mt-1">
              {stats?.resolution_rate_percent ?? 0}% resolution rate
            </p>
          </div>

        </div>

      </div>
    </section>
  );
};


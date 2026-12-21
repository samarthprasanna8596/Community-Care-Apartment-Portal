// Resident Dashboard Component - Full Featured
window.ResidentDashboard = function({ user, onLogout, onBackToHome, preselectedCategory = null }) {
  const [activeTab, setActiveTab] = React.useState(preselectedCategory ? 'raise' : 'overview'); // overview, raise, track, notices, maintenance, visitors, facilities, feedback
  const [complaints, setComplaints] = React.useState([]);
  const [notices, setNotices] = React.useState([]);
  const [invoices, setInvoices] = React.useState([]);
  const [visitors, setVisitors] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedTicket, setSelectedTicket] = React.useState(null);
  const [ticketDetailModal, setTicketDetailModal] = React.useState(false);
  const [ticketTimeline, setTicketTimeline] = React.useState([]);

  // Form states for Raise Complaint
  const [compTitle, setCompTitle] = React.useState('');
  const [compCategory, setCompCategory] = React.useState(preselectedCategory || 'Plumbing and Water Supply');
  const [compDesc, setCompDesc] = React.useState('');
  const [compPriority, setCompPriority] = React.useState('Medium');
  const [compConfidential, setCompConfidential] = React.useState(false);
  const [compPhotoUrl, setCompPhotoUrl] = React.useState('');
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const [submittingComp, setSubmittingComp] = React.useState(false);
  const [compSuccess, setCompSuccess] = React.useState(null);

  // Form states for Feedback
  const [ratingModalOpen, setRatingModalOpen] = React.useState(false);
  const [rateTicketId, setRateTicketId] = React.useState(null);
  const [rateStars, setRateStars] = React.useState(5);
  const [rateComment, setRateComment] = React.useState('');
  const [rateRecurring, setRateRecurring] = React.useState(false);
  const [rateSuggestion, setRateSuggestion] = React.useState('');

  // Payment Modal state
  const [payModalOpen, setPayModalOpen] = React.useState(false);
  const [selectedInvoice, setSelectedInvoice] = React.useState(null);
  const [payMethod, setPayMethod] = React.useState('UPI');
  const [receiptModalOpen, setReceiptModalOpen] = React.useState(false);
  const [paidReceipt, setPaidReceipt] = React.useState(null);

  // Visitor Pass state
  const [visName, setVisName] = React.useState('');
  const [visPhone, setVisPhone] = React.useState('');
  const [visPurpose, setVisPurpose] = React.useState('Guest');
  const [visVehicle, setVisVehicle] = React.useState('');
  const [newPassResult, setNewPassResult] = React.useState(null);

  // Facility Booking state
  const [facName, setFacName] = React.useState('Clubhouse Party Hall');
  const [facDate, setFacDate] = React.useState(new Date().toISOString().split('T')[0]);
  const [facSlot, setFacSlot] = React.useState('Evening 7 PM - 11 PM');
  const [facNotes, setFacNotes] = React.useState('');
  const [facSuccessMsg, setFacSuccessMsg] = React.useState('');

  // Filter for Track page
  const [searchFilter, setSearchFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('');

  // Real-time notification toast
  const [toast, setToast] = React.useState(null);

  const categories = [
    "Plumbing and Water Supply",
    "Electrical and Power Backup",
    "Elevators and Common Infrastructure",
    "Security and Parking",
    "Housekeeping and Hygiene",
    "Noise, Pets and Community Etiquette",
    "Administrative and Communication Issues"
  ];

  const statusPipeline = [
    "Submitted",
    "Acknowledged",
    "Assigned",
    "In Progress",
    "Waiting for Parts",
    "Resolved",
    "Closed"
  ];

  const fetchData = async () => {
    try {
      setLoading(true);
      const [compRes, notRes, invRes, visRes] = await Promise.all([
        API.complaints.list(),
        API.notices.list(),
        API.maintenance.getInvoices(),
        API.visitors.list()
      ]);
      setComplaints(compRes.complaints || []);
      setNotices(notRes.notices || []);
      setInvoices(invRes.invoices || []);
      setVisitors(visRes.visitors || []);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchData();

    // Subscribe to WebSocket updates for real-time changes
    const unsubscribe = API.subscribe((event) => {
      if (event.type === 'COMPLAINT_STATUS_UPDATED') {
        showToast(`Ticket ${event.ticket_id} updated: Status is now "${event.status}"`);
        fetchData();
        if (selectedTicket && selectedTicket.ticket_id === event.ticket_id) {
          viewTicketDetails(event.ticket_id);
        }
      } else if (event.type === 'STAFF_ASSIGNED') {
        showToast(`Staff assigned to ${event.ticket_id}: ${event.assigned_staff}`);
        fetchData();
      } else if (event.type === 'NEW_NOTICE') {
        showToast(`📢 New Society Notice: ${event.notice.title}`);
        fetchData();
      }
    });

    return () => unsubscribe();
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  // View Ticket Details Modal
  const viewTicketDetails = async (ticketId) => {
    try {
      const data = await API.complaints.get(ticketId);
      setSelectedTicket(data.complaint);
      setTicketTimeline(data.timeline || []);
      setTicketDetailModal(true);
    } catch (err) {
      alert("Failed to load ticket details: " + err.message);
    }
  };

  // Handle Photo Upload
  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const res = await API.upload.file(file);
      if (res.success) {
        setCompPhotoUrl(res.url);
      }
    } catch (err) {
      alert("Upload failed: " + err.message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Handle Submit Complaint
  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    setSubmittingComp(true);
    setCompSuccess(null);
    try {
      const res = await API.complaints.create({
        category: compCategory,
        title: compTitle,
        description: compDesc,
        priority: compPriority,
        block: user.block || '',
        flat_number: user.flat_number || user.house_no || 'Unit',
        photo_url: compPhotoUrl,
        is_confidential: compConfidential
      });

      if (res.success) {
        setCompSuccess(res);
        setCompTitle('');
        setCompDesc('');
        setCompPhotoUrl('');
        setCompConfidential(false);
        fetchData();
      }
    } catch (err) {
      alert("Failed to lodge complaint: " + err.message);
    } finally {
      setSubmittingComp(false);
    }
  };

  // Handle Pay Invoice
  const handlePayInvoice = async () => {
    if (!selectedInvoice) return;
    try {
      const res = await API.maintenance.payInvoice(selectedInvoice.id, payMethod);
      if (res.success) {
        setPayModalOpen(false);
        setPaidReceipt(res.invoice);
        setReceiptModalOpen(true);
        fetchData();
      }
    } catch (err) {
      alert("Payment failed: " + err.message);
    }
  };

  // Handle Submit Feedback
  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    try {
      const res = await API.complaints.submitFeedback(rateTicketId, {
        rating: rateStars,
        comments: rateComment,
        recurring_issue: rateRecurring,
        suggestions: rateSuggestion
      });
      if (res.success) {
        setRatingModalOpen(false);
        setRateComment('');
        setRateSuggestion('');
        showToast("Thank you! Your feedback has been recorded.");
        fetchData();
      }
    } catch (err) {
      alert("Feedback submission failed: " + err.message);
    }
  };

  // Handle Generate Visitor Pass
  const handleCreateVisitorPass = async (e) => {
    e.preventDefault();
    try {
      const res = await API.visitors.createPass({
        visitor_name: visName,
        phone: visPhone,
        purpose: visPurpose,
        vehicle_no: visVehicle,
        block: user.block,
        flat_number: user.flat_number
      });
      if (res.success) {
        setNewPassResult(res.visitor);
        setVisName('');
        setVisPhone('');
        setVisVehicle('');
        fetchData();
      }
    } catch (err) {
      alert("Pass generation failed: " + err.message);
    }
  };

  // Handle Book Facility
  const handleBookFacility = async (e) => {
    e.preventDefault();
    try {
      const res = await API.facilities.book({
        facility_name: facName,
        booking_date: facDate,
        time_slot: facSlot,
        notes: facNotes
      });
      if (res.success) {
        setFacSuccessMsg(res.message);
        setFacNotes('');
      }
    } catch (err) {
      alert("Booking failed: " + err.message);
    }
  };

  // Compute stats
  const totalMyComplaints = complaints.length;
  const pendingMyComplaints = complaints.filter(c => ['Submitted', 'Acknowledged'].includes(c.status)).length;
  const ongoingMyComplaints = complaints.filter(c => ['Assigned', 'In Progress', 'Waiting for Parts'].includes(c.status)).length;
  const resolvedMyComplaints = complaints.filter(c => ['Resolved', 'Closed'].includes(c.status)).length;

  // Filtered complaints for track tab
  const filteredComplaints = complaints.filter(c => {
    const matchesSearch = !searchFilter || 
      c.ticket_id.toLowerCase().includes(searchFilter.toLowerCase()) ||
      c.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
      c.description.toLowerCase().includes(searchFilter.toLowerCase());
    const matchesStatus = !statusFilter || c.status === statusFilter;
    const matchesCat = !categoryFilter || c.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCat;
  });

  return (
    <div className="min-h-screen bg-[#FDF8F5] pb-24 text-gray-800">
      
      {/* Real-time Notification Banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 p-4 rounded-2xl bg-[#2C1810] text-white border-2 border-[#D4AF37] shadow-2xl flex items-center space-x-3 animate-in slide-in-from-bottom duration-300">
          <span className="text-2xl animate-bounce">🔔</span>
          <div>
            <p className="text-xs font-bold text-[#FCE08B]">Live Apartment Alert</p>
            <p className="text-xs text-white">{toast}</p>
          </div>
          <button onClick={() => setToast(null)} className="text-gray-400 hover:text-white text-xs ml-2">✕</button>
        </div>
      )}

      {/* Top Portal Header */}
      <div className="bg-[#2C1810] text-white border-b border-[#D4AF37]/40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            
            <div className="flex items-center space-x-3">
              <button 
                onClick={onBackToHome}
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-[#D4AF37] flex items-center justify-center font-bold transition"
                title="Back to Public Homepage"
              >
                ←
              </button>
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-lg font-black tracking-tight text-white">
                    Shivaganga Silverline
                  </h1>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#D4AF37] text-[#2C1810]">
                    Resident
                  </span>
                </div>
                <p className="text-xs text-[#EADBC8]">
                  Welcome back, <strong>{user.name}</strong> • {[user.block, user.house_no || user.flat_number].filter(Boolean).join(' - ') || 'Resident'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <button
                onClick={() => { setActiveTab('raise'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] text-[#2C1810] shadow hover:shadow-md transition flex items-center space-x-1.5"
              >
                <span>➕</span>
                <span>Raise Complaint</span>
              </button>
              <button
                onClick={onLogout}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-red-950/40 text-gray-300 hover:text-red-300 border border-white/10 transition"
              >
                Sign Out
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* Dashboard Sub-Nav Tabs */}
      <div className="bg-white border-b border-[#E8DFD8] sticky top-0 z-30 shadow-xs overflow-x-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-2 py-2">
          {[
            { id: 'overview', label: 'Dashboard Overview', icon: '📊' },
            { id: 'raise', label: 'Raise Complaint', icon: '🛠️' },
            { id: 'track', label: 'Track Complaints', icon: '🔍', count: totalMyComplaints },
            { id: 'notices', label: 'Announcements', icon: '📢', count: notices.length },
            { id: 'maintenance', label: 'Maintenance & Dues', icon: '💳' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 whitespace-nowrap ${activeTab === tab.id ? 'bg-[#2C1810] text-[#D4AF37] shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === tab.id ? 'bg-[#D4AF37] text-[#2C1810]' : 'bg-gray-200 text-gray-700'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        
        {/* ================= 1. DASHBOARD OVERVIEW TAB ================= */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            
            {/* Welcome Banner */}
            <div className="rounded-3xl bg-gradient-to-r from-[#2C1810] via-[#3D2419] to-[#24130A] p-8 text-white relative overflow-hidden border border-[#D4AF37]/40 shadow-lg">
              <div className="relative z-10 max-w-2xl space-y-2">
                <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#D4AF37]/20 text-[#FCE08B] border border-[#D4AF37]/40 uppercase tracking-widest">
                  Unit Assigned: {[user.block, user.house_no || user.flat_number].filter(Boolean).join(' • ') || 'Resident'}
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Welcome to Your Community Hub, {user.name}!
                </h2>
                <p className="text-xs sm:text-sm text-[#EADBC8] leading-relaxed">
                  Submit maintenance requests across 7 specialized trades, pay society bills with instant receipts, approve guests at Security Gate 1, and stay updated with live notices.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    onClick={() => setActiveTab('raise')}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#D4AF37] text-[#2C1810] hover:bg-[#AA7C11] hover:text-white transition"
                  >
                    + Lodge New Problem
                  </button>
                  <button
                    onClick={() => setActiveTab('maintenance')}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                  >
                    View Maintenance Invoices
                  </button>
                </div>
              </div>
            </div>

            {/* 4 Complaint KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <div 
                onClick={() => { setActiveTab('track'); setStatusFilter(''); }}
                className="p-5 rounded-3xl bg-white border border-[#E8DFD8] card-hover-effect cursor-pointer"
              >
                <div className="flex items-center justify-between text-gray-500 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">Submitted Tickets</span>
                  <span className="text-xl">📋</span>
                </div>
                <p className="text-3xl font-black text-[#2C1810]">{totalMyComplaints}</p>
                <p className="text-xs text-gray-400 mt-1">Total requests lodged</p>
              </div>

              <div 
                onClick={() => { setActiveTab('track'); setStatusFilter('Submitted'); }}
                className="p-5 rounded-3xl bg-white border border-amber-200 card-hover-effect cursor-pointer"
              >
                <div className="flex items-center justify-between text-amber-600 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">Pending Action</span>
                  <span className="text-xl">⏳</span>
                </div>
                <p className="text-3xl font-black text-amber-600">{pendingMyComplaints}</p>
                <p className="text-xs text-gray-400 mt-1">Awaiting staff assignment</p>
              </div>

              <div 
                onClick={() => { setActiveTab('track'); setStatusFilter('In Progress'); }}
                className="p-5 rounded-3xl bg-white border border-blue-200 card-hover-effect cursor-pointer"
              >
                <div className="flex items-center justify-between text-blue-600 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">In Progress</span>
                  <span className="text-xl">⚙️</span>
                </div>
                <p className="text-3xl font-black text-blue-600">{ongoingMyComplaints}</p>
                <p className="text-xs text-gray-400 mt-1">Technician on-site</p>
              </div>

              <div 
                onClick={() => { setActiveTab('track'); setStatusFilter('Resolved'); }}
                className="p-5 rounded-3xl bg-white border border-emerald-200 card-hover-effect cursor-pointer"
              >
                <div className="flex items-center justify-between text-emerald-600 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">Resolved</span>
                  <span className="text-xl">✅</span>
                </div>
                <p className="text-3xl font-black text-emerald-600">{resolvedMyComplaints}</p>
                <p className="text-xs text-gray-400 mt-1">Successfully completed</p>
              </div>
            </div>

            {/* Split Row: Latest Announcements & Recent Complaints */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Column: Recent Complaints (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-lg text-[#2C1810]">
                    My Recent Maintenance Requests
                  </h3>
                  <button
                    onClick={() => setActiveTab('track')}
                    className="text-xs font-bold text-[#D4AF37] hover:underline"
                  >
                    View All ({totalMyComplaints}) →
                  </button>
                </div>

                {complaints.length === 0 ? (
                  <div className="p-8 rounded-3xl bg-white border border-[#E8DFD8] text-center space-y-3">
                    <span className="text-4xl">🎉</span>
                    <p className="text-sm font-bold text-gray-700">No active complaints registered!</p>
                    <p className="text-xs text-gray-500">Everything in {user.house_no || user.flat_number || 'your unit'} is operating smoothly.</p>
                    <button
                      onClick={() => setActiveTab('raise')}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[#D4AF37] text-white"
                    >
                      Report a Problem
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {complaints.slice(0, 4).map(c => (
                      <div
                        key={c.id}
                        onClick={() => viewTicketDetails(c.ticket_id)}
                        className="p-4 rounded-2xl bg-white border border-[#E8DFD8] hover:border-[#D4AF37] transition cursor-pointer flex items-center justify-between shadow-xs"
                      >
                        <div className="space-y-1 pr-4">
                          <div className="flex items-center space-x-2">
                            <span className="font-black text-xs text-[#D4AF37]">{c.ticket_id}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${c.priority === 'Emergency' ? 'bg-red-100 text-red-800' : c.priority === 'High' ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-800'}`}>
                              {c.priority}
                            </span>
                            <span className="text-[10px] text-gray-400 font-medium">{c.category}</span>
                          </div>
                          <h4 className="font-bold text-sm text-gray-900 leading-snug">{c.title}</h4>
                          <p className="text-xs text-gray-500">
                            {c.assigned_staff_name ? `Assigned: ${c.assigned_staff_name}` : 'Awaiting assignment'} • {new Date(c.created_at).toLocaleDateString()}
                          </p>
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                            c.status === 'Resolved' || c.status === 'Closed' ? 'bg-emerald-100 text-emerald-800' :
                            c.status === 'In Progress' ? 'bg-blue-100 text-blue-800' :
                            c.status === 'Assigned' ? 'bg-indigo-100 text-indigo-800' :
                            'bg-amber-100 text-amber-800'
                          }`}>
                            {c.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Society Broadcasts & Announcements (5 cols) */}
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-lg text-[#2C1810]">
                    Latest Announcements
                  </h3>
                  <button
                    onClick={() => setActiveTab('notices')}
                    className="text-xs font-bold text-[#D4AF37] hover:underline"
                  >
                    All Notices →
                  </button>
                </div>

                {notices.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-white border border-[#E8DFD8] text-center space-y-2 shadow-xs">
                    <span className="text-3xl">📢</span>
                    <p className="text-xs font-bold text-gray-700">No active announcements</p>
                    <p className="text-[11px] text-gray-500">Official society broadcasts will appear here.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {notices.slice(0, 3).map(n => (
                      <div key={n.id} className="p-4 rounded-2xl bg-white border border-[#E8DFD8] shadow-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            n.priority === 'Urgent / Emergency' ? 'bg-red-100 text-red-800' :
                            n.priority === 'Important' ? 'bg-amber-100 text-amber-800' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {n.priority}
                          </span>
                          <span className="text-[10px] text-gray-400">
                            {new Date(n.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <h4 className="font-bold text-xs sm:text-sm text-[#2C1810]">
                          {n.title}
                        </h4>
                        <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                          {n.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

        {/* ================= 2. RAISE A COMPLAINT TAB ================= */}
        {activeTab === 'raise' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="rounded-3xl bg-white border border-[#E8DFD8] p-6 sm:p-8 shadow-sm">
              <div className="border-b border-gray-100 pb-5 mb-6">
                <span className="text-xs font-bold text-[#D4AF37] uppercase tracking-wider">
                  Module 1 to 7 Ticket Dispatch
                </span>
                <h2 className="text-2xl font-black text-[#2C1810] tracking-tight mt-1">
                  Lodge an Apartment Maintenance Request
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  Your ticket will be assigned a unique ID, logged into the database, and dispatched to the Estate Manager's live dashboard.
                </p>
              </div>

              {compSuccess && (
                <div className="mb-6 p-5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 space-y-2 animate-in fade-in">
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">✅</span>
                    <h4 className="font-bold text-sm">Complaint Lodged Successfully!</h4>
                  </div>
                  <p className="text-xs">
                    Your Ticket ID is <strong>{compSuccess.ticket_id}</strong>. The manager and assigned trade specialists have been notified in real time.
                  </p>
                  <button
                    onClick={() => { setSelectedTicket(compSuccess.complaint); viewTicketDetails(compSuccess.ticket_id); }}
                    className="text-xs font-bold text-emerald-800 underline hover:text-emerald-950 pt-1 block"
                  >
                    View Ticket &amp; Visual Timeline →
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmitComplaint} className="space-y-5">
                {/* Category Selection */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    1. Complaint Category *
                  </label>
                  <select
                    value={compCategory}
                    onChange={(e) => setCompCategory(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 bg-white text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                  >
                    {categories.map((cat, idx) => (
                      <option key={idx} value={cat}>
                        {idx + 1}. {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Complaint Title */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    2. Complaint Title / Summary *
                  </label>
                  <input
                    type="text"
                    required
                    value={compTitle}
                    onChange={(e) => setCompTitle(e.target.value)}
                    placeholder="e.g. Master bathroom flush valve constant leakage"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                  />
                </div>

                {/* Detailed Description */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    3. Detailed Description *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={compDesc}
                    onChange={(e) => setCompDesc(e.target.value)}
                    placeholder="Provide detailed information regarding the problem, exact location inside the flat or common corridor, and urgency..."
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                  ></textarea>
                </div>

                {/* Block, Flat & Priority Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                      Apartment Block
                    </label>
                    <input
                      type="text"
                      disabled
                      value={user.block || 'Shivaganga Silverline'}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs text-gray-700 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                      House / Flat Number
                    </label>
                    <input
                      type="text"
                      disabled
                      value={user.house_no || user.flat_number || 'Unit'}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs text-gray-700 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                      Priority Level
                    </label>
                    <select
                      value={compPriority}
                      onChange={(e) => setCompPriority(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                    >
                      <option value="Low">Low (General)</option>
                      <option value="Medium">Medium (Within 24h)</option>
                      <option value="High">High (Urgent - 4h)</option>
                      <option value="Emergency">🚨 Emergency (Immediate)</option>
                    </select>
                  </div>
                </div>

                {/* Photo / Video Attachment */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Attach Supporting Photograph or Evidence
                  </label>
                  <div className="flex items-center space-x-3">
                    <label className="px-4 py-2.5 rounded-xl border border-dashed border-gray-300 hover:border-[#D4AF37] bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer transition">
                      <span>📷 {uploadingPhoto ? 'Uploading...' : 'Choose File to Upload'}</span>
                      <input
                        type="file"
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                      />
                    </label>
                    {compPhotoUrl && (
                      <div className="flex items-center space-x-2">
                        <img src={compPhotoUrl} alt="Preview" className="w-10 h-10 object-cover rounded-lg border" />
                        <span className="text-xs text-emerald-600 font-bold">Attached!</span>
                        <button type="button" onClick={() => setCompPhotoUrl('')} className="text-xs text-red-500">✕</button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Confidential Flag for Module 6 */}
                {compCategory === "Noise, Pets and Community Etiquette" && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start space-x-3">
                    <input
                      type="checkbox"
                      id="confCheck"
                      checked={compConfidential}
                      onChange={(e) => setCompConfidential(e.target.checked)}
                      className="mt-0.5 rounded text-[#D4AF37] focus:ring-[#D4AF37]"
                    />
                    <label htmlFor="confCheck" className="text-xs text-gray-700 cursor-pointer">
                      <strong>Keep this report confidential.</strong> Your identity and flat number will remain private and accessible only to the Estate Manager to resolve diplomatically.
                    </label>
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={submittingComp}
                  className="w-full py-3.5 rounded-2xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-lg transition disabled:opacity-50"
                >
                  {submittingComp ? 'Lodging Complaint in Database...' : 'Submit Complaint (Instant Triage)'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ================= 3. TRACK COMPLAINTS TAB ================= */}
        {activeTab === 'track' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-2xl font-black text-[#2C1810] tracking-tight">
                  Complaint Tracking &amp; Status Timeline
                </h2>
                <p className="text-xs sm:text-sm text-gray-500">
                  Real-time status tracking across the 7 resolution stages.
                </p>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Search Ticket ID or keyword..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-gray-300 text-xs focus:outline-none focus:ring-1 focus:ring-[#D4AF37]"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                >
                  <option value="">All Statuses</option>
                  {statusPipeline.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
            </div>

            {filteredComplaints.length === 0 ? (
              <div className="p-12 rounded-3xl bg-white border border-[#E8DFD8] text-center space-y-3">
                <span className="text-4xl">🔍</span>
                <p className="text-base font-bold text-gray-800">No complaints matching your criteria</p>
                <p className="text-xs text-gray-500">Try adjusting your search terms or filters.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredComplaints.map(c => {
                  const stepIndex = statusPipeline.indexOf(c.status);
                  return (
                    <div
                      key={c.id}
                      className="p-6 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm hover:shadow-md transition space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        {/* Header */}
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black text-[#D4AF37] tracking-wider">
                            {c.ticket_id}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            c.status === 'Resolved' || c.status === 'Closed' ? 'bg-emerald-100 text-emerald-800' :
                            c.status === 'In Progress' ? 'bg-blue-100 text-blue-800' :
                            c.status === 'Assigned' ? 'bg-indigo-100 text-indigo-800' :
                            'bg-amber-100 text-amber-800'
                          }`}>
                            {c.status}
                          </span>
                        </div>

                        {/* Title & Desc */}
                        <div>
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{c.category}</p>
                          <h3 className="font-extrabold text-base text-gray-900 leading-snug mt-0.5">
                            {c.title}
                          </h3>
                          <p className="text-xs text-gray-600 line-clamp-2 mt-1 leading-relaxed">
                            {c.description}
                          </p>
                        </div>

                        {/* Mini Visual Pipeline */}
                        <div className="pt-2">
                          <div className="flex justify-between items-center text-[10px] font-bold text-gray-400 mb-1">
                            <span>Stage: {c.status}</span>
                            <span>{Math.round(((stepIndex + 1) / 7) * 100)}%</span>
                          </div>
                          <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#D4AF37] to-emerald-500 transition-all duration-500"
                              style={{ width: `${((stepIndex + 1) / 7) * 100}%` }}
                            ></div>
                          </div>
                        </div>

                        {/* Assigned Staff Info */}
                        <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs flex items-center justify-between">
                          <div>
                            <p className="text-gray-400 text-[10px] font-bold uppercase">Assigned Staff</p>
                            <p className="font-bold text-gray-800">
                              {c.assigned_staff_name ? `👨‍🔧 ${c.assigned_staff_name}` : 'Pending assignment'}
                            </p>
                          </div>
                          {c.expected_resolution && (
                            <div className="text-right">
                              <p className="text-gray-400 text-[10px] font-bold uppercase">Expected By</p>
                              <p className="font-bold text-gray-800 text-[11px]">
                                {new Date(c.expected_resolution).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-[11px] text-gray-400">
                          Filed: {new Date(c.created_at).toLocaleDateString()}
                        </span>

                        <div className="flex items-center space-x-2">
                          {c.status === 'Resolved' && (
                            <button
                              onClick={() => { setRateTicketId(c.id); setRatingModalOpen(true); }}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition"
                            >
                              ⭐ Rate Service
                            </button>
                          )}
                          <button
                            onClick={() => viewTicketDetails(c.ticket_id)}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#FAF2EC] text-[#2C1810] hover:bg-[#D4AF37] hover:text-white border border-[#D4AF37]/30 transition"
                          >
                            View Timeline →
                          </button>
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= 4. ANNOUNCEMENTS TAB ================= */}
        {activeTab === 'notices' && (
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="border-b border-gray-200 pb-4">
              <h2 className="text-2xl font-black text-[#2C1810] tracking-tight">
                Apartment Announcements &amp; Schedules
              </h2>
              <p className="text-xs sm:text-sm text-gray-500">
                Official notices from the Management Committee regarding water shutdowns, lift maintenance, DG testing, and AGMs.
              </p>
            </div>

            {notices.length === 0 ? (
              <div className="p-12 rounded-3xl bg-white border border-[#E8DFD8] text-center space-y-3 shadow-sm">
                <span className="text-4xl">📢</span>
                <h3 className="text-base font-bold text-gray-700">No active announcements</h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  There are currently no circulars or notices posted by estate management.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {notices.map(n => (
                  <div 
                    key={n.id}
                    className="p-6 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          n.priority === 'Urgent / Emergency' ? 'bg-red-100 text-red-800 border border-red-200' :
                          n.priority === 'Important' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {n.priority}
                        </span>
                        <span className="text-xs font-bold text-[#8C6D58] bg-[#FAF2EC] px-2 py-0.5 rounded-md">
                          {n.category}
                        </span>
                      </div>
                      <span className="text-xs text-gray-400">
                        Posted by {n.posted_by} • {new Date(n.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-[#2C1810]">
                      {n.title}
                    </h3>

                    <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                      {n.content}
                    </p>

                    {n.attachment_url && (
                      <div className="pt-2">
                        <a
                          href={n.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#D4AF37] hover:bg-gray-100"
                        >
                          <span>📎</span>
                          <span>Download Attachment / Agenda Document</span>
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= 5. MAINTENANCE & INVOICES TAB ================= */}
        {activeTab === 'maintenance' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-2xl font-black text-[#2C1810] tracking-tight">
                  Maintenance Invoices &amp; Payment History
                </h2>
                <p className="text-xs sm:text-sm text-gray-500">
                  {[user.block, user.house_no || user.flat_number].filter(Boolean).join(' - ') || 'Resident'} monthly dues, billing breakdown, and downloadable receipts.
                </p>
              </div>
            </div>

            {/* Invoices Table */}
            <div className="rounded-3xl bg-white border border-[#E8DFD8] overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF2EC] text-[#2C1810] font-bold uppercase tracking-wider text-[10px] border-b border-[#E8DFD8]">
                    <tr>
                      <th className="py-3.5 px-4">Invoice #</th>
                      <th className="py-3.5 px-4">Billing Month</th>
                      <th className="py-3.5 px-4">Breakdown</th>
                      <th className="py-3.5 px-4">Total Amount</th>
                      <th className="py-3.5 px-4">Due Date</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {invoices.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-12 px-4 text-center text-gray-400">
                          <div className="flex flex-col items-center justify-center space-y-2">
                            <span className="text-3xl">🧾</span>
                            <p className="text-sm font-semibold text-gray-600">No invoices generated yet</p>
                            <p className="text-xs text-gray-400">Your maintenance billing statements and receipts will appear here.</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      invoices.map(inv => (
                        <tr key={inv.id} className="hover:bg-gray-50/60 transition">
                          <td className="py-3.5 px-4 font-mono font-bold text-gray-900">{inv.invoice_number}</td>
                          <td className="py-3.5 px-4 font-bold text-gray-800">{inv.month}</td>
                          <td className="py-3.5 px-4 text-gray-500">
                            Base: ₹{inv.amount - (inv.water_charges || 0) - (inv.sinking_fund || 0)} | Water: ₹{inv.water_charges} | Sinking: ₹{inv.sinking_fund}
                          </td>
                          <td className="py-3.5 px-4 font-extrabold text-[#2C1810] text-sm">₹{inv.amount.toLocaleString()}</td>
                          <td className="py-3.5 px-4 text-gray-500">{inv.due_date}</td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                              inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' :
                              inv.status === 'Overdue' ? 'bg-red-100 text-red-800' :
                              'bg-amber-100 text-amber-800'
                            }`}>
                              {inv.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            {inv.status === 'Paid' ? (
                              <button
                                onClick={() => { setPaidReceipt(inv); setReceiptModalOpen(true); }}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
                              >
                                📄 View Receipt
                              </button>
                            ) : (
                              <button
                                onClick={() => { setSelectedInvoice(inv); setPayModalOpen(true); }}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#AA7C11] text-white transition shadow-sm"
                              >
                                💳 Pay Now
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Society Maintenance Expense Transparency Breakdown */}
            <div className="p-6 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm space-y-4">
              <h3 className="font-extrabold text-base text-[#2C1810]">
                Where Your Maintenance Goes (Monthly Budget Split)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
                <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100">
                  <p className="font-bold text-indigo-900">30% Security</p>
                  <p className="text-[10px] text-indigo-600">24/7 Guards &amp; CCTV</p>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50 border border-blue-100">
                  <p className="font-bold text-blue-900">25% Utilities</p>
                  <p className="text-[10px] text-blue-600">BESCOM pumps &amp; BWSSB</p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                  <p className="font-bold text-emerald-900">20% Housekeeping</p>
                  <p className="text-[10px] text-emerald-600">Daily cleaning &amp; pest fogging</p>
                </div>
                <div className="p-3 rounded-2xl bg-purple-50 border border-purple-100">
                  <p className="font-bold text-purple-900">15% Lift AMC</p>
                  <p className="text-[10px] text-purple-600">Schindler safety coverage</p>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
                  <p className="font-bold text-amber-900">10% Sinking Fund</p>
                  <p className="text-[10px] text-amber-600">Future civil renovations</p>
                </div>
              </div>
            </div>

          </div>
        )}

      </div>

      {/* ================= TICKET DETAIL & TIMELINE MODAL ================= */}
      {ticketDetailModal && selectedTicket && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-[#E8DFD8] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="bg-[#2C1810] p-6 text-white flex items-center justify-between border-b border-[#D4AF37]/40">
              <div>
                <span className="text-xs font-mono font-bold text-[#D4AF37] tracking-widest uppercase">
                  {selectedTicket.ticket_id}
                </span>
                <h3 className="text-lg font-black text-white mt-0.5">
                  {selectedTicket.title}
                </h3>
                <p className="text-xs text-[#EADBC8]">
                  Category: {selectedTicket.category} • Priority: {selectedTicket.priority}
                </p>
              </div>
              <button
                onClick={() => setTicketDetailModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 max-h-[75vh] overflow-y-auto space-y-6">
              
              {/* Description */}
              <div className="space-y-1">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Detailed Description:</p>
                <p className="text-xs sm:text-sm text-gray-800 leading-relaxed bg-[#FDF8F5] p-3.5 rounded-2xl border border-[#E8DFD8]">
                  {selectedTicket.description}
                </p>
              </div>

              {/* Photo Evidence if any */}
              {selectedTicket.photo_url && (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Photo Evidence Attached:</p>
                  <div className="rounded-2xl overflow-hidden border max-h-56 bg-gray-50">
                    <img src={selectedTicket.photo_url} alt="Evidence" className="w-full h-auto object-contain" />
                  </div>
                </div>
              )}

              {/* Assigned Staff Card */}
              <div className="p-4 rounded-2xl bg-[#FAF2EC] border border-[#D4AF37]/30 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-[#8C6D58] uppercase">Assigned Maintenance Staff</p>
                  <p className="font-extrabold text-sm text-[#2C1810]">
                    {selectedTicket.assigned_staff_name ? `👨‍🔧 ${selectedTicket.assigned_staff_name}` : 'Awaiting Assignment by Manager'}
                  </p>
                </div>
                {selectedTicket.expected_resolution && (
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-[#8C6D58] uppercase">Target Resolution</p>
                    <p className="font-bold text-xs text-[#2C1810]">
                      {new Date(selectedTicket.expected_resolution).toLocaleString()}
                    </p>
                  </div>
                )}
              </div>

              {/* VISUAL 7-STAGE PIPELINE TIMELINE */}
              <div className="space-y-3">
                <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Visual Resolution Pipeline:
                </p>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {statusPipeline.map((st, i) => {
                    const currentIdx = statusPipeline.indexOf(selectedTicket.status);
                    const isDone = i <= currentIdx;
                    const isCurrent = i === currentIdx;
                    return (
                      <div key={st} className="space-y-1">
                        <div className={`h-2 rounded-full transition ${isDone ? 'bg-gradient-to-r from-[#D4AF37] to-emerald-500' : 'bg-gray-200'} ${isCurrent ? 'ring-2 ring-[#D4AF37]' : ''}`}></div>
                        <p className={`text-[9px] font-bold truncate ${isCurrent ? 'text-[#2C1810]' : isDone ? 'text-emerald-700' : 'text-gray-400'}`}>
                          {st}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Event History Logs */}
              <div className="space-y-3">
                <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Audit &amp; Updates History:
                </p>
                <div className="space-y-2 border-l-2 border-[#D4AF37] pl-4 ml-2">
                  {ticketTimeline.map(update => (
                    <div key={update.id} className="relative pb-2">
                      <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-[#D4AF37] ring-4 ring-white"></div>
                      <p className="text-xs font-bold text-gray-900">
                        {update.updated_by_name} <span className="text-[10px] text-gray-400 font-normal">({update.updated_by_role})</span>
                      </p>
                      <p className="text-xs text-gray-600 mt-0.5">{update.note}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        {new Date(update.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 p-4 border-t border-gray-100 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                Current Status: <strong>{selectedTicket.status}</strong>
              </span>
              {selectedTicket.status === 'Resolved' && (
                <button
                  onClick={() => { setTicketDetailModal(false); setRateTicketId(selectedTicket.id); setRatingModalOpen(true); }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition"
                >
                  ⭐ Rate Resolution Quality
                </button>
              )}
            </div>

          </div>
        </div>
      )}

      {/* ================= PAYMENT MODAL ================= */}
      {payModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#E8DFD8] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            
            <div className="bg-[#2C1810] p-6 text-white text-center relative border-b border-[#D4AF37]/40">
              <button
                onClick={() => setPayModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-white text-lg"
              >
                ✕
              </button>
              <span className="text-2xl">💳</span>
              <h3 className="text-xl font-black text-white mt-1">Pay Maintenance Bill</h3>
              <p className="text-xs text-[#EADBC8]">{selectedInvoice.invoice_number} • {selectedInvoice.month}</p>
            </div>

            <div className="p-6 space-y-5">
              <div className="p-4 rounded-2xl bg-[#FAF2EC] border border-[#D4AF37]/40 text-center">
                <p className="text-xs text-[#8C6D58] font-bold uppercase">Total Payable Amount</p>
                <p className="text-3xl font-black text-[#2C1810] mt-1">₹{selectedInvoice.amount.toLocaleString()}</p>
                <p className="text-[11px] text-gray-500 mt-1">
                  Includes Base + Water ₹{selectedInvoice.water_charges} + Sinking Fund ₹{selectedInvoice.sinking_fund}
                </p>
              </div>

              {/* Payment Methods */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">Select Payment Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {['UPI', 'Netbanking', 'Card'].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`p-3 rounded-xl border text-xs font-bold transition ${payMethod === m ? 'border-[#D4AF37] bg-amber-50 text-[#2C1810] ring-1 ring-[#D4AF37]' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                    >
                      {m === 'UPI' ? '📱 UPI (GPay/PhonePe)' : m === 'Card' ? '💳 Debit/Credit Card' : '🏦 Netbanking'}
                    </button>
                  ))}
                </div>
              </div>

              {payMethod === 'UPI' && (
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 text-center space-y-2">
                  <div className="w-24 h-24 mx-auto bg-white border border-gray-300 rounded-xl p-2 flex items-center justify-center font-mono text-xs font-bold">
                    [UPI QR CODE]
                  </div>
                  <p className="text-xs text-gray-600">Scan using any UPI App or tap Pay to confirm</p>
                  <p className="text-xs font-mono font-bold text-[#2C1810]">ssarwa.raghuvanahalli@hdfcbank</p>
                </div>
              )}

              <button
                onClick={handlePayInvoice}
                className="w-full py-3.5 rounded-2xl text-sm font-extrabold text-[#2C1810] bg-gradient-to-r from-[#FCE08B] via-[#D4AF37] to-[#B78A1D] hover:shadow-lg transition"
              >
                Confirm Payment of ₹{selectedInvoice.amount.toLocaleString()}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ================= PRINTABLE PAYMENT RECEIPT MODAL ================= */}
      {receiptModalOpen && paidReceipt && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-gray-300 p-8 space-y-6">
            
            <div id="printable-receipt" className="space-y-4 text-xs">
              {/* Header */}
              <div className="border-b-2 border-[#D4AF37] pb-4 flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-black text-[#2C1810]">SHIVAGANGA SILVERLINE APARTMENTS</h2>
                  <p className="text-gray-500 text-[10px]">Opposite To KSIT College, Raghuvanahalli, Bengaluru – 560062</p>
                  <p className="text-gray-500 text-[10px]">RWA Reg: DRB-3/SOR/512/2020-21</p>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold uppercase text-[10px]">
                    OFFICIAL RECEIPT
                  </span>
                  <p className="font-mono text-[10px] text-gray-500 mt-1">{paidReceipt.invoice_number}</p>
                </div>
              </div>

              {/* Resident Info */}
              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-3 rounded-xl">
                <div>
                  <p className="text-gray-400 text-[10px]">Received From:</p>
                  <p className="font-bold text-gray-900">{paidReceipt.resident_name}</p>
                  <p className="text-gray-600">{paidReceipt.block} - Flat {paidReceipt.flat_number}</p>
                </div>
                <div className="text-right">
                  <p className="text-gray-400 text-[10px]">Payment Details:</p>
                  <p className="font-bold text-emerald-600">PAID via {paidReceipt.payment_method}</p>
                  <p className="font-mono text-[10px] text-gray-500">{paidReceipt.transaction_ref}</p>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 font-bold text-[10px]">
                    <th className="py-2">Description</th>
                    <th className="py-2 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-2">Monthly Maintenance ({paidReceipt.month})</td>
                    <td className="py-2 text-right font-semibold">₹{(paidReceipt.amount - (paidReceipt.water_charges || 0) - (paidReceipt.sinking_fund || 0)).toLocaleString()}</td>
                  </tr>
                  <tr>
                    <td className="py-2">Water Consumption Charges</td>
                    <td className="py-2 text-right font-semibold">₹{(paidReceipt.water_charges || 0).toLocaleString()}</td>
                  </tr>
                  <tr>
                    <td className="py-2">Sinking &amp; Reserve Fund Contribution</td>
                    <td className="py-2 text-right font-semibold">₹{(paidReceipt.sinking_fund || 0).toLocaleString()}</td>
                  </tr>
                  <tr className="border-t-2 border-gray-300 font-black text-sm text-[#2C1810]">
                    <td className="py-3">TOTAL PAID</td>
                    <td className="py-3 text-right">₹{paidReceipt.amount.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>

              <div className="text-[10px] text-gray-400 pt-2 text-center">
                This is a computer-generated society receipt. Date: {paidReceipt.paid_at || new Date().toLocaleString()}
              </div>
            </div>

            {/* Modal Controls */}
            <div className="flex space-x-3 pt-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#2C1810] text-[#D4AF37] hover:bg-black transition"
              >
                🖨️ Print / Save PDF Receipt
              </button>
              <button
                onClick={() => setReceiptModalOpen(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ================= RATING / FEEDBACK MODAL ================= */}
      {ratingModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#E8DFD8] p-6 space-y-4">
            <div className="text-center">
              <span className="text-3xl">⭐</span>
              <h3 className="font-black text-lg text-[#2C1810] mt-1">Rate Maintenance Service</h3>
              <p className="text-xs text-gray-500">How satisfied are you with the technician's work?</p>
            </div>

            <form onSubmit={handleSubmitFeedback} className="space-y-4">
              <div className="flex justify-center space-x-2 py-2">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRateStars(star)}
                    className={`text-3xl transition ${star <= rateStars ? 'text-amber-400 scale-110' : 'text-gray-200'}`}
                  >
                    ★
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Comments / Experience
                </label>
                <textarea
                  rows={3}
                  required
                  value={rateComment}
                  onChange={(e) => setRateComment(e.target.value)}
                  placeholder="The technician was on time and fixed the valve cleanly..."
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                ></textarea>
              </div>

              <div className="flex items-center space-x-2 text-xs text-gray-700">
                <input
                  type="checkbox"
                  id="recCheck"
                  checked={rateRecurring}
                  onChange={(e) => setRateRecurring(e.target.checked)}
                  className="rounded text-[#D4AF37]"
                />
                <label htmlFor="recCheck" className="cursor-pointer">
                  Is this a recurring problem that occurred previously?
                </label>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#AA7C11] text-white transition"
                >
                  Submit Review &amp; Close Ticket
                </button>
                <button
                  type="button"
                  onClick={() => setRatingModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-gray-100 text-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};


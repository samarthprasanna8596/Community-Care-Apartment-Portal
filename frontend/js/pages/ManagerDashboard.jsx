// Manager Dashboard Component - Comprehensive Admin Command Center
window.ManagerPortal = function({ user, onLogout, onBackToHome }) {
  const [activeTab, setActiveTab] = React.useState('complaints'); // complaints, analytics, staff, residents, notices, finances, security, audit
  const [stats, setStats] = React.useState(null);
  const [complaints, setComplaints] = React.useState([]);
  const [staff, setStaff] = React.useState([]);
  const [residents, setResidents] = React.useState([]);
  const [residentRequests, setResidentRequests] = React.useState([]);
  const [processingReqId, setProcessingReqId] = React.useState(null);
  const [notices, setNotices] = React.useState([]);
  const [invoices, setInvoices] = React.useState([]);
  const [expenses, setExpenses] = React.useState([]);
  const [visitors, setVisitors] = React.useState([]);
  const [auditLogs, setAuditLogs] = React.useState([]);
  const [notifications, setNotifications] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  // Filters for Complaints table
  const [searchId, setSearchId] = React.useState('');
  const [catFilter, setCatFilter] = React.useState('');
  const [blockFilter, setBlockFilter] = React.useState('');
  const [prioFilter, setPrioFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');

  // Selected complaint for Action Modal
  const [actionTicket, setActionTicket] = React.useState(null);
  const [actionModalOpen, setActionModalOpen] = React.useState(false);
  const [newStatus, setNewStatus] = React.useState('');
  const [statusNote, setStatusNote] = React.useState('');
  const [assignedStaffId, setAssignedStaffId] = React.useState('');
  const [expectedDate, setExpectedDate] = React.useState('');
  const [isInternalNote, setIsInternalNote] = React.useState(false);
  const [ticketTimeline, setTicketTimeline] = React.useState([]);

  // Add Staff Modal
  const [addStaffOpen, setAddStaffOpen] = React.useState(false);
  const [staffName, setStaffName] = React.useState('');
  const [staffTrade, setStaffTrade] = React.useState('Plumber');
  const [staffPhone, setStaffPhone] = React.useState('');
  const [staffShift, setStaffShift] = React.useState('Day (8 AM - 6 PM)');

  // Create Notice Modal
  const [createNoticeOpen, setCreateNoticeOpen] = React.useState(false);
  const [notTitle, setNotTitle] = React.useState('');
  const [notCategory, setNotCategory] = React.useState('General');
  const [notContent, setNotContent] = React.useState('');
  const [notPriority, setNotPriority] = React.useState('Normal');
  const [notAudience, setNotAudience] = React.useState('All Residents');
  const [notExpiry, setNotExpiry] = React.useState('');

  // Add Expense Modal
  const [addExpenseOpen, setAddExpenseOpen] = React.useState(false);
  const [expTitle, setExpTitle] = React.useState('');
  const [expCat, setExpCat] = React.useState('Security Agency');
  const [expAmount, setExpAmount] = React.useState('');
  const [expVendor, setExpVendor] = React.useState('');
  const [expRef, setExpRef] = React.useState('');
  const [expNotes, setExpNotes] = React.useState('');

  // Batch Invoice Generation Modal
  const [batchGenOpen, setBatchGenOpen] = React.useState(false);
  const [genMonth, setGenMonth] = React.useState('December 2026');
  const [genAmount, setGenAmount] = React.useState('3500');

  // Resident History Modal
  const [residentHistoryModal, setResidentHistoryModal] = React.useState(false);
  const [selectedRes, setSelectedRes] = React.useState(null);
  const [resComplaints, setResComplaints] = React.useState([]);
  const [resInvoices, setResInvoices] = React.useState([]);

  // Live Toast & Notifications
  const [toast, setToast] = React.useState(null);
  const [unreadNotifCount, setUnreadNotifCount] = React.useState(0);
  const [notifDropdownOpen, setNotifDropdownOpen] = React.useState(false);

  const statusPipeline = [
    "Submitted",
    "Acknowledged",
    "Assigned",
    "In Progress",
    "Waiting for Parts",
    "Resolved",
    "Closed"
  ];

  const categories = [
    "Plumbing and Water Supply",
    "Electrical and Power Backup",
    "Elevators and Common Infrastructure",
    "Security and Parking",
    "Housekeeping and Hygiene",
    "Noise, Pets and Community Etiquette",
    "Administrative and Communication Issues"
  ];

  const refreshResidentsAndStats = async () => {
    const [stRes, resRes, reqRes] = await Promise.allSettled([
      API.stats.get(),
      API.residents.list(),
      API.auth.getResidentRequests()
    ]);
    if (stRes.status === 'fulfilled' && stRes.value) {
      setStats(stRes.value);
    }
    if (resRes.status === 'fulfilled' && resRes.value) {
      setResidents(resRes.value.residents || []);
    }
    if (reqRes.status === 'fulfilled' && reqRes.value) {
      setResidentRequests(reqRes.value.requests || []);
    }
  };

  const fetchAllAdminData = async () => {
    try {
      setLoading(true);
      const [st, comp, stf, res, reqs, not, inv, exp, vis, aud, notif] = await Promise.allSettled([
        API.stats.get(),
        API.complaints.list(),
        API.staff.list(),
        API.residents.list(),
        API.auth.getResidentRequests(),
        API.notices.list(),
        API.maintenance.getInvoices(),
        API.maintenance.getExpenses(),
        API.visitors.list(),
        API.audit.list(),
        API.notifications.list()
      ]);
      if (st.status === 'fulfilled' && st.value) setStats(st.value);
      if (comp.status === 'fulfilled' && comp.value) setComplaints(comp.value.complaints || []);
      if (stf.status === 'fulfilled' && stf.value) setStaff(stf.value.staff || []);
      if (res.status === 'fulfilled' && res.value) setResidents(res.value.residents || []);
      if (reqs.status === 'fulfilled' && reqs.value) setResidentRequests(reqs.value.requests || []);
      if (not.status === 'fulfilled' && not.value) setNotices(not.value.notices || []);
      if (inv.status === 'fulfilled' && inv.value) setInvoices(inv.value.invoices || []);
      if (exp.status === 'fulfilled' && exp.value) setExpenses(exp.value.expenses || []);
      if (vis.status === 'fulfilled' && vis.value) setVisitors(vis.value.visitors || []);
      if (aud.status === 'fulfilled' && aud.value) setAuditLogs(aud.value.logs || []);
      if (notif.status === 'fulfilled' && notif.value) {
        const list = notif.value.notifications || [];
        setNotifications(list);
        setUnreadNotifCount(list.filter(n => !n.is_read).length);
      }
    } catch (err) {
      console.error("Manager fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchAllAdminData();

    // Subscribe to real-time SSE events
    const unsubscribe = API.subscribe((event) => {
      if (event.type === 'NEW_COMPLAINT') {
        playNotificationChime();
        showToast(`🚨 NEW COMPLAINT: ${event.complaint.ticket_id} from ${event.complaint.resident_name} (${[event.complaint.block, event.complaint.flat_number].filter(Boolean).join(' ') || 'Unit'})`);
        fetchAllAdminData();
      } else if (event.type === 'COMPLAINT_STATUS_UPDATED') {
        fetchAllAdminData();
      } else if (event.type === 'RESIDENT_REQUEST_CREATED') {
        playNotificationChime();
        showToast(`🔐 New Resident Access Request from ${event.name || event.email}`);
        refreshResidentsAndStats();
      } else if (event.type === 'RESIDENT_APPROVAL_UPDATED' || event.type === 'RESIDENT_STATUS_UPDATED' || event.type === 'data_updated') {
        refreshResidentsAndStats();
      }
    });

    // Lightweight 10s fallback polling while Manager Dashboard is open
    const pollInterval = setInterval(() => {
      refreshResidentsAndStats();
    }, 10000);

    return () => {
      unsubscribe();
      clearInterval(pollInterval);
    };
  }, []);

  const playNotificationChime = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } catch (e) {}
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 6000);
  };

  // Open Manage Modal for Complaint
  const openActionModal = async (ticket) => {
    setActionTicket(ticket);
    setNewStatus(ticket.status);
    setAssignedStaffId(ticket.assigned_staff_id || '');
    setExpectedDate(ticket.expected_resolution ? ticket.expected_resolution.replace(' ', 'T') : '');
    setStatusNote('');
    setIsInternalNote(false);
    try {
      const data = await API.complaints.get(ticket.ticket_id);
      setTicketTimeline(data.timeline || []);
      setActionModalOpen(true);
    } catch (err) {
      alert("Failed to load details: " + err.message);
    }
  };

  // Save Complaint Updates
  const handleSaveComplaintAction = async (e) => {
    e.preventDefault();
    if (!actionTicket) return;
    try {
      // 1. Assign staff if changed
      if (assignedStaffId && assignedStaffId !== actionTicket.assigned_staff_id) {
        await API.complaints.assignStaff(actionTicket.id, assignedStaffId, expectedDate || null);
      }
      // 2. Update status & note
      if (newStatus !== actionTicket.status || statusNote) {
        await API.complaints.updateStatus(actionTicket.id, {
          status: newStatus,
          note: statusNote || `Status updated to ${newStatus}`,
          expected_resolution: expectedDate || null,
          is_internal: isInternalNote
        });
      }
      setActionModalOpen(false);
      showToast(`Ticket ${actionTicket.ticket_id} updated successfully!`);
      fetchAllAdminData();
    } catch (err) {
      alert("Update failed: " + err.message);
    }
  };

  // Add Staff Handler
  const handleAddStaff = async (e) => {
    e.preventDefault();
    try {
      const res = await API.staff.add({
        name: staffName,
        trade: staffTrade,
        phone: staffPhone,
        shift: staffShift
      });
      if (res.success) {
        setAddStaffOpen(false);
        setStaffName('');
        setStaffPhone('');
        showToast(`Staff member ${staffName} added!`);
        fetchAllAdminData();
      }
    } catch (err) {
      alert("Failed to add staff: " + err.message);
    }
  };

  // Toggle Staff Status
  const handleToggleStaffStatus = async (staffId, currentStatus) => {
    const nextStatus = currentStatus === 'On Duty' ? 'Off Duty' : 'On Duty';
    try {
      await API.staff.update(staffId, { status: nextStatus });
      fetchAllAdminData();
    } catch (err) {
      alert("Failed to update status: " + err.message);
    }
  };

  // Publish Notice Handler
  const handlePublishNotice = async (e) => {
    e.preventDefault();
    try {
      const res = await API.notices.create({
        title: notTitle,
        category: notCategory,
        content: notContent,
        priority: notPriority,
        target_audience: notAudience,
        expires_at: notExpiry || null
      });
      if (res.success) {
        setCreateNoticeOpen(false);
        setNotTitle('');
        setNotContent('');
        showToast(`Notice "${notTitle}" broadcasted to residents!`);
        fetchAllAdminData();
      }
    } catch (err) {
      alert("Failed to publish notice: " + err.message);
    }
  };

  // Delete Notice
  const handleDeleteNotice = async (id) => {
    if (!confirm("Are you sure you want to delete this announcement?")) return;
    try {
      await API.notices.delete(id);
      fetchAllAdminData();
    } catch (err) {
      alert("Failed to delete notice: " + err.message);
    }
  };

  // Add Expense Handler
  const handleAddExpense = async (e) => {
    e.preventDefault();
    try {
      const res = await API.maintenance.addExpense({
        title: expTitle,
        category: expCat,
        amount: parseFloat(expAmount),
        vendor: expVendor,
        invoice_ref: expRef,
        notes: expNotes
      });
      if (res.success) {
        setAddExpenseOpen(false);
        setExpTitle('');
        setExpAmount('');
        setExpVendor('');
        setExpRef('');
        showToast("Expense recorded successfully!");
        fetchAllAdminData();
      }
    } catch (err) {
      alert("Failed to add expense: " + err.message);
    }
  };

  // Batch Generate Invoices
  const handleBatchGenerate = async (e) => {
    e.preventDefault();
    try {
      const res = await API.maintenance.generateInvoices({
        month: genMonth,
        amount: parseFloat(genAmount)
      });
      if (res.success) {
        setBatchGenOpen(false);
        showToast(res.message);
        fetchAllAdminData();
      }
    } catch (err) {
      alert("Generation failed: " + err.message);
    }
  };

  // View Resident History
  const viewResidentHistory = async (res) => {
    setSelectedRes(res);
    try {
      const data = await API.residents.getHistory(res.id);
      setResComplaints(data.complaints || []);
      setResInvoices(data.invoices || []);
      setResidentHistoryModal(true);
    } catch (err) {
      alert("Failed to fetch resident history: " + err.message);
    }
  };

  // Toggle Resident Active State
  const handleToggleResident = async (resId) => {
    try {
      await API.residents.toggleActive(resId);
      await refreshResidentsAndStats();
      showToast('Resident account status updated.');
    } catch (err) {
      alert("Failed to update resident status: " + err.message);
    }
  };

  // Approve / Reject Resident Access Requests
  const handleApproveRequest = async (resId) => {
    setProcessingReqId(resId);
    try {
      const res = await API.auth.approveResidentRequest(resId);
      await refreshResidentsAndStats();
      showToast(res.message || 'Resident approved!');
    } catch (err) {
      alert("Approval failed: " + err.message);
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleRejectRequest = async (resId) => {
    setProcessingReqId(resId);
    try {
      const res = await API.auth.rejectResidentRequest(resId);
      await refreshResidentsAndStats();
      showToast(res.message || 'Resident request declined.');
    } catch (err) {
      alert("Rejection failed: " + err.message);
    } finally {
      setProcessingReqId(null);
    }
  };

  // Filter complaints
  const filteredComplaints = complaints.filter(c => {
    const matchesSearch = !searchId ||
      c.ticket_id.toLowerCase().includes(searchId.toLowerCase()) ||
      c.title.toLowerCase().includes(searchId.toLowerCase()) ||
      c.resident_name.toLowerCase().includes(searchId.toLowerCase()) ||
      c.flat_number.toLowerCase().includes(searchId.toLowerCase());
    const matchesCat = !catFilter || c.category === catFilter;
    const matchesBlock = !blockFilter || c.block === blockFilter;
    const matchesPrio = !prioFilter || c.priority === prioFilter;
    const matchesStatus = !statusFilter || c.status === statusFilter;
    return matchesSearch && matchesCat && matchesBlock && matchesPrio && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-[#FDF8F5] pb-24 text-gray-800">
      
      {/* Toast Alert */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 p-4 rounded-2xl bg-[#1F100A] text-white border-2 border-[#D4AF37] shadow-2xl flex items-center space-x-3 animate-in slide-in-from-bottom duration-300">
          <span className="text-2xl animate-bounce">🔔</span>
          <div>
            <p className="text-xs font-bold text-[#FCE08B]">Live Dispatch Alert</p>
            <p className="text-xs text-white">{toast}</p>
          </div>
          <button onClick={() => setToast(null)} className="text-gray-400 hover:text-white text-xs ml-2">✕</button>
        </div>
      )}

      {/* Admin Command Header */}
      <div className="bg-[#1F100A] text-white border-b border-[#D4AF37]/50 shadow-md">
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
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-red-800 text-white">
                    Manager Admin
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="WebSocket Live Connected"></span>
                </div>
                <p className="text-xs text-[#EADBC8]">
                  Administrator: <strong>{user.name}</strong> • Estate Management Office
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              {/* Notifications Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                  className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition relative"
                >
                  <span className="text-base">🔔</span>
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-red-600 text-white font-extrabold text-[10px] rounded-full animate-pulse">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>

                {notifDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-gray-200 py-3 z-50 text-gray-800">
                    <div className="px-4 pb-2 border-b border-gray-100 flex justify-between items-center">
                      <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Real-Time Alerts</span>
                      <span className="text-[10px] text-gray-400">{notifications.length} alerts</span>
                    </div>
                    <div className="max-h-60 overflow-y-auto divide-y divide-gray-50">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-center text-xs text-gray-400">
                          No real-time alerts yet.
                        </div>
                      ) : (
                        notifications.map(n => (
                          <div key={n.id} className="p-3 hover:bg-amber-50/50 text-xs">
                            <p className="font-bold text-gray-900">{n.title}</p>
                            <p className="text-gray-600 text-[11px] mt-0.5">{n.message}</p>
                            <p className="text-[9px] text-gray-400 mt-1">{new Date(n.created_at).toLocaleTimeString()}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={fetchAllAdminData}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#AA7C11] text-[#2C1810] transition flex items-center space-x-1"
              >
                <span>🔄</span>
                <span>Refresh Live</span>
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

      {/* Admin Navigation Tabs */}
      <div className="bg-white border-b border-[#E8DFD8] sticky top-0 z-30 shadow-xs overflow-x-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-2 py-2">
          {[
            { id: 'complaints', label: 'Complaint Command', icon: '🛠️', count: complaints.filter(c => c.status !== 'Closed').length },
            { id: 'analytics', label: 'Operational Charts', icon: '📈' },
            { id: 'staff', label: 'Staff Management', icon: '👨‍🔧', count: staff.length },
            { id: 'requests', label: 'Resident Access Requests', icon: '🔐', count: residentRequests.length },
            { id: 'residents', label: 'Resident Directory', icon: '👥', count: residents.length },
            { id: 'notices', label: 'Notice Publisher', icon: '📢' },
            { id: 'finances', label: 'Maintenance & Ledger', icon: '💳' }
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

      {/* Main Admin Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        
        {/* Live Admin Top Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
          <div className="p-3.5 rounded-2xl bg-white border border-[#E8DFD8] shadow-xs">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Residents</p>
            <p className="text-xl font-black text-[#2C1810] mt-0.5">{residents.length}</p>
            <p className="text-[10px] text-gray-500">120 flats</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-[#E8DFD8] shadow-xs">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Total Tickets</p>
            <p className="text-xl font-black text-[#D4AF37] mt-0.5">{stats?.total_complaints || 0}</p>
            <p className="text-[10px] text-gray-500">Recorded</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-amber-300 shadow-xs">
            <p className="text-[10px] font-bold text-amber-700 uppercase">New Today</p>
            <p className="text-xl font-black text-amber-600 mt-0.5">{stats?.new_today || 0}</p>
            <p className="text-[10px] text-amber-600 font-semibold">Triage needed</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-amber-300 shadow-xs">
            <p className="text-[10px] font-bold text-amber-700 uppercase">Pending</p>
            <p className="text-xl font-black text-amber-600 mt-0.5">{stats?.pending_complaints || 0}</p>
            <p className="text-[10px] text-gray-500">Unassigned</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-blue-300 shadow-xs">
            <p className="text-[10px] font-bold text-blue-700 uppercase">In Progress</p>
            <p className="text-xl font-black text-blue-600 mt-0.5">{stats?.in_progress_complaints || 0}</p>
            <p className="text-[10px] text-gray-500">On-ground</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-emerald-300 shadow-xs">
            <p className="text-[10px] font-bold text-emerald-700 uppercase">Resolved</p>
            <p className="text-xl font-black text-emerald-600 mt-0.5">{stats?.resolved_complaints || 0}</p>
            <p className="text-[10px] text-emerald-600 font-bold">{stats?.resolution_rate_percent ?? 0}% rate</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-rose-300 shadow-xs">
            <p className="text-[10px] font-bold text-rose-700 uppercase">Overdue</p>
            <p className="text-xl font-black text-rose-600 mt-0.5">{stats?.overdue_complaints || 0}</p>
            <p className="text-[10px] text-rose-600 font-semibold">Past SLA</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-[#D4AF37]/40 shadow-xs">
            <p className="text-[10px] font-bold text-[#8C6D58] uppercase">Collections</p>
            <p className="text-lg font-black text-[#2C1810] mt-0.5">₹{(stats?.financials?.total_collected || 0).toLocaleString()}</p>
            <p className="text-[10px] text-[#D4AF37] font-bold">{stats?.financials?.collection_rate || 0}% rate</p>
          </div>
        </div>

        {/* ================= 1. COMPLAINT COMMAND TAB ================= */}
        {activeTab === 'complaints' && (
          <div className="space-y-6">
            
            {/* Filter Bar */}
            <div className="p-5 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <h3 className="font-black text-base text-[#2C1810]">
                  Centralized Complaint Triage &amp; Staff Assignment Table
                </h3>
                <span className="text-xs text-gray-500">
                  Showing <strong>{filteredComplaints.length}</strong> of {complaints.length} tickets
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  placeholder="🔍 Search Ticket ID, Flat, Name..."
                  value={searchId}
                  onChange={(e) => setSearchId(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none focus:ring-1 focus:ring-[#D4AF37]"
                />

                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                >
                  <option value="">All 7 Categories</option>
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>

                <select
                  value={blockFilter}
                  onChange={(e) => setBlockFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                >
                  <option value="">All Blocks</option>
                  <option value="Block A">Block A</option>
                  <option value="Block B">Block B</option>
                  <option value="Block C">Block C</option>
                  <option value="Block D">Block D</option>
                </select>

                <select
                  value={prioFilter}
                  onChange={(e) => setPrioFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                >
                  <option value="">All Priorities</option>
                  <option value="Emergency">🚨 Emergency</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                >
                  <option value="">All Statuses</option>
                  {statusPipeline.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
            </div>

            {/* Complaints Master Table */}
            <div className="rounded-3xl bg-white border border-[#E8DFD8] overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF2EC] text-[#2C1810] font-bold uppercase tracking-wider text-[10px] border-b border-[#E8DFD8]">
                    <tr>
                      <th className="py-3.5 px-4">Ticket ID</th>
                      <th className="py-3.5 px-4">Resident / Flat</th>
                      <th className="py-3.5 px-4">Category &amp; Title</th>
                      <th className="py-3.5 px-4">Priority</th>
                      <th className="py-3.5 px-4">Assigned Staff</th>
                      <th className="py-3.5 px-4">Current Status</th>
                      <th className="py-3.5 px-4">Date Logged</th>
                      <th className="py-3.5 px-4 text-right">Triage Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredComplaints.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-12 px-4 text-center text-gray-400">
                          <div className="flex flex-col items-center justify-center space-y-2">
                            <span className="text-3xl">✅</span>
                            <p className="text-sm font-semibold text-gray-600">
                              {complaints.length === 0 ? 'No complaints logged yet.' : 'No complaints match the current filters.'}
                            </p>
                            <p className="text-xs text-gray-400">
                              {complaints.length === 0
                                ? 'New complaints submitted by approved residents will appear here in real time.'
                                : 'Try clearing or adjusting your search filters.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredComplaints.map(c => (
                        <tr key={c.id} className="hover:bg-amber-50/40 transition">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#D4AF37]">
                            {c.ticket_id}
                            {c.is_confidential === 1 && (
                              <span className="block text-[9px] text-purple-700 font-bold uppercase">🔒 Confidential</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-gray-900">{c.resident_name}</p>
                            <p className="text-[10px] text-gray-500 font-semibold">{[c.block, c.flat_number].filter(Boolean).join(' • ') || 'Unit'}</p>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <p className="text-[10px] text-gray-400 font-bold uppercase">{c.category}</p>
                            <p className="font-bold text-gray-800 truncate" title={c.title}>{c.title}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              c.priority === 'Emergency' ? 'bg-red-100 text-red-800 animate-pulse' :
                              c.priority === 'High' ? 'bg-amber-100 text-amber-800' :
                              c.priority === 'Medium' ? 'bg-blue-100 text-blue-800' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {c.priority}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {c.assigned_staff_name ? (
                              <div>
                                <p className="font-bold text-gray-800">👨‍🔧 {c.assigned_staff_name}</p>
                                <p className="text-[10px] text-gray-400">On duty</p>
                              </div>
                            ) : (
                              <span className="text-[11px] font-semibold text-amber-600 italic">⚠️ Unassigned</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                              c.status === 'Resolved' || c.status === 'Closed' ? 'bg-emerald-100 text-emerald-800' :
                              c.status === 'In Progress' ? 'bg-blue-100 text-blue-800' :
                              c.status === 'Assigned' ? 'bg-indigo-100 text-indigo-800' :
                              'bg-amber-100 text-amber-800'
                            }`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-gray-500 text-[11px]">
                            {new Date(c.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => openActionModal(c)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#2C1810] text-[#D4AF37] hover:bg-black transition shadow-xs"
                            >
                              Manage / Assign →
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ================= 2. ANALYTICS & CHARTS TAB ================= */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <h3 className="font-black text-xl text-[#2C1810]">
              Operational Intelligence &amp; Performance Breakdown
            </h3>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              
              {/* Complaints by Category Chart Representation */}
              <div className="p-6 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm space-y-4">
                <h4 className="font-extrabold text-sm text-[#2C1810] uppercase tracking-wider">
                  Complaints Distributed by 7 Categories
                </h4>
                <div className="space-y-3 pt-2">
                  {(stats?.categories || []).map((cat, i) => {
                    const total = stats?.total_complaints || 1;
                    const pct = Math.round((cat.count / total) * 100);
                    return (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold text-gray-700">
                          <span>{cat.category}</span>
                          <span className="text-[#D4AF37]">{cat.count} tickets ({pct}%)</span>
                        </div>
                        <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#D4AF37] to-[#8C6D58]"
                            style={{ width: cat.count > 0 ? `${Math.max(pct, 5)}%` : '0%' }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Resolution Performance & Status distribution */}
              <div className="p-6 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm space-y-4">
                <h4 className="font-extrabold text-sm text-[#2C1810] uppercase tracking-wider">
                  Status Pipeline Distribution
                </h4>
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                    <p className="text-2xl font-black text-amber-700">{stats?.pending_complaints || 0}</p>
                    <p className="text-xs font-bold text-amber-900 mt-1">Pending Acknowledgment</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200">
                    <p className="text-2xl font-black text-blue-700">{stats?.in_progress_complaints || 0}</p>
                    <p className="text-xs font-bold text-blue-900 mt-1">In Progress / Assigned</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <p className="text-2xl font-black text-emerald-700">{stats?.resolved_complaints || 0}</p>
                    <p className="text-xs font-bold text-emerald-900 mt-1">Resolved Successfully</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200">
                    <p className="text-2xl font-black text-purple-700">{stats?.avg_resolution_time_hours ?? 0}h</p>
                    <p className="text-xs font-bold text-purple-900 mt-1">Average Turnaround</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100">
                  <p className="text-xs text-gray-500 leading-relaxed">
                    Overall SLA Compliance rate stands at <strong>{stats?.resolution_rate_percent ?? 0}%</strong> across all 4 apartment blocks.
                  </p>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ================= 3. STAFF MANAGEMENT TAB ================= */}
        {activeTab === 'staff' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-black text-xl text-[#2C1810]">
                  Apartment Maintenance Staff &amp; Trade Specialists
                </h3>
                <p className="text-xs text-gray-500">Monitor active technician workload, shifts, and assignment readiness.</p>
              </div>
              <button
                onClick={() => setAddStaffOpen(true)}
                className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#D4AF37] text-[#2C1810] hover:bg-[#AA7C11] hover:text-white transition shadow-sm"
              >
                + Add Maintenance Staff
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {staff.map(s => (
                <div key={s.id} className="p-6 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#FAF2EC] text-[#8C6D58] border border-[#D4AF37]/30">
                        {s.trade}
                      </span>
                      <h4 className="font-extrabold text-base text-[#2C1810] mt-1.5">{s.name}</h4>
                      <p className="text-xs text-gray-500">📞 {s.phone}</p>
                    </div>

                    <button
                      onClick={() => handleToggleStaffStatus(s.id, s.status)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                        s.status === 'On Duty' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' :
                        'bg-gray-100 text-gray-600 border-gray-300'
                      }`}
                    >
                      {s.status} ⚡
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-gray-50 text-center text-xs">
                    <div>
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Active</p>
                      <p className="font-extrabold text-blue-600 text-sm">{s.active_tasks}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Done</p>
                      <p className="font-extrabold text-emerald-600 text-sm">{s.completed_tasks}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Rating</p>
                      <p className="font-extrabold text-amber-500 text-sm">★ {s.rating || 4.8}</p>
                    </div>
                  </div>

                  <p className="text-[11px] text-gray-500">
                    ⏰ Shift: <strong>{s.shift}</strong>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= 4A. RESIDENT ACCESS REQUESTS TAB ================= */}
        {activeTab === 'requests' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="font-black text-xl text-[#2C1810]">
                  Resident Access Requests
                </h3>
                <p className="text-xs text-gray-500">
                  Approve or reject new residents requesting portal access. Approved residents can create their own password and sign in.
                </p>
              </div>
              <button
                onClick={fetchAllAdminData}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#FAF2EC] text-[#2C1810] border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-white transition"
              >
                🔄 Refresh Requests
              </button>
            </div>

            {residentRequests.length === 0 ? (
              <div className="p-12 rounded-3xl bg-white border border-[#E8DFD8] text-center space-y-3 shadow-sm">
                <span className="text-4xl">✅</span>
                <h4 className="font-bold text-base text-gray-700">No pending access requests</h4>
                <p className="text-xs text-gray-500">
                  When a new resident requests access, their submission will appear here for approval.
                </p>
              </div>
            ) : (
              <div className="rounded-3xl bg-white border border-[#E8DFD8] overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF2EC] text-[#2C1810] font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4">Resident Name</th>
                        <th className="py-3 px-4">House No</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Phone</th>
                        <th className="py-3 px-4">Signup Method</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {residentRequests.map(req => (
                        <tr key={req.id} className="hover:bg-gray-50">
                          <td className="py-3 px-4 font-bold text-gray-900">{req.name}</td>
                          <td className="py-3 px-4 font-bold text-[#D4AF37]">{req.house_no || req.flat_number || 'Not provided'}</td>
                          <td className="py-3 px-4 text-gray-600">{req.email}</td>
                          <td className="py-3 px-4 text-gray-600">{req.phone || 'Not provided'}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${req.auth_provider === 'google' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}`}>
                              {req.auth_provider === 'google' ? 'Google' : 'Email'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right space-x-2">
                            <button
                              disabled={processingReqId === req.id}
                              onClick={() => handleApproveRequest(req.id)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
                            >
                              ✓ Approve
                            </button>
                            <button
                              disabled={processingReqId === req.id}
                              onClick={() => handleRejectRequest(req.id)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 disabled:opacity-50 transition cursor-pointer"
                            >
                              ✕ Reject
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= 4. RESIDENTS DIRECTORY TAB ================= */}
        {activeTab === 'residents' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-black text-xl text-[#2C1810]">
                  Apartment Residents &amp; Flat Directory
                </h3>
                <p className="text-xs text-gray-500">Manage 120 flats across Blocks A, B, C &amp; D, verify accounts, and view history.</p>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-[#E8DFD8] overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF2EC] text-[#2C1810] font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Resident Name</th>
                      <th className="py-3 px-4">Block &amp; Flat</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Phone</th>
                      <th className="py-3 px-4">Verified</th>
                      <th className="py-3 px-4">Account Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {residents.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-12 px-4 text-center text-gray-400">
                          <div className="flex flex-col items-center justify-center space-y-2">
                            <span className="text-3xl">👥</span>
                            <p className="text-sm font-semibold text-gray-600">
                              No approved residents yet.
                            </p>
                            <p className="text-xs text-gray-400 max-w-md mx-auto">
                              New residents will appear here once they request access and you approve them.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      residents.map(r => (
                        <tr key={r.id} className="hover:bg-gray-50">
                          <td className="py-3 px-4 font-bold text-gray-900">{r.name}</td>
                          <td className="py-3 px-4 font-bold text-[#D4AF37]">{[r.block, r.house_no || r.flat_number].filter(Boolean).join(' • ') || '—'}</td>
                          <td className="py-3 px-4 text-gray-600">{r.email}</td>
                          <td className="py-3 px-4 text-gray-600">{r.phone}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Verified ✓
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.is_active ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'}`}>
                              {r.is_active ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right space-x-2">
                            <button
                              onClick={() => viewResidentHistory(r)}
                              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FAF2EC] text-[#2C1810] hover:bg-[#D4AF37] hover:text-white transition"
                            >
                              History
                            </button>
                            <button
                              onClick={() => handleToggleResident(r.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${r.is_active ? 'bg-red-50 text-red-700 hover:bg-red-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
                            >
                              {r.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= 5. NOTICE PUBLISHER TAB ================= */}
        {activeTab === 'notices' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-black text-xl text-[#2C1810]">
                  Society Broadcast Notices &amp; Announcements
                </h3>
                <p className="text-xs text-gray-500">Published notices trigger instant alerts to all connected resident devices.</p>
              </div>
              <button
                onClick={() => setCreateNoticeOpen(true)}
                className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#D4AF37] text-[#2C1810] hover:bg-[#AA7C11] hover:text-white transition shadow-sm"
              >
                📢 Broadcast New Notice
              </button>
            </div>

            {notices.length === 0 ? (
              <div className="p-12 rounded-3xl bg-white border border-[#E8DFD8] text-center space-y-3 shadow-sm">
                <span className="text-4xl">📢</span>
                <h4 className="font-bold text-base text-gray-700">No active announcements</h4>
                <p className="text-xs text-gray-500">Click "Broadcast New Notice" above to post the first society circular.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {notices.map(n => (
                  <div key={n.id} className="p-6 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm flex items-start justify-between">
                    <div className="space-y-2 max-w-3xl">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${
                          n.priority === 'Urgent / Emergency' ? 'bg-red-100 text-red-800' :
                          n.priority === 'Important' ? 'bg-amber-100 text-amber-800' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {n.priority}
                        </span>
                        <span className="text-xs font-bold text-[#8C6D58] bg-[#FAF2EC] px-2 py-0.5 rounded">
                          {n.category}
                        </span>
                        <span className="text-xs text-gray-400">
                          Target: {n.target_audience} • {new Date(n.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <h4 className="font-extrabold text-base text-[#2C1810]">{n.title}</h4>
                      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed whitespace-pre-line">{n.content}</p>
                    </div>

                    <button
                      onClick={() => handleDeleteNotice(n.id)}
                      className="p-2 text-red-500 hover:text-red-700 text-xs font-bold"
                      title="Delete Notice"
                    >
                      🗑️ Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= 6. MAINTENANCE & FINANCES TAB ================= */}
        {activeTab === 'finances' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="font-black text-xl text-[#2C1810]">
                  Maintenance Collection &amp; Expense Ledger
                </h3>
                <p className="text-xs text-gray-500">Financial accounting, batch monthly billing, and vendor payment records.</p>
              </div>

              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setAddExpenseOpen(true)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#FAF2EC] text-[#2C1810] border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-white transition"
                >
                  + Record Expense
                </button>
                <button
                  onClick={() => setBatchGenOpen(true)}
                  className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#D4AF37] text-[#2C1810] hover:bg-[#AA7C11] hover:text-white transition shadow-sm"
                >
                  ⚡ Generate Monthly Bills
                </button>
              </div>
            </div>

            {/* Financial Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="p-6 rounded-3xl bg-white border border-emerald-200 shadow-sm">
                <p className="text-xs font-bold text-emerald-800 uppercase">Total Maintenance Collected</p>
                <p className="text-3xl font-black text-emerald-600 mt-1">₹{(stats?.financials?.total_collected || 0).toLocaleString()}</p>
                <p className="text-xs text-gray-500 mt-1">From paid invoices</p>
              </div>
              <div className="p-6 rounded-3xl bg-white border border-amber-200 shadow-sm">
                <p className="text-xs font-bold text-amber-800 uppercase">Pending Outstanding Dues</p>
                <p className="text-3xl font-black text-amber-600 mt-1">₹{(stats?.financials?.total_pending || 0).toLocaleString()}</p>
                <p className="text-xs text-gray-500 mt-1">Awaiting resident payment</p>
              </div>
              <div className="p-6 rounded-3xl bg-white border border-purple-200 shadow-sm">
                <p className="text-xs font-bold text-purple-800 uppercase">Total Operational Expenses</p>
                <p className="text-3xl font-black text-purple-600 mt-1">₹{(stats?.financials?.total_expenses || 0).toLocaleString()}</p>
                <p className="text-xs text-gray-500 mt-1">Utilities, security, AMC</p>
              </div>
            </div>

            {/* Recent Expenses Ledger */}
            <div className="p-6 rounded-3xl bg-white border border-[#E8DFD8] shadow-sm space-y-4">
              <h4 className="font-extrabold text-base text-[#2C1810]">Recent Apartment Expenses</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF2EC] text-[#2C1810] font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">Title / Expense Item</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Vendor</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {expenses.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="py-8 px-3 text-center text-gray-400">
                          <div className="flex flex-col items-center justify-center space-y-1">
                            <span className="text-2xl">📊</span>
                            <p className="text-xs font-semibold text-gray-600">No operational expenses recorded yet</p>
                            <p className="text-[11px] text-gray-400">Click "+ Record Expense" to log society vendor payments.</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      expenses.map(e => (
                        <tr key={e.id} className="hover:bg-gray-50">
                          <td className="py-2.5 px-3 font-bold text-gray-900">{e.title}</td>
                          <td className="py-2.5 px-3 text-gray-600">{e.category}</td>
                          <td className="py-2.5 px-3 text-gray-500">{e.vendor}</td>
                          <td className="py-2.5 px-3 text-gray-400">{e.expense_date}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-right text-gray-900">₹{e.amount.toLocaleString()}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

      </div>

      {/* ================= ACTION / ASSIGN COMPLAINT MODAL ================= */}
      {actionModalOpen && actionTicket && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-[#E8DFD8] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            
            <div className="bg-[#1F100A] p-6 text-white flex justify-between items-start border-b border-[#D4AF37]/40">
              <div>
                <span className="font-mono text-xs font-bold text-[#D4AF37] tracking-widest uppercase">
                  {actionTicket.ticket_id}
                </span>
                <h3 className="text-lg font-black text-white mt-0.5">{actionTicket.title}</h3>
                <p className="text-xs text-[#EADBC8]">
                  Resident: {actionTicket.resident_name} ({actionTicket.block} {actionTicket.flat_number})
                </p>
              </div>
              <button
                onClick={() => setActionModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveComplaintAction} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              
              {/* Evidence View if available */}
              {actionTicket.photo_url && (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Uploaded Evidence:</p>
                  <div className="rounded-2xl overflow-hidden border max-h-48 bg-gray-50">
                    <img src={actionTicket.photo_url} alt="Proof" className="w-full h-auto object-contain" />
                  </div>
                </div>
              )}

              {/* Status & Staff Assignment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Update Ticket Status *
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#D4AF37]"
                  >
                    {statusPipeline.map(st => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Assign Maintenance Personnel
                  </label>
                  <select
                    value={assignedStaffId}
                    onChange={(e) => setAssignedStaffId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#D4AF37]"
                  >
                    <option value="">-- Select Staff Member --</option>
                    {staff.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.trade}) - {s.active_tasks} active tasks
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Target Completion Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Progress Note / Triage Comments
                </label>
                <textarea
                  rows={2}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="e.g. Technician dispatched with replacement valve seal. Expected resolution by 4 PM..."
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                ></textarea>
              </div>

              <div className="flex items-center space-x-2 text-xs text-gray-700">
                <input
                  type="checkbox"
                  id="internalCheck"
                  checked={isInternalNote}
                  onChange={(e) => setIsInternalNote(e.target.checked)}
                  className="rounded text-[#D4AF37]"
                />
                <label htmlFor="internalCheck" className="cursor-pointer">
                  Internal Management note only (hide from resident timeline)
                </label>
              </div>

              {/* History trail preview */}
              <div className="pt-2 border-t border-gray-100">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Timeline Logs:</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
                  {ticketTimeline.map(u => (
                    <div key={u.id} className="p-2 rounded-lg bg-gray-50 border border-gray-100">
                      <p className="font-bold text-gray-800">{u.updated_by_name} ({u.status_to})</p>
                      <p className="text-gray-600 text-[11px]">{u.note}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setActionModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-gray-100 text-gray-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-extrabold text-[#2C1810] bg-[#D4AF37] hover:bg-[#AA7C11] hover:text-white transition shadow-sm"
                >
                  Save Updates &amp; Broadcast Alert
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* ================= ADD STAFF MODAL ================= */}
      {addStaffOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#E8DFD8] p-6 space-y-4">
            <div className="text-center">
              <span className="text-3xl">👨‍🔧</span>
              <h3 className="font-black text-lg text-[#2C1810] mt-1">Add Maintenance Personnel</h3>
              <p className="text-xs text-gray-500">Register on-ground technician or facility staff member</p>
            </div>

            <form onSubmit={handleAddStaff} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Ramesh Chandra"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Specialized Trade *</label>
                <select
                  value={staffTrade}
                  onChange={(e) => setStaffTrade(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                >
                  <option value="Plumber">Plumber</option>
                  <option value="Electrician">Electrician</option>
                  <option value="Lift Maintenance Technician">Lift Maintenance Technician</option>
                  <option value="Housekeeping Staff">Housekeeping Staff</option>
                  <option value="Security Personnel">Security Personnel</option>
                  <option value="General Maintenance Staff">General Maintenance Staff</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Mobile Contact *</label>
                <input
                  type="tel"
                  required
                  value={staffPhone}
                  onChange={(e) => setStaffPhone(e.target.value)}
                  placeholder="+91 98450 00000"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Shift</label>
                <select
                  value={staffShift}
                  onChange={(e) => setStaffShift(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                >
                  <option value="Day (8 AM - 6 PM)">Day (8 AM - 6 PM)</option>
                  <option value="Morning (7 AM - 3 PM)">Morning (7 AM - 3 PM)</option>
                  <option value="Night (6 PM - 6 AM)">Night (6 PM - 6 AM)</option>
                  <option value="General (9 AM - 6 PM)">General (9 AM - 6 PM)</option>
                </select>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#AA7C11] text-white transition"
                >
                  Save Staff Profile
                </button>
                <button
                  type="button"
                  onClick={() => setAddStaffOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-gray-100 text-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= BROADCAST NOTICE MODAL ================= */}
      {createNoticeOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-[#E8DFD8] p-6 space-y-4">
            <div className="text-center">
              <span className="text-3xl">📢</span>
              <h3 className="font-black text-lg text-[#2C1810] mt-1">Broadcast Society Notice</h3>
              <p className="text-xs text-gray-500">Publish announcements to resident portals in real-time</p>
            </div>

            <form onSubmit={handlePublishNotice} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Notice Headline *</label>
                <input
                  type="text"
                  required
                  value={notTitle}
                  onChange={(e) => setNotTitle(e.target.value)}
                  placeholder="e.g. Water Supply Interruption on Tuesday"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Category</label>
                  <select
                    value={notCategory}
                    onChange={(e) => setNotCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                  >
                    <option value="Water Supply">Water Supply</option>
                    <option value="Electricity">Electricity</option>
                    <option value="Lift Maintenance">Lift Maintenance</option>
                    <option value="Society Meeting">Society Meeting</option>
                    <option value="Housekeeping">Housekeeping</option>
                    <option value="Emergency Alert">Emergency Alert</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Priority</label>
                  <select
                    value={notPriority}
                    onChange={(e) => setNotPriority(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                    <option value="Urgent / Emergency">🚨 Urgent / Emergency</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Notice Content *</label>
                <textarea
                  rows={4}
                  required
                  value={notContent}
                  onChange={(e) => setNotContent(e.target.value)}
                  placeholder="Detailed announcement details, timings, and resident instructions..."
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                ></textarea>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#AA7C11] text-white transition shadow-sm"
                >
                  Publish &amp; Broadcast Alert
                </button>
                <button
                  type="button"
                  onClick={() => setCreateNoticeOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-gray-100 text-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= RECORD EXPENSE MODAL ================= */}
      {addExpenseOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#E8DFD8] p-6 space-y-4">
            <div className="text-center">
              <span className="text-3xl">🧾</span>
              <h3 className="font-black text-lg text-[#2C1810] mt-1">Record Apartment Expense</h3>
              <p className="text-xs text-gray-500">Log vendor bills, utility payments, and repairs</p>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Expense Title *</label>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="e.g. BESCOM Common Electricity Bill"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Category</label>
                  <select
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white focus:outline-none"
                  >
                    <option value="Security Agency">Security Agency</option>
                    <option value="BESCOM Common Power">BESCOM Power</option>
                    <option value="BWSSB Water & Tanker">BWSSB &amp; Tanker</option>
                    <option value="Lift AMC">Lift AMC</option>
                    <option value="Housekeeping & Pest Control">Housekeeping</option>
                    <option value="DG Diesel">DG Diesel</option>
                    <option value="General Repairs">General Repairs</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="e.g. 45000"
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Vendor / Payee *</label>
                <input
                  type="text"
                  required
                  value={expVendor}
                  onChange={(e) => setExpVendor(e.target.value)}
                  placeholder="e.g. Bangalore Electricity Supply Co"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                />
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#AA7C11] text-white transition shadow-sm"
                >
                  Save to Ledger
                </button>
                <button
                  type="button"
                  onClick={() => setAddExpenseOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-gray-100 text-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= BATCH INVOICE GENERATOR MODAL ================= */}
      {batchGenOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border border-[#E8DFD8] p-6 space-y-4">
            <div className="text-center">
              <span className="text-3xl">⚡</span>
              <h3 className="font-black text-lg text-[#2C1810] mt-1">Generate Monthly Maintenance Invoices</h3>
              <p className="text-xs text-gray-500">Auto-create invoices for all registered apartment flats</p>
            </div>

            <form onSubmit={handleBatchGenerate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Billing Month</label>
                <input
                  type="text"
                  required
                  value={genMonth}
                  onChange={(e) => setGenMonth(e.target.value)}
                  placeholder="e.g. December 2026"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Amount per Flat (₹)</label>
                <input
                  type="number"
                  required
                  value={genAmount}
                  onChange={(e) => setGenAmount(e.target.value)}
                  placeholder="3500"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none"
                />
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#AA7C11] text-white transition shadow-sm"
                >
                  Generate All Invoices
                </button>
                <button
                  type="button"
                  onClick={() => setBatchGenOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-gray-100 text-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= RESIDENT HISTORY MODAL ================= */}
      {residentHistoryModal && selectedRes && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-[#E8DFD8] p-6 space-y-4">
            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
              <div>
                <h3 className="font-black text-lg text-[#2C1810]">{selectedRes.name}</h3>
                <p className="text-xs text-gray-500">{selectedRes.block} • Flat {selectedRes.flat_number} • {selectedRes.phone}</p>
              </div>
              <button
                onClick={() => setResidentHistoryModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 max-h-[65vh] overflow-y-auto">
              <div>
                <h4 className="font-extrabold text-xs text-[#2C1810] uppercase tracking-wider mb-2">Complaint History ({resComplaints.length})</h4>
                <div className="space-y-2">
                  {resComplaints.map(c => (
                    <div key={c.id} className="p-3 rounded-xl bg-gray-50 border text-xs flex justify-between items-center">
                      <div>
                        <span className="font-mono font-bold text-[#D4AF37]">{c.ticket_id}</span>
                        <p className="font-bold text-gray-800">{c.title}</p>
                        <p className="text-[10px] text-gray-400">{new Date(c.created_at).toLocaleDateString()}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">{c.status}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="font-extrabold text-xs text-[#2C1810] uppercase tracking-wider mb-2">Maintenance Invoices ({resInvoices.length})</h4>
                <div className="space-y-2">
                  {resInvoices.map(inv => (
                    <div key={inv.id} className="p-3 rounded-xl bg-gray-50 border text-xs flex justify-between items-center">
                      <div>
                        <span className="font-mono text-gray-500">{inv.invoice_number}</span>
                        <p className="font-bold text-gray-800">{inv.month} - ₹{inv.amount}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                        {inv.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};


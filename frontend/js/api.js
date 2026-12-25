// Shivaganga Silverline - API Client & Real-time Event Service

const API = {
  token: localStorage.getItem('ssl_token') || null,
  user: JSON.parse(localStorage.getItem('ssl_user') || 'null'),
  listeners: [],
  eventSource: null,

  setAuth(token, user) {
    this.token = token;
    this.user = user;
    if (token) {
      localStorage.setItem('ssl_token', token);
      localStorage.setItem('ssl_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('ssl_token');
      localStorage.removeItem('ssl_user');
    }
  },

  getBaseUrl() {
    const raw = (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL) || '';
    return String(raw).replace(/\/+$/, '');
  },

  async request(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${this.getBaseUrl()}${endpoint}`;
    const headers = options.headers || {};

    if (this.token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    try {
      const response = await fetch(url, { ...options, headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
      }
      return data;
    } catch (err) {
      console.error(`API Error on ${endpoint}:`, err);
      throw err;
    }
  },

  // Auth
  auth: {
    async config() {
      return API.request('/api/auth/config');
    },
    async managerLogin(email, password) {
      const res = await API.request('/api/auth/manager/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      if (res.token) API.setAuth(res.token, res.user);
      return res;
    },
    async residentLogin(email, password) {
      const res = await API.request('/api/auth/resident/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      if (res.token) API.setAuth(res.token, res.user);
      return res;
    },
    async requestAccess(userData) {
      return API.request('/api/auth/resident/request-access', {
        method: 'POST',
        body: JSON.stringify(userData)
      });
    },
    async googleSignup(credential, extra = {}) {
      return API.request('/api/auth/resident/google-signup', {
        method: 'POST',
        body: JSON.stringify({ id_token: credential, ...extra })
      });
    },
    async setResidentPassword(email, password) {
      const res = await API.request('/api/auth/resident/set-password', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      if (res.token) API.setAuth(res.token, res.user);
      return res;
    },
    async getResidentRequests() {
      return API.request('/api/auth/manager/resident-requests');
    },
    async approveResidentRequest(residentId) {
      return API.request(`/api/auth/manager/resident-requests/${residentId}/approve`, {
        method: 'POST'
      });
    },
    async rejectResidentRequest(residentId) {
      return API.request(`/api/auth/manager/resident-requests/${residentId}/reject`, {
        method: 'POST'
      });
    },
    async getMe() {
      return API.request('/api/auth/me');
    },
    logout() {
      API.setAuth(null, null);
    }
  },

  // Complaints
  complaints: {
    async list(filters = {}) {
      const params = new URLSearchParams(filters);
      return API.request(`/api/complaints?${params.toString()}`);
    },
    async get(id) {
      return API.request(`/api/complaints/${id}`);
    },
    async create(complaintData) {
      return API.request('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(complaintData)
      });
    },
    async updateStatus(id, updateData) {
      return API.request(`/api/complaints/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(updateData)
      });
    },
    async assignStaff(id, staffId, expectedDate = null) {
      return API.request(`/api/complaints/${id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ staff_id: staffId, expected_resolution: expectedDate })
      });
    },
    async submitFeedback(id, feedbackData) {
      return API.request(`/api/complaints/${id}/feedback`, {
        method: 'POST',
        body: JSON.stringify(feedbackData)
      });
    }
  },

  // Live Stats
  stats: {
    async get() {
      return API.request('/api/stats');
    }
  },

  // Notices
  notices: {
    async list() {
      return API.request('/api/notices');
    },
    async create(noticeData) {
      return API.request('/api/notices', {
        method: 'POST',
        body: JSON.stringify(noticeData)
      });
    },
    async delete(id) {
      return API.request(`/api/notices/${id}`, {
        method: 'DELETE'
      });
    }
  },

  // Maintenance & Expenses
  maintenance: {
    async getInvoices(filters = {}) {
      const params = new URLSearchParams(filters);
      return API.request(`/api/maintenance/invoices?${params.toString()}`);
    },
    async payInvoice(invoiceId, paymentMethod = 'UPI') {
      return API.request('/api/maintenance/pay', {
        method: 'POST',
        body: JSON.stringify({ invoice_id: invoiceId, payment_method: paymentMethod })
      });
    },
    async generateInvoices(data) {
      return API.request('/api/maintenance/generate', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    async getExpenses() {
      return API.request('/api/maintenance/expenses');
    },
    async addExpense(expenseData) {
      return API.request('/api/maintenance/expenses', {
        method: 'POST',
        body: JSON.stringify(expenseData)
      });
    }
  },

  // Staff
  staff: {
    async list() {
      return API.request('/api/staff');
    },
    async add(staffData) {
      return API.request('/api/staff', {
        method: 'POST',
        body: JSON.stringify(staffData)
      });
    },
    async update(id, data) {
      return API.request(`/api/staff/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data)
      });
    }
  },

  // Residents
  residents: {
    async list(filters = {}) {
      const params = new URLSearchParams(filters);
      return API.request(`/api/residents?${params.toString()}`);
    },
    async toggleActive(id) {
      return API.request(`/api/residents/${id}/toggle-active`, {
        method: 'PATCH'
      });
    },
    async getHistory(id) {
      return API.request(`/api/residents/${id}/history`);
    }
  },

  // Visitors
  visitors: {
    async list() {
      return API.request('/api/visitors');
    },
    async createPass(passData) {
      return API.request('/api/visitors/pass', {
        method: 'POST',
        body: JSON.stringify(passData)
      });
    },
    async markExit(id) {
      return API.request(`/api/visitors/${id}/exit`, {
        method: 'PATCH'
      });
    }
  },

  // Facilities
  facilities: {
    async list() {
      return API.request('/api/facilities');
    },
    async book(bookingData) {
      return API.request('/api/facilities/book', {
        method: 'POST',
        body: JSON.stringify(bookingData)
      });
    }
  },

  // Upload
  upload: {
    async file(fileObj) {
      const formData = new FormData();
      formData.append('file', fileObj);
      return API.request('/api/upload', {
        method: 'POST',
        body: formData
      });
    }
  },

  // Audit Logs & Notifications
  audit: {
    async list() {
      return API.request('/api/audit-logs');
    }
  },
  notifications: {
    async list() {
      return API.request('/api/notifications');
    },
    async markRead(id) {
      return API.request(`/api/notifications/${id}/read`, {
        method: 'PATCH'
      });
    }
  },

  // Real-time EventSource (SSE)
  initRealtimeEvents() {
    if (this.eventSource) return;
    try {
      this.eventSource = new EventSource(`${this.getBaseUrl()}/api/events`);
      this.eventSource.onopen = () => {
        console.log('[SSE] Live stream connected to Shivaganga Silverline Hub');
      };
      this.eventSource.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          this.notifyListeners(data);
        } catch (err) {}
      };
      this.eventSource.onerror = () => {
        // EventSource automatically reconnects on error
      };
    } catch (err) {
      console.warn('[SSE] EventSource init error:', err);
    }
  },

  subscribe(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  },

  notifyListeners(data) {
    this.listeners.forEach(cb => {
      try {
        cb(data);
      } catch (err) {
        console.error('Error in listener:', err);
      }
    });
  }
};

// Initialize EventSource on load
API.initRealtimeEvents();

window.API = API;

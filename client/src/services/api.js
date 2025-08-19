import axios from 'axios';

// Create axios instance with default config
const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  async (error) => {
    const originalRequest = error.config;

    // Handle 401 errors (unauthorized)
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Try to refresh the token
        const refreshResponse = await api.post('/auth/refresh');
        if (refreshResponse.success) {
          localStorage.setItem('token', refreshResponse.token);
          originalRequest.headers.Authorization = `Bearer ${refreshResponse.token}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, redirect to login
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

// Auth API endpoints
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  logout: () => api.post('/auth/logout'),
  verifyToken: () => api.get('/auth/verify'),
  refreshToken: () => api.post('/auth/refresh'),
};

// User API endpoints
export const userAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
  changePassword: (data) => api.put('/users/password', data),
  getPreferences: () => api.get('/users/preferences'),
  updatePreferences: (data) => api.put('/users/preferences', data),
  getAnalytics: () => api.get('/users/analytics'),
  getSubscription: () => api.get('/users/subscription'),
  updateSubscription: (data) => api.put('/users/subscription', data),
  deleteAccount: () => api.delete('/users/account'),
  getDashboard: () => api.get('/users/dashboard'),
};

// Content API endpoints
export const contentAPI = {
  getAll: (params) => api.get('/content', { params }),
  getById: (id) => api.get(`/content/${id}`),
  create: (data) => api.post('/content', data),
  update: (id, data) => api.put(`/content/${id}`, data),
  delete: (id) => api.delete(`/content/${id}`),
  publish: (id) => api.post(`/content/${id}/publish`),
  schedule: (id, data) => api.post(`/content/${id}/schedule`, data),
  generateAI: (data) => api.post('/content/generate', data),
  getAnalytics: (id) => api.get(`/content/${id}/analytics`),
};

// LinkedIn API endpoints
export const linkedinAPI = {
  getAuthURL: () => api.get('/linkedin/auth'),
  getProfile: () => api.get('/linkedin/profile'),
  updateProfile: () => api.put('/linkedin/profile'),
  disconnect: () => api.delete('/linkedin/disconnect'),
  testConnection: () => api.get('/linkedin/test-connection'),
  getInsights: (industry) => api.get(`/linkedin/insights/${industry}`),
  analyzeCompetitors: (competitors) => api.post('/linkedin/competitors/analyze', { competitors }),
};

// Analytics API endpoints
export const analyticsAPI = {
  getOverview: (timeRange) => api.get('/analytics/overview', { params: { timeRange } }),
  getContentAnalytics: (contentId) => api.get(`/analytics/content/${contentId}`),
  getAudienceInsights: () => api.get('/analytics/audience'),
  getCompetitorAnalysis: () => api.get('/analytics/competitors'),
  exportData: (params) => api.get('/analytics/export', { params }),
};

// Scheduler API endpoints
export const schedulerAPI = {
  getScheduled: (params) => api.get('/scheduler/scheduled', { params }),
  getCalendar: (params) => api.get('/scheduler/calendar', { params }),
  scheduleContent: (contentId, data) => api.post(`/scheduler/${contentId}/schedule`, data),
  updateSchedule: (contentId, data) => api.put(`/scheduler/${contentId}/schedule`, data),
  cancelSchedule: (contentId) => api.delete(`/scheduler/${contentId}/schedule`),
  getUpcoming: () => api.get('/scheduler/upcoming'),
  getOptimalTimes: () => api.get('/scheduler/optimal-times'),
  bulkSchedule: (data) => api.post('/scheduler/bulk-schedule', data),
};

// File upload helper
export const uploadFile = async (file, onProgress) => {
  const formData = new FormData();
  formData.append('file', file);

  return api.post('/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress) {
        const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(progress);
      }
    },
  });
};

// Error handling helper
export const handleAPIError = (error) => {
  if (error.response) {
    // Server responded with error status
    return {
      message: error.response.data.message || 'An error occurred',
      status: error.response.status,
      data: error.response.data,
    };
  } else if (error.request) {
    // Request was made but no response received
    return {
      message: 'Network error. Please check your connection.',
      status: 0,
    };
  } else {
    // Something else happened
    return {
      message: error.message || 'An unexpected error occurred',
      status: -1,
    };
  }
};

export default api;

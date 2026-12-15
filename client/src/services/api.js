/**
 * API Client for Nudge Frontend
 * Axios instance with cookie credentials, error handling, and auth/reminder endpoints.
 */

import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor
api.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const message = error.response.data?.message || error.message;
      const apiError = new Error(message);
      apiError.status = error.response.status;
      apiError.data = error.response.data;
      return Promise.reject(apiError);
    } else if (error.request) {
      return Promise.reject(
        new Error('Network error - please check your connection')
      );
    } else {
      return Promise.reject(new Error(error.message));
    }
  }
);

/**
 * Authentication API endpoints
 */
export const authApi = {
  register: async (data) => {
    const response = await api.post('/auth/register', data);
    return response.data.data?.user || response.data.data;
  },

  login: async (data) => {
    const response = await api.post('/auth/login', data);
    return response.data.data?.user || response.data.data;
  },

  me: async () => {
    const response = await api.get('/auth/me');
    return response.data.data?.user || response.data.data;
  },

  logout: async () => {
    await api.post('/auth/logout');
  }
};

/**
 * Reminder API endpoints
 */
export const remindersApi = {
  list: async (params = {}) => {
    const response = await api.get('/reminders', { params });
    return response.data.data || response.data;
  },

  get: async (id) => {
    const response = await api.get(`/reminders/${id}`);
    return response.data.data || response.data;
  },

  create: async (data) => {
    const response = await api.post('/reminders', data);
    return response.data.data || response.data;
  },

  update: async (id, data) => {
    const response = await api.patch(`/reminders/${id}`, data);
    return response.data.data || response.data;
  },

  delete: async (id) => {
    await api.delete(`/reminders/${id}`);
  },

  complete: async (id) => {
    const response = await api.patch(`/reminders/${id}/complete`);
    return response.data.data || response.data;
  },

  stats: async () => {
    const response = await api.get('/reminders/stats');
    return response.data.data || response.data;
  }
};

/**
 * Feasibility API endpoints
 */
export const feasibilityApi = {
  evaluate: async (dailyCapacityMinutes = 240) => {
    const response = await api.get('/feasibility', {
      params: { dailyCapacityMinutes }
    });
    return response.data.data || response.data;
  }
};

/**
 * Notification API endpoints
 */
export const notificationsApi = {
  list: async (params = {}) => {
    const response = await api.get('/notifications', { params });
    return response.data.data || response.data;
  }
};

/**
 * Health check
 */
export const healthApi = {
  check: async () => {
    const response = await api.get('/health');
    return response.data;
  }
};

// Attach to axios instance for backward compatibility
api.auth = authApi;
api.reminders = remindersApi;
api.notifications = notificationsApi;
api.feasibility = feasibilityApi;
api.health = healthApi;

const apiClient = {
  auth: authApi,
  reminders: remindersApi,
  notifications: notificationsApi,
  feasibility: feasibilityApi,
  health: healthApi
};

export default apiClient;

/**
 * API Client for Nudge Frontend
 * Handles reminders, recommendations, workload feasibility,
 * notifications and health checks.
 */

import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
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
      const message =
        error.response.data?.message || error.message;

      const apiError = new Error(message);
      apiError.status = error.response.status;
      apiError.data = error.response.data;

      return Promise.reject(apiError);
    }

    if (error.request) {
      return Promise.reject(
        new Error('Network error - please check your connection')
      );
    }

    return Promise.reject(new Error(error.message));
  }
);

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

  /**
   * Get server-ranked reminder recommendations.
   */
  recommendations: async (dailyCapacityMinutes = 240) => {
    const response = await api.get('/reminders/recommendations', {
      params: { dailyCapacityMinutes }
    });

    return response.data.data || response.data;
  },

  /**
   * Get workload feasibility analysis.
   */
  feasibility: async (dailyCapacityMinutes = 240) => {
    const response = await api.get('/reminders/feasibility', {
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
api.reminders = remindersApi;
api.notifications = notificationsApi;
api.health = healthApi;

// Combined API client
const apiClient = {
  reminders: remindersApi,
  notifications: notificationsApi,
  health: healthApi
};

export default apiClient;

/**
 * WorkIN - ApiClient
 * Wrapper HTTP reutilizavel sobre fetch() para integracao com o back-end Node.js/Express + Firebase/Firestore.
 * Envia Authorization: Bearer <token>, trata respostas de erro ({ erro }) e limpa sessao em HTTP 401.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  const TOKEN_KEY = 'workin_auth_token';

  class ApiClient {
    constructor(baseUrl = global.WorkIN.CONFIG?.API_BASE_URL || 'http://localhost:3000/api') {
      this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    }

    getToken() {
      try {
        return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
      } catch (e) {
        return '';
      }
    }

    setToken(token, remember = true) {
      try {
        sessionStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(TOKEN_KEY);
        if (!token) return;
        if (remember) localStorage.setItem(TOKEN_KEY, token);
        else sessionStorage.setItem(TOKEN_KEY, token);
      } catch (e) {}
    }

    clearSession() {
      try {
        sessionStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem('workin_session_user');
        localStorage.removeItem('workin_session_user');
      } catch (e) {}
    }

    async request(endpoint, options = {}) {
      const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
      const headers = {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      };

      const token = this.getToken();
      if (token && !headers.Authorization) {
        headers.Authorization = `Bearer ${token}`;
      }

      let response;
      try {
        response = await fetch(`${this.baseUrl}${path}`, {
          ...options,
          headers,
          body: options.body !== undefined && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
        });
      } catch (networkErr) {
        throw new Error('Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.');
      }

      let data = null;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        try {
          data = await response.json();
        } catch (e) {
          data = null;
        }
      }

      if (response.status === 401) {
        this.clearSession();
        global.dispatchEvent(new CustomEvent('workin:unauthorized'));
        throw new Error(data?.erro || data?.message || 'Sua sessão expirou. Entre novamente.');
      }

      if (!response.ok) {
        throw new Error(data?.erro || data?.message || `Erro na comunicação com a API (HTTP ${response.status}).`);
      }

      return data;
    }

    get(endpoint, params = null) {
      let url = endpoint;
      if (params && typeof params === 'object') {
        const qs = new URLSearchParams();
        Object.entries(params).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
        });
        const str = qs.toString();
        if (str) url += (url.includes('?') ? '&' : '?') + str;
      }
      return this.request(url, { method: 'GET' });
    }

    post(endpoint, body) {
      return this.request(endpoint, { method: 'POST', body });
    }

    put(endpoint, body) {
      return this.request(endpoint, { method: 'PUT', body });
    }

    patch(endpoint, body) {
      return this.request(endpoint, { method: 'PATCH', body });
    }

    delete(endpoint) {
      return this.request(endpoint, { method: 'DELETE' });
    }
  }

  global.WorkIN.ApiClient = ApiClient;
  global.WorkIN.apiClient = new ApiClient();
})(window);

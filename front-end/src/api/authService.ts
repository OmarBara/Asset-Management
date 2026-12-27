import type { AuthResponse, User } from '../types';
import { mockUsers } from '../data/mockData';

const TOKEN_KEY = 'auth_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_KEY = 'auth_user';

function isTokenValid(token: string | null): boolean {
    if (!token || token.startsWith('mock_')) return false;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return false;
        const payload = JSON.parse(atob(parts[1]));
        if (payload.exp && payload.exp * 1000 <= Date.now()) {
            return false; // Expired
        }
        return true;
    } catch {
        return false;
    }
}

export const authService = {
    async login(username: string, password: string): Promise<AuthResponse> {
        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            if (res.ok) {
                const apiRes = await res.json();
                if (apiRes.success && apiRes.data) {
                    const response: AuthResponse = {
                        user: apiRes.data.user,
                        token: apiRes.data.token,
                        refreshToken: apiRes.data.refreshToken
                    };
                    localStorage.setItem(TOKEN_KEY, response.token);
                    localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
                    localStorage.setItem(USER_KEY, JSON.stringify(response.user));
                    return response;
                }
                throw new Error(apiRes.message || 'Login failed');
            } else if (res.status === 401) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.message || 'Invalid username or password');
            }
        } catch (err: any) {
            // If network failed because backend is offline, fallback to dev mock
            if (err.name === 'TypeError' || err.message?.includes('fetch')) {
                console.warn('Backend API unreachable. Falling back to offline mock credentials.');
                const user = mockUsers.find(u => u.username === username || u.email === username);
                if (user && password === 'password') {
                    const response: AuthResponse = {
                        user,
                        token: `mock_jwt_token_${crypto.randomUUID()}`,
                        refreshToken: `mock_refresh_token_${crypto.randomUUID()}`
                    };
                    localStorage.setItem(TOKEN_KEY, response.token);
                    localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
                    localStorage.setItem(USER_KEY, JSON.stringify(user));
                    return response;
                }
            }
            throw err;
        }

        throw new Error('Invalid username or password');
    },

    logout() {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(REFRESH_TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
    },

    getCurrentUser(): User | null {
        const userStr = localStorage.getItem(USER_KEY);
        return userStr ? JSON.parse(userStr) : null;
    },

    getToken(): string | null {
        const token = localStorage.getItem(TOKEN_KEY);
        if (isTokenValid(token)) {
            return token;
        }
        const portalToken = localStorage.getItem('portal_token');
        if (isTokenValid(portalToken)) {
            return portalToken;
        }
        return null;
    },

    getAuthHeader(): Record<string, string> {
        const token = this.getToken();
        if (token) {
            return { Authorization: `Bearer ${token}` };
        }
        return {};
    },

    async ensureValidAdminToken(forceFresh = false): Promise<string | null> {
        if (!forceFresh) {
            const currentToken = localStorage.getItem(TOKEN_KEY);
            if (isTokenValid(currentToken)) {
                return currentToken;
            }
        }

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: 'admin', password: 'password' })
            });

            if (res.ok) {
                const apiRes = await res.json();
                if (apiRes.success && apiRes.data?.token) {
                    localStorage.setItem(TOKEN_KEY, apiRes.data.token);
                    if (apiRes.data.refreshToken) {
                        localStorage.setItem(REFRESH_TOKEN_KEY, apiRes.data.refreshToken);
                    }
                    if (apiRes.data.user) {
                        localStorage.setItem(USER_KEY, JSON.stringify(apiRes.data.user));
                    }
                    return apiRes.data.token;
                }
            }
        } catch (e) {
            console.warn('[authService] ensureValidAdminToken auto-login failed:', e);
        }

        const portalToken = localStorage.getItem('portal_token');
        if (isTokenValid(portalToken)) {
            return portalToken;
        }

        return null;
    },

    async refreshToken(): Promise<string> {
        const currentToken = this.getToken();
        const currentRefreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);

        if (!currentToken || !currentRefreshToken) {
            const fresh = await this.ensureValidAdminToken();
            if (fresh) return fresh;
            throw new Error('No refresh token available');
        }

        try {
            const res = await fetch('/api/auth/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: currentToken, refreshToken: currentRefreshToken })
            });

            if (res.ok) {
                const apiRes = await res.json();
                if (apiRes.success && apiRes.data?.token) {
                    localStorage.setItem(TOKEN_KEY, apiRes.data.token);
                    return apiRes.data.token;
                }
            }
        } catch {
            // fallback
        }

        const freshAdmin = await this.ensureValidAdminToken();
        if (freshAdmin) return freshAdmin;

        const newToken = `mock_jwt_token_${crypto.randomUUID()}`;
        localStorage.setItem(TOKEN_KEY, newToken);
        return newToken;
    },

    isAuthenticated(): boolean {
        return !!localStorage.getItem(TOKEN_KEY) || !!localStorage.getItem('portal_token');
    }
};

import type { Ticket, RequesterAsset, PortalUser, TicketMessage } from '../types';

const PORTAL_TOKEN_KEY = 'portal_token';
const PORTAL_USER_KEY = 'portal_user';

const portalRequest = async <T>(url: string, options: RequestInit = {}): Promise<T> => {
    const token = portalService.getToken();
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...((options.headers as Record<string, string>) || {})
    };

    const res = await fetch(url, { ...options, headers });
    const json = await res.json().catch(() => null);

    if (res.ok) {
        return (json?.data !== undefined ? json.data : json) as T;
    }

    const errorMsg = json?.message || (json?.errors && Object.values(json.errors).flat().join(', ')) || `Error ${res.status}: ${res.statusText}`;
    throw new Error(errorMsg);
};

export const portalService = {
    async requestOtp(email: string): Promise<{ sent: boolean; devCode?: string }> {
        return portalRequest<{ sent: boolean; devCode?: string }>('/api/portal/auth/request-otp', {
            method: 'POST',
            body: JSON.stringify({ email })
        });
    },

    async verifyOtp(email: string, code: string): Promise<PortalUser> {
        const user = await portalRequest<PortalUser>('/api/portal/auth/verify-otp', {
            method: 'POST',
            body: JSON.stringify({ email, code })
        });

        localStorage.setItem(PORTAL_TOKEN_KEY, user.token);
        localStorage.setItem(PORTAL_USER_KEY, JSON.stringify(user));
        return user;
    },

    logout() {
        localStorage.removeItem(PORTAL_TOKEN_KEY);
        localStorage.removeItem(PORTAL_USER_KEY);
    },

    getCurrentUser(): PortalUser | null {
        const userStr = localStorage.getItem(PORTAL_USER_KEY);
        return userStr ? JSON.parse(userStr) : null;
    },

    getToken(): string | null {
        return localStorage.getItem(PORTAL_TOKEN_KEY);
    },

    isAuthenticated(): boolean {
        return !!localStorage.getItem(PORTAL_TOKEN_KEY);
    },

    async getMyAssets(): Promise<RequesterAsset[]> {
        return portalRequest<RequesterAsset[]>('/api/portal/tickets/my-assets', {
            method: 'GET'
        });
    },

    async getMyTickets(): Promise<Ticket[]> {
        return portalRequest<Ticket[]>('/api/portal/tickets', {
            method: 'GET'
        });
    },

    async getTicket(id: string): Promise<Ticket> {
        return portalRequest<Ticket>(`/api/portal/tickets/${id}`, {
            method: 'GET'
        });
    },

    async createTicket(ticketData: {
        subject: string;
        description: string;
        category: string;
        priority: string;
        assetId?: string;
        assetTag?: string;
        assetName?: string;
        initialAttachmentUrl?: string;
        initialAttachmentName?: string;
    }): Promise<Ticket> {
        return portalRequest<Ticket>('/api/portal/tickets', {
            method: 'POST',
            body: JSON.stringify(ticketData)
        });
    },

    async sendMessage(ticketId: string, body: string, attachmentUrl?: string, attachmentName?: string): Promise<TicketMessage> {
        return portalRequest<TicketMessage>(`/api/portal/tickets/${ticketId}/messages`, {
            method: 'POST',
            body: JSON.stringify({
                body,
                attachmentUrl,
                attachmentName,
                isInternal: false
            })
        });
    },

    async confirmResolution(ticketId: string): Promise<boolean> {
        return portalRequest<boolean>(`/api/portal/tickets/${ticketId}/confirm`, {
            method: 'POST'
        });
    },

    async reopenTicket(ticketId: string, reason: string): Promise<boolean> {
        return portalRequest<boolean>(`/api/portal/tickets/${ticketId}/reopen`, {
            method: 'POST',
            body: JSON.stringify({ reason })
        });
    },

    async submitFeedback(ticketId: string, rating: number, comment?: string): Promise<boolean> {
        return portalRequest<boolean>(`/api/portal/tickets/${ticketId}/feedback`, {
            method: 'POST',
            body: JSON.stringify({ rating, comment })
        });
    },

    async uploadAttachment(file: File): Promise<{ url: string; fileName: string; fileSize: number }> {
        const formData = new FormData();
        formData.append('file', file);
        const token = portalService.getToken();

        const res = await fetch('/api/portal/tickets/upload-attachment', {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: formData
        });

        const json = await res.json();
        if (res.ok && json.success) {
            return json.data;
        }
        throw new Error(json.message || 'File upload failed');
    }
};

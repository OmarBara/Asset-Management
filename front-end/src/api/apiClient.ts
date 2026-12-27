import type { Asset, MasterLicense, Accessory, HardwareComponent, ProcurementBatch, User, UserGroup, Role, Privilege, Ticket, TicketMessage, HelpdeskStats } from '../types';
import { mockAssets, mockMasterLicenses, mockAccessories, mockComponents, mockProcurementBatches, mockUsers, mockUserGroups, mockRoles, mockPrivileges } from '../data/mockData';
import { authService } from './authService';
import { optimizeDocumentImage } from '../utils/imageOptimizer';

const request = async <T>(url: string, options: RequestInit = {}, fallbackData?: T): Promise<T> => {
    try {
        let authHeader = authService.getAuthHeader();

        // If no valid Authorization header exists, try ensuring an admin token
        if (!authHeader.Authorization) {
            const token = await authService.ensureValidAdminToken();
            if (token) {
                authHeader = { Authorization: `Bearer ${token}` };
            }
        }

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...authHeader,
            ...((options.headers as Record<string, string>) || {})
        };

        let res = await fetch(url, { ...options, headers });

        // If 401 Unauthorized, automatically re-authenticate with fresh token and retry once
        if (res.status === 401) {
            console.warn(`[API Client] 401 Unauthorized on ${url}. Refreshing fresh admin token...`);
            const freshToken = await authService.ensureValidAdminToken(true);
            if (freshToken) {
                headers.Authorization = `Bearer ${freshToken}`;
                res = await fetch(url, { ...options, headers });
            }
        }

        if (res.ok) {
            const json = await res.json();
            return (json.data !== undefined ? json.data : json) as T;
        }

        if (fallbackData !== undefined && res.status !== 401) {
            return fallbackData;
        }

        const json = await res.json().catch(() => null);
        const errorMsg = json?.message || (json?.errors && Object.values(json.errors).flat().join(', ')) || `API error ${res.status}: ${res.statusText}`;
        throw new Error(errorMsg);
    } catch (err) {
        if (fallbackData !== undefined) {
            console.warn(`[API Client] Endpoint ${url} unreachable, using fallback data.`, err);
            return fallbackData;
        }
        throw err;
    }
};

export const apiClient = {
    assets: {
        getAll: () => request<Asset[]>('/api/assets', { method: 'GET' }, mockAssets),
        getById: (id: string) => request<Asset>(`/api/assets/${id}`, { method: 'GET' }),
        getNextTag: (prefix = 'AST-') => request<string>(`/api/assets/next-tag?prefix=${prefix}`, { method: 'GET' }, `${prefix}001`),
        create: (asset: Omit<Asset, 'id'>) => request<Asset>('/api/assets', { method: 'POST', body: JSON.stringify(asset) }),
        update: (id: string, asset: Partial<Asset>) => request<Asset>(`/api/assets/${id}`, { method: 'PUT', body: JSON.stringify(asset) }),
        delete: (id: string, permanent = false) => request<boolean>(`/api/assets/${id}?permanent=${permanent}`, { method: 'DELETE' }),
        checkin: (id: string, notes?: string) => request<Asset>(`/api/assets/${id}/checkin`, { method: 'POST', body: JSON.stringify({ notes }) }),
        checkout: (id: string, checkoutData: {
            assignee: string;
            department: string;
            location: string;
            notes?: string;
            condition?: string;
            documentUrl?: string;
            documentName?: string;
        }) => request<Asset>(`/api/assets/${id}/checkout`, { method: 'POST', body: JSON.stringify(checkoutData) }),
        uploadDocument: async (rawFile: File): Promise<{ fileUrl: string; fileName: string }> => {
            const { file } = await optimizeDocumentImage(rawFile);
            try {
                const formData = new FormData();
                formData.append('file', file);
                const headers = { ...authService.getAuthHeader() };
                const res = await fetch('/api/assets/upload-document', {
                    method: 'POST',
                    headers,
                    body: formData
                });
                if (res.ok) {
                    const json = await res.json();
                    const data = json.data || json;
                    if (data?.fileUrl) {
                        return { fileUrl: data.fileUrl, fileName: data.fileName || file.name };
                    }
                }
            } catch (err) {
                console.warn('[apiClient] Document upload to backend endpoint failed, fallback to local Data URL:', err);
            }

            // Fallback to Data URL for robust client-side storage
            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = () => {
                    resolve({ fileUrl: reader.result as string, fileName: file.name });
                };
                reader.readAsDataURL(file);
            });
        }
    },

    licenses: {
        getAll: async () => {
            const licData = await request<MasterLicense[]>('/api/licenses', { method: 'GET' }, mockMasterLicenses);
            return {
                licenses: licData,
                seats: licData.flatMap((l: any) => l.seats || [])
            };
        },
        create: (lic: Partial<MasterLicense>) => request<MasterLicense>('/api/licenses', { method: 'POST', body: JSON.stringify(lic) }),
        assignSeat: (dto: { seatId: string; assignedToType: string; assignedToId?: string; assignedToUser?: string; assignedToAssetId?: string }) =>
            request<boolean>('/api/licenses/seats/assign', { method: 'POST', body: JSON.stringify(dto) }),
        revokeSeat: (seatId: string) => request<boolean>(`/api/licenses/seats/${seatId}/revoke`, { method: 'POST' })
    },

    accessories: {
        getAll: () => request<Accessory[]>('/api/inventory/accessories', { method: 'GET' }, mockAccessories),
        create: (acc: Partial<Accessory>) => request<Accessory>('/api/inventory/accessories', { method: 'POST', body: JSON.stringify(acc) }),
        checkout: (id: string, qty: number, assignee?: string, notes?: string) =>
            request<Accessory>(`/api/inventory/accessories/${id}/checkout`, { method: 'POST', body: JSON.stringify({ quantity: qty, assignee, notes }) }),
        checkin: (id: string, qty: number) =>
            request<Accessory>(`/api/inventory/accessories/${id}/checkin`, { method: 'POST', body: JSON.stringify({ quantity: qty }) })
    },

    components: {
        getAll: () => request<HardwareComponent[]>('/api/inventory/components', { method: 'GET' }, mockComponents),
        create: (comp: Partial<HardwareComponent>) => request<HardwareComponent>('/api/inventory/components', { method: 'POST', body: JSON.stringify(comp) }),
        checkout: (id: string, qty: number, assignee?: string, notes?: string) =>
            request<HardwareComponent>(`/api/inventory/components/${id}/checkout`, { method: 'POST', body: JSON.stringify({ quantity: qty, assignee, notes }) }),
        checkin: (id: string, qty: number) =>
            request<HardwareComponent>(`/api/inventory/components/${id}/checkin`, { method: 'POST', body: JSON.stringify({ quantity: qty }) })
    },

    procurement: {
        getAll: () => request<ProcurementBatch[]>('/api/procurement', { method: 'GET' }, mockProcurementBatches),
        create: (batch: Partial<ProcurementBatch>) => request<ProcurementBatch>('/api/procurement', { method: 'POST', body: JSON.stringify(batch) }),
        update: (id: string, batch: Partial<ProcurementBatch>) => request<ProcurementBatch>(`/api/procurement/${id}`, { method: 'PUT', body: JSON.stringify(batch) })
    },

    users: {
        getAll: () => request<User[]>('/api/users', { method: 'GET' }, mockUsers),
        create: (user: Partial<User>) => request<User>('/api/users', { method: 'POST', body: JSON.stringify(user) }),
        getCustody: (userName: string) => request<any>(`/api/users/${encodeURIComponent(userName)}/custody`, { method: 'GET' }),
        offboard: (userName: string) => request<boolean>(`/api/users/${encodeURIComponent(userName)}/offboard`, { method: 'POST' })
    },

    lookups: {
        getDepartments: () => request<string[]>('/api/departments', { method: 'GET' }, ['Engineering', 'IT Infrastructure', 'Design', 'Finance', 'Marketing']),
        getLocations: () => request<string[]>('/api/locations', { method: 'GET' }, ['HQ - Floor 1', 'HQ - Floor 2', 'HQ - Floor 3', 'Repair Workshop', 'IT Storage Room A']),
        getTypes: () => request<string[]>('/api/asset-types', { method: 'GET' }, ['Laptop', 'Desktop', 'Server', 'Monitor', 'Mobile'])
    },

    rbac: {
        getRoles: () => request<Role[]>('/api/roles', { method: 'GET' }, mockRoles),
        getPrivileges: () => request<Privilege[]>('/api/privileges', { method: 'GET' }, mockPrivileges),
        getGroups: () => request<UserGroup[]>('/api/groups', { method: 'GET' }, mockUserGroups),
        createGroup: (group: Partial<UserGroup>) => request<UserGroup>('/api/groups', { method: 'POST', body: JSON.stringify(group) })
    },

    helpdesk: {
        getStats: () => request<HelpdeskStats>('/api/helpdesk/stats', { method: 'GET' }),
        getTickets: (filters?: { status?: string; priority?: string; category?: string; search?: string }) => {
            const params = new URLSearchParams();
            if (filters?.status) params.append('status', filters.status);
            if (filters?.priority) params.append('priority', filters.priority);
            if (filters?.category) params.append('category', filters.category);
            if (filters?.search) params.append('search', filters.search);
            const query = params.toString() ? `?${params.toString()}` : '';
            return request<Ticket[]>(`/api/helpdesk/tickets${query}`, { method: 'GET' });
        },
        getTicket: (id: string) => request<Ticket>(`/api/helpdesk/tickets/${id}`, { method: 'GET' }),
        updateTicket: (id: string, update: Partial<{ status: string; assigneeId?: string; assigneeName?: string; priority?: string; resolutionSummary?: string }>) =>
            request<Ticket>(`/api/helpdesk/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(update) }),
        sendMessage: (id: string, body: string, isInternal: boolean, attachmentUrl?: string, attachmentName?: string) =>
            request<TicketMessage>(`/api/helpdesk/tickets/${id}/messages`, {
                method: 'POST',
                body: JSON.stringify({ body, isInternal, attachmentUrl, attachmentName })
            })
    }
};

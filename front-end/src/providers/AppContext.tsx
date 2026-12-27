import React, { createContext, useContext, useReducer, useState, useEffect, type ReactNode } from 'react';
import type { Asset, MasterLicense, LicenseSeat, Accessory, HardwareComponent, ProcurementBatch, AssetHistoryEvent, User, UserGroup, Role, Privilege } from '../types';
import { mockAssets, mockMasterLicenses, mockLicenseSeats, mockAccessories, mockComponents, mockProcurementBatches, mockUsers, mockUserGroups, mockRoles, mockPrivileges } from '../data/mockData';
import { apiClient } from '../api/apiClient';

interface AppState {
    assets: Asset[];
    masterLicenses: MasterLicense[];
    licenseSeats: LicenseSeat[];
    accessories: Accessory[];
    components: HardwareComponent[];
    procurementBatches: ProcurementBatch[];
    departments: string[];
    locations: string[];
    assetTypes: string[];
    users: User[];
    groups: UserGroup[];
    roles: Role[];
    privileges: Privilege[];
}

type Action =
    | { type: 'SET_ASSETS'; payload: Asset[] }
    | { type: 'ADD_ASSET'; payload: Asset }
    | { type: 'UPDATE_ASSET'; payload: Asset }
    | { type: 'DELETE_ASSET'; payload: string }
    | { type: 'SET_LICENSES'; payload: MasterLicense[] }
    | { type: 'ADD_LICENSE'; payload: { license: MasterLicense; seats: LicenseSeat[] } }
    | { type: 'UPDATE_LICENSE'; payload: MasterLicense }
    | { type: 'DELETE_LICENSE'; payload: string }
    | { type: 'UPDATE_SEAT'; payload: LicenseSeat }
    | { type: 'SET_ACCESSORIES'; payload: Accessory[] }
    | { type: 'UPDATE_ACCESSORY'; payload: Accessory }
    | { type: 'SET_COMPONENTS'; payload: HardwareComponent[] }
    | { type: 'UPDATE_COMPONENT'; payload: HardwareComponent }
    | { type: 'DELETE_COMPONENT'; payload: string }
    | { type: 'SET_PROCUREMENT'; payload: ProcurementBatch[] }
    | { type: 'ADD_BATCH'; payload: ProcurementBatch }
    | { type: 'UPDATE_BATCH'; payload: ProcurementBatch }
    | { type: 'DELETE_BATCH'; payload: string }
    | { type: 'SET_DEPARTMENTS'; payload: string[] }
    | { type: 'SET_LOCATIONS'; payload: string[] }
    | { type: 'SET_ASSET_TYPES'; payload: string[] }
    | { type: 'SET_USERS'; payload: User[] }
    | { type: 'ADD_USER'; payload: User }
    | { type: 'UPDATE_USER'; payload: User }
    | { type: 'DELETE_USER'; payload: string }
    | { type: 'SET_GROUPS'; payload: UserGroup[] }
    | { type: 'ADD_GROUP'; payload: UserGroup }
    | { type: 'UPDATE_GROUP'; payload: UserGroup }
    | { type: 'DELETE_GROUP'; payload: string }
    | { type: 'SET_ROLES'; payload: Role[] }
    | { type: 'ADD_ROLE'; payload: Role }
    | { type: 'UPDATE_ROLE'; payload: Role }
    | { type: 'DELETE_ROLE'; payload: string }
    | { type: 'SET_PRIVILEGES'; payload: Privilege[] }
    | { type: 'ADD_HISTORY_EVENT'; payload: { entityType: 'asset' | 'license' | 'seat' | 'accessory' | 'component'; entityId: string; event: AssetHistoryEvent } };

const initialState: AppState = {
    assets: mockAssets,
    masterLicenses: mockMasterLicenses,
    licenseSeats: mockLicenseSeats,
    accessories: mockAccessories,
    components: mockComponents,
    procurementBatches: mockProcurementBatches,
    departments: ['Engineering', 'Design', 'HR', 'Operations', 'Sales'],
    locations: Array.from(new Set(mockAssets.map(a => a.location))).sort(),
    assetTypes: Array.from(new Set(mockAssets.map(a => a.type))).sort(),
    users: mockUsers,
    groups: mockUserGroups,
    roles: mockRoles,
    privileges: mockPrivileges,
};

const appReducer = (state: AppState, action: Action): AppState => {
    const now = new Date().toISOString();

    switch (action.type) {
        case 'SET_ASSETS': return { ...state, assets: action.payload };
        case 'SET_PRIVILEGES': return { ...state, privileges: action.payload };
        case 'ADD_ASSET': {
            const actor = (action as any).actor || 'Admin User';
            const history: AssetHistoryEvent[] = [{
                id: crypto.randomUUID(),
                assetId: action.payload.id,
                date: now,
                type: 'creation',
                description: action.payload.assignee 
                    ? `Asset created and assigned to ${action.payload.assignee}`
                    : 'Asset created in inventory',
                assignedTo: action.payload.assignee || 'Unassigned',
                assignedBy: actor,
                department: action.payload.department,
                location: action.payload.location,
                status: action.payload.status,
                condition: 'Brand New',
                ticketNumber: `PO-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
                notes: 'Asset initialized into system',
                changedTo: action.payload.assignee
            }];
            const newAsset = { ...action.payload, history: [...(action.payload.history || []), ...history] };

            // Link license seats
            const updatedSeats = state.licenseSeats.map(s => {
                if (action.payload.assignedLicenses?.includes(s.id)) {
                    return {
                        ...s,
                        status: 'assigned' as const,
                        assignedToType: 'asset' as const,
                        assignedToId: action.payload.id,
                        history: [...(s.history || []), {
                            id: crypto.randomUUID(),
                            assetId: s.id,
                            date: now,
                            type: 'assignment' as AssetHistoryEvent['type'],
                            description: `Assigned to new asset: ${action.payload.name}`,
                            assignedTo: action.payload.name,
                            assignedBy: actor,
                            department: action.payload.department,
                            changedTo: action.payload.name
                        }]
                    };
                }
                return s;
            });

            return {
                ...state,
                assets: [newAsset, ...state.assets],
                licenseSeats: updatedSeats
            };
        }
        case 'UPDATE_ASSET': {
            const oldAsset = state.assets.find(a => a.id === action.payload.id);
            if (!oldAsset) return state;

            const actor = (action as any).actor || 'Admin User';
            const newHistoryEvents: AssetHistoryEvent[] = [];

            // 1. Assignee changed
            if (oldAsset.assignee !== action.payload.assignee) {
                const isCheckin = !action.payload.assignee;
                const isCheckout = !oldAsset.assignee && !!action.payload.assignee;
                const eventType = isCheckin ? 'checkin' : isCheckout ? 'checkout' : 'assignment';

                newHistoryEvents.push({
                    id: crypto.randomUUID(),
                    assetId: oldAsset.id,
                    date: now,
                    type: eventType,
                    description: isCheckin
                        ? `Asset returned by ${oldAsset.assignee} to stock`
                        : isCheckout
                            ? `Asset checked out to ${action.payload.assignee}`
                            : `Asset reassigned from ${oldAsset.assignee} to ${action.payload.assignee}`,
                    assignedTo: action.payload.assignee || 'Unassigned',
                    assignedBy: actor,
                    department: action.payload.department,
                    fromDepartment: oldAsset.department,
                    location: action.payload.location,
                    fromLocation: oldAsset.location,
                    status: action.payload.status,
                    condition: (action as any).condition || 'Good',
                    notes: (action as any).notes || `Assignment recorded by ${actor}`,
                    changedFrom: oldAsset.assignee,
                    changedTo: action.payload.assignee,
                    documentUrl: action.payload.custodyDocumentUrl,
                    documentName: action.payload.custodyDocumentName
                });
            }

            // 2. Department changed
            if (oldAsset.department !== action.payload.department && oldAsset.assignee === action.payload.assignee) {
                newHistoryEvents.push({
                    id: crypto.randomUUID(),
                    assetId: oldAsset.id,
                    date: now,
                    type: 'transfer',
                    description: `Transferred from ${oldAsset.department} to ${action.payload.department}`,
                    assignedTo: action.payload.assignee || 'Unassigned',
                    assignedBy: actor,
                    department: action.payload.department,
                    fromDepartment: oldAsset.department,
                    location: action.payload.location,
                    fromLocation: oldAsset.location,
                    status: action.payload.status,
                    notes: `Department transfer authorized by ${actor}`,
                    changedFrom: oldAsset.department,
                    changedTo: action.payload.department
                });
            }

            // 3. Location moved
            if (oldAsset.location !== action.payload.location && oldAsset.assignee === action.payload.assignee && oldAsset.department === action.payload.department) {
                newHistoryEvents.push({
                    id: crypto.randomUUID(),
                    assetId: oldAsset.id,
                    date: now,
                    type: 'location',
                    description: `Location moved from ${oldAsset.location} to ${action.payload.location}`,
                    assignedTo: action.payload.assignee || 'Unassigned',
                    assignedBy: actor,
                    department: action.payload.department,
                    location: action.payload.location,
                    fromLocation: oldAsset.location,
                    status: action.payload.status,
                    changedFrom: oldAsset.location,
                    changedTo: action.payload.location
                });
            }

            // 4. Status changed
            if (oldAsset.status !== action.payload.status) {
                const isMaintenance = action.payload.status === 'maintenance';
                newHistoryEvents.push({
                    id: crypto.randomUUID(),
                    assetId: oldAsset.id,
                    date: now,
                    type: isMaintenance ? 'maintenance' : 'status',
                    description: isMaintenance
                        ? `Asset moved to maintenance (previous status: ${oldAsset.status})`
                        : `Status changed from ${oldAsset.status} to ${action.payload.status}`,
                    assignedTo: action.payload.assignee || 'Unassigned',
                    assignedBy: actor,
                    department: action.payload.department,
                    location: action.payload.location,
                    status: action.payload.status,
                    fromStatus: oldAsset.status,
                    changedFrom: oldAsset.status,
                    changedTo: action.payload.status
                });
            }

            const updatedAsset = { ...action.payload, history: [...(oldAsset.history || []), ...newHistoryEvents] };

            // Update seats: unassign old, assign new
            const assetId = action.payload.id;
            const newSeats = action.payload.assignedLicenses || [];

            const updatedSeats = state.licenseSeats.map(s => {
                // Unassign
                if (s.assignedToId === assetId && !newSeats.includes(s.id)) {
                    return {
                        ...s,
                        status: 'available' as const,
                        assignedToType: 'unassigned' as const,
                        assignedToId: undefined,
                        history: [...(s.history || []), {
                            id: crypto.randomUUID(),
                            assetId: s.id,
                            date: now,
                            type: 'assignment' as const,
                            description: 'Unassigned due to asset update',
                            changedFrom: oldAsset.name
                        }]
                    };
                }
                // Assign
                if (newSeats.includes(s.id) && s.assignedToId !== assetId) {
                    return {
                        ...s,
                        status: 'assigned' as const,
                        assignedToType: 'asset' as const,
                        assignedToId: assetId,
                        history: [...(s.history || []), {
                            id: crypto.randomUUID(),
                            assetId: s.id,
                            date: now,
                            type: 'assignment' as const,
                            description: `Assigned to asset: ${action.payload.name}`,
                            changedTo: action.payload.name
                        }]
                    };
                }
                return s;
            });

            return {
                ...state,
                assets: state.assets.map(a => a.id === assetId ? updatedAsset : a),
                licenseSeats: updatedSeats
            };
        }
        // ... rest of cases (I'll add them in a multi-replace if needed, but for now I'm focusing on complex ones)
        case 'DELETE_ASSET': return { ...state, assets: state.assets.filter(a => a.id !== action.payload) };

        case 'SET_LICENSES': return { ...state, masterLicenses: action.payload };
        case 'ADD_LICENSE': return {
            ...state,
            masterLicenses: [action.payload.license, ...state.masterLicenses],
            licenseSeats: [...state.licenseSeats, ...action.payload.seats]
        };
        case 'UPDATE_LICENSE': return { ...state, masterLicenses: state.masterLicenses.map(l => l.id === action.payload.id ? action.payload : l) };
        case 'DELETE_LICENSE': return {
            ...state,
            masterLicenses: state.masterLicenses.filter(l => l.id !== action.payload),
            licenseSeats: state.licenseSeats.filter(s => s.masterLicenseId !== action.payload)
        };

        case 'UPDATE_SEAT': {
            const oldSeat = state.licenseSeats.find(s => s.id === action.payload.id);
            if (!oldSeat) return state;
            const actor = (action as any).actor || 'Admin User';
            const historyEvent: AssetHistoryEvent = {
                id: crypto.randomUUID(),
                assetId: action.payload.id,
                date: now,
                type: 'assignment',
                description: action.payload.status === 'assigned' ? `Seat assigned to ${action.payload.assignedToId || 'user'}` : 'Seat unassigned',
                assignedTo: action.payload.assignedToId || undefined,
                assignedBy: actor,
                changedFrom: oldSeat.assignedToId || 'None',
                changedTo: action.payload.assignedToId || 'None'
            };
            return {
                ...state,
                licenseSeats: state.licenseSeats.map(s => s.id === action.payload.id ? { ...action.payload, history: [...(s.history || []), historyEvent] } : s)
            };
        }

        case 'SET_ACCESSORIES': return { ...state, accessories: action.payload };
        case 'UPDATE_ACCESSORY': return { ...state, accessories: state.accessories.map(a => a.id === action.payload.id ? action.payload : a) };

        case 'SET_COMPONENTS': return { ...state, components: action.payload };
        case 'UPDATE_COMPONENT': return { ...state, components: state.components.map(c => c.id === action.payload.id ? action.payload : c) };
        case 'DELETE_COMPONENT': return { ...state, components: state.components.filter(c => c.id !== action.payload) };

        case 'SET_PROCUREMENT': return { ...state, procurementBatches: action.payload };
        case 'ADD_BATCH': return { ...state, procurementBatches: [action.payload, ...state.procurementBatches] };
        case 'UPDATE_BATCH': return { ...state, procurementBatches: state.procurementBatches.map(b => b.id === action.payload.id ? action.payload : b) };
        case 'DELETE_BATCH': return { ...state, procurementBatches: state.procurementBatches.filter(b => b.id !== action.payload) };

        case 'SET_DEPARTMENTS': return { ...state, departments: action.payload };
        case 'SET_LOCATIONS': return { ...state, locations: action.payload };
        case 'SET_ASSET_TYPES': return { ...state, assetTypes: action.payload };

        case 'SET_USERS': return { ...state, users: action.payload };
        case 'ADD_USER': return { ...state, users: [action.payload, ...state.users] };
        case 'UPDATE_USER': return { ...state, users: state.users.map(u => u.id === action.payload.id ? action.payload : u) };
        case 'DELETE_USER': return { ...state, users: state.users.filter(u => u.id !== action.payload) };

        case 'SET_GROUPS': return { ...state, groups: action.payload };
        case 'ADD_GROUP': return { ...state, groups: [action.payload, ...state.groups] };
        case 'UPDATE_GROUP': return { ...state, groups: state.groups.map(g => g.id === action.payload.id ? action.payload : g) };
        case 'DELETE_GROUP': return { ...state, groups: state.groups.filter(g => g.id !== action.payload) };

        case 'SET_ROLES': return { ...state, roles: action.payload };
        case 'ADD_ROLE': return { ...state, roles: [action.payload, ...state.roles] };
        case 'UPDATE_ROLE': return { ...state, roles: state.roles.map(r => r.id === action.payload.id ? action.payload : r) };
        case 'DELETE_ROLE': return { ...state, roles: state.roles.filter(r => r.id !== action.payload) };

        case 'ADD_HISTORY_EVENT': {
            const { entityType, entityId, event } = action.payload;
            if (entityType === 'asset') {
                return {
                    ...state,
                    assets: state.assets.map(a => a.id === entityId ? { ...a, history: [...(a.history || []), event] } : a)
                };
            }
            if (entityType === 'seat') {
                return {
                    ...state,
                    licenseSeats: state.licenseSeats.map(s => s.id === entityId ? { ...s, history: [...(s.history || []), event] } : s)
                };
            }
            if (entityType === 'license') {
                return {
                    ...state,
                    masterLicenses: state.masterLicenses.map(l => l.id === entityId ? { ...l, history: [...(l.history || []), event] } : l)
                };
            }
            if (entityType === 'accessory') {
                return {
                    ...state,
                    accessories: state.accessories.map(acc => acc.id === entityId ? { ...acc, history: [...(acc.history || []), event] } : acc)
                };
            }
            if (entityType === 'component') {
                return {
                    ...state,
                    components: state.components.map(c => c.id === entityId ? { ...c, history: [...(c.history || []), event] } : c)
                };
            }
            return state;
        }

        default: return state;
    }
};

export interface AppContextType {
    state: AppState;
    dispatch: React.Dispatch<Action>;
    isLoading: boolean;
    isOnline: boolean;
    refreshData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: ReactNode }) => {
    const [state, dispatch] = useReducer(appReducer, initialState);
    const [isLoading, setIsLoading] = useState(true);
    const [isOnline, setIsOnline] = useState(false);

    const refreshData = async () => {
        setIsLoading(true);
        try {
            const [
                assets,
                licensesRes,
                accessories,
                components,
                procurement,
                users,
                departments,
                locations,
                assetTypes,
                roles,
                privileges,
                groups
            ] = await Promise.allSettled([
                apiClient.assets.getAll(),
                apiClient.licenses.getAll(),
                apiClient.accessories.getAll(),
                apiClient.components.getAll(),
                apiClient.procurement.getAll(),
                apiClient.users.getAll(),
                apiClient.lookups.getDepartments(),
                apiClient.lookups.getLocations(),
                apiClient.lookups.getTypes(),
                apiClient.rbac.getRoles(),
                apiClient.rbac.getPrivileges(),
                apiClient.rbac.getGroups()
            ]);

            if (assets.status === 'fulfilled' && assets.value?.length) {
                dispatch({ type: 'SET_ASSETS', payload: assets.value });
            }
            if (licensesRes.status === 'fulfilled' && licensesRes.value?.licenses?.length) {
                dispatch({ type: 'SET_LICENSES', payload: licensesRes.value.licenses });
                if (licensesRes.value.seats?.length) {
                    licensesRes.value.seats.forEach((seat: any) => dispatch({ type: 'UPDATE_SEAT', payload: seat }));
                }
            }
            if (accessories.status === 'fulfilled' && accessories.value?.length) {
                dispatch({ type: 'SET_ACCESSORIES', payload: accessories.value });
            }
            if (components.status === 'fulfilled' && components.value?.length) {
                dispatch({ type: 'SET_COMPONENTS', payload: components.value });
            }
            if (procurement.status === 'fulfilled' && procurement.value?.length) {
                dispatch({ type: 'SET_PROCUREMENT', payload: procurement.value });
            }
            if (users.status === 'fulfilled' && users.value?.length) {
                dispatch({ type: 'SET_USERS', payload: users.value });
            }
            if (departments.status === 'fulfilled' && departments.value?.length) {
                dispatch({ type: 'SET_DEPARTMENTS', payload: departments.value });
            }
            if (locations.status === 'fulfilled' && locations.value?.length) {
                dispatch({ type: 'SET_LOCATIONS', payload: locations.value });
            }
            if (assetTypes.status === 'fulfilled' && assetTypes.value?.length) {
                dispatch({ type: 'SET_ASSET_TYPES', payload: assetTypes.value });
            }
            if (roles.status === 'fulfilled' && roles.value?.length) {
                dispatch({ type: 'SET_ROLES', payload: roles.value });
            }
            if (privileges.status === 'fulfilled' && privileges.value?.length) {
                dispatch({ type: 'SET_PRIVILEGES', payload: privileges.value });
            }
            if (groups.status === 'fulfilled' && groups.value?.length) {
                dispatch({ type: 'SET_GROUPS', payload: groups.value });
            }

            setIsOnline(true);
        } catch (err) {
            console.warn('[AppContext] Could not connect to API backend, keeping offline fallback state.', err);
            setIsOnline(false);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        refreshData();
    }, []);

    return (
        <AppContext.Provider value={{ state, dispatch, isLoading, isOnline, refreshData }}>
            {children}
        </AppContext.Provider>
    );
};

export const useAppContext = () => {
    const context = useContext(AppContext);
    if (!context) {
        throw new Error('useAppContext must be used within an AppProvider');
    }
    return context;
};

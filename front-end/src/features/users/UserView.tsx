import { useState } from 'react';
import { useAppContext } from '../../providers/AppContext';
import { useAuth } from '../../providers/AuthContext';
import { Button } from '../../components/shared/Button';
import { UserForm } from './UserForm';
import { Modal } from '../../components/shared/Modal';
import { apiClient } from '../../api/apiClient';
import type { User, Asset, LicenseSeat } from '../../types';

export const UserView = () => {
    const { user: authUser } = useAuth();
    const { state, dispatch } = useAppContext();
    const { users, roles, groups, assets, licenseSeats, masterLicenses } = state;

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [selectedUserForHoldings, setSelectedUserForHoldings] = useState<User | null>(null);

    const handleAddUser = (data: User) => {
        dispatch({ type: 'ADD_USER', payload: data });
        setIsModalOpen(false);
        apiClient.users.create(data).catch(console.warn);
    };

    const handleUpdateUser = (data: User) => {
        dispatch({ type: 'UPDATE_USER', payload: data });
        setIsModalOpen(false);
        setEditingUser(null);
    };

    const handleDeleteUser = (id: string) => {
        const user = users.find(u => u.id === id);
        const assignedAssets = assets.filter(a => a.assignee.toLowerCase() === (user?.name || '').toLowerCase());
        const assignedSeats = licenseSeats.filter(s => s.assignedToId?.toLowerCase() === (user?.name || '').toLowerCase());

        if (assignedAssets.length > 0 || assignedSeats.length > 0) {
            alert(`Cannot delete user "${user?.name}". They still hold ${assignedAssets.length} asset(s) and ${assignedSeats.length} license seat(s). Please unassign or offboard items first.`);
            return;
        }

        if (confirm(`Are you sure you want to delete user "${user?.name}"?`)) {
            dispatch({ type: 'DELETE_USER', payload: id });
        }
    };

    const openEditModal = (user: User) => {
        setEditingUser(user);
        setIsModalOpen(true);
    };

    // Return single asset from employee
    const handleReturnAsset = (asset: Asset) => {
        if (!confirm(`Return asset "${asset.name}" (${asset.assetTag}) back to inventory stock?`)) return;

        const actor = authUser?.name || 'Admin User';
        dispatch({
            type: 'UPDATE_ASSET',
            payload: {
                ...asset,
                assignee: '', // in stock
            },
            actor
        } as any);
        apiClient.assets.checkin(asset.id, `Returned to stock by ${actor}`).catch(console.warn);
    };

    // Revoke license seat from employee
    const handleRevokeSeat = (seat: LicenseSeat) => {
        if (!confirm(`Revoke seat "${seat.seatNumber}" from ${seat.assignedToId}?`)) return;

        dispatch({
            type: 'UPDATE_SEAT',
            payload: {
                ...seat,
                status: 'available',
                assignedToType: 'unassigned',
                assignedToId: undefined
            },
            actor: authUser?.name || 'Admin User'
        } as any);
        apiClient.licenses.revokeSeat(seat.id).catch(console.warn);
    };

    // Offboard all items
    const handleOffboardUser = (user: User) => {
        const userAssets = assets.filter(a => a.assignee.toLowerCase() === user.name.toLowerCase());
        const userSeats = licenseSeats.filter(s => s.assignedToId?.toLowerCase() === user.name.toLowerCase());

        if (userAssets.length === 0 && userSeats.length === 0) {
            alert('This employee currently has no assigned assets or license seats.');
            return;
        }

        const proceed = confirm(
            `OFFBOARD EMPLOYEE: "${user.name}"?\n\n` +
            `This will automatically:\n` +
            `1. Return ${userAssets.length} hardware asset(s) back to inventory.\n` +
            `2. Revoke ${userSeats.length} license seat(s) back to available pool.\n` +
            `3. Record offboarding return entries in the audit trail.\n\n` +
            `Proceed?`
        );

        if (!proceed) return;

        const actor = authUser?.name || 'Admin User';

        // Return assets
        userAssets.forEach(a => {
            dispatch({
                type: 'UPDATE_ASSET',
                payload: { ...a, assignee: '' },
                actor
            } as any);
            apiClient.assets.checkin(a.id, `Offboarding user ${user.name} by ${actor}`).catch(console.warn);
        });

        // Revoke seats
        userSeats.forEach(s => {
            dispatch({
                type: 'UPDATE_SEAT',
                payload: {
                    ...s,
                    status: 'available',
                    assignedToType: 'unassigned',
                    assignedToId: undefined
                },
                actor
            } as any);
            apiClient.licenses.revokeSeat(s.id).catch(console.warn);
        });

        apiClient.users.offboard(user.id).catch(console.warn);
        alert(`Successfully offboarded ${user.name}. All ${userAssets.length} asset(s) and ${userSeats.length} license seat(s) returned to stock.`);
    };

    // Active user holdings
    const activeHoldingsAssets = selectedUserForHoldings
        ? assets.filter(a => a.assignee.toLowerCase() === selectedUserForHoldings.name.toLowerCase())
        : [];

    const activeHoldingsSeats = selectedUserForHoldings
        ? licenseSeats.filter(s => s.assignedToId?.toLowerCase() === selectedUserForHoldings.name.toLowerCase())
        : [];

    const totalHoldingsValue = activeHoldingsAssets.reduce((sum, a) => sum + (a.currentValue || a.purchaseCost || 0), 0);

    return (
        <div className="users-container">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h4 className="mb-1 text-white fw-bold">User Directory</h4>
                    <p className="text-secondary small mb-0">Manage personnel, group assignments, and equipment custody.</p>
                </div>
                <Button onClick={() => { setEditingUser(null); setIsModalOpen(true); }} variant="primary">
                    + Add New User
                </Button>
            </div>

            <div className="card bg-dark border-secondary">
                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-dark table-hover mb-0 align-middle">
                            <thead>
                                <tr>
                                    <th className="ps-3">Employee</th>
                                    <th>Username</th>
                                    <th>Department & Location</th>
                                    <th>Group / Role</th>
                                    <th>Equip. Custody</th>
                                    <th>Status</th>
                                    <th className="text-end pe-3">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((user) => {
                                    const group = groups.find(g => g.id === user.groupId);
                                    const role = roles.find(r => r.id === group?.roleId);

                                    const userAssets = assets.filter(a => a.assignee.toLowerCase() === user.name.toLowerCase());
                                    const userSeats = licenseSeats.filter(s => s.assignedToId?.toLowerCase() === user.name.toLowerCase());

                                    return (
                                        <tr key={user.id}>
                                            <td className="ps-3">
                                                <div className="d-flex align-items-center">
                                                    <div className="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center me-2 fw-bold" style={{ width: 34, height: 34, fontSize: '0.85rem' }}>
                                                        {user.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div className="fw-semibold text-white">{user.name}</div>
                                                        <div className="small text-secondary">{user.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="font-monospace text-light small">{user.username}</td>
                                            <td>
                                                <div className="small">
                                                    <span className="text-info fw-medium">🏢 {user.department}</span>
                                                    <span className="text-secondary d-block">📍 {user.location}</span>
                                                </div>
                                            </td>
                                            <td>
                                                <div>
                                                    <span className="badge bg-secondary me-1">{group?.name || 'No Group'}</span>
                                                    <span className="badge bg-info text-dark">
                                                        {role?.name || 'No Role'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-info d-flex align-items-center gap-1"
                                                    onClick={() => setSelectedUserForHoldings(user)}
                                                    title="View Equipment & Licenses in Custody"
                                                >
                                                    <span>🎒</span>
                                                    <span>{userAssets.length} Assets</span>
                                                    {userSeats.length > 0 && <span className="badge bg-secondary ms-1">{userSeats.length} Lic</span>}
                                                </button>
                                            </td>
                                            <td>
                                                <span className={`badge bg-${user.status === 'active' ? 'success' : 'danger'}`}>
                                                    {user.status.toUpperCase()}
                                                </span>
                                            </td>
                                            <td className="text-end pe-3">
                                                <div className="d-flex justify-content-end gap-1">
                                                    <Button variant="secondary" size="sm" onClick={() => openEditModal(user)}>Edit</Button>
                                                    <Button variant="danger" size="sm" onClick={() => handleDeleteUser(user.id)}>×</Button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal: Edit / Add User */}
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingUser ? 'Edit User' : 'Add New User'}>
                <UserForm
                    initialData={editingUser}
                    onSubmit={editingUser ? handleUpdateUser : handleAddUser}
                    onCancel={() => setIsModalOpen(false)}
                    groups={groups}
                />
            </Modal>

            {/* Modal: Employee Equipment Custody & Offboarding */}
            <Modal
                isOpen={Boolean(selectedUserForHoldings)}
                onClose={() => setSelectedUserForHoldings(null)}
                title={selectedUserForHoldings ? `Equipment Custody: ${selectedUserForHoldings.name}` : 'Equipment Custody'}
                size="lg"
            >
                {selectedUserForHoldings && (
                    <div className="custody-view">
                        {/* Header Profile Bar */}
                        <div className="card bg-dark border-secondary p-3 mb-3">
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                                <div className="d-flex align-items-center gap-3">
                                    <div className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center fw-bold fs-4" style={{ width: 50, height: 50 }}>
                                        {selectedUserForHoldings.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <h5 className="mb-0 text-white fw-bold">{selectedUserForHoldings.name}</h5>
                                        <div className="text-secondary small mt-1 d-flex flex-wrap gap-3">
                                            <span>📧 {selectedUserForHoldings.email}</span>
                                            <span>🏢 {selectedUserForHoldings.department}</span>
                                            <span>📍 {selectedUserForHoldings.location}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="d-flex gap-2">
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-light"
                                        onClick={() => window.print()}
                                    >
                                        🖨️ Print Custody Sheet
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-danger"
                                        onClick={() => handleOffboardUser(selectedUserForHoldings)}
                                        title="Return all hardware and license seats back to inventory"
                                    >
                                        ⚠️ Offboard & Return All
                                    </button>
                                </div>
                            </div>

                            {/* Stat Summary Cards */}
                            <div className="row g-2 mt-2 pt-2 border-top border-secondary">
                                <div className="col-4">
                                    <div className="p-2 rounded bg-body-tertiary border border-secondary-subtle">
                                        <span className="text-secondary small d-block">📦 Hardware Assigned</span>
                                        <span className="fw-bold text-info fs-6">{activeHoldingsAssets.length} Items</span>
                                    </div>
                                </div>
                                <div className="col-4">
                                    <div className="p-2 rounded bg-body-tertiary border border-secondary-subtle">
                                        <span className="text-secondary small d-block">💰 Total Value</span>
                                        <span className="fw-bold text-success fs-6">${totalHoldingsValue.toLocaleString()}</span>
                                    </div>
                                </div>
                                <div className="col-4">
                                    <div className="p-2 rounded bg-body-tertiary border border-secondary-subtle">
                                        <span className="text-secondary small d-block">🔑 License Seats</span>
                                        <span className="fw-bold text-warning fs-6">{activeHoldingsSeats.length} Seats</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Hardware Assets Section */}
                        <div className="mb-4">
                            <h6 className="text-secondary fw-bold small mb-2 d-flex align-items-center gap-1">
                                <span>📦</span> ASSIGNED HARDWARE ASSETS ({activeHoldingsAssets.length})
                            </h6>
                            {activeHoldingsAssets.length === 0 ? (
                                <div className="p-3 text-center text-muted border border-secondary rounded bg-dark">
                                    No hardware assets currently assigned to this user.
                                </div>
                            ) : (
                                <div className="table-responsive border border-secondary rounded">
                                    <table className="table table-dark table-hover mb-0 align-middle small">
                                        <thead className="table-secondary text-dark">
                                            <tr>
                                                <th>Asset</th>
                                                <th>Tag / Serial</th>
                                                <th>Model</th>
                                                <th>Value</th>
                                                <th>Status</th>
                                                <th className="text-end">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {activeHoldingsAssets.map(asset => (
                                                <tr key={asset.id}>
                                                    <td className="fw-semibold text-white">
                                                        <div className="d-flex align-items-center gap-2">
                                                            {asset.image && (
                                                                <img src={asset.image} alt={asset.name} className="rounded" style={{ width: 28, height: 28, objectFit: 'cover' }} />
                                                            )}
                                                            <span>{asset.name}</span>
                                                        </div>
                                                    </td>
                                                    <td className="font-monospace">
                                                        <div>{asset.assetTag}</div>
                                                        <div className="text-secondary">{asset.serialNumber}</div>
                                                    </td>
                                                    <td>{asset.model}</td>
                                                    <td>${asset.currentValue?.toLocaleString() || asset.purchaseCost?.toLocaleString()}</td>
                                                    <td>
                                                        <span className={`badge ${asset.status === 'active' ? 'bg-success' : 'bg-warning text-dark'}`}>
                                                            {asset.status}
                                                        </span>
                                                    </td>
                                                    <td className="text-end">
                                                        <button
                                                            type="button"
                                                            className="btn btn-xs btn-outline-warning py-0 px-2 small"
                                                            onClick={() => handleReturnAsset(asset)}
                                                            title="Return asset to inventory"
                                                        >
                                                            📥 Return
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Software Licenses Section */}
                        <div className="mb-2">
                            <h6 className="text-secondary fw-bold small mb-2 d-flex align-items-center gap-1">
                                <span>🔑</span> ASSIGNED SOFTWARE LICENSES ({activeHoldingsSeats.length})
                            </h6>
                            {activeHoldingsSeats.length === 0 ? (
                                <div className="p-3 text-center text-muted border border-secondary rounded bg-dark">
                                    No software licenses allocated to this user.
                                </div>
                            ) : (
                                <div className="table-responsive border border-secondary rounded">
                                    <table className="table table-dark table-hover mb-0 align-middle small">
                                        <thead className="table-secondary text-dark">
                                            <tr>
                                                <th>Software Application</th>
                                                <th>Seat Number</th>
                                                <th>License Key</th>
                                                <th className="text-end">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {activeHoldingsSeats.map(seat => {
                                                const master = masterLicenses.find(l => l.id === seat.masterLicenseId);
                                                return (
                                                    <tr key={seat.id}>
                                                        <td className="fw-semibold text-white">{master?.name || 'Master License'}</td>
                                                        <td><span className="badge bg-secondary font-monospace">{seat.seatNumber}</span></td>
                                                        <td className="font-monospace text-secondary">{master?.key || 'N/A'}</td>
                                                        <td className="text-end">
                                                            <button
                                                                type="button"
                                                                className="btn btn-xs btn-outline-danger py-0 px-2 small"
                                                                onClick={() => handleRevokeSeat(seat)}
                                                            >
                                                                Revoke
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

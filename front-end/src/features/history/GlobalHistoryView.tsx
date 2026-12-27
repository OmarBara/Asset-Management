import { useState, useMemo } from 'react';
import type { Asset, MasterLicense, LicenseSeat, Accessory, HardwareComponent, AssetHistoryEvent } from '../../types';
import * as XLSX from 'xlsx';

interface GlobalHistoryViewProps {
    assets: Asset[];
    masterLicenses: MasterLicense[];
    seats: LicenseSeat[];
    accessories: Accessory[];
    components: HardwareComponent[];
}

export const GlobalHistoryView = ({ assets, masterLicenses, seats, accessories, components }: GlobalHistoryViewProps) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDepartment, setSelectedDepartment] = useState('all');
    const [selectedEventType, setSelectedEventType] = useState('all');

    // Collect all history events from assets
    const assetEvents = assets.flatMap(asset =>
        (asset.history || []).map(event => ({
            ...event,
            itemName: asset.name,
            itemTag: asset.assetTag,
            itemType: 'Asset',
            department: event.department || asset.department,
            assignedTo: event.assignedTo || event.changedTo || asset.assignee,
            assignedBy: event.assignedBy || 'Admin User',
            location: event.location || asset.location
        }))
    );

    // Collect all history events from master licenses
    const masterEvents = masterLicenses.flatMap(license =>
        (license.history || []).map(event => ({
            ...event,
            itemName: license.name,
            itemTag: license.key,
            itemType: 'Master License',
            department: event.department || 'Operations',
            assignedTo: event.assignedTo || 'All Users',
            assignedBy: event.assignedBy || 'Admin User',
            location: 'Global / Cloud'
        }))
    );

    // Collect all history events from seats
    const seatEvents = seats.flatMap(seat =>
        (seat.history || []).map(event => {
            const master = masterLicenses.find(l => l.id === seat.masterLicenseId);
            return {
                ...event,
                itemName: `${master?.name || 'License'} (${seat.seatNumber})`,
                itemTag: seat.seatNumber,
                itemType: 'License Seat',
                department: event.department || 'Engineering',
                assignedTo: event.assignedTo || seat.assignedToId || 'Unassigned',
                assignedBy: event.assignedBy || 'Admin User',
                location: 'Cloud Seat'
            };
        })
    );

    // Collect all history events from accessories
    const accessoryEvents = accessories.flatMap(acc =>
        (acc.history || []).map(event => ({
            ...event,
            itemName: acc.name,
            itemTag: acc.modelNumber,
            itemType: 'Accessory',
            department: event.department || 'Operations',
            assignedTo: event.assignedTo || 'Stock',
            assignedBy: event.assignedBy || 'Admin User',
            location: acc.location
        }))
    );

    // Collect all history events from components
    const componentEvents = components.flatMap(comp =>
        (comp.history || []).map(event => ({
            ...event,
            itemName: comp.name,
            itemTag: comp.serial,
            itemType: 'Component',
            department: event.department || 'Operations',
            assignedTo: event.assignedTo || 'Storage',
            assignedBy: event.assignedBy || 'Admin User',
            location: comp.location
        }))
    );

    // Combine and sort by date descending
    const allEvents = useMemo(() => {
        return [...assetEvents, ...masterEvents, ...seatEvents, ...accessoryEvents, ...componentEvents]
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [assetEvents, masterEvents, seatEvents, accessoryEvents, componentEvents]);

    // Unique departments for filter
    const departments = useMemo(() => {
        const set = new Set<string>();
        allEvents.forEach(e => { if (e.department) set.add(e.department); });
        return Array.from(set).sort();
    }, [allEvents]);

    // Filter events
    const filteredEvents = useMemo(() => {
        return allEvents.filter(event => {
            const matchesSearch = !searchTerm ||
                event.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                event.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (event.assignedTo && event.assignedTo.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (event.assignedBy && event.assignedBy.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (event.ticketNumber && event.ticketNumber.toLowerCase().includes(searchTerm.toLowerCase()));

            const matchesDept = selectedDepartment === 'all' || event.department === selectedDepartment;
            const matchesType = selectedEventType === 'all' || event.type === selectedEventType;

            return matchesSearch && matchesDept && matchesType;
        });
    }, [allEvents, searchTerm, selectedDepartment, selectedEventType]);

    const formatDate = (dateString: string) => {
        try {
            return new Date(dateString).toLocaleString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return dateString;
        }
    };

    const getIcon = (type: AssetHistoryEvent['type']) => {
        switch (type) {
            case 'assignment': return '👤';
            case 'status': return '🔄';
            case 'maintenance': return '🔧';
            case 'creation': return '✨';
            case 'update': return '✏️';
            case 'location': return '📍';
            case 'checkout': return '📤';
            case 'checkin': return '📥';
            case 'transfer': return '🏢';
            case 'audit': return '🔍';
            default: return '📝';
        }
    };

    const handleExportExcel = () => {
        const dataToExport = filteredEvents.map(e => ({
            'Date & Time': formatDate(e.date),
            'Item Name': e.itemName,
            'Item Type': e.itemType,
            'Event': e.type.toUpperCase(),
            'Description': e.description,
            'Department Assigned To': e.department || '',
            'Assigned To': e.assignedTo || '',
            'Assigned By': e.assignedBy || '',
            'Location': e.location || '',
            'Ticket / Ref': e.ticketNumber || '',
            'Notes': e.notes || ''
        }));

        const ws = XLSX.utils.json_to_sheet(dataToExport);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Activity Log');
        XLSX.writeFile(wb, 'Asset_Activity_Log.xlsx');
    };

    return (
        <div className="card shadow-sm border-secondary">
            {/* Filter Bar */}
            <div className="card-header bg-dark border-secondary p-3">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                        <h5 className="mb-0 text-white fw-bold me-2">🕒 Global Audit & History Log</h5>
                        <span className="badge bg-secondary">{filteredEvents.length} Events</span>
                    </div>

                    <div className="d-flex flex-wrap align-items-center gap-2">
                        <select
                            className="form-select form-select-sm bg-dark text-white border-secondary"
                            style={{ width: 'auto' }}
                            value={selectedDepartment}
                            onChange={(e) => setSelectedDepartment(e.target.value)}
                        >
                            <option value="all">🏢 All Departments</option>
                            {departments.map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>

                        <select
                            className="form-select form-select-sm bg-dark text-white border-secondary"
                            style={{ width: 'auto' }}
                            value={selectedEventType}
                            onChange={(e) => setSelectedEventType(e.target.value)}
                        >
                            <option value="all">⚡ All Events</option>
                            <option value="creation">✨ Creation</option>
                            <option value="assignment">👤 Assignment</option>
                            <option value="transfer">🏢 Transfer</option>
                            <option value="maintenance">🔧 Maintenance</option>
                            <option value="audit">🔍 Audit</option>
                            <option value="status">🔄 Status</option>
                        </select>

                        <input
                            type="text"
                            className="form-control form-control-sm bg-dark text-white border-secondary"
                            placeholder="🔍 Search log..."
                            style={{ width: '200px' }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />

                        <button
                            type="button"
                            className="btn btn-sm btn-outline-success d-flex align-items-center gap-1"
                            onClick={handleExportExcel}
                        >
                            <span>📊</span> Export Excel
                        </button>
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="card-body p-0">
                <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                        <thead className="table-dark">
                            <tr>
                                <th className="ps-4">Date & Time</th>
                                <th>Item</th>
                                <th>Type</th>
                                <th>Event</th>
                                <th>Department</th>
                                <th>Assigned To</th>
                                <th>Assigned By</th>
                                <th className="pe-4">Description & Details</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredEvents.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="text-center py-5 text-muted">
                                        No activity recorded matching your filters.
                                    </td>
                                </tr>
                            ) : (
                                filteredEvents.map((event) => (
                                    <tr key={event.id}>
                                        <td className="ps-4 text-nowrap">
                                            <div className="small fw-medium text-light">{formatDate(event.date)}</div>
                                        </td>
                                        <td>
                                            <div className="d-flex flex-column">
                                                <span className="fw-medium text-white">{event.itemName}</span>
                                                {event.itemTag && (
                                                    <span className="small text-secondary font-monospace">{event.itemTag}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            <span className="badge bg-secondary opacity-75">{event.itemType}</span>
                                        </td>
                                        <td>
                                            <div className="d-flex align-items-center gap-1 text-nowrap">
                                                <span>{getIcon(event.type)}</span>
                                                <span className="small text-uppercase fw-bold text-info-emphasis opacity-75">{event.type}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="badge bg-dark border border-secondary text-info">
                                                🏢 {event.department || 'N/A'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="d-flex align-items-center gap-2 text-nowrap">
                                                <div
                                                    className="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center"
                                                    style={{ width: '22px', height: '22px', fontSize: '0.7rem' }}
                                                >
                                                    {(event.assignedTo || 'U').charAt(0).toUpperCase()}
                                                </div>
                                                <span className="text-light">{event.assignedTo || 'Unassigned'}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="badge bg-body-tertiary text-warning border border-secondary-subtle">
                                                👮 {event.assignedBy || 'Admin User'}
                                            </span>
                                        </td>
                                        <td className="pe-4">
                                            <div className="d-flex flex-column">
                                                <span className="text-light">{event.description}</span>
                                                {event.notes && (
                                                    <span className="small text-secondary fst-italic">💬 {event.notes}</span>
                                                )}
                                                {event.ticketNumber && (
                                                    <span className="small text-info font-monospace">🎫 {event.ticketNumber}</span>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

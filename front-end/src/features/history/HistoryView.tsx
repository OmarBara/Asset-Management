import { useState, useMemo } from 'react';
import type { AssetHistoryEvent } from '../../types';
import { useAuth } from '../../providers/AuthContext';
import { DocumentViewerModal } from '../../components/shared/DocumentViewerModal';

interface HistoryViewProps {
    history: AssetHistoryEvent[];
    item?: any;
    itemType?: string;
    onAddEvent?: (event: AssetHistoryEvent) => void;
}

export const HistoryView = ({ history, item, itemType: _itemType = 'asset', onAddEvent }: HistoryViewProps) => {
    const { user: authUser } = useAuth();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
    const [isAddFormOpen, setIsAddFormOpen] = useState(false);
    const [localEvents, setLocalEvents] = useState<AssetHistoryEvent[]>([]);
    const [viewingDoc, setViewingDoc] = useState<{ url: string; name?: string } | null>(null);

    // Form state for adding an audit / manual history entry
    const [newEntry, setNewEntry] = useState({
        type: 'audit' as AssetHistoryEvent['type'],
        description: '',
        assignedTo: item?.assignee || '',
        assignedBy: authUser?.name || 'Admin User',
        department: item?.department || 'Engineering',
        location: item?.location || 'HQ - Floor 2',
        condition: 'Good',
        ticketNumber: '',
        notes: '',
        assignmentDuration: 'Permanent Allocation'
    });

    // Sort history by date descending (newest first)
    const sortedHistory = useMemo(() => {
        const combined = [...localEvents, ...history];
        return combined.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [history, localEvents]);

    // Filtered history based on search and type pill
    const filteredHistory = useMemo(() => {
        return sortedHistory.filter(event => {
            const matchesSearch = !searchTerm ||
                event.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (event.assignedTo && event.assignedTo.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (event.assignedBy && event.assignedBy.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (event.department && event.department.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (event.ticketNumber && event.ticketNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (event.notes && event.notes.toLowerCase().includes(searchTerm.toLowerCase()));

            if (!matchesSearch) return false;

            if (selectedTypeFilter === 'all') return true;
            if (selectedTypeFilter === 'assignments') return ['assignment', 'checkout', 'checkin'].includes(event.type);
            if (selectedTypeFilter === 'maintenance') return ['maintenance', 'audit'].includes(event.type);
            if (selectedTypeFilter === 'status') return event.type === 'status';
            if (selectedTypeFilter === 'transfers') return ['transfer', 'location'].includes(event.type);

            return event.type === selectedTypeFilter;
        });
    }, [sortedHistory, searchTerm, selectedTypeFilter]);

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

    const formatRelativeTime = (dateString: string) => {
        try {
            const date = new Date(dateString);
            const now = new Date();
            const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
            
            if (diffSeconds < 0) return 'Just now';
            if (diffSeconds < 60) return `${diffSeconds}s ago`;
            const diffMinutes = Math.floor(diffSeconds / 60);
            if (diffMinutes < 60) return `${diffMinutes}m ago`;
            const diffHours = Math.floor(diffMinutes / 60);
            if (diffHours < 24) return `${diffHours}h ago`;
            const diffDays = Math.floor(diffHours / 24);
            if (diffDays < 30) return `${diffDays}d ago`;
            const diffMonths = Math.floor(diffDays / 30);
            if (diffMonths < 12) return `${diffMonths}mo ago`;
            const diffYears = Math.floor(diffDays / 365);
            return `${diffYears}y ago`;
        } catch {
            return '';
        }
    };

    const getIcon = (type: AssetHistoryEvent['type']) => {
        switch (type) {
            case 'assignment': return '👤';
            case 'checkout': return '📤';
            case 'checkin': return '📥';
            case 'transfer': return '🏢';
            case 'status': return '🔄';
            case 'maintenance': return '🔧';
            case 'audit': return '🔍';
            case 'creation': return '✨';
            case 'update': return '✏️';
            case 'location': return '📍';
            case 'procurement': return '📦';
            default: return '📝';
        }
    };

    const getBadgeClass = (type: AssetHistoryEvent['type']) => {
        switch (type) {
            case 'assignment': return 'bg-info text-dark';
            case 'checkout': return 'bg-primary text-white';
            case 'checkin': return 'bg-secondary text-white';
            case 'transfer': return 'bg-purple text-white';
            case 'status': return 'bg-warning text-dark';
            case 'maintenance': return 'bg-danger text-white';
            case 'audit': return 'bg-teal text-white';
            case 'creation': return 'bg-success text-white';
            default: return 'bg-secondary text-white';
        }
    };

    const getConditionBadge = (condition?: string) => {
        if (!condition) return null;
        const lower = condition.toLowerCase();
        let bgClass = 'bg-secondary';
        if (lower.includes('new')) bgClass = 'bg-success';
        else if (lower.includes('excellent') || lower.includes('good')) bgClass = 'bg-info text-dark';
        else if (lower.includes('fair')) bgClass = 'bg-warning text-dark';
        else if (lower.includes('repair') || lower.includes('poor')) bgClass = 'bg-danger';

        return <span className={`badge ${bgClass} me-1`}>{condition}</span>;
    };

    const handleCreateEntry = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newEntry.description) return;

        const event: AssetHistoryEvent = {
            id: crypto.randomUUID(),
            assetId: item?.id || 'unknown',
            date: new Date().toISOString(),
            type: newEntry.type,
            description: newEntry.description,
            assignedTo: newEntry.assignedTo,
            assignedBy: newEntry.assignedBy,
            department: newEntry.department,
            location: newEntry.location,
            condition: newEntry.condition,
            ticketNumber: newEntry.ticketNumber || undefined,
            notes: newEntry.notes || undefined,
            assignmentDuration: newEntry.assignmentDuration || undefined,
            changedTo: newEntry.assignedTo
        };

        if (onAddEvent) {
            onAddEvent(event);
        }
        setLocalEvents(prev => [event, ...prev]);

        setIsAddFormOpen(false);
        setNewEntry({
            type: 'audit',
            description: '',
            assignedTo: item?.assignee || '',
            assignedBy: authUser?.name || 'Admin User',
            department: item?.department || 'Engineering',
            location: item?.location || 'HQ - Floor 2',
            condition: 'Good',
            ticketNumber: '',
            notes: '',
            assignmentDuration: 'Permanent Allocation'
        });
    };

    const handleExportCSV = () => {
        const headers = ['Date', 'Type', 'Description', 'Assigned To', 'Department', 'Assigned By', 'Location', 'Condition', 'Ticket #', 'Notes'];
        const rows = sortedHistory.map(h => [
            `"${formatDate(h.date)}"`,
            `"${h.type}"`,
            `"${(h.description || '').replace(/"/g, '""')}"`,
            `"${(h.assignedTo || h.changedTo || '').replace(/"/g, '""')}"`,
            `"${(h.department || '').replace(/"/g, '""')}"`,
            `"${(h.assignedBy || '').replace(/"/g, '""')}"`,
            `"${(h.location || '').replace(/"/g, '""')}"`,
            `"${(h.condition || '').replace(/"/g, '""')}"`,
            `"${(h.ticketNumber || '').replace(/"/g, '""')}"`,
            `"${(h.notes || '').replace(/"/g, '""')}"`
        ]);

        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `${item?.name || 'item'}_history.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="item-history-container">
            {/* 1. Item Header Overview Card */}
            {item && (
                <div className="card bg-dark border-secondary mb-3 shadow-sm">
                    <div className="card-body p-3">
                        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                            <div className="d-flex align-items-center gap-3">
                                {item.image && (
                                    <img
                                        src={item.image}
                                        alt={item.name}
                                        className="rounded border border-secondary"
                                        style={{ width: '48px', height: '48px', objectFit: 'cover' }}
                                    />
                                )}
                                <div>
                                    <div className="d-flex align-items-center gap-2">
                                        <h6 className="mb-0 fw-bold text-white fs-5">{item.name || item.seatNumber}</h6>
                                        {item.assetTag && (
                                            <span className="badge bg-secondary font-monospace">{item.assetTag}</span>
                                        )}
                                        {item.status && (
                                            <span className={`badge ${item.status === 'active' ? 'bg-success' : item.status === 'maintenance' ? 'bg-warning text-dark' : 'bg-secondary'}`}>
                                                {item.status.toUpperCase()}
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-secondary small mt-1 d-flex flex-wrap gap-3">
                                        {item.model && <span>Model: <strong className="text-light">{item.model}</strong></span>}
                                        {item.type && <span>Type: <strong className="text-light">{item.type}</strong></span>}
                                        {item.serialNumber && <span>S/N: <strong className="text-light font-monospace">{item.serialNumber}</strong></span>}
                                    </div>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="d-flex gap-2">
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-info d-flex align-items-center gap-1"
                                    onClick={() => setIsAddFormOpen(!isAddFormOpen)}
                                    title="Add Manual Audit or History Log"
                                >
                                    <span>➕</span> {isAddFormOpen ? 'Cancel' : 'Add Log Entry'}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                                    onClick={handleExportCSV}
                                    title="Export History to CSV"
                                >
                                    <span>📥</span> Export
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-light d-flex align-items-center gap-1"
                                    onClick={() => window.print()}
                                    title="Print Audit Report"
                                >
                                    <span>🖨️</span> Print
                                </button>
                            </div>
                        </div>

                        {/* Current Placement Summary Pill Row */}
                        <div className="row g-2 mt-2 pt-2 border-top border-secondary">
                            <div className="col-sm-3 col-6">
                                <div className="p-2 rounded bg-body-tertiary border border-secondary-subtle">
                                    <span className="text-secondary small d-block">🏢 Assigned Dept</span>
                                    <span className="fw-semibold text-info">{item.department || 'N/A'}</span>
                                </div>
                            </div>
                            <div className="col-sm-3 col-6">
                                <div className="p-2 rounded bg-body-tertiary border border-secondary-subtle">
                                    <span className="text-secondary small d-block">👤 Current Assignee</span>
                                    <span className="fw-semibold text-light">{item.assignee || item.assignedToId || 'Unassigned'}</span>
                                </div>
                            </div>
                            <div className="col-sm-3 col-6">
                                <div className="p-2 rounded bg-body-tertiary border border-secondary-subtle">
                                    <span className="text-secondary small d-block">📍 Location</span>
                                    <span className="fw-semibold text-light">{item.location || 'HQ'}</span>
                                </div>
                            </div>
                            <div className="col-sm-3 col-6">
                                <div className="p-2 rounded bg-body-tertiary border border-secondary-subtle">
                                    <span className="text-secondary small d-block">🕒 Total Records</span>
                                    <span className="fw-semibold text-warning">{history.length} Events</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* 2. Collapsible Form for Adding a Log / Audit Entry */}
            {isAddFormOpen && (
                <div className="card bg-dark border-info mb-3 shadow">
                    <div className="card-header bg-info bg-opacity-10 border-info text-info fw-bold py-2 d-flex justify-content-between align-items-center">
                        <span>📝 Add New Audit / History Entry</span>
                        <button type="button" className="btn-close btn-close-white small" onClick={() => setIsAddFormOpen(false)}></button>
                    </div>
                    <form onSubmit={handleCreateEntry} className="card-body p-3">
                        <div className="row g-2 mb-2">
                            <div className="col-md-4">
                                <label className="form-label small text-secondary">Event Type</label>
                                <select
                                    className="form-select form-select-sm bg-dark text-white border-secondary"
                                    value={newEntry.type}
                                    onChange={(e) => setNewEntry({ ...newEntry, type: e.target.value as any })}
                                >
                                    <option value="audit">🔍 Audit / Diagnostic</option>
                                    <option value="assignment">👤 Assignment</option>
                                    <option value="transfer">🏢 Department Transfer</option>
                                    <option value="maintenance">🔧 Maintenance / Repair</option>
                                    <option value="status">🔄 Status Change</option>
                                    <option value="location">📍 Location Move</option>
                                    <option value="checkout">📤 Check-Out</option>
                                    <option value="checkin">📥 Check-In</option>
                                </select>
                            </div>
                            <div className="col-md-4">
                                <label className="form-label small text-secondary">Assigned / Handled To</label>
                                <input
                                    type="text"
                                    className="form-control form-control-sm bg-dark text-white border-secondary"
                                    placeholder="e.g. Sarah Johnson"
                                    value={newEntry.assignedTo}
                                    onChange={(e) => setNewEntry({ ...newEntry, assignedTo: e.target.value })}
                                />
                            </div>
                            <div className="col-md-4">
                                <label className="form-label small text-secondary">Assigned By (Whom)</label>
                                <input
                                    type="text"
                                    className="form-control form-control-sm bg-dark text-white border-secondary"
                                    placeholder="e.g. Admin User"
                                    value={newEntry.assignedBy}
                                    onChange={(e) => setNewEntry({ ...newEntry, assignedBy: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="row g-2 mb-2">
                            <div className="col-md-4">
                                <label className="form-label small text-secondary">Department</label>
                                <input
                                    type="text"
                                    className="form-control form-control-sm bg-dark text-white border-secondary"
                                    placeholder="e.g. Engineering"
                                    value={newEntry.department}
                                    onChange={(e) => setNewEntry({ ...newEntry, department: e.target.value })}
                                />
                            </div>
                            <div className="col-md-4">
                                <label className="form-label small text-secondary">Location</label>
                                <input
                                    type="text"
                                    className="form-control form-control-sm bg-dark text-white border-secondary"
                                    placeholder="e.g. HQ - Floor 2"
                                    value={newEntry.location}
                                    onChange={(e) => setNewEntry({ ...newEntry, location: e.target.value })}
                                />
                            </div>
                            <div className="col-md-2">
                                <label className="form-label small text-secondary">Condition</label>
                                <select
                                    className="form-select form-select-sm bg-dark text-white border-secondary"
                                    value={newEntry.condition}
                                    onChange={(e) => setNewEntry({ ...newEntry, condition: e.target.value })}
                                >
                                    <option value="Brand New">Brand New</option>
                                    <option value="Excellent">Excellent</option>
                                    <option value="Good">Good</option>
                                    <option value="Fair">Fair</option>
                                    <option value="Needs Repair">Needs Repair</option>
                                </select>
                            </div>
                            <div className="col-md-2">
                                <label className="form-label small text-secondary">Ticket / Ref #</label>
                                <input
                                    type="text"
                                    className="form-control form-control-sm bg-dark text-white border-secondary"
                                    placeholder="REQ-102"
                                    value={newEntry.ticketNumber}
                                    onChange={(e) => setNewEntry({ ...newEntry, ticketNumber: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="mb-2">
                            <label className="form-label small text-secondary">Event Description *</label>
                            <input
                                type="text"
                                className="form-control form-control-sm bg-dark text-white border-secondary"
                                placeholder="e.g. Annual hardware audit completed, device verified in good working condition."
                                required
                                value={newEntry.description}
                                onChange={(e) => setNewEntry({ ...newEntry, description: e.target.value })}
                            />
                        </div>

                        <div className="mb-3">
                            <label className="form-label small text-secondary">Additional Notes / Accessories Details</label>
                            <textarea
                                className="form-control form-control-sm bg-dark text-white border-secondary"
                                rows={2}
                                placeholder="Notes about condition, accessories provided, cables, or diagnostic outcomes..."
                                value={newEntry.notes}
                                onChange={(e) => setNewEntry({ ...newEntry, notes: e.target.value })}
                            ></textarea>
                        </div>

                        <div className="d-flex justify-content-end gap-2">
                            <button type="button" className="btn btn-sm btn-secondary" onClick={() => setIsAddFormOpen(false)}>Cancel</button>
                            <button type="submit" className="btn btn-sm btn-info">Save History Entry</button>
                        </div>
                    </form>
                </div>
            )}

            {/* 3. Search and Type Filter Bar */}
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <div className="d-flex flex-wrap gap-1">
                    <button
                        type="button"
                        className={`btn btn-sm ${selectedTypeFilter === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`}
                        onClick={() => setSelectedTypeFilter('all')}
                    >
                        All ({sortedHistory.length})
                    </button>
                    <button
                        type="button"
                        className={`btn btn-sm ${selectedTypeFilter === 'assignments' ? 'btn-info text-dark' : 'btn-outline-secondary'}`}
                        onClick={() => setSelectedTypeFilter('assignments')}
                    >
                        👤 Assignments
                    </button>
                    <button
                        type="button"
                        className={`btn btn-sm ${selectedTypeFilter === 'transfers' ? 'btn-warning text-dark' : 'btn-outline-secondary'}`}
                        onClick={() => setSelectedTypeFilter('transfers')}
                    >
                        🏢 Transfers & Locations
                    </button>
                    <button
                        type="button"
                        className={`btn btn-sm ${selectedTypeFilter === 'maintenance' ? 'btn-danger' : 'btn-outline-secondary'}`}
                        onClick={() => setSelectedTypeFilter('maintenance')}
                    >
                        🔧 Maintenance & Audits
                    </button>
                </div>

                <div style={{ minWidth: '220px' }}>
                    <input
                        type="text"
                        className="form-control form-control-sm bg-dark text-white border-secondary"
                        placeholder="🔍 Filter history..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* 4. Timeline Stream of Events */}
            <div className="history-timeline">
                {filteredHistory.length === 0 ? (
                    <div className="text-center py-5 text-muted border border-secondary rounded p-4 bg-dark bg-opacity-25">
                        <div className="fs-2 mb-2">📜</div>
                        <h6>No history records matching your criteria</h6>
                        <small className="text-secondary">Try clearing filters or adding a new log entry.</small>
                    </div>
                ) : (
                    <div className="position-relative ps-4 ms-2">
                        {/* Vertical Timeline Guide Line */}
                        <div
                            className="position-absolute bg-secondary opacity-25"
                            style={{ left: '16px', top: '15px', bottom: '15px', width: '2px' }}
                        ></div>

                        <div className="d-flex flex-column gap-3">
                            {filteredHistory.map((event) => {
                                const assigneeName = event.assignedTo || event.changedTo || (event.type === 'assignment' ? event.changedTo : null);
                                const isDepartmentTransfer = event.fromDepartment && event.department && event.fromDepartment !== event.department;
                                const isAssigneeReassignment = event.changedFrom && event.changedTo && event.changedFrom !== event.changedTo;
                                const isLocationMove = event.fromLocation && event.location && event.fromLocation !== event.location;

                                return (
                                    <div key={event.id} className="position-relative">
                                        {/* Timeline Node Icon Circle */}
                                        <div
                                            className="position-absolute rounded-circle d-flex align-items-center justify-content-center shadow"
                                            style={{
                                                left: '-32px',
                                                top: '12px',
                                                width: '34px',
                                                height: '34px',
                                                fontSize: '1.05rem',
                                                backgroundColor: 'var(--color-bg-secondary, #181b21)',
                                                border: '2px solid var(--color-border, #3b4252)',
                                                zIndex: 2
                                            }}
                                            title={event.type}
                                        >
                                            {getIcon(event.type)}
                                        </div>

                                        {/* Event Card */}
                                        <div className="card bg-dark border-secondary shadow-sm hover-shadow transition">
                                            <div className="card-body p-3">
                                                {/* Header: Badge, Date, Relative time, Ticket # */}
                                                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                                                    <div className="d-flex align-items-center gap-2">
                                                        <span className={`badge ${getBadgeClass(event.type)} fw-semibold`}>
                                                            {event.type.toUpperCase()}
                                                        </span>
                                                        {event.ticketNumber && (
                                                            <span className="badge bg-secondary-subtle text-info-emphasis border border-info-subtle font-monospace small">
                                                                🎫 {event.ticketNumber}
                                                            </span>
                                                        )}
                                                        {event.condition && getConditionBadge(event.condition)}
                                                    </div>
                                                    <div className="text-secondary small d-flex align-items-center gap-2">
                                                        <span>📅 {formatDate(event.date)}</span>
                                                        <span className="badge bg-dark border border-secondary text-secondary">
                                                            {formatRelativeTime(event.date)}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Event Title */}
                                                <h6 className="mb-2 fw-bold text-white fs-6">
                                                    {event.description}
                                                </h6>

                                                {/* Key Assignment & Tracking Details Grid */}
                                                <div className="row g-2 mt-1 mb-2">
                                                    {/* Department Card */}
                                                    <div className="col-sm-6 col-md-3">
                                                        <div className="p-2 rounded bg-dark border border-secondary-subtle" style={{ minHeight: '60px' }}>
                                                            <div className="text-secondary small d-flex align-items-center gap-1">
                                                                <span>🏢</span>
                                                                <span>Department:</span>
                                                            </div>
                                                            <div className="fw-semibold text-info mt-1 text-truncate">
                                                                {isDepartmentTransfer ? (
                                                                    <span>
                                                                        <span className="text-secondary text-decoration-line-through">{event.fromDepartment}</span>
                                                                        <span className="text-light mx-1">➔</span>
                                                                        <span className="text-info">{event.department}</span>
                                                                    </span>
                                                                ) : (
                                                                    event.department || item?.department || 'Operations'
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Assigned To Card */}
                                                    <div className="col-sm-6 col-md-3">
                                                        <div className="p-2 rounded bg-dark border border-secondary-subtle" style={{ minHeight: '60px' }}>
                                                            <div className="text-secondary small d-flex align-items-center gap-1">
                                                                <span>👤</span>
                                                                <span>Assigned To:</span>
                                                            </div>
                                                            <div className="fw-semibold text-light mt-1 text-truncate">
                                                                {isAssigneeReassignment ? (
                                                                    <span>
                                                                        <span className="text-secondary text-decoration-line-through">{event.changedFrom}</span>
                                                                        <span className="text-light mx-1">➔</span>
                                                                        <span className="text-success">{event.changedTo}</span>
                                                                    </span>
                                                                ) : (
                                                                    assigneeName || 'Unassigned'
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Assigned By Card (Whom assigned it) */}
                                                    <div className="col-sm-6 col-md-3">
                                                        <div className="p-2 rounded bg-dark border border-secondary-subtle" style={{ minHeight: '60px' }}>
                                                            <div className="text-secondary small d-flex align-items-center gap-1">
                                                                <span>👮</span>
                                                                <span>Assigned By:</span>
                                                            </div>
                                                            <div className="fw-semibold text-warning mt-1 text-truncate">
                                                                {event.assignedBy || 'Admin User'}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Location Placement Card */}
                                                    <div className="col-sm-6 col-md-3">
                                                        <div className="p-2 rounded bg-dark border border-secondary-subtle" style={{ minHeight: '60px' }}>
                                                            <div className="text-secondary small d-flex align-items-center gap-1">
                                                                <span>📍</span>
                                                                <span>Location:</span>
                                                            </div>
                                                            <div className="fw-semibold text-light mt-1 text-truncate">
                                                                {isLocationMove ? (
                                                                    <span>
                                                                        <span className="text-secondary text-decoration-line-through">{event.fromLocation}</span>
                                                                        <span className="text-light mx-1">➔</span>
                                                                        <span className="text-info">{event.location}</span>
                                                                    </span>
                                                                ) : (
                                                                    event.location || item?.location || 'HQ'
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* More Details (Assignment Duration, Return Date, Sign-off) */}
                                                {(event.assignmentDuration || event.expectedReturnDate || event.acknowledgedBy) && (
                                                    <div className="d-flex flex-wrap gap-3 small text-secondary p-2 rounded bg-body-tertiary border border-secondary-subtle mb-2">
                                                        {event.assignmentDuration && (
                                                            <div>
                                                                <span className="text-secondary">Type: </span>
                                                                <strong className="text-light">{event.assignmentDuration}</strong>
                                                            </div>
                                                        )}
                                                        {event.expectedReturnDate && (
                                                            <div>
                                                                <span className="text-secondary">Due / Return Date: </span>
                                                                <strong className="text-warning">{new Date(event.expectedReturnDate).toLocaleDateString()}</strong>
                                                            </div>
                                                        )}
                                                        {event.acknowledgedBy && (
                                                            <div>
                                                                <span className="text-secondary">Sign-off: </span>
                                                                <strong className="text-success">✍️ {event.acknowledgedBy}</strong>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Notes / Comments Callout Box */}
                                                {event.notes && (
                                                    <div className="p-2 rounded bg-secondary bg-opacity-10 border-start border-3 border-info text-light small mt-2">
                                                        <div className="text-info fw-semibold mb-1 d-flex align-items-center gap-1">
                                                            <span>💬</span> Notes & Specifications:
                                                        </div>
                                                        <span className="text-secondary">{event.notes}</span>
                                                    </div>
                                                )}

                                                {/* 📜 Signed Delivery / Handover Document Attachment */}
                                                {event.documentUrl && (
                                                    <div className="mt-2 p-2 rounded bg-dark border border-info border-opacity-50 d-flex align-items-center justify-content-between flex-wrap gap-2">
                                                        <div className="d-flex align-items-center gap-2">
                                                            <span className="badge bg-success">✓ Signed Proof Attached</span>
                                                            <span className="small text-white fw-medium font-monospace">
                                                                📜 {event.documentName || 'Official Delivery Slip'}
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-outline-info py-0 px-2 small fw-semibold"
                                                            onClick={() => setViewingDoc({ url: event.documentUrl!, name: event.documentName })}
                                                        >
                                                            👁️ View Document
                                                        </button>
                                                    </div>
                                                )}

                                                {/* Legacy Diff Block for simple updates */}
                                                {!isAssigneeReassignment && (event.changedFrom || event.changedTo) && !event.assignedTo && (
                                                    <div className="small text-muted p-2 rounded bg-opacity-10 bg-secondary mt-2">
                                                        {event.changedFrom && (
                                                            <div className="d-flex align-items-center gap-2">
                                                                <span className="text-danger">From:</span> {event.changedFrom}
                                                            </div>
                                                        )}
                                                        {event.changedTo && (
                                                            <div className="d-flex align-items-center gap-2">
                                                                <span className="text-success">To:</span> {event.changedTo}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* Document Viewer Modal */}
            <DocumentViewerModal
                isOpen={!!viewingDoc}
                onClose={() => setViewingDoc(null)}
                documentUrl={viewingDoc?.url || null}
                documentName={viewingDoc?.name}
                assetInfo={item ? {
                    name: item.name || '',
                    assetTag: item.assetTag || item.tag || '',
                    assignee: item.assignee
                } : undefined}
            />
        </div>
    );
};

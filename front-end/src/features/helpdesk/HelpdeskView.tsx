import React, { useState, useEffect, useRef } from 'react';
import { apiClient } from '../../api/apiClient';
import { authService } from '../../api/authService';
import type { Ticket, TicketMessage, HelpdeskStats } from '../../types';
import { useAuth } from '../../providers/AuthContext';
import { DocumentViewerModal } from '../../components/shared/DocumentViewerModal';

export const HelpdeskView: React.FC = () => {
    const { user: authUser } = useAuth();
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [stats, setStats] = useState<HelpdeskStats | null>(null);
    const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [viewingDoc, setViewingDoc] = useState<{ url: string; name?: string } | null>(null);

    // Filters
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');

    // Agent Reply / Note
    const [replyType, setReplyType] = useState<'public' | 'internal'>('public');
    const [replyText, setReplyText] = useState('');
    const [isSending, setIsSending] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Resolution Modal
    const [showResolveModal, setShowResolveModal] = useState(false);
    const [resolutionSummary, setResolutionSummary] = useState('');
    const [isResolving, setIsResolving] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);

    const isImageAttachment = (url?: string, name?: string) => {
        if (!url) return false;
        const lower = (name || url).toLowerCase();
        return lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || lower.endsWith('.gif') || url.startsWith('data:image/');
    };

    const loadTicketsAndStats = async (forceAuth = false) => {
        setIsLoading(true);
        setFetchError(null);
        try {
            if (forceAuth) {
                await authService.ensureValidAdminToken(true);
            }
            const [tktList, statsData] = await Promise.all([
                apiClient.helpdesk.getTickets({
                    search: search.trim() || undefined,
                    status: statusFilter || undefined,
                    priority: priorityFilter || undefined,
                    category: categoryFilter || undefined
                }),
                apiClient.helpdesk.getStats().catch((err) => {
                    console.warn('Failed to load stats:', err);
                    return null;
                })
            ]);
            setTickets(tktList);
            if (statsData) setStats(statsData);

            if (selectedTicket) {
                const refreshed = tktList.find(t => t.id === selectedTicket.id);
                if (refreshed) setSelectedTicket(refreshed);
                else if (tktList.length > 0) setSelectedTicket(tktList[0]);
            } else if (tktList.length > 0) {
                setSelectedTicket(tktList[0]);
            }
        } catch (err: any) {
            console.error('Failed to load helpdesk data:', err);
            setFetchError(err.message || 'Failed to connect to IT helpdesk server.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const init = async () => {
            if (!authService.getToken()) {
                await authService.ensureValidAdminToken(true);
            }
            loadTicketsAndStats();
        };
        init();
    }, [statusFilter, priorityFilter, categoryFilter]);

    useEffect(() => {
        if (selectedTicket) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [selectedTicket?.messages]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        loadTicketsAndStats();
    };

    const handleSendAgentMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTicket || !replyText.trim()) return;

        setIsSending(true);
        try {
            const isInternal = replyType === 'internal';
            const newMsg = await apiClient.helpdesk.sendMessage(
                selectedTicket.id,
                replyText.trim(),
                isInternal
            );

            const updated: Ticket = {
                ...selectedTicket,
                status: (selectedTicket.status === 'New' && !isInternal) ? 'InProgress' : selectedTicket.status,
                messages: [...selectedTicket.messages, newMsg]
            };

            setSelectedTicket(updated);
            setTickets(tickets.map(t => t.id === updated.id ? updated : t));
            setReplyText('');
        } catch (err: any) {
            alert('Failed to send message: ' + (err.message || 'Unknown error'));
        } finally {
            setIsSending(false);
        }
    };

    const handleUpdateStatus = async (newStatus: string) => {
        if (!selectedTicket) return;
        try {
            const updated = await apiClient.helpdesk.updateTicket(selectedTicket.id, {
                status: newStatus,
                assigneeName: authUser?.name || 'IT Agent'
            });
            setSelectedTicket(updated);
            setTickets(tickets.map(t => t.id === updated.id ? updated : t));
            loadTicketsAndStats();
        } catch (err: any) {
            alert('Failed to update status: ' + (err.message || 'Unknown error'));
        }
    };

    const handleAssignToMe = async () => {
        if (!selectedTicket || !authUser) return;
        try {
            const updated = await apiClient.helpdesk.updateTicket(selectedTicket.id, {
                assigneeId: authUser.id,
                assigneeName: authUser.name,
                status: selectedTicket.status === 'New' ? 'InProgress' : selectedTicket.status
            });
            setSelectedTicket(updated);
            setTickets(tickets.map(t => t.id === updated.id ? updated : t));
        } catch (err: any) {
            alert('Failed to assign ticket: ' + (err.message || 'Unknown error'));
        }
    };

    const handleConfirmResolve = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTicket) return;

        setIsResolving(true);
        try {
            const updated = await apiClient.helpdesk.updateTicket(selectedTicket.id, {
                status: 'Resolved',
                resolutionSummary: resolutionSummary.trim() || 'Issue marked as resolved by IT support.'
            });
            setSelectedTicket(updated);
            setTickets(tickets.map(t => t.id === updated.id ? updated : t));
            setShowResolveModal(false);
            setResolutionSummary('');
            loadTicketsAndStats();
        } catch (err: any) {
            alert('Failed to resolve ticket: ' + (err.message || 'Unknown error'));
        } finally {
            setIsResolving(false);
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'New': return <span className="badge bg-primary bg-opacity-75">New</span>;
            case 'InProgress': return <span className="badge bg-info text-dark">In Progress</span>;
            case 'WaitingOnUser': return <span className="badge bg-warning text-dark">Waiting on User</span>;
            case 'Resolved': return <span className="badge bg-success">Resolved</span>;
            case 'Closed': return <span className="badge bg-secondary">Closed</span>;
            default: return <span className="badge bg-dark">{status}</span>;
        }
    };

    const getPriorityBadge = (priority: string) => {
        switch (priority) {
            case 'Critical': return <span className="badge bg-danger">Critical</span>;
            case 'High': return <span className="badge bg-danger bg-opacity-75">High</span>;
            case 'Medium': return <span className="badge bg-primary bg-opacity-50">Medium</span>;
            default: return <span className="badge bg-secondary">Low</span>;
        }
    };

    return (
        <div className="d-flex flex-column h-100 p-3 text-white">
            {/* Header & KPI Metrics */}
            <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                    <h4 className="fw-bold mb-0 d-flex align-items-center">
                        <span className="me-2">🎧</span> IT Service Desk &amp; Support Console
                    </h4>
                    <span className="text-secondary small">Manage employee requests, triage hardware issues, and communicate with users</span>
                </div>
                <button className="btn btn-outline-secondary btn-sm" onClick={() => loadTicketsAndStats(true)}>
                    🔄 Refresh Queue
                </button>
            </div>

            {/* KPI Cards */}
            {stats && (
                <div className="row g-2 mb-3">
                    <div className="col-6 col-md-2">
                        <div className="card bg-dark border-secondary p-2 text-center shadow-sm">
                            <span className="text-secondary" style={{ fontSize: '0.7rem' }}>TOTAL TICKETS</span>
                            <span className="fs-5 fw-bold text-white">{stats.totalTickets}</span>
                        </div>
                    </div>
                    <div className="col-6 col-md-2">
                        <div className="card bg-dark border-secondary p-2 text-center shadow-sm">
                            <span className="text-secondary" style={{ fontSize: '0.7rem' }}>OPEN / ACTIVE</span>
                            <span className="fs-5 fw-bold text-primary">{stats.openTickets}</span>
                        </div>
                    </div>
                    <div className="col-6 col-md-2">
                        <div className="card bg-dark border-secondary p-2 text-center shadow-sm">
                            <span className="text-secondary" style={{ fontSize: '0.7rem' }}>UNASSIGNED</span>
                            <span className="fs-5 fw-bold text-danger">{stats.unassignedTickets}</span>
                        </div>
                    </div>
                    <div className="col-6 col-md-2">
                        <div className="card bg-dark border-secondary p-2 text-center shadow-sm">
                            <span className="text-secondary" style={{ fontSize: '0.7rem' }}>WAITING ON USER</span>
                            <span className="fs-5 fw-bold text-warning">{stats.waitingOnUserTickets}</span>
                        </div>
                    </div>
                    <div className="col-6 col-md-2">
                        <div className="card bg-dark border-secondary p-2 text-center shadow-sm">
                            <span className="text-secondary" style={{ fontSize: '0.7rem' }}>RESOLVED / CLOSED</span>
                            <span className="fs-5 fw-bold text-success">{stats.resolvedTickets}</span>
                        </div>
                    </div>
                    <div className="col-6 col-md-2">
                        <div className="card bg-dark border-secondary p-2 text-center shadow-sm">
                            <span className="text-secondary" style={{ fontSize: '0.7rem' }}>CSAT RATING</span>
                            <span className="fs-5 fw-bold text-warning">⭐ {stats.averageRating > 0 ? stats.averageRating : 'N/A'}</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Filters Toolbar */}
            <div className="card bg-dark border-secondary p-3 mb-3 shadow-sm">
                <form onSubmit={handleSearchSubmit} className="row g-2 align-items-center">
                    <div className="col-12 col-md-4">
                        <div className="input-group input-group-sm">
                            <span className="input-group-text bg-dark border-secondary text-secondary">🔍</span>
                            <input
                                type="text"
                                className="form-control bg-dark border-secondary text-white"
                                placeholder="Search ticket #, subject, employee, asset tag..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="col-6 col-md-2">
                        <select
                            className="form-select form-select-sm bg-dark border-secondary text-white"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="">All Statuses</option>
                            <option value="New">New</option>
                            <option value="InProgress">In Progress</option>
                            <option value="WaitingOnUser">Waiting on User</option>
                            <option value="Resolved">Resolved</option>
                            <option value="Closed">Closed</option>
                        </select>
                    </div>
                    <div className="col-6 col-md-2">
                        <select
                            className="form-select form-select-sm bg-dark border-secondary text-white"
                            value={priorityFilter}
                            onChange={(e) => setPriorityFilter(e.target.value)}
                        >
                            <option value="">All Priorities</option>
                            <option value="Critical">Critical</option>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>
                    </div>
                    <div className="col-6 col-md-2">
                        <select
                            className="form-select form-select-sm bg-dark border-secondary text-white"
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                        >
                            <option value="">All Categories</option>
                            <option value="Hardware">Hardware</option>
                            <option value="Software">Software</option>
                            <option value="Network">Network</option>
                            <option value="Access">Access</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>
                    <div className="col-12 col-md-2 d-flex gap-2">
                        <button type="submit" className="btn btn-primary btn-sm w-100">
                            Apply
                        </button>
                        {(search || statusFilter || priorityFilter || categoryFilter) && (
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                onClick={() => {
                                    setSearch('');
                                    setStatusFilter('');
                                    setPriorityFilter('');
                                    setCategoryFilter('');
                                }}
                            >
                                Reset
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* Split Screen Queue & Detail Pane */}
            <div className="row g-3 flex-grow-1 overflow-hidden" style={{ minHeight: '520px' }}>
                {/* Left Pane: Ticket Queue */}
                <div className="col-12 col-lg-5 col-xl-4 d-flex flex-column h-100">
                    <div className="card bg-dark border-secondary h-100 d-flex flex-column shadow-sm overflow-hidden">
                        <div className="card-header border-secondary py-2 px-3 bg-dark bg-opacity-75 d-flex justify-content-between align-items-center">
                            <span className="small fw-semibold text-secondary">TICKET QUEUE ({tickets.length})</span>
                        </div>
                        <div className="card-body p-2 flex-grow-1 overflow-auto">
                            {isLoading ? (
                                <div className="text-center py-5">
                                    <div className="spinner-border spinner-border-sm text-primary" role="status"></div>
                                </div>
                            ) : fetchError ? (
                                <div className="p-3 text-center">
                                    <div className="alert alert-warning py-2 px-3 small mb-2 text-start">
                                        ⚠️ {fetchError}
                                    </div>
                                    <button
                                        className="btn btn-primary btn-sm w-100"
                                        onClick={() => loadTicketsAndStats(true)}
                                    >
                                        🔑 Reconnect Admin Session &amp; Retry
                                    </button>
                                </div>
                            ) : tickets.length === 0 ? (
                                <div className="text-center py-5 text-secondary small">
                                    <p className="mb-2">No tickets found matching the criteria.</p>
                                    <button
                                        className="btn btn-outline-secondary btn-sm"
                                        onClick={() => loadTicketsAndStats(true)}
                                    >
                                        🔄 Sync Live Queue
                                    </button>
                                </div>
                            ) : (
                                <div className="d-flex flex-column gap-2">
                                    {tickets.map(ticket => {
                                        const isSelected = selectedTicket?.id === ticket.id;
                                        return (
                                            <div
                                                key={ticket.id}
                                                className={`card bg-dark border p-2 cursor-pointer transition-all ${isSelected ? 'border-primary ring-1' : 'border-secondary'}`}
                                                style={{ cursor: 'pointer', borderRadius: '8px' }}
                                                onClick={() => setSelectedTicket(ticket)}
                                            >
                                                <div className="d-flex justify-content-between align-items-center mb-1">
                                                    <span className="small fw-mono text-info fw-bold">{ticket.ticketNumber}</span>
                                                    <div className="d-flex gap-1">
                                                        {getStatusBadge(ticket.status)}
                                                        {getPriorityBadge(ticket.priority)}
                                                    </div>
                                                </div>
                                                <div className="fw-semibold text-white small text-truncate mb-1">
                                                    {ticket.subject}
                                                </div>
                                                <div className="d-flex justify-content-between align-items-center text-secondary" style={{ fontSize: '0.72rem' }}>
                                                    <span>👤 {ticket.requesterName}</span>
                                                    <span>{new Date(ticket.createdAt).toLocaleDateString()}</span>
                                                </div>
                                                {ticket.assetTag && (
                                                    <div className="mt-1">
                                                        <span className="badge bg-secondary bg-opacity-25 text-info" style={{ fontSize: '0.65rem' }}>
                                                            💻 {ticket.assetTag}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Pane: Selected Ticket Console & Conversation */}
                <div className="col-12 col-lg-7 col-xl-8 d-flex flex-column h-100">
                    {selectedTicket ? (
                        <div className="card bg-dark border-secondary h-100 d-flex flex-column shadow-sm overflow-hidden">
                            {/* Ticket Detail Header */}
                            <div className="card-header border-secondary p-3 bg-dark bg-opacity-75">
                                <div className="d-flex justify-content-between align-items-start mb-2">
                                    <div>
                                        <div className="d-flex align-items-center gap-2 mb-1">
                                            <span className="fs-5 fw-bold text-white">{selectedTicket.subject}</span>
                                            <span className="badge bg-dark border border-secondary text-info fw-mono">
                                                {selectedTicket.ticketNumber}
                                            </span>
                                        </div>
                                        <div className="text-secondary small d-flex flex-wrap gap-3">
                                            <span><strong>Requester:</strong> {selectedTicket.requesterName} ({selectedTicket.requesterEmail})</span>
                                            <span><strong>Dept:</strong> {selectedTicket.requesterDepartment || 'General'}</span>
                                            <span><strong>Category:</strong> {selectedTicket.category}</span>
                                        </div>
                                    </div>
                                    <div className="d-flex align-items-center gap-2">
                                        {getStatusBadge(selectedTicket.status)}
                                        {getPriorityBadge(selectedTicket.priority)}
                                    </div>
                                </div>

                                {/* Linked Hardware Asset Quick Card */}
                                {selectedTicket.assetTag && (
                                    <div className="alert alert-dark border-secondary py-2 px-3 mb-2 small d-flex justify-content-between align-items-center">
                                        <div className="d-flex align-items-center gap-2">
                                            <span className="fs-5">💻</span>
                                            <div>
                                                <strong>Linked Asset:</strong> {selectedTicket.assetTag} - {selectedTicket.assetName}
                                            </div>
                                        </div>
                                        <span className="badge bg-primary bg-opacity-25 text-primary">In AssetFlow Inventory</span>
                                    </div>
                                )}

                                {/* Action Toolbar */}
                                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top border-secondary small">
                                    <div className="d-flex align-items-center gap-2">
                                        <span className="text-secondary">Assigned:</span>
                                        <strong className="text-white">{selectedTicket.assigneeName || 'Unassigned'}</strong>
                                        {(!selectedTicket.assigneeId || selectedTicket.assigneeName !== authUser?.name) && (
                                            <button className="btn btn-outline-primary btn-sm py-0 px-2" onClick={handleAssignToMe}>
                                                Assign to Me
                                            </button>
                                        )}
                                    </div>

                                    <div className="d-flex align-items-center gap-2">
                                        <span className="text-secondary">Set Status:</span>
                                        <select
                                            className="form-select form-select-sm bg-dark border-secondary text-white py-0"
                                            style={{ width: 'auto' }}
                                            value={selectedTicket.status}
                                            onChange={(e) => handleUpdateStatus(e.target.value)}
                                        >
                                            <option value="New">New</option>
                                            <option value="InProgress">In Progress</option>
                                            <option value="WaitingOnUser">Waiting on User</option>
                                            <option value="Resolved">Resolved</option>
                                            <option value="Closed">Closed</option>
                                        </select>

                                        {selectedTicket.status !== 'Resolved' && selectedTicket.status !== 'Closed' && (
                                            <button
                                                className="btn btn-success btn-sm py-0 px-3 fw-semibold"
                                                onClick={() => setShowResolveModal(true)}
                                            >
                                                ✅ Resolve Ticket
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Chat & Notes Conversation Thread */}
                            <div className="card-body p-3 flex-grow-1 overflow-auto" style={{ backgroundColor: '#090d16' }}>
                                <div className="d-flex flex-column gap-3">
                                    {selectedTicket.messages.map((msg: TicketMessage) => {
                                        const isAgent = msg.senderRole === 'Agent';
                                        const isSystem = msg.senderRole === 'System';
                                        const isInternal = msg.isInternal;

                                        if (isSystem) {
                                            return (
                                                <div key={msg.id} className="text-center my-1">
                                                    <span className="badge bg-dark border border-secondary text-secondary py-1 px-3 fw-normal small">
                                                        ⚙️ {msg.body} • {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                            );
                                        }

                                        return (
                                            <div
                                                key={msg.id}
                                                className={`d-flex flex-column ${isAgent ? 'align-items-end' : 'align-items-start'}`}
                                            >
                                                <div className="d-flex align-items-center gap-2 mb-1 px-1">
                                                    <span className={`small fw-semibold ${isInternal ? 'text-warning' : isAgent ? 'text-info' : 'text-secondary'}`}>
                                                        {isInternal ? '🔒 Internal Note (IT Team)' : isAgent ? `🎧 ${msg.senderName} (You/Agent)` : `👤 ${msg.senderName} (Employee)`}
                                                    </span>
                                                    <span className="text-secondary" style={{ fontSize: '0.7rem' }}>
                                                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>

                                                <div
                                                    className={`p-3 rounded-3 shadow-sm ${
                                                        isInternal
                                                            ? 'bg-warning bg-opacity-10 border border-warning text-warning'
                                                            : isAgent
                                                            ? 'bg-primary text-white'
                                                            : 'bg-dark border border-secondary text-white'
                                                    }`}
                                                    style={{
                                                        maxWidth: '80%',
                                                        whiteSpace: 'pre-wrap',
                                                        wordBreak: 'break-word'
                                                    }}
                                                >
                                                    {isInternal && (
                                                        <div className="small fw-bold mb-1 border-bottom border-warning border-opacity-25 pb-1">
                                                            🔒 INTERNAL NOTE (Hidden from Employee)
                                                        </div>
                                                    )}

                                                    {msg.body}

                                                    {msg.attachmentUrl && (
                                                        <div className="mt-2 pt-2 border-top border-white border-opacity-25">
                                                            {isImageAttachment(msg.attachmentUrl, msg.attachmentName) ? (
                                                                <div
                                                                    className="rounded border border-secondary overflow-hidden bg-black bg-opacity-50 shadow-sm"
                                                                    style={{ maxWidth: '280px', cursor: 'pointer' }}
                                                                    onClick={() => setViewingDoc({ url: msg.attachmentUrl!, name: msg.attachmentName || 'Ticket Attachment' })}
                                                                    title="Click to view full image"
                                                                >
                                                                    <img
                                                                        src={msg.attachmentUrl}
                                                                        alt={msg.attachmentName || 'Attachment preview'}
                                                                        className="w-100 d-block"
                                                                        style={{ maxHeight: '180px', objectFit: 'contain' }}
                                                                        onError={(e) => {
                                                                            (e.target as HTMLElement).style.display = 'none';
                                                                        }}
                                                                    />
                                                                    <div className="p-1 px-2 bg-dark bg-opacity-75 d-flex justify-content-between align-items-center text-white small">
                                                                        <span className="text-truncate small" style={{ maxWidth: '200px' }}>
                                                                            📷 {msg.attachmentName || 'View Image'}
                                                                        </span>
                                                                        <span className="badge bg-secondary py-0">Zoom 🔍</span>
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setViewingDoc({ url: msg.attachmentUrl!, name: msg.attachmentName || 'Ticket Attachment' })}
                                                                    className="btn btn-sm btn-dark bg-opacity-50 text-white border-0 text-decoration-none d-inline-flex align-items-center"
                                                                >
                                                                    <span className="me-1">📎</span>
                                                                    <span className="small text-truncate" style={{ maxWidth: '240px' }}>
                                                                        {msg.attachmentName || 'View Attachment'}
                                                                    </span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <div ref={messagesEndRef} />
                                </div>
                            </div>

                            {/* CSAT Feedback Banner if present */}
                            {selectedTicket.rating && (
                                <div className="px-3 py-2 bg-dark border-top border-secondary text-warning small d-flex justify-content-between align-items-center">
                                    <span>
                                        ⭐ <strong>Employee CSAT Rating:</strong> {selectedTicket.rating} / 5 Stars
                                        {selectedTicket.feedbackComment && ` — "${selectedTicket.feedbackComment}"`}
                                    </span>
                                    <span className="badge bg-success">Resolution Confirmed</span>
                                </div>
                            )}

                            {/* Agent Reply Bar */}
                            <div className="card-footer border-secondary p-3 bg-dark">
                                {selectedTicket.status === 'Closed' && (
                                    <div className="alert alert-secondary py-2 px-3 mb-2 small d-flex justify-content-between align-items-center">
                                        <span>🔒 This ticket is closed. Replying will automatically reopen it for the user.</span>
                                        <button
                                            type="button"
                                            className="btn btn-outline-warning btn-sm py-0 px-2 fw-semibold"
                                            onClick={() => handleUpdateStatus('InProgress')}
                                        >
                                            🔓 Reopen Ticket
                                        </button>
                                    </div>
                                )}
                                <div className="d-flex align-items-center gap-2 mb-2">
                                    <button
                                        type="button"
                                        className={`btn btn-sm py-1 px-3 fw-semibold ${replyType === 'public' ? 'btn-primary' : 'btn-outline-secondary'}`}
                                        onClick={() => setReplyType('public')}
                                    >
                                        💬 Public Reply to User
                                    </button>
                                    <button
                                        type="button"
                                        className={`btn btn-sm py-1 px-3 fw-semibold ${replyType === 'internal' ? 'btn-warning text-dark' : 'btn-outline-secondary'}`}
                                        onClick={() => setReplyType('internal')}
                                    >
                                        🔒 Internal Note (IT Only)
                                    </button>
                                </div>

                                <form onSubmit={handleSendAgentMessage} className="d-flex gap-2">
                                    <input
                                        type="text"
                                        className={`form-control bg-dark border-secondary text-white ${replyType === 'internal' ? 'border-warning' : ''}`}
                                        placeholder={
                                            replyType === 'internal'
                                                ? 'Add private technical note visible only to IT agents...'
                                                : 'Reply to employee with update, troubleshooting instructions...'
                                        }
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        disabled={isSending}
                                    />
                                    <button
                                        type="submit"
                                        className={`btn fw-semibold px-4 ${replyType === 'internal' ? 'btn-warning text-dark' : 'btn-primary'}`}
                                        disabled={isSending || !replyText.trim()}
                                    >
                                        {isSending ? 'Sending...' : replyType === 'internal' ? 'Post Note' : 'Send'}
                                    </button>
                                </form>
                            </div>
                        </div>
                    ) : (
                        <div className="card bg-dark border-secondary h-100 d-flex align-items-center justify-content-center text-secondary">
                            <div className="text-center">
                                <span className="fs-1">📂</span>
                                <h6 className="mt-2 text-white">Select a Ticket from the Queue</h6>
                                <p className="small">Click any ticket in the left list to view conversation, triage, and reply.</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Resolve Modal */}
            {showResolveModal && (
                <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} tabIndex={-1}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content bg-dark text-white border-secondary shadow-lg">
                            <div className="modal-header border-secondary py-3">
                                <h5 className="modal-title fw-bold">✅ Mark Ticket as Resolved</h5>
                                <button type="button" className="btn-close btn-close-white" onClick={() => setShowResolveModal(false)}></button>
                            </div>
                            <form onSubmit={handleConfirmResolve}>
                                <div className="modal-body p-4">
                                    <p className="small text-secondary mb-3">
                                        Provide a summary of how the issue was resolved. The employee will be notified and asked to confirm.
                                    </p>
                                    <div className="mb-3">
                                        <label className="form-label small text-secondary fw-semibold">RESOLUTION SUMMARY *</label>
                                        <textarea
                                            className="form-control bg-dark border-secondary text-white"
                                            rows={4}
                                            placeholder="e.g. Replaced damaged HDMI cable with new certified cable. Tested dual monitor setup at 144Hz. Screen flickering resolved."
                                            value={resolutionSummary}
                                            onChange={(e) => setResolutionSummary(e.target.value)}
                                            required
                                            autoFocus
                                        ></textarea>
                                    </div>
                                </div>
                                <div className="modal-footer border-secondary py-3">
                                    <button type="button" className="btn btn-outline-secondary" onClick={() => setShowResolveModal(false)}>
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn btn-success fw-semibold" disabled={isResolving || !resolutionSummary.trim()}>
                                        {isResolving ? 'Resolving...' : 'Confirm & Mark Resolved'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
            <DocumentViewerModal
                isOpen={!!viewingDoc}
                onClose={() => setViewingDoc(null)}
                documentUrl={viewingDoc?.url || null}
                documentName={viewingDoc?.name || 'Attachment'}
                title="Ticket Attachment Viewer"
            />
        </div>
    );
};

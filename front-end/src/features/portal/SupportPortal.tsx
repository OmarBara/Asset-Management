import React, { useState, useEffect, useRef } from 'react';
import { portalService } from '../../api/portalService';
import type { Ticket, RequesterAsset, PortalUser, TicketMessage } from '../../types';
import { DocumentViewerModal } from '../../components/shared/DocumentViewerModal';

interface SupportPortalProps {
    currentUser: PortalUser;
    onLogout: () => void;
    onBackToAdmin?: () => void;
}

export const SupportPortal: React.FC<SupportPortalProps> = ({ currentUser, onLogout, onBackToAdmin }) => {
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [myAssets, setMyAssets] = useState<RequesterAsset[]>([]);
    const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
    const [activeFilter, setActiveFilter] = useState<'all' | 'open' | 'resolved'>('all');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [viewingDoc, setViewingDoc] = useState<{ url: string; name?: string } | null>(null);

    const isImageAttachment = (url?: string, name?: string) => {
        if (!url) return false;
        const lower = (name || url).toLowerCase();
        return lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || lower.endsWith('.gif') || url.startsWith('data:image/');
    };

    // Create Modal state
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [subject, setSubject] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState<string>('Hardware');
    const [priority, setPriority] = useState<string>('Medium');
    const [selectedAssetId, setSelectedAssetId] = useState<string>('');
    const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
    const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);

    // Chat state
    const [replyText, setReplyText] = useState('');
    const [chatAttachment, setChatAttachment] = useState<File | null>(null);
    const [isSendingMessage, setIsSendingMessage] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Rating Modal state
    const [showRatingModal, setShowRatingModal] = useState(false);
    const [ratingValue, setRatingValue] = useState(5);
    const [ratingComment, setRatingComment] = useState('');
    const [isSubmittingRating, setIsSubmittingRating] = useState(false);

    // Reopen state
    const [showReopenPrompt, setShowReopenPrompt] = useState(false);
    const [reopenReason, setReopenReason] = useState('');

    const loadData = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const [tktList, assetList] = await Promise.all([
                portalService.getMyTickets(),
                portalService.getMyAssets().catch(() => [])
            ]);
            setTickets(tktList);
            setMyAssets(assetList);

            // If a ticket is currently open, refresh its data
            if (selectedTicket) {
                const refreshed = tktList.find(t => t.id === selectedTicket.id);
                if (refreshed) setSelectedTicket(refreshed);
            }
        } catch (err: any) {
            setError(err.message || 'Failed to load tickets.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        if (selectedTicket) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [selectedTicket?.messages]);

    const handleCreateTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subject.trim() || !description.trim()) return;

        setIsSubmittingTicket(true);
        try {
            let initialAttachmentUrl: string | undefined;
            let initialAttachmentName: string | undefined;

            if (attachmentFile) {
                const uploadRes = await portalService.uploadAttachment(attachmentFile);
                initialAttachmentUrl = uploadRes.url;
                initialAttachmentName = uploadRes.fileName;
            }

            const chosenAsset = myAssets.find(a => a.id === selectedAssetId);

            const newTicket = await portalService.createTicket({
                subject: subject.trim(),
                description: description.trim(),
                category,
                priority,
                assetId: chosenAsset?.id,
                assetTag: chosenAsset?.assetTag,
                assetName: chosenAsset?.name,
                initialAttachmentUrl,
                initialAttachmentName
            });

            setTickets([newTicket, ...tickets]);
            setShowCreateModal(false);
            setSubject('');
            setDescription('');
            setSelectedAssetId('');
            setAttachmentFile(null);
            setSelectedTicket(newTicket);
        } catch (err: any) {
            alert('Failed to submit ticket: ' + (err.message || 'Unknown error'));
        } finally {
            setIsSubmittingTicket(false);
        }
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTicket || (!replyText.trim() && !chatAttachment)) return;

        setIsSendingMessage(true);
        try {
            let attUrl: string | undefined;
            let attName: string | undefined;

            if (chatAttachment) {
                const uploadRes = await portalService.uploadAttachment(chatAttachment);
                attUrl = uploadRes.url;
                attName = uploadRes.fileName;
            }

            const newMsg = await portalService.sendMessage(selectedTicket.id, replyText.trim(), attUrl, attName);
            const updated = {
                ...selectedTicket,
                messages: [...selectedTicket.messages, newMsg]
            };
            setSelectedTicket(updated);
            setTickets(tickets.map(t => t.id === updated.id ? updated : t));
            setReplyText('');
            setChatAttachment(null);
        } catch (err: any) {
            alert('Could not send message: ' + (err.message || 'Unknown error'));
        } finally {
            setIsSendingMessage(false);
        }
    };

    const handleConfirmResolution = async () => {
        if (!selectedTicket) return;
        try {
            await portalService.confirmResolution(selectedTicket.id);
            const refreshed = await portalService.getTicket(selectedTicket.id);
            setSelectedTicket(refreshed);
            setTickets(tickets.map(t => t.id === refreshed.id ? refreshed : t));
            setShowRatingModal(true);
        } catch (err: any) {
            alert('Failed to confirm resolution: ' + (err.message || 'Unknown error'));
        }
    };

    const handleReopen = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTicket || !reopenReason.trim()) return;
        try {
            await portalService.reopenTicket(selectedTicket.id, reopenReason.trim());
            const refreshed = await portalService.getTicket(selectedTicket.id);
            setSelectedTicket(refreshed);
            setTickets(tickets.map(t => t.id === refreshed.id ? refreshed : t));
            setShowReopenPrompt(false);
            setReopenReason('');
        } catch (err: any) {
            alert('Failed to reopen ticket: ' + (err.message || 'Unknown error'));
        }
    };

    const handleSubmitRating = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTicket) return;
        setIsSubmittingRating(true);
        try {
            await portalService.submitFeedback(selectedTicket.id, ratingValue, ratingComment.trim());
            setShowRatingModal(false);
            setRatingComment('');
            const refreshed = await portalService.getTicket(selectedTicket.id);
            setSelectedTicket(refreshed);
            setTickets(tickets.map(t => t.id === refreshed.id ? refreshed : t));
        } catch (err: any) {
            alert('Failed to submit rating: ' + (err.message || 'Unknown error'));
        } finally {
            setIsSubmittingRating(false);
        }
    };

    const filteredTickets = tickets.filter(t => {
        if (activeFilter === 'open') return ['New', 'Assigned', 'InProgress', 'WaitingOnUser'].includes(t.status);
        if (activeFilter === 'resolved') return ['Resolved', 'Closed'].includes(t.status);
        return true;
    });

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'New': return <span className="badge bg-primary bg-opacity-75">New</span>;
            case 'InProgress': return <span className="badge bg-info text-dark">In Progress</span>;
            case 'WaitingOnUser': return <span className="badge bg-warning text-dark">Waiting on You</span>;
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
        <div className="min-vh-100 bg-dark text-white d-flex flex-column" style={{ background: '#0b1120' }}>
            {/* Top Navigation */}
            <header className="navbar navbar-expand-lg navbar-dark border-bottom border-secondary px-4 py-3 sticky-top" style={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', backdropFilter: 'blur(8px)' }}>
                <div className="container-fluid px-0">
                    <div className="d-flex align-items-center">
                        <span className="fs-3 me-2">🎫</span>
                        <div>
                            <h5 className="mb-0 fw-bold">IT Support Desk</h5>
                            <small className="text-secondary">Employee Service Portal</small>
                        </div>
                    </div>

                    <div className="d-flex align-items-center gap-3">
                        <div className="d-none d-md-flex flex-column text-end">
                            <span className="fw-semibold small">{currentUser.name}</span>
                            <span className="text-secondary" style={{ fontSize: '0.75rem' }}>{currentUser.email} • {currentUser.department || 'Staff'}</span>
                        </div>

                        <button
                            className="btn btn-primary btn-sm fw-semibold d-flex align-items-center shadow-sm"
                            onClick={() => setShowCreateModal(true)}
                        >
                            <span className="me-1">➕</span> New Ticket
                        </button>

                        {onBackToAdmin && (
                            <button
                                className="btn btn-outline-info btn-sm"
                                onClick={onBackToAdmin}
                                title="Switch to Admin Console"
                            >
                                🖥️ Admin Console
                            </button>
                        )}

                        <button
                            className="btn btn-outline-secondary btn-sm"
                            onClick={onLogout}
                            title="Sign out of Support Portal"
                        >
                            Sign Out
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="container-fluid px-4 py-4 flex-grow-1">
                {/* Stats / Quick Overview Row */}
                <div className="row g-3 mb-4">
                    <div className="col-12 col-md-4">
                        <div className="card bg-dark border-secondary p-3 shadow-sm h-100">
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <span className="text-secondary small fw-semibold">TOTAL TICKETS</span>
                                    <h3 className="mb-0 fw-bold text-white mt-1">{tickets.length}</h3>
                                </div>
                                <span className="fs-1 text-primary">📂</span>
                            </div>
                        </div>
                    </div>
                    <div className="col-12 col-md-4">
                        <div className="card bg-dark border-secondary p-3 shadow-sm h-100">
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <span className="text-secondary small fw-semibold">ACTIVE REQUESTS</span>
                                    <h3 className="mb-0 fw-bold text-warning mt-1">
                                        {tickets.filter(t => ['New', 'InProgress', 'WaitingOnUser'].includes(t.status)).length}
                                    </h3>
                                </div>
                                <span className="fs-1 text-warning">⏳</span>
                            </div>
                        </div>
                    </div>
                    <div className="col-12 col-md-4">
                        <div className="card bg-dark border-secondary p-3 shadow-sm h-100">
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <span className="text-secondary small fw-semibold">MY ASSIGNED HARDWARE</span>
                                    <h3 className="mb-0 fw-bold text-info mt-1">{myAssets.length}</h3>
                                </div>
                                <span className="fs-1 text-info">💻</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Filter Tabs & Refresh */}
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div className="btn-group" role="group">
                        <button
                            className={`btn btn-sm ${activeFilter === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`}
                            onClick={() => setActiveFilter('all')}
                        >
                            All Tickets ({tickets.length})
                        </button>
                        <button
                            className={`btn btn-sm ${activeFilter === 'open' ? 'btn-primary' : 'btn-outline-secondary'}`}
                            onClick={() => setActiveFilter('open')}
                        >
                            Active ({tickets.filter(t => ['New', 'InProgress', 'WaitingOnUser'].includes(t.status)).length})
                        </button>
                        <button
                            className={`btn btn-sm ${activeFilter === 'resolved' ? 'btn-primary' : 'btn-outline-secondary'}`}
                            onClick={() => setActiveFilter('resolved')}
                        >
                            Resolved &amp; Closed ({tickets.filter(t => ['Resolved', 'Closed'].includes(t.status)).length})
                        </button>
                    </div>

                    <button
                        className="btn btn-outline-secondary btn-sm d-flex align-items-center"
                        onClick={loadData}
                        disabled={isLoading}
                    >
                        🔄 Refresh
                    </button>
                </div>

                {/* Tickets Grid / List */}
                {isLoading ? (
                    <div className="text-center py-5">
                        <div className="spinner-border text-primary" role="status"></div>
                        <p className="mt-2 text-secondary small">Loading your IT tickets...</p>
                    </div>
                ) : error ? (
                    <div className="alert alert-danger">{error}</div>
                ) : filteredTickets.length === 0 ? (
                    <div className="card bg-dark border-secondary text-center py-5 px-3">
                        <div className="mb-3 fs-1">🎉</div>
                        <h5>No tickets found</h5>
                        <p className="text-secondary small mb-3">
                            {activeFilter === 'all'
                                ? "You haven't opened any support requests yet. Everything looks good!"
                                : 'No tickets match the selected filter.'}
                        </p>
                        <div>
                            <button className="btn btn-primary btn-sm" onClick={() => setShowCreateModal(true)}>
                                ➕ Open a New IT Ticket
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="row g-3">
                        {filteredTickets.map(ticket => (
                            <div key={ticket.id} className="col-12 col-lg-6">
                                <div
                                    className={`card bg-dark border-secondary h-100 shadow-sm cursor-pointer transition-all ${selectedTicket?.id === ticket.id ? 'border-primary ring-1 ring-primary' : ''}`}
                                    style={{ borderRadius: '12px', cursor: 'pointer' }}
                                    onClick={() => setSelectedTicket(ticket)}
                                >
                                    <div className="card-body p-3">
                                        <div className="d-flex justify-content-between align-items-start mb-2">
                                            <div className="d-flex align-items-center gap-2">
                                                <span className="badge bg-dark border border-secondary text-info fw-mono">
                                                    {ticket.ticketNumber}
                                                </span>
                                                {getStatusBadge(ticket.status)}
                                                {getPriorityBadge(ticket.priority)}
                                            </div>
                                            <small className="text-secondary">
                                                {new Date(ticket.createdAt).toLocaleDateString()}
                                            </small>
                                        </div>

                                        <h6 className="fw-bold mb-2 text-white text-truncate">{ticket.subject}</h6>
                                        <p className="text-secondary small mb-3 line-clamp-2" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                            {ticket.description}
                                        </p>

                                        <div className="d-flex justify-content-between align-items-center pt-2 border-top border-secondary small text-secondary">
                                            <div>
                                                {ticket.assetTag ? (
                                                    <span className="badge bg-secondary bg-opacity-25 text-info">
                                                        💻 {ticket.assetTag} {ticket.assetName ? `(${ticket.assetName})` : ''}
                                                    </span>
                                                ) : (
                                                    <span>Category: {ticket.category}</span>
                                                )}
                                            </div>
                                            <div className="d-flex align-items-center gap-2">
                                                <span>💬 {ticket.messages?.length || 0} messages</span>
                                                <button
                                                    className="btn btn-primary btn-sm py-0 px-2 fw-semibold"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedTicket(ticket);
                                                    }}
                                                >
                                                    View Chat →
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>

            {/* Create Ticket Modal */}
            {showCreateModal && (
                <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} tabIndex={-1}>
                    <div className="modal-dialog modal-dialog-centered modal-lg">
                        <div className="modal-content bg-dark text-white border-secondary shadow-lg">
                            <div className="modal-header border-secondary py-3">
                                <h5 className="modal-title fw-bold">🎫 Open New IT Support Ticket</h5>
                                <button type="button" className="btn-close btn-close-white" onClick={() => setShowCreateModal(false)}></button>
                            </div>
                            <form onSubmit={handleCreateTicket}>
                                <div className="modal-body p-4">
                                    <div className="mb-3">
                                        <label className="form-label small text-secondary fw-semibold">SUBJECT / ISSUE SUMMARY *</label>
                                        <input
                                            type="text"
                                            className="form-control bg-dark border-secondary text-white"
                                            placeholder="e.g. Laptop screen flickering, VPN connection dropped..."
                                            value={subject}
                                            onChange={(e) => setSubject(e.target.value)}
                                            required
                                            autoFocus
                                        />
                                    </div>

                                    <div className="row g-3 mb-3">
                                        <div className="col-12 col-md-6">
                                            <label className="form-label small text-secondary fw-semibold">CATEGORY *</label>
                                            <select
                                                className="form-select bg-dark border-secondary text-white"
                                                value={category}
                                                onChange={(e) => setCategory(e.target.value)}
                                            >
                                                <option value="Hardware">Hardware (Computer, Monitor, Peripherals)</option>
                                                <option value="Software">Software (OS, Office, Developer Tools)</option>
                                                <option value="Network">Network &amp; VPN (Wi-Fi, Ethernet, DNS)</option>
                                                <option value="Access">Account &amp; Access (Permissions, Password Reset)</option>
                                                <option value="Other">Other Request</option>
                                            </select>
                                        </div>

                                        <div className="col-12 col-md-6">
                                            <label className="form-label small text-secondary fw-semibold">PRIORITY *</label>
                                            <select
                                                className="form-select bg-dark border-secondary text-white"
                                                value={priority}
                                                onChange={(e) => setPriority(e.target.value)}
                                            >
                                                <option value="Low">Low - Minor issue / Can work around</option>
                                                <option value="Medium">Medium - Normal business request</option>
                                                <option value="High">High - Productivity impacted</option>
                                                <option value="Critical">Critical - Complete work stoppage / Outage</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Link to Employee Assigned Hardware Asset */}
                                    <div className="mb-3">
                                        <label className="form-label small text-secondary fw-semibold">
                                            RELATED HARDWARE ASSET (FROM ASSETFLOW)
                                        </label>
                                        <select
                                            className="form-select bg-dark border-secondary text-white"
                                            value={selectedAssetId}
                                            onChange={(e) => setSelectedAssetId(e.target.value)}
                                        >
                                            <option value="">None / General software or service request</option>
                                            {myAssets.map(asset => (
                                                <option key={asset.id} value={asset.id}>
                                                    {asset.name} ({asset.assetTag}) - {asset.model || 'Hardware'}
                                                </option>
                                            ))}
                                        </select>
                                        {myAssets.length === 0 && (
                                            <div className="form-text text-secondary small">
                                                No hardware assets currently assigned to your profile in AssetFlow.
                                            </div>
                                        )}
                                    </div>

                                    <div className="mb-3">
                                        <label className="form-label small text-secondary fw-semibold">DESCRIPTION &amp; STEPS TO REPRODUCE *</label>
                                        <textarea
                                            className="form-control bg-dark border-secondary text-white"
                                            rows={4}
                                            placeholder="Provide details about what happened, error messages, and what troubleshooting you already tried..."
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            required
                                        ></textarea>
                                    </div>

                                    <div className="mb-3">
                                        <label className="form-label small text-secondary fw-semibold">ATTACH SCREENSHOT / DOCUMENT (OPTIONAL)</label>
                                        <input
                                            type="file"
                                            className="form-control bg-dark border-secondary text-white"
                                            accept="image/*,.pdf,.txt,.log"
                                            onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                                        />
                                        <div className="form-text text-secondary small">
                                            Supported: Screenshots (.png, .jpg), PDFs, log files up to 20MB.
                                        </div>
                                    </div>
                                </div>
                                <div className="modal-footer border-secondary py-3">
                                    <button type="button" className="btn btn-outline-secondary" onClick={() => setShowCreateModal(false)}>
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn btn-primary fw-semibold" disabled={isSubmittingTicket}>
                                        {isSubmittingTicket ? 'Submitting...' : '🚀 Submit Ticket'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Ticket Chat & Resolution Modal / Drawer */}
            {selectedTicket && (
                <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(5px)' }} tabIndex={-1}>
                    <div className="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable" style={{ height: '88vh' }}>
                        <div className="modal-content bg-dark text-white border-secondary shadow-lg d-flex flex-column h-100">
                            {/* Drawer Header */}
                            <div className="modal-header border-secondary py-3 bg-dark bg-opacity-75">
                                <div className="d-flex align-items-center gap-2 flex-grow-1">
                                    <span className="badge bg-dark border border-secondary text-info fs-6 fw-mono">
                                        {selectedTicket.ticketNumber}
                                    </span>
                                    <h5 className="modal-title fw-bold text-white mb-0 text-truncate" style={{ maxWidth: '400px' }}>
                                        {selectedTicket.subject}
                                    </h5>
                                    {getStatusBadge(selectedTicket.status)}
                                    {getPriorityBadge(selectedTicket.priority)}
                                </div>
                                <button type="button" className="btn-close btn-close-white" onClick={() => setSelectedTicket(null)}></button>
                            </div>

                            {/* Ticket Details & Resolution Banner */}
                            <div className="border-bottom border-secondary px-4 py-2 bg-dark bg-opacity-50 small d-flex flex-wrap justify-content-between align-items-center gap-2">
                                <div className="d-flex align-items-center gap-3">
                                    <span><strong>Category:</strong> {selectedTicket.category}</span>
                                    <span><strong>Assigned IT Agent:</strong> {selectedTicket.assigneeName || 'Queued / Unassigned'}</span>
                                    {selectedTicket.assetTag && (
                                        <span className="badge bg-secondary bg-opacity-50 text-info">
                                            💻 Linked Asset: {selectedTicket.assetTag} ({selectedTicket.assetName})
                                        </span>
                                    )}
                                </div>
                                <div className="text-secondary">
                                    Created: {new Date(selectedTicket.createdAt).toLocaleString()}
                                </div>
                            </div>

                            {/* Resolution Action Banner (when Resolved) */}
                            {selectedTicket.status === 'Resolved' && (
                                <div className="alert alert-success m-3 mb-0 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 shadow-sm border-success">
                                    <div>
                                        <h6 className="fw-bold mb-1 text-success d-flex align-items-center">
                                            <span className="me-2 fs-5">🎉</span> IT Support has marked this ticket as Resolved!
                                        </h6>
                                        <p className="mb-0 small text-light">
                                            {selectedTicket.resolutionSummary
                                                ? `Resolution Note: ${selectedTicket.resolutionSummary}`
                                                : 'Please verify if the resolution solved your issue.'}
                                        </p>
                                    </div>
                                    <div className="d-flex gap-2">
                                        <button
                                            className="btn btn-success btn-sm fw-semibold shadow-sm d-flex align-items-center"
                                            onClick={handleConfirmResolution}
                                        >
                                            <span className="me-1">✅</span> Confirm &amp; Close Ticket
                                        </button>
                                        <button
                                            className="btn btn-outline-warning btn-sm"
                                            onClick={() => setShowReopenPrompt(true)}
                                        >
                                            ⚠️ Still Having Issues (Reopen)
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Reopen prompt form */}
                            {showReopenPrompt && (
                                <div className="p-3 m-3 mb-0 bg-dark border border-warning rounded">
                                    <form onSubmit={handleReopen}>
                                        <label className="form-label small text-warning fw-semibold">WHY IS THE ISSUE NOT RESOLVED? *</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm bg-dark border-secondary text-white mb-2"
                                            placeholder="Explain what is still not working..."
                                            value={reopenReason}
                                            onChange={(e) => setReopenReason(e.target.value)}
                                            required
                                            autoFocus
                                        />
                                        <div className="d-flex gap-2">
                                            <button type="submit" className="btn btn-warning btn-sm fw-semibold">
                                                Confirm Reopen
                                            </button>
                                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowReopenPrompt(false)}>
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            )}

                            {/* Chat Thread Messages Area */}
                            <div className="modal-body p-4 flex-grow-1 overflow-auto" style={{ backgroundColor: '#0f172a' }}>
                                {selectedTicket.messages.length === 0 ? (
                                    <div className="text-center py-5 text-secondary">
                                        <span>💬</span>
                                        <p className="mt-2 small">No messages yet. Initializing thread...</p>
                                    </div>
                                ) : (
                                    <div className="d-flex flex-column gap-3">
                                        {selectedTicket.messages.map((msg: TicketMessage) => {
                                            const isMe = msg.senderRole === 'Requester';
                                            const isSystem = msg.senderRole === 'System';

                                            if (isSystem) {
                                                return (
                                                    <div key={msg.id} className="text-center my-2">
                                                        <span className="badge bg-dark border border-secondary text-secondary py-1 px-3 fw-normal small">
                                                            ⚙️ {msg.body} • {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                        </span>
                                                    </div>
                                                );
                                            }

                                            return (
                                                <div
                                                    key={msg.id}
                                                    className={`d-flex flex-column ${isMe ? 'align-items-end' : 'align-items-start'}`}
                                                >
                                                    <div className="d-flex align-items-center gap-2 mb-1 px-1">
                                                        <span className="small fw-semibold text-secondary">
                                                            {isMe ? 'You' : `🎧 ${msg.senderName} (IT Support)`}
                                                        </span>
                                                        <span className="text-secondary" style={{ fontSize: '0.7rem' }}>
                                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                        </span>
                                                    </div>

                                                    <div
                                                        className={`p-3 rounded-4 shadow-sm text-white ${isMe ? 'bg-primary' : 'bg-dark border border-secondary'}`}
                                                        style={{
                                                            maxWidth: '75%',
                                                            borderBottomRightRadius: isMe ? '4px' : '16px',
                                                            borderBottomLeftRadius: !isMe ? '4px' : '16px',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word'
                                                        }}
                                                    >
                                                        {msg.body}

                                                        {/* Attachment preview / link */}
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
                                )}
                            </div>

                            {/* Chat Input Bar */}
                            {selectedTicket.status === 'Closed' ? (
                                <div className="modal-footer border-secondary p-3 bg-dark text-center justify-content-center">
                                    <div className="text-secondary small">
                                        🔒 This ticket is closed. If you experience new issues, please open a new ticket or{' '}
                                        <button
                                            className="btn btn-link btn-sm text-info p-0"
                                            onClick={() => setShowReopenPrompt(true)}
                                        >
                                            reopen this ticket
                                        </button>.
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleSendMessage} className="modal-footer border-secondary p-3 bg-dark">
                                    <div className="d-flex flex-column w-100 gap-2">
                                        {chatAttachment && (
                                            <div className="d-flex align-items-center gap-2 bg-dark border border-secondary p-2 rounded small text-info">
                                                <span>📎 {chatAttachment.name}</span>
                                                <button
                                                    type="button"
                                                    className="btn btn-link btn-sm text-danger p-0 ms-auto"
                                                    onClick={() => setChatAttachment(null)}
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        )}

                                        <div className="d-flex gap-2">
                                            <label className="btn btn-outline-secondary d-flex align-items-center cursor-pointer mb-0" title="Attach file">
                                                <span>📎</span>
                                                <input
                                                    type="file"
                                                    className="d-none"
                                                    onChange={(e) => setChatAttachment(e.target.files?.[0] || null)}
                                                />
                                            </label>

                                            <input
                                                type="text"
                                                className="form-control bg-dark border-secondary text-white"
                                                placeholder="Type your message to IT Support... (Press Enter to send)"
                                                value={replyText}
                                                onChange={(e) => setReplyText(e.target.value)}
                                                disabled={isSendingMessage}
                                            />

                                            <button
                                                type="submit"
                                                className="btn btn-primary fw-semibold d-flex align-items-center px-4"
                                                disabled={isSendingMessage || (!replyText.trim() && !chatAttachment)}
                                            >
                                                {isSendingMessage ? 'Sending...' : 'Send'}
                                            </button>
                                        </div>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* CSAT 1-5 Star Feedback Modal */}
            {showRatingModal && (
                <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(6px)' }} tabIndex={-1}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content bg-dark text-white border-secondary shadow-lg text-center p-4">
                            <div className="mb-3 fs-1">⭐</div>
                            <h4 className="fw-bold mb-1">Rate Your IT Support Experience</h4>
                            <p className="text-secondary small mb-4">
                                How satisfied are you with the resolution of ticket <strong>{selectedTicket?.ticketNumber}</strong>?
                            </p>

                            <form onSubmit={handleSubmitRating}>
                                <div className="d-flex justify-content-center gap-2 mb-4">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            className={`btn btn-lg p-2 ${ratingValue >= star ? 'text-warning' : 'text-secondary'}`}
                                            style={{ fontSize: '2rem', background: 'transparent', border: 'none' }}
                                            onClick={() => setRatingValue(star)}
                                        >
                                            ★
                                        </button>
                                    ))}
                                </div>

                                <div className="mb-3 text-start">
                                    <label className="form-label small text-secondary fw-semibold">OPTIONAL COMMENTS / FEEDBACK</label>
                                    <textarea
                                        className="form-control bg-dark border-secondary text-white"
                                        rows={3}
                                        placeholder="Share any comments about speed, communication, or service quality..."
                                        value={ratingComment}
                                        onChange={(e) => setRatingComment(e.target.value)}
                                    ></textarea>
                                </div>

                                <div className="d-flex justify-content-center gap-2">
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary"
                                        onClick={() => setShowRatingModal(false)}
                                    >
                                        Skip
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-warning fw-semibold px-4"
                                        disabled={isSubmittingRating}
                                    >
                                        {isSubmittingRating ? 'Submitting...' : 'Submit Review'}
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

import { useState, useEffect } from 'react';
import type { Asset, MasterLicense, LicenseSeat } from '../../types';
import { QRCodeTag } from '../../components/shared/QRCodeTag';
import { useAppContext } from '../../providers/AppContext';
import { generateNextAssetTag } from '../../utils/assetTagGenerator';
import { apiClient } from '../../api/apiClient';

interface AssetFormProps {
    initialData?: Asset | null;
    onSubmit: (data: Omit<Asset, 'id'>, licenseAssignments: string[]) => void;
    onCancel: () => void;
    departments: string[];
    locations: string[];
    types: string[];
    masterLicenses: MasterLicense[];
    licenseSeats: LicenseSeat[];
}

export const AssetForm = ({
    initialData,
    onSubmit,
    onCancel,
    departments,
    locations,
    types,
    masterLicenses,
    licenseSeats
}: AssetFormProps) => {
    const { state } = useAppContext();
    const { users, assets } = state;

    const [formData, setFormData] = useState<Omit<Asset, 'id'>>(() => ({
        name: initialData?.name || '',
        image: initialData?.image || 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=200',
        assetTag: initialData?.assetTag || generateNextAssetTag(assets),
        serialNumber: initialData?.serialNumber || '',
        model: initialData?.model || '',
        type: initialData?.type || types[0] || 'Laptop',
        status: initialData?.status || 'active',
        location: initialData?.location || locations[0] || '',
        purchaseCost: initialData?.purchaseCost || 0,
        currentValue: initialData?.currentValue || 0,
        assignee: initialData?.assignee || '',
        department: initialData?.department || departments[0] || 'Engineering',
        purchaseDate: initialData?.purchaseDate || new Date().toISOString().split('T')[0],
        warrantyExpiryDate: initialData?.warrantyExpiryDate || '',
        notes: initialData?.notes || '',
        assignedLicenses: initialData?.assignedLicenses || [],
        custodyDocumentUrl: initialData?.custodyDocumentUrl || '',
        custodyDocumentName: initialData?.custodyDocumentName || ''
    }));

    const [isUploadingDoc, setIsUploadingDoc] = useState(false);

    const [isCustomAssignee, setIsCustomAssignee] = useState(false);
    const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
    const [showSuccess, setShowSuccess] = useState(false);
    const [createdAsset, setCreatedAsset] = useState<Asset | null>(null);
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (initialData) {
            setFormData({
                ...initialData,
                warrantyExpiryDate: initialData.warrantyExpiryDate || '',
                notes: initialData.notes || ''
            });
            setSelectedSeats(initialData.assignedLicenses || []);
            // check if assignee is in users
            const isKnown = users.some(u => u.name.toLowerCase() === (initialData.assignee || '').toLowerCase());
            if (initialData.assignee && !isKnown) {
                setIsCustomAssignee(true);
            }
        } else {
            // For new asset creation, auto-assign next tag if not already populated
            setFormData(prev => ({
                ...prev,
                assetTag: prev.assetTag || generateNextAssetTag(assets)
            }));
        }
    }, [initialData, users, assets]);

    const handleAutoAssignTag = () => {
        const currentPrefixMatch = formData.assetTag.match(/^([A-Za-z]+[-_]?)/);
        const prefix = currentPrefixMatch ? currentPrefixMatch[1] : 'AST-';
        const nextTag = generateNextAssetTag(assets, prefix);
        setFormData(prev => ({ ...prev, assetTag: nextTag }));
        setFormError(null);
    };

    // Duplicate detection
    const isTagDuplicate = Boolean(
        formData.assetTag &&
        assets.some(a => a.id !== initialData?.id && a.assetTag.trim().toLowerCase() === formData.assetTag.trim().toLowerCase())
    );

    const isSerialDuplicate = Boolean(
        formData.serialNumber &&
        assets.some(a => a.id !== initialData?.id && a.serialNumber.trim().toLowerCase() === formData.serialNumber.trim().toLowerCase())
    );

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormError(null);
        setFormData(prev => ({
            ...prev,
            [name]: name === 'purchaseCost' || name === 'currentValue' ? Number(value) : value,
        }));
    };

    const handleAssigneeSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value;
        if (value === '__custom__') {
            setIsCustomAssignee(true);
            setFormData(prev => ({ ...prev, assignee: '' }));
        } else {
            setIsCustomAssignee(false);
            const selectedUser = users.find(u => u.name === value);
            setFormData(prev => ({
                ...prev,
                assignee: value,
                // Automatically align department if user has one
                department: selectedUser?.department && departments.includes(selectedUser.department)
                    ? selectedUser.department
                    : prev.department,
                location: selectedUser?.location && locations.includes(selectedUser.location)
                    ? selectedUser.location
                    : prev.location
            }));
        }
    };

    // Auto-depreciation calculation (Straight line over 3 years)
    const handleCalculateDepreciation = () => {
        if (!formData.purchaseCost || !formData.purchaseDate) return;
        const purchase = new Date(formData.purchaseDate);
        const now = new Date();
        const diffMonths = (now.getFullYear() - purchase.getFullYear()) * 12 + (now.getMonth() - purchase.getMonth());
        const totalUsefulMonths = 36; // 3 years standard IT hardware life
        const remainingMonths = Math.max(0, totalUsefulMonths - Math.max(0, diffMonths));
        const estimatedValue = Math.round((formData.purchaseCost * remainingMonths) / totalUsefulMonths);
        setFormData(prev => ({ ...prev, currentValue: estimatedValue }));
    };

    const handleQuickWarranty = (years: number) => {
        const baseDate = formData.purchaseDate ? new Date(formData.purchaseDate) : new Date();
        baseDate.setFullYear(baseDate.getFullYear() + years);
        setFormData(prev => ({ ...prev, warrantyExpiryDate: baseDate.toISOString().split('T')[0] }));
    };

    const addAssignmentField = () => {
        setSelectedSeats([...selectedSeats, '']);
    };

    const removeAssignmentField = (index: number) => {
        setSelectedSeats(selectedSeats.filter((_, i) => i !== index));
    };

    const handleSeatSelect = (index: number, seatId: string) => {
        const newSeats = [...selectedSeats];
        newSeats[index] = seatId;
        setSelectedSeats(newSeats);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (isTagDuplicate) {
            setFormError(`Asset Tag "${formData.assetTag}" is already assigned to another asset. Please use a unique tag.`);
            return;
        }

        if (isSerialDuplicate) {
            setFormError(`Serial Number "${formData.serialNumber}" already exists in the system.`);
            return;
        }

        const data: Omit<Asset, 'id'> = {
            ...formData,
            assignee: formData.assignee.trim(),
            assignedLicenses: selectedSeats.filter(s => s !== '')
        };

        if (!initialData) {
            const newId = crypto.randomUUID();
            const assetWithId: Asset = { ...data, id: newId };
            setCreatedAsset(assetWithId);
            setShowSuccess(true);
            onSubmit(data, selectedSeats.filter(s => s !== ''));
        } else {
            onSubmit(data, selectedSeats.filter(s => s !== ''));
        }
    };

    const handlePrint = () => {
        window.print();
    };

    if (showSuccess && createdAsset) {
        return (
            <div className="text-center py-4">
                <div className="mb-4">
                    <div className="display-4 text-success mb-2">🎉</div>
                    <h4>Asset Created Successfully!</h4>
                    <p className="text-muted">Asset is ready. You can print the QR code asset tag label below.</p>
                </div>

                <div className="d-flex justify-content-center mb-4">
                    <QRCodeTag asset={createdAsset} />
                </div>

                <div className="alert alert-info small mx-auto" style={{ maxWidth: '400px' }}>
                    <strong>Note:</strong> Label formatting is optimized for standard 2x1 inch thermal tag printers.
                </div>

                <div className="d-flex justify-content-center gap-2 mt-4">
                    <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>
                        Close
                    </button>
                    <button type="button" className="btn btn-primary" onClick={handlePrint}>
                        🖨️ Print Label
                    </button>
                    <button type="button" className="btn btn-success" onClick={onCancel}>
                        Finish
                    </button>
                </div>
            </div>
        );
    }

    const availableSeats = licenseSeats.filter(s => s.status === 'available' || selectedSeats.includes(s.id));

    return (
        <form onSubmit={handleSubmit}>
            {formError && (
                <div className="alert alert-danger py-2 small mb-3">
                    <strong>⚠️ Error:</strong> {formError}
                </div>
            )}

            <div className="mb-3">
                <label htmlFor="name" className="form-label small text-secondary fw-bold">ASSET NAME *</label>
                <input
                    type="text"
                    id="name"
                    name="name"
                    className="form-control bg-dark text-white border-secondary"
                    placeholder="e.g. MacBook Pro M3 or Dell XPS 15"
                    value={formData.name}
                    onChange={handleChange}
                    required
                />
            </div>

            <div className="row">
                <div className="col-md-6 mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                        <label htmlFor="assetTag" className="form-label small text-secondary fw-bold mb-0">
                            ASSET TAG *
                        </label>
                        <button
                            type="button"
                            className="btn btn-link btn-sm text-info p-0 text-decoration-none small"
                            onClick={handleAutoAssignTag}
                            title="Auto-calculate the next available tag from existing inventory"
                        >
                            ⚡ Auto-Assign
                        </button>
                    </div>
                    <div className="input-group">
                        <input
                            type="text"
                            id="assetTag"
                            name="assetTag"
                            className={`form-control bg-dark text-white font-monospace ${isTagDuplicate ? 'border-danger is-invalid' : 'border-secondary'}`}
                            placeholder="e.g. AST-001"
                            value={formData.assetTag}
                            onChange={handleChange}
                            required
                        />
                        <button
                            type="button"
                            className="btn btn-outline-secondary border-secondary text-info d-flex align-items-center gap-1"
                            onClick={handleAutoAssignTag}
                            title="Auto-calculate next tag in sequence"
                        >
                            <span>🔄</span>
                            <span className="small">Auto</span>
                        </button>
                    </div>
                    {isTagDuplicate ? (
                        <div className="text-danger small mt-1">⚠️ Tag is already in use by another asset!</div>
                    ) : (
                        <div className="text-secondary small mt-1 d-flex align-items-center gap-1" style={{ fontSize: '0.78rem' }}>
                            <span>💡 Next sequential tag from current inventory.</span>
                        </div>
                    )}
                </div>
                <div className="col-md-6 mb-3">
                    <label htmlFor="serialNumber" className="form-label small text-secondary fw-bold">
                        SERIAL NUMBER *
                    </label>
                    <input
                        type="text"
                        id="serialNumber"
                        name="serialNumber"
                        className={`form-control bg-dark text-white font-monospace ${isSerialDuplicate ? 'border-warning is-invalid' : 'border-secondary'}`}
                        placeholder="e.g. C02XYZ123"
                        value={formData.serialNumber}
                        onChange={handleChange}
                        required
                    />
                    {isSerialDuplicate && (
                        <div className="text-warning small mt-1">⚠️ Warning: Duplicate Serial Number detected.</div>
                    )}
                </div>
            </div>

            <div className="row">
                <div className="col-md-6 mb-3">
                    <label htmlFor="type" className="form-label small text-secondary fw-bold">ASSET TYPE *</label>
                    <select
                        id="type"
                        name="type"
                        className="form-select bg-dark text-white border-secondary"
                        value={formData.type}
                        onChange={handleChange}
                        required
                    >
                        {types.map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                </div>
                <div className="col-md-6 mb-3">
                    <label htmlFor="model" className="form-label small text-secondary fw-bold">MODEL *</label>
                    <input
                        type="text"
                        id="model"
                        name="model"
                        className="form-control bg-dark text-white border-secondary"
                        placeholder="e.g. M3 Pro 14-inch"
                        value={formData.model}
                        onChange={handleChange}
                        required
                    />
                </div>
            </div>

            <div className="row">
                <div className="col-md-4 mb-3">
                    <label htmlFor="status" className="form-label small text-secondary fw-bold">STATUS</label>
                    <select
                        id="status"
                        name="status"
                        className="form-select bg-dark text-white border-secondary"
                        value={formData.status}
                        onChange={handleChange}
                    >
                        <option value="active">Active (Deployed / Ready)</option>
                        <option value="maintenance">Maintenance / Repair Bay</option>
                        <option value="retired">Retired / Disposed</option>
                    </select>
                </div>
                <div className="col-md-4 mb-3">
                    <label htmlFor="department" className="form-label small text-secondary fw-bold">DEPARTMENT *</label>
                    <select
                        id="department"
                        name="department"
                        className="form-select bg-dark text-white border-secondary"
                        value={formData.department}
                        onChange={handleChange}
                        required
                    >
                        {departments.map(dept => (
                            <option key={dept} value={dept}>{dept}</option>
                        ))}
                    </select>
                </div>
                <div className="col-md-4 mb-3">
                    <label htmlFor="location" className="form-label small text-secondary fw-bold">LOCATION *</label>
                    <select
                        id="location"
                        name="location"
                        className="form-select bg-dark text-white border-secondary"
                        value={formData.location}
                        onChange={handleChange}
                        required
                    >
                        {locations.map(loc => (
                            <option key={loc} value={loc}>{loc}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Assignee / Custody (Linked to Users, or In Stock) */}
            <div className="card bg-body-tertiary border-secondary p-3 mb-3">
                <div className="d-flex justify-content-between align-items-center mb-2">
                    <label className="form-label small text-secondary fw-bold mb-0">
                        👤 ASSIGNEE / CUSTODIAN (OPTIONAL - LEAVE EMPTY IF IN STOCK)
                    </label>
                    <button
                        type="button"
                        className="btn btn-link btn-sm text-info text-decoration-none p-0"
                        onClick={() => {
                            setIsCustomAssignee(!isCustomAssignee);
                            if (!isCustomAssignee) setFormData(prev => ({ ...prev, assignee: '' }));
                        }}
                    >
                        {isCustomAssignee ? '← Choose from Users list' : '✎ Type external contractor / name'}
                    </button>
                </div>

                {!isCustomAssignee ? (
                    <select
                        id="assigneeSelect"
                        className="form-select bg-dark text-white border-secondary"
                        value={formData.assignee}
                        onChange={handleAssigneeSelect}
                    >
                        <option value="">📦 -- In Stock / Unassigned --</option>
                        <optgroup label="Registered Employees">
                            {users.map(u => (
                                <option key={u.id} value={u.name}>
                                    {u.name} — {u.department} ({u.location})
                                </option>
                            ))}
                        </optgroup>
                    </select>
                ) : (
                    <input
                        type="text"
                        id="assignee"
                        name="assignee"
                        className="form-control bg-dark text-white border-secondary"
                        placeholder="Enter person name or external custodian"
                        value={formData.assignee}
                        onChange={handleChange}
                    />
                )}
                <div className="form-text small text-secondary">
                    {formData.assignee
                        ? `Allocated to: ${formData.assignee}`
                        : 'Unassigned assets will be cataloged in general inventory stock.'}
                </div>

                {formData.assignee && (
                    <div className="mt-3 pt-3 border-top border-secondary">
                        <label className="form-label small text-info fw-bold mb-1 d-flex align-items-center gap-1">
                            <span>📜</span>
                            <span>OFFICIAL SIGNED DELIVERY / HANDOVER DOCUMENT</span>
                        </label>
                        <p className="text-secondary small mb-2" style={{ fontSize: '0.8rem' }}>
                            Attach photo of physically signed delivery slip or PDF acceptance form for legal compliance.
                        </p>

                        {formData.custodyDocumentUrl ? (
                            <div className="p-2 rounded bg-dark border border-secondary d-flex align-items-center justify-content-between">
                                <div className="d-flex align-items-center gap-2">
                                    <span className="badge bg-success">✓ Attached</span>
                                    <span className="small text-white text-truncate" style={{ maxWidth: '250px' }}>
                                        {formData.custodyDocumentName || 'Signed Delivery Document'}
                                    </span>
                                </div>
                                <div className="d-flex align-items-center gap-1">
                                    <label className="btn btn-sm btn-outline-secondary text-info mb-0 py-0 px-2 cursor-pointer">
                                        Change
                                        <input
                                            type="file"
                                            className="d-none"
                                            accept="image/*,.pdf"
                                            onChange={async (e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                setIsUploadingDoc(true);
                                                try {
                                                    const res = await apiClient.assets.uploadDocument(file);
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        custodyDocumentUrl: res.fileUrl,
                                                        custodyDocumentName: res.fileName
                                                    }));
                                                } finally {
                                                    setIsUploadingDoc(false);
                                                }
                                            }}
                                        />
                                    </label>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-danger py-0 px-2"
                                        onClick={() => setFormData(prev => ({ ...prev, custodyDocumentUrl: '', custodyDocumentName: '' }))}
                                        title="Remove attached document"
                                    >
                                        ✕
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div>
                                <label className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-1 mb-0 cursor-pointer">
                                    {isUploadingDoc ? (
                                        <>
                                            <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                            <span>Uploading Document...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>📷</span>
                                            <span>Upload Signed Document (Photo or PDF)</span>
                                        </>
                                    )}
                                    <input
                                        type="file"
                                        className="d-none"
                                        accept="image/*,.pdf"
                                        capture="environment"
                                        disabled={isUploadingDoc}
                                        onChange={async (e) => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            setIsUploadingDoc(true);
                                            try {
                                                const res = await apiClient.assets.uploadDocument(file);
                                                setFormData(prev => ({
                                                    ...prev,
                                                    custodyDocumentUrl: res.fileUrl,
                                                    custodyDocumentName: res.fileName
                                                }));
                                            } finally {
                                                setIsUploadingDoc(false);
                                            }
                                        }}
                                    />
                                </label>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* License Assignments */}
            <div className="mb-3 border-top border-secondary pt-3">
                <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="mb-0 text-secondary small fw-bold">🔑 LINKED LICENSE SEATS</h6>
                    <button type="button" className="btn btn-sm btn-outline-info" onClick={addAssignmentField}>
                        + Attach License Seat
                    </button>
                </div>
                <div className="assignment-list bg-dark p-3 rounded border border-secondary">
                    {selectedSeats.length === 0 && (
                        <p className="text-center text-muted m-0 small py-1">No software license seats attached to this hardware.</p>
                    )}
                    {selectedSeats.map((selectedId, index) => (
                        <div key={index} className="d-flex gap-2 mb-2">
                            <select
                                className="form-select form-select-sm bg-dark text-white border-secondary"
                                value={selectedId}
                                onChange={(e) => handleSeatSelect(index, e.target.value)}
                                required
                            >
                                <option value="">-- Select License Seat --</option>
                                {masterLicenses.map(ml => (
                                    <optgroup key={ml.id} label={ml.name}>
                                        {availableSeats
                                            .filter(s => s.masterLicenseId === ml.id)
                                            .map(s => (
                                                <option key={s.id} value={s.id} disabled={s.status === 'assigned' && !selectedSeats.includes(s.id)}>
                                                    {s.seatNumber} {s.status === 'assigned' ? '(Assigned)' : '(Available)'}
                                                </option>
                                            ))
                                        }
                                    </optgroup>
                                ))}
                            </select>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeAssignmentField(index)}>×</button>
                        </div>
                    ))}
                </div>
            </div>

            {/* Financials & Depreciation */}
            <div className="row">
                <div className="col-md-4 mb-3">
                    <label htmlFor="purchaseCost" className="form-label small text-secondary fw-bold">PURCHASE COST ($)</label>
                    <div className="input-group">
                        <span className="input-group-text bg-dark text-secondary border-secondary">$</span>
                        <input
                            type="number"
                            id="purchaseCost"
                            name="purchaseCost"
                            className="form-control bg-dark text-white border-secondary"
                            value={formData.purchaseCost}
                            onChange={handleChange}
                            min="0"
                            required
                        />
                    </div>
                </div>
                <div className="col-md-4 mb-3">
                    <div className="d-flex justify-content-between align-items-center">
                        <label htmlFor="currentValue" className="form-label small text-secondary fw-bold mb-0">CURRENT VALUE ($)</label>
                        <button
                            type="button"
                            className="btn btn-link btn-sm text-warning p-0 text-decoration-none small"
                            onClick={handleCalculateDepreciation}
                            title="Calculate straight-line depreciation over 36 months"
                        >
                            ⚡ Auto-Depreciate
                        </button>
                    </div>
                    <div className="input-group mt-1">
                        <span className="input-group-text bg-dark text-secondary border-secondary">$</span>
                        <input
                            type="number"
                            id="currentValue"
                            name="currentValue"
                            className="form-control bg-dark text-white border-secondary"
                            value={formData.currentValue}
                            onChange={handleChange}
                            min="0"
                            required
                        />
                    </div>
                </div>
                <div className="col-md-4 mb-3">
                    <label htmlFor="purchaseDate" className="form-label small text-secondary fw-bold">PURCHASE DATE</label>
                    <input
                        type="date"
                        id="purchaseDate"
                        name="purchaseDate"
                        className="form-control bg-dark text-white border-secondary"
                        value={formData.purchaseDate}
                        onChange={handleChange}
                        required
                    />
                </div>
            </div>

            {/* Warranty Tracking & Notes */}
            <div className="row">
                <div className="col-md-6 mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                        <label htmlFor="warrantyExpiryDate" className="form-label small text-secondary fw-bold mb-0">
                            🛡️ WARRANTY EXPIRATION DATE
                        </label>
                        <div className="d-flex gap-1">
                            <button type="button" className="btn btn-outline-secondary btn-xs py-0 px-1 small" onClick={() => handleQuickWarranty(1)}>+1y</button>
                            <button type="button" className="btn btn-outline-secondary btn-xs py-0 px-1 small" onClick={() => handleQuickWarranty(3)}>+3y</button>
                        </div>
                    </div>
                    <input
                        type="date"
                        id="warrantyExpiryDate"
                        name="warrantyExpiryDate"
                        className="form-control bg-dark text-white border-secondary"
                        value={formData.warrantyExpiryDate}
                        onChange={handleChange}
                    />
                </div>
                <div className="col-md-6 mb-3">
                    <label htmlFor="image" className="form-label small text-secondary fw-bold">IMAGE URL</label>
                    <input
                        type="url"
                        id="image"
                        name="image"
                        className="form-control bg-dark text-white border-secondary"
                        value={formData.image}
                        onChange={handleChange}
                        placeholder="https://example.com/image.jpg"
                    />
                </div>
            </div>

            <div className="mb-3">
                <label htmlFor="notes" className="form-label small text-secondary fw-bold">NOTES & HARDWARE SPECIFICATIONS</label>
                <textarea
                    id="notes"
                    name="notes"
                    rows={2}
                    className="form-control bg-dark text-white border-secondary"
                    placeholder="e.g. 16-inch display, 32GB RAM, 1TB SSD, includes protective sleeve and 140W power adapter"
                    value={formData.notes}
                    onChange={handleChange}
                ></textarea>
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4 border-top border-secondary pt-3">
                <button type="button" className="btn btn-secondary" onClick={onCancel}>
                    Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isTagDuplicate}>
                    {initialData ? 'Save Changes' : '+ Create Asset'}
                </button>
            </div>
        </form>
    );
};

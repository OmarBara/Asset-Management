import React, { useState, useRef } from 'react';
import type { Asset, User } from '../../types';
import { Modal } from '../../components/shared/Modal';
import { Button } from '../../components/shared/Button';
import { apiClient } from '../../api/apiClient';
import { optimizeDocumentImage, type OptimizationResult } from '../../utils/imageOptimizer';

interface AssetCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: Asset | null;
  users: User[];
  departments: string[];
  locations: string[];
  onConfirmCheckout: (assetId: string, checkoutData: {
    assignee: string;
    department: string;
    location: string;
    condition: string;
    notes: string;
    documentUrl?: string;
    documentName?: string;
  }) => Promise<void> | void;
}

export const AssetCheckoutModal: React.FC<AssetCheckoutModalProps> = ({
  isOpen,
  onClose,
  asset,
  users,
  departments,
  locations,
  onConfirmCheckout
}) => {
  const [assignee, setAssignee] = useState<string>('');
  const [isCustomAssignee, setIsCustomAssignee] = useState<boolean>(false);
  const [department, setDepartment] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [condition, setCondition] = useState<string>('Good');
  const [notes, setNotes] = useState<string>('');

  // Uploaded signed document state
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentPreviewUrl, setDocumentPreviewUrl] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState<string>('');
  const [optimizationStats, setOptimizationStats] = useState<OptimizationResult | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize or reset when asset changes or modal opens
  React.useEffect(() => {
    if (asset && isOpen) {
      setAssignee(asset.assignee || '');
      setIsCustomAssignee(false);
      setDepartment(asset.department || (departments[0] || 'General IT'));
      setLocation(asset.location || (locations[0] || 'HQ'));
      setCondition('Good');
      setNotes('');
      setDocumentFile(null);
      setDocumentPreviewUrl(null);
      setDocumentName('');
      setOptimizationStats(null);
      setError(null);
    }
  }, [asset, isOpen, departments, locations]);

  if (!isOpen || !asset) return null;

  const handleUserSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === '__custom__') {
      setIsCustomAssignee(true);
      setAssignee('');
    } else {
      setIsCustomAssignee(false);
      setAssignee(val);
      const matchedUser = users.find(u => u.name === val);
      if (matchedUser) {
        if (matchedUser.department && departments.includes(matchedUser.department)) {
          setDepartment(matchedUser.department);
        }
        if (matchedUser.location && locations.includes(matchedUser.location)) {
          setLocation(matchedUser.location);
        }
      }
    }
  };

  const handleFileProcess = async (file: File) => {
    setError(null);
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!isImage && !isPdf) {
      setError('Please upload a valid image file (JPG, PNG, WEBP) or PDF document.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError('File size exceeds 20MB limit.');
      return;
    }

    if (isImage) {
      // ⚡ Run automatic photo optimization for legal documents
      const optResult = await optimizeDocumentImage(file);
      setOptimizationStats(optResult);
      setDocumentFile(optResult.file);
      setDocumentName(optResult.file.name);

      const reader = new FileReader();
      reader.onload = () => {
        setDocumentPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(optResult.file);
    } else {
      setOptimizationStats(null);
      setDocumentFile(file);
      setDocumentName(file.name);
      setDocumentPreviewUrl('__PDF__');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileProcess(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileProcess(file);
    }
  };

  const handleRemoveDocument = () => {
    setDocumentFile(null);
    setDocumentPreviewUrl(null);
    setDocumentName('');
    setOptimizationStats(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignee.trim()) {
      setError('Please select or specify an employee/custodian.');
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      let finalDocUrl: string | undefined = undefined;
      let finalDocName: string | undefined = undefined;

      if (documentFile) {
        const uploadRes = await apiClient.assets.uploadDocument(documentFile);
        finalDocUrl = uploadRes.fileUrl;
        finalDocName = uploadRes.fileName || documentName;
      }

      await onConfirmCheckout(asset.id, {
        assignee: assignee.trim(),
        department,
        location,
        condition,
        notes,
        documentUrl: finalDocUrl,
        documentName: finalDocName
      });

      onClose();
    } catch (err: any) {
      console.error('Checkout failed:', err);
      setError(err?.message || 'Failed to complete asset handover. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Assign Asset to Employee (Handover & Delivery)" size="lg">
      <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        {/* Asset Header Info Card */}
        <div className="p-3 bg-body-tertiary rounded border border-secondary d-flex align-items-center gap-3">
          <img
            src={asset.image}
            alt={asset.name}
            className="rounded border border-secondary"
            style={{ width: '56px', height: '56px', objectFit: 'cover' }}
          />
          <div className="flex-grow-1">
            <h5 className="mb-1 text-white fw-bold">{asset.name}</h5>
            <div className="d-flex flex-wrap align-items-center gap-2 small">
              <span className="badge bg-dark border border-secondary font-monospace text-warning">{asset.assetTag}</span>
              <span className="text-secondary font-monospace">SN: {asset.serialNumber}</span>
              <span className="text-secondary">Model: {asset.model}</span>
              <span className="badge bg-primary">{asset.type}</span>
            </div>
          </div>
          <div className="text-end d-none d-sm-block">
            <span className="text-secondary small d-block">Current State</span>
            <span className="badge bg-secondary">
              {asset.assignee ? `Assigned to ${asset.assignee}` : '📦 In Stock'}
            </span>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger py-2 px-3 small mb-0 d-flex align-items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Form Fields */}
        <div className="row g-3">
          {/* Employee / Assignee */}
          <div className="col-md-12">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <label className="form-label small text-secondary fw-bold mb-0">
                👤 RECIPIENT EMPLOYEE / CUSTODIAN *
              </label>
              <button
                type="button"
                className="btn btn-link btn-sm text-info text-decoration-none p-0 small"
                onClick={() => {
                  setIsCustomAssignee(!isCustomAssignee);
                  if (!isCustomAssignee) setAssignee('');
                }}
              >
                {isCustomAssignee ? '← Pick from registered employees' : '✎ Type contractor / custom name'}
              </button>
            </div>

            {!isCustomAssignee ? (
              <select
                className="form-select bg-dark text-white border-secondary"
                value={assignee}
                onChange={handleUserSelect}
                required
              >
                <option value="">-- Select Employee for Handover --</option>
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
                className="form-control bg-dark text-white border-secondary"
                placeholder="Enter recipient full name or contractor"
                value={assignee}
                onChange={e => setAssignee(e.target.value)}
                required
              />
            )}
          </div>

          {/* Department & Location */}
          <div className="col-md-6">
            <label className="form-label small text-secondary fw-bold">DEPARTMENT *</label>
            <select
              className="form-select bg-dark text-white border-secondary"
              value={department}
              onChange={e => setDepartment(e.target.value)}
              required
            >
              {departments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>

          <div className="col-md-6">
            <label className="form-label small text-secondary fw-bold">DELIVERY LOCATION *</label>
            <select
              className="form-select bg-dark text-white border-secondary"
              value={location}
              onChange={e => setLocation(e.target.value)}
              required
            >
              {locations.map(loc => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>

          {/* Physical Condition & Notes */}
          <div className="col-md-4">
            <label className="form-label small text-secondary fw-bold">HANDOVER CONDITION</label>
            <select
              className="form-select bg-dark text-white border-secondary"
              value={condition}
              onChange={e => setCondition(e.target.value)}
            >
              <option value="Brand New">✨ Brand New (Sealed)</option>
              <option value="Excellent">⭐ Excellent (Like New)</option>
              <option value="Good">👍 Good (Normal Wear)</option>
              <option value="Fair">🔧 Fair (Functional)</option>
            </select>
          </div>

          <div className="col-md-8">
            <label className="form-label small text-secondary fw-bold">HANDOVER NOTES & ACCESSORIES</label>
            <input
              type="text"
              className="form-control bg-dark text-white border-secondary"
              placeholder="e.g. Includes charger, HDMI adapter, laptop sleeve, ticket REQ-402"
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          </div>
        </div>

        {/* 📜 OFFICIAL SIGNED DELIVERY DOCUMENT UPLOAD */}
        <div className="p-3 bg-body-tertiary rounded border border-info border-opacity-50 mt-1">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <label className="form-label text-info fw-bold mb-0 d-flex align-items-center gap-2">
              <span>📜</span>
              <span>SIGNED OFFICIAL DELIVERY DOCUMENT (PHOTO / PDF)</span>
            </label>
            <span className="badge bg-info text-dark small">Official Proof</span>
          </div>

          <p className="text-secondary small mb-3">
            Upload the physical handover receipt, custody delivery slip, or acceptance note signed by the employee to maintain legal & corporate compliance.
          </p>

          <input
            type="file"
            ref={fileInputRef}
            className="d-none"
            accept="image/*,.pdf"
            capture="environment"
            onChange={handleFileChange}
          />

          {!documentPreviewUrl ? (
            <div
              className={`p-4 rounded border-2 border-dashed text-center d-flex flex-column align-items-center justify-content-center cursor-pointer transition ${
                isDragOver ? 'border-primary bg-primary bg-opacity-10' : 'border-secondary bg-dark bg-opacity-50'
              }`}
              style={{ borderStyle: 'dashed', cursor: 'pointer' }}
              onDragOver={e => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="fs-1 mb-2">📸</div>
              <div className="fw-semibold text-light mb-1">
                Drop signed document here or <span className="text-info text-decoration-underline">browse files / take photo</span>
              </div>
              <div className="small text-secondary">
                Supports JPG, PNG, WEBP photos or signed PDF documents (max 20MB)
              </div>
            </div>
          ) : (
            <div className="p-3 bg-dark rounded border border-secondary d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-3">
                {documentPreviewUrl === '__PDF__' ? (
                  <div className="rounded bg-danger bg-opacity-25 border border-danger text-danger d-flex align-items-center justify-content-center p-3 fs-2" style={{ width: '56px', height: '56px' }}>
                    📄
                  </div>
                ) : (
                  <img
                    src={documentPreviewUrl}
                    alt="Signed Delivery Document Preview"
                    className="rounded border border-secondary shadow-sm"
                    style={{ width: '56px', height: '56px', objectFit: 'cover' }}
                  />
                )}
                <div>
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="badge bg-success">✓ Document Attached</span>
                    <span className="small text-white fw-bold">{documentName}</span>
                    {optimizationStats?.didOptimize && (
                      <span className="badge bg-info bg-opacity-25 text-info border border-info border-opacity-50 small">
                        ⚡ Optimized (-{optimizationStats.reductionPercent}%)
                      </span>
                    )}
                  </div>
                  <div className="small text-secondary mt-1">
                    {documentFile ? `${(documentFile.size / 1024).toFixed(1)} KB` : 'Attached'}
                    {optimizationStats?.didOptimize && (
                      <span className="text-info ms-1">
                        (reduced from {(optimizationStats.originalSize / (1024 * 1024)).toFixed(1)} MB • 2400px HD quality)
                      </span>
                    )}
                    {' '}• Ready to save with asset record
                  </div>
                </div>
              </div>

              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm text-info"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Change
                </button>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={handleRemoveDocument}
                  title="Remove document"
                >
                  ✕
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Buttons */}
        <div className="d-flex justify-content-end gap-2 pt-2 border-top border-secondary">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isUploading}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isUploading}>
            {isUploading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                Recording Handover...
              </>
            ) : (
              '📤 Confirm Handover & Delivery'
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

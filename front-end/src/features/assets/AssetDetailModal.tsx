import React, { useState } from 'react';
import type { Asset, MasterLicense, LicenseSeat } from '../../types';
import { Modal } from '../../components/shared/Modal';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Button } from '../../components/shared/Button';
import { QRCodeTag } from '../../components/shared/QRCodeTag';
import { DocumentViewerModal } from '../../components/shared/DocumentViewerModal';

interface AssetDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: Asset | null;
  masterLicenses: MasterLicense[];
  licenseSeats: LicenseSeat[];
  onEdit: (asset: Asset) => void;
  onPrint: (asset: Asset) => void;
  onCheckInToStock?: (asset: Asset) => void;
  onOpenCheckout?: (asset: Asset) => void;
  onViewFullHistory?: (asset: Asset) => void;
}

export const AssetDetailModal: React.FC<AssetDetailModalProps> = ({
  isOpen,
  onClose,
  asset,
  masterLicenses,
  licenseSeats,
  onEdit,
  onPrint,
  onCheckInToStock,
  onOpenCheckout,
  onViewFullHistory
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'warranty' | 'custody' | 'history' | 'qr'>('overview');
  const [viewingDoc, setViewingDoc] = useState<{ url: string; name?: string } | null>(null);

  if (!asset) return null;

  // Calculate warranty metrics
  let warrantyBadge = null;
  let daysUntilExpiry: number | null = null;
  if (asset.warrantyExpiryDate) {
    const expiry = new Date(asset.warrantyExpiryDate);
    daysUntilExpiry = Math.ceil((expiry.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysUntilExpiry < 0) {
      warrantyBadge = <span className="badge bg-danger">Expired ({Math.abs(daysUntilExpiry)} days ago)</span>;
    } else if (daysUntilExpiry <= 60) {
      warrantyBadge = <span className="badge bg-warning text-dark">Expiring Soon ({daysUntilExpiry} days remaining)</span>;
    } else {
      warrantyBadge = <span className="badge bg-success">Active ({daysUntilExpiry} days remaining)</span>;
    }
  }

  // Linked licenses
  const linkedLicenseNames = (asset.assignedLicenses || []).map(seatId => {
    const seat = licenseSeats.find(s => s.id === seatId);
    if (!seat) return null;
    const master = masterLicenses.find(m => m.id === seat.masterLicenseId);
    return master ? `${master.name} (${seat.seatNumber})` : `License Seat ${seatId.slice(0, 6)}`;
  }).filter(Boolean);

  // Depreciation percentage
  const depPct = asset.purchaseCost > 0
    ? Math.max(0, Math.round(((asset.purchaseCost - asset.currentValue) / asset.purchaseCost) * 100))
    : 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Asset Details: ${asset.name}`} size="lg">
      <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom border-secondary">
        <div className="d-flex align-items-center gap-3">
          <img
            src={asset.image}
            alt={asset.name}
            className="rounded border border-secondary"
            style={{ width: '64px', height: '64px', objectFit: 'cover' }}
          />
          <div>
            <h4 className="mb-1 text-white fw-bold">{asset.name}</h4>
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-dark border border-secondary font-monospace">{asset.assetTag}</span>
              <span className="text-secondary small font-monospace">SN: {asset.serialNumber}</span>
              <StatusBadge status={asset.status} />
            </div>
          </div>
        </div>
        <div className="d-flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => onEdit(asset)}>
            ✏️ Edit
          </Button>
          <Button variant="primary" size="sm" onClick={() => onPrint(asset)}>
            🖨️ QR Tag
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <ul className="nav nav-tabs border-secondary mb-3">
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'overview' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('overview')}
          >
            📋 Overview & Specs
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'warranty' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('warranty')}
          >
            🛡️ Warranty & Financial
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'custody' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('custody')}
          >
            👤 Custody & Software
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'history' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('history')}
          >
            🕒 Audit Trail ({asset.history?.length || 0})
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'qr' ? 'active bg-dark text-white border-secondary' : 'text-secondary'}`}
            onClick={() => setActiveTab('qr')}
          >
            📷 Barcode / QR
          </button>
        </li>
      </ul>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="row g-3">
          <div className="col-md-6">
            <div className="p-3 bg-body-tertiary rounded border border-secondary">
              <span className="text-secondary small fw-bold text-uppercase d-block mb-1">Hardware Information</span>
              <div className="mb-2"><strong>Model:</strong> <span className="text-white ms-1">{asset.model}</span></div>
              <div className="mb-2"><strong>Type:</strong> <span className="text-white ms-1">{asset.type}</span></div>
              <div className="mb-2"><strong>Serial Number:</strong> <code className="text-info ms-1">{asset.serialNumber}</code></div>
              <div><strong>Asset Tag:</strong> <code className="text-warning ms-1">{asset.assetTag}</code></div>
            </div>
          </div>
          <div className="col-md-6">
            <div className="p-3 bg-body-tertiary rounded border border-secondary">
              <span className="text-secondary small fw-bold text-uppercase d-block mb-1">Location & Allocation</span>
              <div className="mb-2"><strong>Department:</strong> <span className="text-white ms-1">{asset.department}</span></div>
              <div className="mb-2"><strong>Physical Location:</strong> <span className="text-white ms-1">{asset.location}</span></div>
              <div className="mb-2">
                <strong>Current Status:</strong> <span className="ms-1"><StatusBadge status={asset.status} /></span>
              </div>
              <div>
                <strong>Assignee:</strong>{' '}
                {asset.assignee ? (
                  <span className="text-white ms-1 fw-bold">👤 {asset.assignee}</span>
                ) : (
                  <span className="badge bg-secondary ms-1">📦 In Stock (Unassigned)</span>
                )}
              </div>
              {asset.custodyDocumentUrl && (
                <div className="mt-2 pt-2 border-top border-secondary">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-info d-flex align-items-center gap-1 w-100 justify-content-center"
                    onClick={() => setViewingDoc({ url: asset.custodyDocumentUrl!, name: asset.custodyDocumentName })}
                  >
                    <span>📜</span>
                    <span>View Signed Delivery Document</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          {asset.notes && (
            <div className="col-12">
              <div className="p-3 bg-body-tertiary rounded border border-secondary">
                <span className="text-secondary small fw-bold text-uppercase d-block mb-1">Notes & Configuration</span>
                <p className="mb-0 text-white small" style={{ whiteSpace: 'pre-wrap' }}>{asset.notes}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Warranty & Financial */}
      {activeTab === 'warranty' && (
        <div className="row g-3">
          <div className="col-md-6">
            <div className="p-3 bg-body-tertiary rounded border border-secondary h-100">
              <span className="text-secondary small fw-bold text-uppercase d-block mb-2">Warranty & Support</span>
              <div className="mb-3">
                <strong>Warranty Status:</strong>{' '}
                <div className="mt-1">{warrantyBadge || <span className="text-secondary">Not configured</span>}</div>
              </div>
              <div className="mb-2">
                <strong>Warranty Expiration Date:</strong>{' '}
                <span className="text-white ms-1">
                  {asset.warrantyExpiryDate ? new Date(asset.warrantyExpiryDate).toLocaleDateString() : 'N/A'}
                </span>
              </div>
              <div className="small text-secondary mt-3">
                Regular warranty maintenance prevents unexpected downtime and ensures rapid manufacturer RMA replacement.
              </div>
            </div>
          </div>
          <div className="col-md-6">
            <div className="p-3 bg-body-tertiary rounded border border-secondary h-100">
              <span className="text-secondary small fw-bold text-uppercase d-block mb-2">Financials & Depreciation</span>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-secondary">Original Purchase Cost:</span>
                <strong className="text-white">${asset.purchaseCost.toLocaleString()}</strong>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-secondary">Current Book Value:</span>
                <strong className="text-success">${asset.currentValue.toLocaleString()}</strong>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-secondary">Purchase Date:</span>
                <span className="text-white">{new Date(asset.purchaseDate).toLocaleDateString()}</span>
              </div>
              <div className="mt-3">
                <div className="d-flex justify-content-between small text-secondary mb-1">
                  <span>Depreciated:</span>
                  <span>{depPct}%</span>
                </div>
                <div className="progress bg-dark border border-secondary" style={{ height: '8px' }}>
                  <div
                    className="progress-bar bg-warning"
                    role="progressbar"
                    style={{ width: `${depPct}%` }}
                    aria-valuenow={depPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Custody & Software */}
      {activeTab === 'custody' && (
        <div className="row g-3">
          <div className="col-12">
            <div className="p-3 bg-body-tertiary rounded border border-secondary mb-3">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <span className="text-secondary small fw-bold text-uppercase d-block">Current Custodian</span>
                  <h5 className="mb-0 text-white mt-1">
                    {asset.assignee ? `👤 ${asset.assignee}` : '📦 In Stock (IT Inventory)'}
                  </h5>
                  <div className="small text-secondary mt-1">
                    Department: {asset.department} | Location: {asset.location}
                  </div>
                </div>
                <div className="d-flex gap-2">
                  {asset.assignee && onCheckInToStock && (
                    <Button
                      variant="warning"
                      size="sm"
                      onClick={() => {
                        if (confirm(`Check-in "${asset.name}" back to stock (unassigned)?`)) {
                          onCheckInToStock(asset);
                        }
                      }}
                    >
                      📦 Check-In to Stock
                    </Button>
                  )}
                  {!asset.assignee && onOpenCheckout && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onOpenCheckout(asset);
                      }}
                    >
                      📤 Assign Asset & Upload Signed Slip
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Official Signed Delivery Handover Document Card */}
            {asset.assignee && (
              <div className={`p-3 rounded border mb-3 ${asset.custodyDocumentUrl ? 'bg-dark border-info border-opacity-50' : 'bg-body-tertiary border-secondary'}`}>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div className="d-flex align-items-center gap-2">
                    <span className={`badge ${asset.custodyDocumentUrl ? 'bg-success' : 'bg-secondary'}`}>
                      {asset.custodyDocumentUrl ? '✓ Official Proof On File' : '⚠️ Missing Document'}
                    </span>
                    <span className="text-info fw-bold small text-uppercase">Signed Delivery & Custody Receipt</span>
                  </div>
                  {asset.custodyDocumentName && (
                    <span className="small text-secondary font-monospace">{asset.custodyDocumentName}</span>
                  )}
                </div>

                {asset.custodyDocumentUrl ? (
                  <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded border border-secondary overflow-hidden bg-black d-flex align-items-center justify-content-center cursor-pointer"
                        style={{ width: '56px', height: '56px', cursor: 'pointer' }}
                        onClick={() => setViewingDoc({ url: asset.custodyDocumentUrl!, name: asset.custodyDocumentName })}
                        title="Click to preview full document"
                      >
                        {asset.custodyDocumentUrl.toLowerCase().endsWith('.pdf') ? (
                          <span className="fs-2">📄</span>
                        ) : (
                          <img
                            src={asset.custodyDocumentUrl}
                            alt="Signed Delivery Slip"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        )}
                      </div>
                      <div>
                        <div className="fw-medium text-white">{asset.custodyDocumentName || 'Official Delivery Receipt'}</div>
                        <div className="small text-secondary">
                          Physically signed document confirming handover to <strong>{asset.assignee}</strong>
                        </div>
                      </div>
                    </div>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-info text-dark fw-semibold"
                        onClick={() => setViewingDoc({ url: asset.custodyDocumentUrl!, name: asset.custodyDocumentName })}
                      >
                        👁️ Preview Document
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="small text-secondary py-1 d-flex justify-content-between align-items-center">
                    <span>No official delivery handover document uploaded for this assignment yet.</span>
                    {onEdit && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm text-info p-0 text-decoration-none"
                        onClick={() => {
                          onClose();
                          onEdit(asset);
                        }}
                      >
                        + Upload via Edit
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="p-3 bg-body-tertiary rounded border border-secondary">
              <span className="text-secondary small fw-bold text-uppercase d-block mb-2">Assigned Software Licenses</span>
              {linkedLicenseNames.length > 0 ? (
                <ul className="list-group list-group-flush bg-transparent">
                  {linkedLicenseNames.map((lic, idx) => (
                    <li key={idx} className="list-group-item bg-transparent text-white border-secondary px-0 py-2 d-flex align-items-center gap-2">
                      <span className="badge bg-primary">🔑</span>
                      <span>{lic}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-secondary small py-2">
                  No individual software license seats currently mapped to this hardware.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: History */}
      {activeTab === 'history' && (
        <div>
          {asset.history && asset.history.length > 0 ? (
            <div className="timeline-container" style={{ maxHeight: '350px', overflowY: 'auto' }}>
              <ul className="list-group list-group-flush">
                {asset.history.slice().reverse().map((evt) => (
                  <li key={evt.id} className="list-group-item bg-transparent text-white border-secondary px-2 py-3">
                    <div className="d-flex justify-content-between align-items-start mb-1">
                      <span className="badge bg-secondary text-uppercase">{evt.type}</span>
                      <small className="text-secondary">{new Date(evt.date).toLocaleString()}</small>
                    </div>
                    <div className="fw-medium text-light">{evt.description}</div>
                    <div className="small text-secondary mt-1 d-flex flex-wrap gap-3">
                      {evt.assignedTo && <span><strong>To:</strong> {evt.assignedTo}</span>}
                      {evt.assignedBy && <span><strong>By:</strong> {evt.assignedBy}</span>}
                      {evt.department && <span><strong>Dept:</strong> {evt.department}</span>}
                      {evt.location && <span><strong>Loc:</strong> {evt.location}</span>}
                      {evt.condition && <span><strong>Cond:</strong> {evt.condition}</span>}
                    </div>
                    {evt.documentUrl && (
                      <div className="mt-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-info py-0 px-2 small d-inline-flex align-items-center gap-1"
                          onClick={() => setViewingDoc({
                            url: evt.documentUrl!,
                            name: evt.documentName || 'Signed_Delivery_Document'
                          })}
                        >
                          <span>📜</span>
                          <span>Signed Delivery Document ({evt.documentName || 'View Slip'})</span>
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="text-center py-4 text-secondary">
              No historical events recorded for this asset yet.
            </div>
          )}
          {onViewFullHistory && (
            <div className="text-end mt-3">
              <Button variant="secondary" size="sm" onClick={() => onViewFullHistory(asset)}>
                Open Full Audit Screen →
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: QR Code */}
      {activeTab === 'qr' && (
        <div className="text-center p-4 bg-body-tertiary rounded border border-secondary">
          <QRCodeTag
            value={`ASSET:${asset.assetTag}|SN:${asset.serialNumber}`}
            assetTag={asset.assetTag}
            assetName={asset.name}
            serialNumber={asset.serialNumber}
          />
          <div className="mt-4">
            <Button variant="primary" onClick={() => onPrint(asset)}>
              🖨️ Print Hardware Label
            </Button>
          </div>
        </div>
      )}

      {/* Full Document Viewer Modal */}
      <DocumentViewerModal
        isOpen={!!viewingDoc}
        onClose={() => setViewingDoc(null)}
        documentUrl={viewingDoc?.url || null}
        documentName={viewingDoc?.name}
        assetInfo={{
          name: asset.name,
          assetTag: asset.assetTag,
          assignee: asset.assignee
        }}
      />
    </Modal>
  );
};

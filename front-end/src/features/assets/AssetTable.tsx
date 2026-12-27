import React, { useState, useMemo } from 'react';
import type { Asset } from '../../types';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Button } from '../../components/shared/Button';

interface AssetTableProps {
    assets: Asset[];
    onEdit: (asset: Asset) => void;
    onDelete: (id: string) => void;
    onViewHistory: (asset: Asset) => void;
    onPrint: (asset: Asset) => void;
    onViewDetail?: (asset: Asset) => void;
    onCheckout?: (asset: Asset) => void;
    onViewDocument?: (url: string, name?: string, asset?: Asset) => void;
}

type SortKey = keyof Asset;
type SortDirection = 'asc' | 'desc';

interface SortConfig {
    key: SortKey;
    direction: SortDirection;
}

export const AssetTable = ({
    assets,
    onEdit,
    onDelete,
    onViewHistory,
    onPrint,
    onViewDetail,
    onCheckout,
    onViewDocument
}: AssetTableProps) => {
    const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);

    const handleSort = (key: SortKey) => {
        let direction: SortDirection = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const sortedAssets = useMemo(() => {
        if (!sortConfig) return assets;
        return [...assets].sort((a, b) => {
            const valA = a[sortConfig.key];
            const valB = b[sortConfig.key];

            if (valA === valB) return 0;
            if (valA === undefined || valA === null) return 1;
            if (valB === undefined || valB === null) return -1;

            if ((valA as any) < (valB as any)) {
                return sortConfig.direction === 'asc' ? -1 : 1;
            }
            if ((valA as any) > (valB as any)) {
                return sortConfig.direction === 'asc' ? 1 : -1;
            }
            return 0;
        });
    }, [assets, sortConfig]);

    const getSortIndicator = (key: SortKey) => {
        if (!sortConfig || sortConfig.key !== key) return '↕';
        return sortConfig.direction === 'asc' ? '↑' : '↓';
    };

    return (
        <div className="table-responsive">
            <table className="table table-striped table-hover align-middle" style={{ whiteSpace: 'nowrap', '--bs-table-cell-padding-x': '1.5rem' } as React.CSSProperties}>
                <thead className="table-Dark">
                    <tr>
                        <th onClick={() => handleSort('name')} style={{ cursor: 'pointer' }}>Asset {getSortIndicator('name')}</th>
                        <th onClick={() => handleSort('assetTag')} style={{ cursor: 'pointer' }}>Tag / Serial {getSortIndicator('assetTag')}</th>
                        <th onClick={() => handleSort('model')} style={{ cursor: 'pointer' }}>Model {getSortIndicator('model')}</th>
                        <th onClick={() => handleSort('type')} style={{ cursor: 'pointer' }}>Type {getSortIndicator('type')}</th>
                        <th onClick={() => handleSort('department')} style={{ cursor: 'pointer' }}>Department {getSortIndicator('department')}</th>
                        <th onClick={() => handleSort('location')} style={{ cursor: 'pointer' }}>Location {getSortIndicator('location')}</th>
                        <th onClick={() => handleSort('status')} style={{ cursor: 'pointer' }}>Status {getSortIndicator('status')}</th>
                        <th onClick={() => handleSort('assignee')} style={{ cursor: 'pointer' }}>Assignee {getSortIndicator('assignee')}</th>
                        <th onClick={() => handleSort('warrantyExpiryDate' as any)} style={{ cursor: 'pointer' }}>Warranty {getSortIndicator('warrantyExpiryDate' as any)}</th>
                        <th onClick={() => handleSort('purchaseCost')} style={{ cursor: 'pointer' }}>Cost {getSortIndicator('purchaseCost')}</th>
                        <th onClick={() => handleSort('currentValue')} style={{ cursor: 'pointer' }}>Value {getSortIndicator('currentValue')}</th>
                        <th onClick={() => handleSort('purchaseDate')} style={{ cursor: 'pointer' }}>Purchase Date {getSortIndicator('purchaseDate')}</th>
                        <th className="text-end">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {sortedAssets.map((asset) => (
                        <tr key={asset.id}>
                            <td className="fw-medium">
                                <div
                                    className="d-flex align-items-center"
                                    style={{ cursor: onViewDetail ? 'pointer' : 'default' }}
                                    onClick={() => onViewDetail?.(asset)}
                                    title={onViewDetail ? "Click to view full asset details" : undefined}
                                >
                                    <img
                                        src={asset.image}
                                        alt={asset.name}
                                        className="rounded me-2"
                                        style={{ width: '36px', height: '36px', objectFit: 'cover' }}
                                    />
                                    <span className={onViewDetail ? "text-primary text-decoration-underline" : ""}>
                                        {asset.name}
                                    </span>
                                </div>
                            </td>
                            <td>
                                <div className="d-flex flex-column">
                                    <span className="small fw-medium font-monospace">{asset.assetTag}</span>
                                    <span className="small text-muted font-monospace">{asset.serialNumber}</span>
                                </div>
                            </td>
                            <td>{asset.model}</td>
                            <td>{asset.type}</td>
                            <td>{asset.department}</td>
                            <td>{asset.location}</td>
                            <td><StatusBadge status={asset.status} /></td>
                            <td>
                                {asset.assignee ? (
                                    <div className="d-flex align-items-center gap-1">
                                        <div
                                            className="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center me-1 flex-shrink-0"
                                            style={{ width: '24px', height: '24px', fontSize: '0.75rem' }}
                                        >
                                            {asset.assignee.charAt(0).toUpperCase()}
                                        </div>
                                        <span className="text-truncate" style={{ maxWidth: '130px' }}>{asset.assignee}</span>
                                        {asset.custodyDocumentUrl && (
                                            <button
                                                type="button"
                                                className="btn btn-link btn-sm p-0 ms-1 text-info text-decoration-none"
                                                onClick={() => onViewDocument?.(asset.custodyDocumentUrl!, asset.custodyDocumentName, asset)}
                                                title="Official Signed Delivery Document attached - Click to view"
                                            >
                                                📜
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="d-flex align-items-center gap-1">
                                        <span className="badge bg-secondary opacity-75">📦 In Stock</span>
                                        {onCheckout && (
                                            <button
                                                type="button"
                                                className="btn btn-link btn-sm p-0 ms-1 text-info text-decoration-none small"
                                                onClick={() => onCheckout(asset)}
                                                title="Assign to Employee"
                                            >
                                                + Assign
                                            </button>
                                        )}
                                    </div>
                                )}
                            </td>
                            <td>
                                {asset.warrantyExpiryDate ? (() => {
                                    const expiry = new Date(asset.warrantyExpiryDate);
                                    const daysLeft = Math.ceil((expiry.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                                    if (daysLeft < 0) {
                                        return <span className="badge bg-danger small" title={`Expired on ${expiry.toLocaleDateString()}`}>Expired</span>;
                                    } else if (daysLeft <= 60) {
                                        return <span className="badge bg-warning text-dark small" title={`Expires on ${expiry.toLocaleDateString()}`}>{daysLeft}d left</span>;
                                    } else {
                                        return <span className="small text-secondary">{expiry.toLocaleDateString()}</span>;
                                    }
                                })() : (
                                    <span className="text-secondary small">N/A</span>
                                )}
                            </td>
                            <td>${asset.purchaseCost.toLocaleString()}</td>
                            <td>${asset.currentValue.toLocaleString()}</td>
                            <td>{new Date(asset.purchaseDate).toLocaleDateString()}</td>
                            <td className="text-end">
                                <div className="d-flex justify-content-end gap-1">
                                    {onCheckout && !asset.assignee && (
                                        <Button
                                            variant="success"
                                            size="sm"
                                            onClick={() => onCheckout(asset)}
                                            title="Assign to Employee & Upload Signed Slip"
                                        >
                                            📤
                                        </Button>
                                    )}
                                    {asset.custodyDocumentUrl && onViewDocument && (
                                        <Button
                                            variant="outline-info"
                                            size="sm"
                                            onClick={() => onViewDocument(asset.custodyDocumentUrl!, asset.custodyDocumentName, asset)}
                                            title="View Signed Delivery Document"
                                        >
                                            📜
                                        </Button>
                                    )}
                                    {onViewDetail && (
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => onViewDetail(asset)}
                                            title="View Full Details"
                                        >
                                            🔍
                                        </Button>
                                    )}
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => onPrint(asset)}
                                        title="Print QR Tag"
                                    >
                                        🖨️
                                    </Button>
                                    <Button
                                        variant="info"
                                        size="sm"
                                        onClick={() => onViewHistory(asset)}
                                        title="View History"
                                    >
                                        🕒
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => onEdit(asset)}
                                        title="Edit Asset"
                                    >
                                        Edit
                                    </Button>
                                    <Button
                                        variant="danger"
                                        size="sm"
                                        onClick={() => onDelete(asset.id)}
                                        title="Delete / Retire Asset"
                                    >
                                        ×
                                    </Button>
                                </div>
                            </td>
                        </tr>
                    ))}
                    {sortedAssets.length === 0 && (
                        <tr>
                            <td colSpan={13} className="text-center py-5 text-muted">
                                No assets found. Add one to get started.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
};

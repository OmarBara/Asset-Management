import React, { useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';

interface DocumentViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentUrl: string | null;
  documentName?: string | null;
  title?: string;
  assetInfo?: {
    name: string;
    assetTag: string;
    assignee?: string;
  };
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  isOpen,
  onClose,
  documentUrl,
  documentName,
  title = 'Official Signed Delivery Document',
  assetInfo
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  if (!isOpen || !documentUrl) return null;

  const isPdf =
    documentUrl.toLowerCase().endsWith('.pdf') ||
    documentUrl.startsWith('data:application/pdf') ||
    (documentName && documentName.toLowerCase().endsWith('.pdf'));

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = documentUrl;
    link.download = documentName || `delivery-document-${assetInfo?.assetTag || 'asset'}.${isPdf ? 'pdf' : 'jpg'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>${title} - ${assetInfo?.assetTag || ''}</title>
          <style>
            body { font-family: system-ui, sans-serif; margin: 20px; text-align: center; }
            .header { margin-bottom: 20px; border-bottom: 2px solid #ccc; padding-bottom: 10px; }
            img { max-width: 100%; height: auto; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>Official Signed Delivery Document</h2>
            <p><strong>Asset:</strong> ${assetInfo?.name || ''} (${assetInfo?.assetTag || ''})</p>
            ${assetInfo?.assignee ? `<p><strong>Assignee / Custodian:</strong> ${assetInfo.assignee}</p>` : ''}
          </div>
          ${isPdf 
            ? `<p>Please use browser PDF print.</p>` 
            : `<img src="${documentUrl}" onload="window.print(); window.close();" />`
          }
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="xl">
      <div className="d-flex flex-column gap-3">
        {/* Document Header Card */}
        <div className="p-3 bg-body-tertiary rounded border border-secondary d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <span className="badge bg-success">
                ✓ Signed & Verified
              </span>
              <span className="badge bg-secondary font-monospace">
                {isPdf ? '📄 PDF Document' : '🖼️ Official Delivery Photo'}
              </span>
            </div>
            <div className="small text-light fw-medium">
              File: <span className="font-monospace text-info">{documentName || 'Signed_Delivery_Document'}</span>
            </div>
            {assetInfo && (
              <div className="small text-secondary mt-1">
                Asset: <strong className="text-white">{assetInfo.name}</strong> ({assetInfo.assetTag})
                {assetInfo.assignee && (
                  <span className="ms-2">| Handed to: <strong className="text-white">👤 {assetInfo.assignee}</strong></span>
                )}
              </div>
            )}
          </div>

          <div className="d-flex align-items-center gap-2">
            {!isPdf && (
              <div className="btn-group btn-group-sm me-1" role="group">
                <button
                  type="button"
                  className="btn btn-outline-secondary text-light"
                  onClick={() => setZoom(prev => Math.max(0.5, prev - 0.25))}
                  title="Zoom Out"
                >
                  🔍 -
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary text-light"
                  onClick={() => { setZoom(1); setRotation(0); }}
                  title="Reset Zoom"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary text-light"
                  onClick={() => setZoom(prev => Math.min(3, prev + 0.25))}
                  title="Zoom In"
                >
                  🔍 +
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary text-light"
                  onClick={() => setRotation(prev => (prev + 90) % 360)}
                  title="Rotate 90°"
                >
                  🔄
                </button>
              </div>
            )}

            <Button variant="secondary" size="sm" onClick={handleDownload} title="Download Document">
              ⬇️ Download
            </Button>
            <Button variant="primary" size="sm" onClick={handlePrint} title="Print Document">
              🖨️ Print
            </Button>
          </div>
        </div>

        {/* Document Display Area */}
        <div
          className="rounded border border-secondary bg-dark p-2 d-flex align-items-center justify-content-center"
          style={{ minHeight: '480px', maxHeight: '72vh', overflow: 'auto' }}
        >
          {isPdf ? (
            <iframe
              src={documentUrl}
              title="Signed Handover Document PDF"
              className="w-100 rounded"
              style={{ height: '650px', border: 'none' }}
            />
          ) : (
            <div style={{ transform: `scale(${zoom}) rotate(${rotation}deg)`, transition: 'transform 0.15s ease' }}>
              <img
                src={documentUrl}
                alt="Official Signed Delivery Document"
                className="img-fluid rounded shadow"
                style={{ maxHeight: '68vh', objectFit: 'contain' }}
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

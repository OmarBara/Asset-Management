import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { Asset, MasterLicense, Accessory, HardwareComponent, User } from '../../types';
import { Modal } from './Modal';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: Asset[];
  licenses: MasterLicense[];
  accessories: Accessory[];
  components: HardwareComponent[];
  users: User[];
  onSelectItem: (category: 'asset' | 'license' | 'accessory' | 'component' | 'user', item: any) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  assets,
  licenses,
  accessories,
  components,
  users,
  onSelectItem
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        assets: [],
        licenses: [],
        accessories: [],
        components: [],
        users: [],
        total: 0
      };
    }

    const matchedAssets = assets.filter(a =>
      a.name.toLowerCase().includes(q) ||
      a.assetTag.toLowerCase().includes(q) ||
      a.serialNumber.toLowerCase().includes(q) ||
      (a.assignee && a.assignee.toLowerCase().includes(q)) ||
      a.location.toLowerCase().includes(q) ||
      a.model.toLowerCase().includes(q)
    ).slice(0, 5);

    const matchedLicenses = licenses.filter(l =>
      l.name.toLowerCase().includes(q) ||
      l.manufacturer.toLowerCase().includes(q) ||
      l.key.toLowerCase().includes(q)
    ).slice(0, 4);

    const matchedUsers = users.filter(u =>
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.department.toLowerCase().includes(q)
    ).slice(0, 4);

    const matchedAccessories = accessories.filter(acc =>
      acc.name.toLowerCase().includes(q) ||
      acc.category.toLowerCase().includes(q)
    ).slice(0, 3);

    const matchedComponents = components.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.serial.toLowerCase().includes(q)
    ).slice(0, 3);

    const total = matchedAssets.length + matchedLicenses.length + matchedUsers.length + matchedAccessories.length + matchedComponents.length;

    return {
      assets: matchedAssets,
      licenses: matchedLicenses,
      users: matchedUsers,
      accessories: matchedAccessories,
      components: matchedComponents,
      total
    };
  }, [query, assets, licenses, accessories, components, users]);

  const handleSelect = (category: 'asset' | 'license' | 'accessory' | 'component' | 'user', item: any) => {
    onSelectItem(category, item);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Global Search (Ctrl+K)" size="lg">
      <div className="mb-3">
        <div className="input-group input-group-lg">
          <span className="input-group-text bg-dark border-secondary text-secondary">🔍</span>
          <input
            ref={inputRef}
            type="text"
            className="form-control bg-dark text-white border-secondary"
            placeholder="Type asset tag, serial, employee name, software..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button className="btn btn-outline-secondary border-secondary" onClick={() => setQuery('')}>
              ✕
            </button>
          )}
        </div>
      </div>

      <div style={{ maxHeight: '420px', overflowY: 'auto' }}>
        {!query.trim() && (
          <div className="text-center py-5 text-secondary">
            <div className="fs-1 mb-2">⚡</div>
            <p className="mb-1 fw-medium">Instant IT Inventory Search</p>
            <p className="small mb-0">Search across {assets.length} assets, {licenses.length} software licenses, and {users.length} employees</p>
          </div>
        )}

        {query.trim() && results.total === 0 && (
          <div className="text-center py-5 text-secondary">
            <p className="mb-0">No matching hardware, licenses, or users found for "{query}".</p>
          </div>
        )}

        {/* Assets Section */}
        {results.assets.length > 0 && (
          <div className="mb-3">
            <div className="text-secondary small fw-bold text-uppercase px-2 mb-1">
              📦 Hardware Assets ({results.assets.length})
            </div>
            <div className="list-group">
              {results.assets.map(asset => (
                <button
                  key={asset.id}
                  className="list-group-item list-group-item-action bg-dark text-white border-secondary d-flex justify-content-between align-items-center py-2"
                  onClick={() => handleSelect('asset', asset)}
                >
                  <div className="d-flex align-items-center gap-3">
                    <img
                      src={asset.image}
                      alt={asset.name}
                      className="rounded"
                      style={{ width: '32px', height: '32px', objectFit: 'cover' }}
                    />
                    <div>
                      <div className="fw-medium text-light">{asset.name}</div>
                      <div className="small text-secondary font-monospace">
                        Tag: <span className="text-warning">{asset.assetTag}</span> | SN: {asset.serialNumber} | {asset.model}
                      </div>
                    </div>
                  </div>
                  <div className="text-end">
                    <span className="badge bg-secondary mb-1 d-block">{asset.department}</span>
                    <span className="small text-secondary">
                      {asset.assignee ? `👤 ${asset.assignee}` : '📦 In Stock'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Users Section */}
        {results.users.length > 0 && (
          <div className="mb-3">
            <div className="text-secondary small fw-bold text-uppercase px-2 mb-1">
              👥 Employees & Users ({results.users.length})
            </div>
            <div className="list-group">
              {results.users.map(user => (
                <button
                  key={user.id}
                  className="list-group-item list-group-item-action bg-dark text-white border-secondary d-flex justify-content-between align-items-center py-2"
                  onClick={() => handleSelect('user', user)}
                >
                  <div className="d-flex align-items-center gap-2">
                    <div
                      className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center fw-bold"
                      style={{ width: '32px', height: '32px', fontSize: '0.85rem' }}
                    >
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <div className="fw-medium text-light">{user.name}</div>
                      <div className="small text-secondary">{user.email}</div>
                    </div>
                  </div>
                  <span className="badge bg-dark border border-secondary">{user.department}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Licenses Section */}
        {results.licenses.length > 0 && (
          <div className="mb-3">
            <div className="text-secondary small fw-bold text-uppercase px-2 mb-1">
              🔑 Software Licenses ({results.licenses.length})
            </div>
            <div className="list-group">
              {results.licenses.map(lic => (
                <button
                  key={lic.id}
                  className="list-group-item list-group-item-action bg-dark text-white border-secondary d-flex justify-content-between align-items-center py-2"
                  onClick={() => handleSelect('license', lic)}
                >
                  <div>
                    <div className="fw-medium text-light">{lic.name}</div>
                    <div className="small text-secondary">{lic.manufacturer} • Key: <code>{lic.key}</code></div>
                  </div>
                  <span className="badge bg-info text-dark">{lic.status}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Accessories & Components */}
        {(results.accessories.length > 0 || results.components.length > 0) && (
          <div className="mb-2">
            <div className="text-secondary small fw-bold text-uppercase px-2 mb-1">
              ⌨️ Peripherals & Parts ({results.accessories.length + results.components.length})
            </div>
            <div className="list-group">
              {results.accessories.map(acc => (
                <button
                  key={acc.id}
                  className="list-group-item list-group-item-action bg-dark text-white border-secondary d-flex justify-content-between align-items-center py-2"
                  onClick={() => handleSelect('accessory', acc)}
                >
                  <div>
                    <div className="fw-medium text-light">⌨️ {acc.name}</div>
                    <div className="small text-secondary">Category: {acc.category} | Avail: {acc.totalQty - acc.checkedOutQty}/{acc.totalQty}</div>
                  </div>
                  <span className="badge bg-secondary">{acc.location}</span>
                </button>
              ))}
              {results.components.map(comp => (
                <button
                  key={comp.id}
                  className="list-group-item list-group-item-action bg-dark text-white border-secondary d-flex justify-content-between align-items-center py-2"
                  onClick={() => handleSelect('component', comp)}
                >
                  <div>
                    <div className="fw-medium text-light">🔌 {comp.name}</div>
                    <div className="small text-secondary">SN: {comp.serial} | Avail: {comp.remainingQty}/{comp.totalQty}</div>
                  </div>
                  <span className="badge bg-secondary">{comp.location}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

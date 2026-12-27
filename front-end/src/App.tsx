import { useState, useMemo, useRef } from 'react';
import { Layout } from './layouts/Layout';
import { StatCard } from './components/shared/StatCard';
import { AssetTable } from './features/assets/AssetTable';
import { Button } from './components/shared/Button';
import { Modal } from './components/shared/Modal';
import { AssetForm } from './features/assets/AssetForm';
import { LicenseForm } from './features/licenses/LicenseForm';
import { LicenseTable } from './features/licenses/LicenseTable';
import { ListManager } from './components/shared/ListManager';
import { HistoryView } from './features/history/HistoryView';
import { ReportsView } from './features/reports/ReportsView';
import { UserView } from './features/users/UserView';
import { GroupsView } from './features/users/GroupsView';
import { RolesView } from './features/users/RolesView';
import { GlobalHistoryView } from './features/history/GlobalHistoryView';
import { useAuth } from './providers/AuthContext';
import { LoginView } from './features/auth/LoginView';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { QRCodeTag } from './components/shared/QRCodeTag';
import { AccessoryForm } from './features/accessories/AccessoryForm';
import { AccessoryTable } from './features/accessories/AccessoryTable';
import { ComponentForm } from './features/components/ComponentForm';
import { ComponentTable } from './features/components/ComponentTable';
import { ProcurementTable } from './features/procurement/ProcurementTable';
import { ProcurementForm } from './features/procurement/ProcurementForm';
import { ReconciliationReport } from './features/procurement/ReconciliationReport';
import { useAppContext } from './providers/AppContext';
import { AssetDetailModal } from './features/assets/AssetDetailModal';
import { AssetCheckoutModal } from './features/assets/AssetCheckoutModal';
import { DocumentViewerModal } from './components/shared/DocumentViewerModal';
import { GlobalSearchModal } from './components/shared/GlobalSearchModal';
import { exportAssetsToExcel, parseAssetsFile } from './utils/assetImportExport';
import { apiClient } from './api/apiClient';
import { HelpdeskView } from './features/helpdesk/HelpdeskView';
import { SupportPortal } from './features/portal/SupportPortal';
import { PortalLogin } from './features/portal/PortalLogin';
import { portalService } from './api/portalService';
import type { Asset, MasterLicense, LicenseSeat, Accessory, HardwareComponent, ProcurementBatch, PortalUser } from './types';

function App() {
  const { isAuthenticated, user: authUser } = useAuth();
  const { state, dispatch } = useAppContext();
  const { assets, masterLicenses, licenseSeats, accessories, components, procurementBatches, departments, locations, assetTypes } = state;

  const [activeTab, setActiveTab] = useState<'dashboard' | 'assets' | 'accessories' | 'components' | 'procurement' | 'departments' | 'locations' | 'types' | 'history' | 'licenses' | 'reports' | 'users' | 'groups' | 'roles' | 'helpdesk'>('dashboard');
  const [portalUser, setPortalUser] = useState<PortalUser | null>(() => portalService.getCurrentUser());
  const [authMode, setAuthMode] = useState<'admin' | 'portal'>('admin');
  const [searchFilters, setSearchFilters] = useState({
    assets: { id: '', name: '', date: '' },
    licenses: { name: '', manufacturer: '' },
    accessories: { name: '', type: '' },
    components: { name: '', serial: '' }
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [editingLicense, setEditingLicense] = useState<MasterLicense | null>(null);
  const [editingAccessory, setEditingAccessory] = useState<Accessory | null>(null);
  const [editingComponent, setEditingComponent] = useState<HardwareComponent | null>(null);
  const [editingBatch, setEditingBatch] = useState<ProcurementBatch | null>(null);
  const [viewingHistory, setViewingHistory] = useState<{ type: string, item: any } | null>(null);
  const [printingAsset, setPrintingAsset] = useState<Asset | null>(null);
  const [selectedAssetForDetail, setSelectedAssetForDetail] = useState<Asset | null>(null);
  const [selectedAssetForCheckout, setSelectedAssetForCheckout] = useState<Asset | null>(null);
  const [selectedDocForViewer, setSelectedDocForViewer] = useState<{ url: string; name?: string; asset?: Asset } | null>(null);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const importFileInputRef = useRef<HTMLInputElement>(null);

  // Statistics
  const stats = useMemo(() => {
    const assetValue = assets.reduce((sum, asset) => sum + asset.purchaseCost, 0);
    const accessoryValue = accessories.reduce((sum, acc) => sum + (acc.totalQty * acc.unitCost), 0);
    const componentValue = components.reduce((sum, comp) => sum + (comp.totalQty * comp.unitCost), 0);
    const totalValue = assetValue + accessoryValue + componentValue;

    const activeCount = assets.filter(a => a.status === 'active').length;
    const assignedSeats = licenseSeats.filter(s => s.status === 'assigned').length;

    return {
      totalAssets: assets.length,
      totalLicenses: masterLicenses.length,
      totalAccessories: accessories.length,
      totalComponents: components.length,
      assignedSeats,
      totalSeats: licenseSeats.length,
      totalValue,
      activeCount,
      expiringLicenses: masterLicenses.filter(l => l.status === 'expiring').length
    };
  }, [assets, masterLicenses, licenseSeats, accessories, components]);

  // Operational Attention / Health Items
  const attentionItems = useMemo(() => {
    const expiringWarranties = assets.filter(a => {
      if (!a.warrantyExpiryDate) return false;
      const days = Math.ceil((new Date(a.warrantyExpiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      return days <= 60;
    });

    const highCapacityLicenses = masterLicenses.filter(lic => {
      const seats = licenseSeats.filter(s => s.masterLicenseId === lic.id);
      const used = seats.filter(s => s.status === 'assigned').length;
      return seats.length > 0 && (used / seats.length >= 0.85 || lic.status === 'expiring');
    });

    const deployedCount = assets.filter(a => !!a.assignee && a.status === 'active').length;
    const inStockCount = assets.filter(a => !a.assignee && a.status === 'active').length;
    const maintenanceCount = assets.filter(a => a.status === 'maintenance').length;
    const retiredCount = assets.filter(a => a.status === 'retired').length;

    return {
      expiringWarranties,
      highCapacityLicenses,
      deployedCount,
      inStockCount,
      maintenanceCount,
      retiredCount
    };
  }, [assets, masterLicenses, licenseSeats]);

  const handleCheckInAssetToStock = async (asset: Asset) => {
    dispatch({
      type: 'UPDATE_ASSET',
      payload: { ...asset, assignee: '', custodyDocumentUrl: undefined, custodyDocumentName: undefined },
      actor: authUser?.name || 'Admin User'
    } as any);
    setSelectedAssetForDetail(prev => prev && prev.id === asset.id ? { ...prev, assignee: '', custodyDocumentUrl: undefined, custodyDocumentName: undefined } : prev);
    try {
      await apiClient.assets.checkin(asset.id, 'Asset returned to stock');
    } catch (e) {
      console.warn('Backend checkin sync failed, saved locally:', e);
    }
  };

  const handleExportAssets = () => {
    exportAssetsToExcel(assets);
  };

  const handleImportAssetsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { assets: parsedAssets, errors } = await parseAssetsFile(file, assets);
      if (errors.length > 0) {
        alert(`Spreadsheet validation notes (${errors.length}):\n\n` + errors.slice(0, 5).join('\n') + (errors.length > 5 ? `\n...and ${errors.length - 5} more issues` : ''));
        if (parsedAssets.length === 0) return;
      }

      if (parsedAssets.length > 0) {
        if (confirm(`Parsed and validated ${parsedAssets.length} assets ready for import.\n\nAdd them to IT inventory now?`)) {
          parsedAssets.forEach(item => {
            dispatch({
              type: 'ADD_ASSET',
              payload: { ...item, id: crypto.randomUUID() },
              actor: authUser?.name || 'Admin User'
            } as any);
          });
          alert(`Successfully imported ${parsedAssets.length} assets!`);
        }
      }
    } catch (err: any) {
      alert(`Error reading file: ${err.message}`);
    } finally {
      if (importFileInputRef.current) {
        importFileInputRef.current.value = '';
      }
    }
  };

  const handleGlobalSearchSelect = (category: 'asset' | 'license' | 'accessory' | 'component' | 'user', item: any) => {
    if (category === 'asset') {
      setSelectedAssetForDetail(item);
    } else if (category === 'license') {
      setActiveTab('licenses');
      setSearchFilters(prev => ({ ...prev, licenses: { ...prev.licenses, name: item.name } }));
    } else if (category === 'accessory') {
      setActiveTab('accessories');
      setSearchFilters(prev => ({ ...prev, accessories: { ...prev.accessories, name: item.name } }));
    } else if (category === 'component') {
      setActiveTab('components');
      setSearchFilters(prev => ({ ...prev, components: { ...prev.components, name: item.name } }));
    } else if (category === 'user') {
      setActiveTab('users');
    }
  };

  // Asset Handlers
  const handleAddAsset = async (data: Omit<Asset, 'id'>, licenseAssignments: string[]) => {
    const newAsset: Asset = { ...data, id: crypto.randomUUID(), assignedLicenses: licenseAssignments };
    dispatch({ type: 'ADD_ASSET', payload: newAsset, actor: authUser?.name || 'Admin User' } as any);
    setIsModalOpen(false);
    try {
      await apiClient.assets.create(newAsset);
    } catch (e) {
      console.warn('Backend sync failed, saved locally:', e);
    }
  };

  const handleUpdateAsset = async (data: Omit<Asset, 'id'>, licenseAssignments: string[]) => {
    if (!editingAsset) return;
    const updated = { ...data, id: editingAsset.id, assignedLicenses: licenseAssignments } as Asset;
    dispatch({
      type: 'UPDATE_ASSET',
      payload: updated,
      actor: authUser?.name || 'Admin User'
    } as any);
    setIsModalOpen(false);
    setEditingAsset(null);
    try {
      await apiClient.assets.update(editingAsset.id, updated);
    } catch (e) {
      console.warn('Backend sync failed, saved locally:', e);
    }
  };

  const handleCheckoutAsset = (asset: Asset) => {
    setSelectedAssetForCheckout(asset);
  };

  const handleConfirmAssetCheckout = async (assetId: string, checkoutData: {
    assignee: string;
    department: string;
    location: string;
    condition: string;
    notes: string;
    documentUrl?: string;
    documentName?: string;
  }) => {
    const asset = assets.find(a => a.id === assetId);
    if (!asset) return;

    const updatedAsset: Asset = {
      ...asset,
      assignee: checkoutData.assignee,
      department: checkoutData.department,
      location: checkoutData.location,
      status: 'active',
      custodyDocumentUrl: checkoutData.documentUrl,
      custodyDocumentName: checkoutData.documentName
    };

    dispatch({
      type: 'UPDATE_ASSET',
      payload: updatedAsset,
      actor: authUser?.name || 'Admin User',
      condition: checkoutData.condition,
      notes: checkoutData.notes
    } as any);

    try {
      await apiClient.assets.checkout(assetId, {
        assignee: checkoutData.assignee,
        department: checkoutData.department,
        location: checkoutData.location,
        condition: checkoutData.condition,
        notes: checkoutData.notes,
        documentUrl: checkoutData.documentUrl,
        documentName: checkoutData.documentName
      });
    } catch (e) {
      console.warn('Backend checkout sync failed, saved locally:', e);
    }
  };


  const handleDeleteAsset = async (id: string) => {
    const asset = assets.find(a => a.id === id);
    if (!asset) return;

    if (asset.status !== 'retired') {
      const choice = confirm(
        `Asset "${asset.name}" (${asset.assetTag}) is currently ${asset.status.toUpperCase()}.\n\n` +
        `Do you want to RETIRE this asset?\n` +
        `• [OK] = Mark as RETIRED (Preserves history & audit trail)\n` +
        `• [Cancel] = Keep asset unchanged`
      );
      if (choice) {
        dispatch({
          type: 'UPDATE_ASSET',
          payload: { ...asset, status: 'retired' },
          actor: authUser?.name || 'Admin User'
        } as any);
        apiClient.assets.delete(id, false).catch(console.warn);
      }
    } else {
      if (confirm(`Permanently delete retired asset "${asset.name}"? This cannot be undone and will delete all audit history.`)) {
        dispatch({ type: 'DELETE_ASSET', payload: id });
        apiClient.assets.delete(id, true).catch(console.warn);
      }
    }
  };

  // License Handlers
  const handleAddLicense = async (data: Omit<MasterLicense, 'id'>, initialSeats: Omit<LicenseSeat, 'id' | 'masterLicenseId'>[]) => {
    const masterId = crypto.randomUUID();
    const license: MasterLicense = { ...data, id: masterId };
    const seats: LicenseSeat[] = initialSeats.map(s => ({ ...s, id: crypto.randomUUID(), masterLicenseId: masterId }));
    dispatch({ type: 'ADD_LICENSE', payload: { license, seats } });
    setIsModalOpen(false);
    try {
      await apiClient.licenses.create(license);
    } catch (e) {
      console.warn('Backend sync failed, saved locally:', e);
    }
  };

  const handleUpdateLicense = (data: Omit<MasterLicense, 'id'>) => {
    if (!editingLicense) return;
    dispatch({ type: 'UPDATE_LICENSE', payload: { ...data, id: editingLicense.id } as MasterLicense });
    setIsModalOpen(false);
    setEditingLicense(null);
  };

  const handleDeleteLicense = (id: string) => {
    if (confirm('Are you sure you want to delete this license and all its seats?')) {
      dispatch({ type: 'DELETE_LICENSE', payload: id });
    }
  };

  const handleUpdateSeat = (seatId: string, updates: Partial<LicenseSeat>) => {
    const seat = licenseSeats.find(s => s.id === seatId);
    if (seat) {
      dispatch({ type: 'UPDATE_SEAT', payload: { ...seat, ...updates }, actor: authUser?.name || 'Admin User' } as any);
      if (updates.status === 'assigned') {
        apiClient.licenses.assignSeat({
          seatId,
          assignedToType: updates.assignedToType || 'person',
          assignedToId: updates.assignedToId,
          assignedToUser: updates.assignedToId
        }).catch(console.warn);
      } else if (updates.status === 'available') {
        apiClient.licenses.revokeSeat(seatId).catch(console.warn);
      }
    }
  };

  // Accessory Handlers
  const handleAddAccessory = (data: Omit<Accessory, 'id'>) => {
    const newAcc: Accessory = { ...data, id: crypto.randomUUID() };
    dispatch({ type: 'SET_ACCESSORIES', payload: [newAcc, ...accessories] });
    setIsModalOpen(false);
  };

  const handleUpdateAccessory = (data: Omit<Accessory, 'id'>) => {
    if (!editingAccessory) return;
    dispatch({ type: 'UPDATE_ACCESSORY', payload: { ...data, id: editingAccessory.id } as Accessory });
    setIsModalOpen(false);
    setEditingAccessory(null);
  };

  const handleDeleteAccessory = (id: string) => {
    if (confirm('Are you sure you want to delete this accessory?')) {
      dispatch({ type: 'SET_ACCESSORIES', payload: accessories.filter(a => a.id !== id) });
    }
  };

  const handleCheckoutAccessory = (acc: Accessory) => {
    const target = prompt(`Check out 1 unit of "${acc.name}" to which employee or department?`, 'Staff Member');
    if (target === null) return;

    const event: any = {
      id: crypto.randomUUID(),
      assetId: acc.id,
      date: new Date().toISOString(),
      type: 'checkout',
      description: `Checked out 1 unit to ${target}`,
      assignedTo: target,
      assignedBy: authUser?.name || 'Admin User',
      location: acc.location
    };

    dispatch({
      type: 'UPDATE_ACCESSORY',
      payload: {
        ...acc,
        checkedOutQty: acc.checkedOutQty + 1,
        history: [event, ...(acc.history || [])]
      }
    });
    apiClient.accessories.checkout(acc.id, 1, target).catch(console.warn);
  };

  const handleCheckinAccessory = (acc: Accessory) => {
    if (acc.checkedOutQty <= 0) return;
    const from = prompt(`Return / check in 1 unit of "${acc.name}" from whom?`, 'Staff Member');
    if (from === null) return;

    const event: any = {
      id: crypto.randomUUID(),
      assetId: acc.id,
      date: new Date().toISOString(),
      type: 'checkin',
      description: `Checked in 1 unit returned by ${from}`,
      assignedTo: 'Stock',
      assignedBy: authUser?.name || 'Admin User',
      location: acc.location
    };

    dispatch({
      type: 'UPDATE_ACCESSORY',
      payload: {
        ...acc,
        checkedOutQty: acc.checkedOutQty - 1,
        history: [event, ...(acc.history || [])]
      }
    });
    apiClient.accessories.checkin(acc.id, 1).catch(console.warn);
  };

  // Component Handlers
  const handleAddComponent = (data: Omit<HardwareComponent, 'id'>) => {
    const newComp: HardwareComponent = { ...data, id: crypto.randomUUID() };
    dispatch({ type: 'SET_COMPONENTS', payload: [newComp, ...components] });
    setIsModalOpen(false);
    apiClient.components.create(newComp).catch(console.warn);
  };

  const handleUpdateComponent = (data: Omit<HardwareComponent, 'id'>) => {
    if (!editingComponent) return;
    dispatch({ type: 'UPDATE_COMPONENT', payload: { ...data, id: editingComponent.id } as HardwareComponent });
    setIsModalOpen(false);
    setEditingComponent(null);
  };

  const handleDeleteComponent = (id: string) => {
    if (confirm('Are you sure you want to delete this component?')) {
      dispatch({ type: 'DELETE_COMPONENT', payload: id });
    }
  };

  const handleCheckoutComponent = (comp: HardwareComponent) => {
    if (comp.remainingQty <= 0) return;
    const target = prompt(`Allocate 1 unit of "${comp.name}" to which hardware asset or department?`, 'AST-001 MacBook Pro');
    if (target === null) return;

    const event: any = {
      id: crypto.randomUUID(),
      assetId: comp.id,
      date: new Date().toISOString(),
      type: 'checkout',
      description: `Allocated 1 unit to ${target}`,
      assignedTo: target,
      assignedBy: authUser?.name || 'Admin User',
      location: comp.location
    };

    dispatch({
      type: 'UPDATE_COMPONENT',
      payload: {
        ...comp,
        remainingQty: comp.remainingQty - 1,
        history: [event, ...(comp.history || [])]
      }
    });
    apiClient.components.checkout(comp.id, 1, target).catch(console.warn);
  };

  const handleCheckinComponent = (comp: HardwareComponent) => {
    if (comp.remainingQty >= comp.totalQty) return;
    const source = prompt(`Return 1 unit of "${comp.name}" from which asset or project?`, 'Returned Component');
    if (source === null) return;

    const event: any = {
      id: crypto.randomUUID(),
      assetId: comp.id,
      date: new Date().toISOString(),
      type: 'checkin',
      description: `Returned 1 unit from ${source}`,
      assignedTo: 'Storage',
      assignedBy: authUser?.name || 'Admin User',
      location: comp.location
    };

    dispatch({
      type: 'UPDATE_COMPONENT',
      payload: {
        ...comp,
        remainingQty: comp.remainingQty + 1,
        history: [event, ...(comp.history || [])]
      }
    });
    apiClient.components.checkin(comp.id, 1).catch(console.warn);
  };

  // Filtering Logic
  const filteredAssets = useMemo(() => {
    return assets.filter(asset => {
      const filters = searchFilters.assets;
      const matchId = !filters.id || asset.assetTag.toLowerCase().includes(filters.id.toLowerCase()) || asset.id.toLowerCase().includes(filters.id.toLowerCase());
      const matchName = !filters.name || asset.name.toLowerCase().includes(filters.name.toLowerCase());
      const matchDate = !filters.date || asset.purchaseDate.includes(filters.date);
      return matchId && matchName && matchDate;
    });
  }, [assets, searchFilters.assets]);

  const filteredLicenses = useMemo(() => {
    return masterLicenses.filter(license => {
      const filters = searchFilters.licenses;
      const matchName = !filters.name || license.name.toLowerCase().includes(filters.name.toLowerCase());
      const matchManufacturer = !filters.manufacturer || license.manufacturer.toLowerCase().includes(filters.manufacturer.toLowerCase());
      return matchName && matchManufacturer;
    });
  }, [masterLicenses, searchFilters.licenses]);

  const filteredAccessories = useMemo(() => {
    return accessories.filter(acc => {
      const filters = searchFilters.accessories;
      const matchName = !filters.name || acc.name.toLowerCase().includes(filters.name.toLowerCase());
      const matchType = !filters.type || acc.category.toLowerCase().includes(filters.type.toLowerCase());
      return matchName && matchType;
    });
  }, [accessories, searchFilters.accessories]);

  const filteredComponents = useMemo(() => {
    return components.filter(comp => {
      const filters = searchFilters.components;
      const matchName = !filters.name || comp.name.toLowerCase().includes(filters.name.toLowerCase());
      const matchSerial = !filters.serial || comp.serial.toLowerCase().includes(filters.serial.toLowerCase());
      return matchName && matchSerial;
    });
  }, [components, searchFilters.components]);

  const handleScanQR = () => {
    const mockId = prompt("Enter Asset Tag or Scan QR Code (Mock):");
    if (mockId) {
      setSearchFilters(prev => ({ ...prev, assets: { ...prev.assets, id: mockId } }));
    }
  };

  const clearFilters = (entity: keyof typeof searchFilters) => {
    setSearchFilters(prev => ({
      ...prev,
      [entity]: entity === 'assets' ? { id: '', name: '', date: '' } :
        entity === 'licenses' ? { name: '', manufacturer: '' } :
          entity === 'accessories' ? { name: '', type: '' } :
            { name: '', serial: '' }
    }));
  };

  // Procurement Handlers
  const handleAddBatch = (data: Omit<ProcurementBatch, 'id'>) => {
    const newBatch = { ...data, id: crypto.randomUUID() } as ProcurementBatch;
    dispatch({ type: 'ADD_BATCH', payload: newBatch });
    setIsModalOpen(false);
    apiClient.procurement.create(newBatch).catch(console.warn);
  };

  const handleUpdateBatch = (data: Omit<ProcurementBatch, 'id'>) => {
    if (!editingBatch) return;
    dispatch({ type: 'UPDATE_BATCH', payload: { ...data, id: editingBatch.id } as ProcurementBatch });
    setIsModalOpen(false);
    setEditingBatch(null);
  };

  const handleDeleteBatch = (id: string) => {
    if (confirm('Are you sure you want to delete this batch?')) {
      dispatch({ type: 'DELETE_BATCH', payload: id });
    }
  };

  // Modal State Management
  const openAddModal = () => {
    setEditingAsset(null);
    setEditingLicense(null);
    setEditingAccessory(null);
    setEditingComponent(null);
    setEditingBatch(null);
    setIsModalOpen(true);
  };

  const openAssetEditModal = (asset: Asset) => {
    setEditingAsset(asset);
    setIsModalOpen(true);
  };

  const openLicenseEditModal = (license: MasterLicense) => {
    setEditingLicense(license);
    setIsModalOpen(true);
  };

  const openAccessoryEditModal = (acc: Accessory) => {
    setEditingAccessory(acc);
    setIsModalOpen(true);
  };

  const openComponentEditModal = (comp: HardwareComponent) => {
    setEditingComponent(comp);
    setIsModalOpen(true);
  };

  const openBatchEditModal = (batch: ProcurementBatch) => {
    setEditingBatch(batch);
    setIsModalOpen(true);
  };

  const openHistoryModal = (type: string, item: any) => {
    setViewingHistory({ type, item });
    setIsHistoryModalOpen(true);
  };

  const handlePrintAsset = (asset: Asset) => {
    setPrintingAsset(asset);
    setIsPrintModalOpen(true);
  };

  if (authMode === 'portal') {
    if (portalUser) {
      return (
        <SupportPortal
          currentUser={portalUser}
          onLogout={() => {
            portalService.logout();
            setPortalUser(null);
          }}
          onBackToAdmin={() => setAuthMode('admin')}
        />
      );
    }
    return (
      <PortalLogin
        onLoginSuccess={(u) => setPortalUser(u)}
        onSwitchToAdminLogin={() => setAuthMode('admin')}
      />
    );
  }

  if (!isAuthenticated) {
    return <LoginView onSwitchToPortal={() => setAuthMode('portal')} />;
  }

  return (
    <ProtectedRoute>
      <Layout
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenSearch={() => setIsGlobalSearchOpen(true)}
        onOpenPortal={() => setAuthMode('portal')}
      >
        <input
          type="file"
          ref={importFileInputRef}
          style={{ display: 'none' }}
          accept=".xlsx,.xls,.csv"
          onChange={handleImportAssetsFile}
        />

        <div className="d-flex justify-content-between align-items-center mb-4">
          <div>
            {activeTab === 'dashboard' && (
              <span className="text-secondary small">IT Asset & Inventory Management Dashboard</span>
            )}
          </div>
          <div className="d-flex gap-2">
            {activeTab === 'dashboard' && (
              <>
                <Button variant="secondary" onClick={() => importFileInputRef.current?.click()} title="Import assets from Excel or CSV file">
                  📥 Import CSV/Excel
                </Button>
                <Button variant="secondary" onClick={handleExportAssets} title="Export all inventory to Excel spreadsheet">
                  📤 Export Excel
                </Button>
                <Button variant="secondary" onClick={() => setIsGlobalSearchOpen(true)}>
                  🔍 Search (Ctrl+K)
                </Button>
                <Button onClick={openAddModal} variant="primary">
                  + Add Asset
                </Button>
              </>
            )}
            {activeTab === 'assets' && (
              <>
                <Button variant="secondary" onClick={() => importFileInputRef.current?.click()} title="Import assets from Excel or CSV file">
                  📥 Import CSV/Excel
                </Button>
                <Button variant="secondary" onClick={handleExportAssets} title="Export inventory to Excel spreadsheet">
                  📤 Export Excel
                </Button>
                <Button onClick={openAddModal} variant="primary">
                  + Add Asset
                </Button>
              </>
            )}
            {(['licenses', 'accessories', 'components', 'procurement'].includes(activeTab)) && (
              <Button onClick={openAddModal} variant="primary">
                + Add {activeTab === 'accessories' ? 'Accessory' : activeTab === 'components' ? 'Component' : activeTab === 'procurement' ? 'Batch' : 'License'}
              </Button>
            )}
          </div>
        </div>

        {activeTab === 'dashboard' && (
          <>
            <div className="row g-4 mb-4">
              <div className="col-md-3"><StatCard title="Total Assets" value={stats.totalAssets} icon="📦" /></div>
              <div className="col-md-3"><StatCard title="Licenses" value={stats.totalLicenses} icon="🔑" /></div>
              <div className="col-md-3"><StatCard title="Accessories" value={stats.totalAccessories} icon="⌨️" /></div>
              <div className="col-md-3"><StatCard title="Inventory Value" value={`$${stats.totalValue.toLocaleString()}`} icon="💰" /></div>
            </div>

            {/* Needs Attention & IT Health Center */}
            <div className="row g-4 mb-4">
              <div className="col-lg-7">
                <div className="card bg-dark border-secondary h-100">
                  <div className="card-header border-secondary d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 fs-6 fw-bold">⚠️ Needs Attention & Health Alerts</h5>
                    <span className="badge bg-danger">
                      {attentionItems.expiringWarranties.length + attentionItems.highCapacityLicenses.length} Action Items
                    </span>
                  </div>
                  <div className="card-body">
                    {attentionItems.expiringWarranties.length > 0 ? (
                      <div className="mb-3">
                        <div className="text-secondary small fw-bold text-uppercase mb-2">Expiring / Expired Hardware Warranties</div>
                        <div className="list-group list-group-flush">
                          {attentionItems.expiringWarranties.slice(0, 4).map(asset => {
                            const expiry = new Date(asset.warrantyExpiryDate!);
                            const daysLeft = Math.ceil((expiry.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                            return (
                              <div key={asset.id} className="list-group-item bg-transparent text-white border-secondary px-0 py-2 d-flex justify-content-between align-items-center">
                                <div>
                                  <div className="fw-medium">
                                    <span className="text-warning font-monospace me-2">{asset.assetTag}</span>
                                    {asset.name}
                                  </div>
                                  <div className="small text-secondary">
                                    {asset.assignee ? `👤 ${asset.assignee}` : '📦 In Stock'} • Dept: {asset.department}
                                  </div>
                                </div>
                                <div className="d-flex align-items-center gap-2">
                                  {daysLeft < 0 ? (
                                    <span className="badge bg-danger">Expired</span>
                                  ) : (
                                    <span className="badge bg-warning text-dark">{daysLeft}d left</span>
                                  )}
                                  <Button variant="secondary" size="sm" onClick={() => setSelectedAssetForDetail(asset)}>
                                    View
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 bg-body-tertiary rounded border border-secondary mb-3 text-secondary small">
                        ✅ All hardware asset warranties are healthy and up-to-date.
                      </div>
                    )}

                    {attentionItems.highCapacityLicenses.length > 0 && (
                      <div>
                        <div className="text-secondary small fw-bold text-uppercase mb-2">Software Licenses Nearing Capacity</div>
                        <div className="list-group list-group-flush">
                          {attentionItems.highCapacityLicenses.slice(0, 3).map(lic => {
                            const seats = licenseSeats.filter(s => s.masterLicenseId === lic.id);
                            const used = seats.filter(s => s.status === 'assigned').length;
                            return (
                              <div key={lic.id} className="list-group-item bg-transparent text-white border-secondary px-0 py-2 d-flex justify-content-between align-items-center">
                                <div>
                                  <div className="fw-medium">🔑 {lic.name}</div>
                                  <div className="small text-secondary">{lic.manufacturer} • {used} of {seats.length} seats assigned</div>
                                </div>
                                <span className="badge bg-warning text-dark">
                                  {seats.length > 0 ? `${Math.round((used / seats.length) * 100)}% Used` : lic.status}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="col-lg-5">
                <div className="card bg-dark border-secondary h-100">
                  <div className="card-header border-secondary">
                    <h5 className="mb-0 fs-6 fw-bold">📊 Hardware Inventory Distribution</h5>
                  </div>
                  <div className="card-body d-flex flex-column justify-content-around">
                    <div>
                      <div className="d-flex justify-content-between small text-secondary mb-1">
                        <span>Deployment Rate:</span>
                        <span>{assets.length > 0 ? Math.round((attentionItems.deployedCount / assets.length) * 100) : 0}%</span>
                      </div>
                      <div className="progress bg-secondary" style={{ height: '10px' }}>
                        <div
                          className="progress-bar bg-success"
                          style={{ width: `${assets.length > 0 ? (attentionItems.deployedCount / assets.length) * 100 : 0}%` }}
                        ></div>
                        <div
                          className="progress-bar bg-primary"
                          style={{ width: `${assets.length > 0 ? (attentionItems.inStockCount / assets.length) * 100 : 0}%` }}
                        ></div>
                        <div
                          className="progress-bar bg-warning"
                          style={{ width: `${assets.length > 0 ? (attentionItems.maintenanceCount / assets.length) * 100 : 0}%` }}
                        ></div>
                        <div
                          className="progress-bar bg-danger"
                          style={{ width: `${assets.length > 0 ? (attentionItems.retiredCount / assets.length) * 100 : 0}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="row g-2 mt-2">
                      <div className="col-6">
                        <div className="p-2 bg-body-tertiary rounded border border-secondary text-center">
                          <span className="small text-secondary d-block">👤 Deployed</span>
                          <span className="fs-5 fw-bold text-success">{attentionItems.deployedCount}</span>
                        </div>
                      </div>
                      <div className="col-6">
                        <div className="p-2 bg-body-tertiary rounded border border-secondary text-center">
                          <span className="small text-secondary d-block">📦 In Stock (Spare)</span>
                          <span className="fs-5 fw-bold text-primary">{attentionItems.inStockCount}</span>
                        </div>
                      </div>
                      <div className="col-6">
                        <div className="p-2 bg-body-tertiary rounded border border-secondary text-center">
                          <span className="small text-secondary d-block">🔧 In Repair</span>
                          <span className="fs-5 fw-bold text-warning">{attentionItems.maintenanceCount}</span>
                        </div>
                      </div>
                      <div className="col-6">
                        <div className="p-2 bg-body-tertiary rounded border border-secondary text-center">
                          <span className="small text-secondary d-block">🏷️ Retired</span>
                          <span className="fs-5 fw-bold text-danger">{attentionItems.retiredCount}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="card bg-dark border-secondary">
              <div className="card-header border-secondary d-flex justify-content-between align-items-center">
                <h5 className="mb-0">Recent Assets</h5>
                <Button variant="secondary" size="sm" onClick={() => setActiveTab('assets')}>
                  View All Assets →
                </Button>
              </div>
              <div className="card-body">
                <AssetTable
                  assets={assets.slice(0, 5)}
                  onEdit={openAssetEditModal}
                  onDelete={handleDeleteAsset}
                  onViewHistory={(a) => openHistoryModal('asset', a)}
                  onPrint={handlePrintAsset}
                  onViewDetail={setSelectedAssetForDetail}
                />
              </div>
            </div>
          </>
        )}

        {activeTab === 'assets' && (
          <div className="assets-view">
            <div className="card bg-dark border-secondary mb-4">
              <div className="card-body">
                <div className="row g-3 align-items-end">
                  <div className="col-md-3">
                    <label className="form-label small text-secondary fw-bold">SEARCH BY NAME</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="e.g. MacBook Pro"
                      value={searchFilters.assets.name}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, assets: { ...prev.assets, name: e.target.value } }))}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small text-secondary fw-bold">ASSET ID / TAG</label>
                    <div className="input-group">
                      <input
                        type="text"
                        className="form-control bg-dark text-white border-secondary"
                        placeholder="e.g. ASSET-001"
                        value={searchFilters.assets.id}
                        onChange={(e) => setSearchFilters(prev => ({ ...prev, assets: { ...prev.assets, id: e.target.value } }))}
                      />
                      <button className="btn btn-outline-secondary border-secondary" onClick={handleScanQR} title="Scan QR Code">
                        📷
                      </button>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small text-secondary fw-bold">PURCHASE DATE</label>
                    <input
                      type="date"
                      className="form-control bg-dark text-white border-secondary"
                      value={searchFilters.assets.date}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, assets: { ...prev.assets, date: e.target.value } }))}
                    />
                  </div>
                  <div className="col-md-3 d-flex gap-2">
                    <Button variant="secondary" className="flex-grow-1" onClick={() => clearFilters('assets')}>Reset</Button>
                  </div>
                </div>
              </div>
            </div>
            <AssetTable
              assets={filteredAssets}
              onEdit={openAssetEditModal}
              onDelete={handleDeleteAsset}
              onViewHistory={(a) => openHistoryModal('asset', a)}
              onPrint={handlePrintAsset}
              onViewDetail={setSelectedAssetForDetail}
              onCheckout={handleCheckoutAsset}
              onViewDocument={(url, name, asset) => setSelectedDocForViewer({ url, name, asset })}
            />
          </div>
        )}
        {activeTab === 'licenses' && (
          <div className="licenses-view">
            <div className="card bg-dark border-secondary mb-4">
              <div className="card-body">
                <div className="row g-3 align-items-end">
                  <div className="col-md-4">
                    <label className="form-label small text-secondary fw-bold">SOFTWARE NAME</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="e.g. Office 365"
                      value={searchFilters.licenses.name}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, licenses: { ...prev.licenses, name: e.target.value } }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small text-secondary fw-bold">MANUFACTURER</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="e.g. Microsoft"
                      value={searchFilters.licenses.manufacturer}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, licenses: { ...prev.licenses, manufacturer: e.target.value } }))}
                    />
                  </div>
                  <div className="col-md-4 d-flex gap-2">
                    <Button variant="secondary" className="flex-grow-1" onClick={() => clearFilters('licenses')}>Reset</Button>
                  </div>
                </div>
              </div>
            </div>
            <LicenseTable masterLicenses={filteredLicenses} seats={licenseSeats} assets={assets} onEdit={openLicenseEditModal} onDelete={handleDeleteLicense} onUpdateSeat={handleUpdateSeat} onViewHistory={(l) => openHistoryModal('license', l)} onViewSeatHistory={(s) => openHistoryModal('seat', s)} />
          </div>
        )}
        {activeTab === 'accessories' && (
          <div className="accessories-view">
            <div className="card bg-dark border-secondary mb-4">
              <div className="card-body">
                <div className="row g-3 align-items-end">
                  <div className="col-md-4">
                    <label className="form-label small text-secondary fw-bold">ACCESSORY NAME</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="e.g. Wireless Mouse"
                      value={searchFilters.accessories.name}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, accessories: { ...prev.accessories, name: e.target.value } }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small text-secondary fw-bold">CATEGORY</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="e.g. Peripherals"
                      value={searchFilters.accessories.type}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, accessories: { ...prev.accessories, type: e.target.value } }))}
                    />
                  </div>
                  <div className="col-md-4 d-flex gap-2">
                    <Button variant="secondary" className="flex-grow-1" onClick={() => clearFilters('accessories')}>Reset</Button>
                  </div>
                </div>
              </div>
            </div>
            <AccessoryTable accessories={filteredAccessories} onEdit={openAccessoryEditModal} onDelete={handleDeleteAccessory} onCheckout={handleCheckoutAccessory} onCheckin={handleCheckinAccessory} onViewHistory={(acc) => openHistoryModal('accessory', acc)} />
          </div>
        )}
        {activeTab === 'components' && (
          <div className="components-view">
            <div className="card bg-dark border-secondary mb-4">
              <div className="card-body">
                <div className="row g-3 align-items-end">
                  <div className="col-md-4">
                    <label className="form-label small text-secondary fw-bold">COMPONENT NAME</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="e.g. 16GB RAM"
                      value={searchFilters.components.name}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, components: { ...prev.components, name: e.target.value } }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small text-secondary fw-bold">SERIAL NUMBER</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="e.g. SN-12345"
                      value={searchFilters.components.serial}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, components: { ...prev.components, serial: e.target.value } }))}
                    />
                  </div>
                  <div className="col-md-4 d-flex gap-2">
                    <Button variant="secondary" className="flex-grow-1" onClick={() => clearFilters('components')}>Reset</Button>
                  </div>
                </div>
              </div>
            </div>
            <ComponentTable components={filteredComponents} onEdit={openComponentEditModal} onDelete={handleDeleteComponent} onCheckout={handleCheckoutComponent} onCheckin={handleCheckinComponent} onViewHistory={(comp) => openHistoryModal('component', comp)} />
          </div>
        )}
        {activeTab === 'procurement' && (
          <>
            <ReconciliationReport batches={procurementBatches} />
            <ProcurementTable batches={procurementBatches} onEdit={openBatchEditModal} onDelete={handleDeleteBatch} onUpdateStatus={(batch, status) => dispatch({ type: 'UPDATE_BATCH', payload: { ...batch, status } })} />
          </>
        )}
        {activeTab === 'reports' && <ReportsView />}
        {activeTab === 'users' && <UserView />}
        {activeTab === 'groups' && <GroupsView />}
        {activeTab === 'roles' && <RolesView />}
        {activeTab === 'helpdesk' && <HelpdeskView />}
        {activeTab === 'history' && <GlobalHistoryView assets={assets} masterLicenses={masterLicenses} seats={licenseSeats} accessories={accessories} components={components} />}

        {activeTab === 'departments' && <ListManager title="Departments" items={departments} onAdd={(item) => dispatch({ type: 'SET_DEPARTMENTS', payload: [...departments, item].sort() })} onDelete={(item) => dispatch({ type: 'SET_DEPARTMENTS', payload: departments.filter(i => i !== item) })} />}
        {activeTab === 'locations' && <ListManager title="Locations" items={locations} onAdd={(item) => dispatch({ type: 'SET_LOCATIONS', payload: [...locations, item].sort() })} onDelete={(item) => dispatch({ type: 'SET_LOCATIONS', payload: locations.filter(i => i !== item) })} />}
        {activeTab === 'types' && <ListManager title="Asset Types" items={assetTypes} onAdd={(item) => dispatch({ type: 'SET_ASSET_TYPES', payload: [...assetTypes, item].sort() })} onDelete={(item) => dispatch({ type: 'SET_ASSET_TYPES', payload: assetTypes.filter(i => i !== item) })} />}

        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingAsset ? 'Edit Asset' : 'Add Item'}>
          {activeTab === 'assets' || editingAsset ? <AssetForm initialData={editingAsset} onSubmit={editingAsset ? handleUpdateAsset : handleAddAsset} onCancel={() => setIsModalOpen(false)} departments={departments} locations={locations} types={assetTypes} masterLicenses={masterLicenses} licenseSeats={licenseSeats} /> :
            activeTab === 'licenses' || editingLicense ? <LicenseForm initialData={editingLicense} onSubmit={editingLicense ? handleUpdateLicense : handleAddLicense} onCancel={() => setIsModalOpen(false)} /> :
              activeTab === 'accessories' || editingAccessory ? <AccessoryForm initialData={editingAccessory} onSubmit={editingAccessory ? handleUpdateAccessory : handleAddAccessory} onCancel={() => setIsModalOpen(false)} locations={locations} /> :
                activeTab === 'components' || editingComponent ? <ComponentForm initialData={editingComponent} onSubmit={editingComponent ? handleUpdateComponent : handleAddComponent} onCancel={() => setIsModalOpen(false)} locations={locations} /> :
                  activeTab === 'procurement' || editingBatch ? <ProcurementForm initialData={editingBatch} onSubmit={editingBatch ? handleUpdateBatch : handleAddBatch} onCancel={() => setIsModalOpen(false)} /> : null}
        </Modal>

        <Modal isOpen={isHistoryModalOpen} onClose={() => setIsHistoryModalOpen(false)} title="Item History & Audit Trail" size="lg">
          {viewingHistory && (
            <HistoryView
              history={viewingHistory.item.history || []}
              item={viewingHistory.item}
              itemType={viewingHistory.type}
              onAddEvent={(event) => {
                dispatch({
                  type: 'ADD_HISTORY_EVENT',
                  payload: {
                    entityType: viewingHistory.type as any,
                    entityId: viewingHistory.item.id,
                    event
                  }
                });
                setViewingHistory(prev => prev ? {
                  ...prev,
                  item: {
                    ...prev.item,
                    history: [event, ...(prev.item.history || [])]
                  }
                } : null);
              }}
            />
          )}
        </Modal>

        <Modal isOpen={isPrintModalOpen} onClose={() => setIsPrintModalOpen(false)} title="Print Asset Tag">
          {printingAsset && <div className="text-center py-4"><QRCodeTag asset={printingAsset} /><div className="mt-4"><button className="btn btn-primary" onClick={() => window.print()}>Print Label</button></div></div>}
        </Modal>

        {/* Global Search Dialog */}
        <GlobalSearchModal
          isOpen={isGlobalSearchOpen}
          onClose={() => setIsGlobalSearchOpen(false)}
          assets={assets}
          licenses={masterLicenses}
          accessories={accessories}
          components={components}
          users={state.users}
          onSelectItem={handleGlobalSearchSelect}
        />

        {/* Rich Asset Detail Modal */}
        <AssetDetailModal
          isOpen={!!selectedAssetForDetail}
          onClose={() => setSelectedAssetForDetail(null)}
          asset={selectedAssetForDetail}
          masterLicenses={masterLicenses}
          licenseSeats={licenseSeats}
          onEdit={(asset) => {
            setSelectedAssetForDetail(null);
            openAssetEditModal(asset);
          }}
          onPrint={(asset) => {
            setSelectedAssetForDetail(null);
            handlePrintAsset(asset);
          }}
          onCheckInToStock={handleCheckInAssetToStock}
          onOpenCheckout={(asset) => {
            setSelectedAssetForDetail(null);
            setSelectedAssetForCheckout(asset);
          }}
          onViewFullHistory={(asset) => {
            setSelectedAssetForDetail(null);
            openHistoryModal('asset', asset);
          }}
        />

        {/* Handover & Delivery Modal with Signed Document Upload */}
        <AssetCheckoutModal
          isOpen={!!selectedAssetForCheckout}
          onClose={() => setSelectedAssetForCheckout(null)}
          asset={selectedAssetForCheckout}
          users={state.users}
          departments={departments}
          locations={locations}
          onConfirmCheckout={handleConfirmAssetCheckout}
        />

        {/* Standalone Signed Delivery Document Viewer */}
        <DocumentViewerModal
          isOpen={!!selectedDocForViewer}
          onClose={() => setSelectedDocForViewer(null)}
          documentUrl={selectedDocForViewer?.url || null}
          documentName={selectedDocForViewer?.name}
          assetInfo={selectedDocForViewer?.asset ? {
            name: selectedDocForViewer.asset.name,
            assetTag: selectedDocForViewer.asset.assetTag,
            assignee: selectedDocForViewer.asset.assignee
          } : undefined}
        />
      </Layout>
    </ProtectedRoute>
  );
};

export default App;

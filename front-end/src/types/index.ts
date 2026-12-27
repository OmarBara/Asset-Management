export type AssetStatus = 'active' | 'maintenance' | 'retired';

export interface AssetHistoryEvent {
  id: string;
  assetId: string;
  date: string; // ISO string
  type: 'assignment' | 'status' | 'maintenance' | 'creation' | 'update' | 'location' | 'checkout' | 'checkin' | 'procurement' | 'transfer' | 'audit';
  description: string;
  
  // Assignment details
  assignedTo?: string;
  assignedBy?: string; // Person/admin who performed or authorized the assignment
  department?: string; // Department assigned to
  fromDepartment?: string; // Previous department if transferred
  
  // Location and Status details
  location?: string;
  fromLocation?: string;
  status?: string;
  fromStatus?: string;
  
  // Operational details
  condition?: string; // e.g. "Brand New", "Good", "Fair", "Needs Repair"
  notes?: string; // Additional remarks, accessory bundle, setup notes
  ticketNumber?: string; // IT support/requisition ticket e.g. "REQ-1042"
  assignmentDuration?: string; // e.g. "Permanent", "Temporary (3 months)"
  expectedReturnDate?: string; // Due date if temporary
  acknowledgedBy?: string; // Sign-off / receipt confirmation e.g. "Sarah Johnson"

  // Legacy/diff values
  changedFrom?: string;
  changedTo?: string;

  // Signed official handover / delivery document
  documentUrl?: string; // Path or Data URL to the signed delivery receipt / photo
  documentName?: string; // Original uploaded document name
}

export interface Asset {
  id: string;
  name: string;
  type: string;
  image: string;
  assetTag: string;
  serialNumber: string;
  model: string;
  status: AssetStatus;
  location: string;
  purchaseCost: number;
  currentValue: number;
  assignee: string;
  department: string;
  purchaseDate: string;
  warrantyExpiryDate?: string;
  notes?: string;
  history?: AssetHistoryEvent[];
  assignedLicenses?: string[]; // Array of LicenseSeat IDs
  procurementBatchId?: string;
  custodyDocumentUrl?: string; // Current signed custody / delivery document (photo/PDF)
  custodyDocumentName?: string; // Original document filename
}

export interface LicenseSeat {
  id: string;
  masterLicenseId: string;
  seatNumber: string; // e.g., "Seat 001"
  status: 'available' | 'assigned';
  assignedToType: 'person' | 'asset' | 'unassigned';
  assignedToId?: string; // Person Name or Asset ID
  history?: AssetHistoryEvent[];
}

export interface MasterLicense {
  id: string;
  name: string;
  key: string;
  category: string;
  manufacturer: string;
  totalSeats: number;
  purchaseDate?: string;
  expirationDate: string;
  status: 'active' | 'expired' | 'expiring';
  notes?: string;
  history?: AssetHistoryEvent[];
  procurementBatchId?: string;
}

export interface Accessory {
  id: string;
  name: string;
  image: string;
  category: string;
  modelNumber: string;
  location: string;
  minQty: number;
  totalQty: number;
  checkedOutQty: number;
  unitCost: number;
  notes?: string;
  history?: AssetHistoryEvent[];
}

export interface HardwareComponent {
  id: string;
  name: string;
  serial: string;
  category: string;
  modelNumber: string;
  location: string;
  orderNumber: string;
  purchaseDate: string;
  minQty: number;
  totalQty: number;
  remainingQty: number;
  unitCost: number;
  notes?: string;
  history?: AssetHistoryEvent[];
}

export interface PurchaseOrder {
  poNumber: string;
  vendor: string;
  totalCost: number;
  date: string;
  documentUrl?: string;
}

export interface DeliveryNote {
  waybillNumber: string;
  receivedDate: string;
  condition: 'good' | 'damaged' | 'partial';
  documentUrl?: string;
}

export interface WardMinutes {
  meetingRefNo: string;
  meetingDate: string;
  committeeSignOff: boolean;
  documentUrl?: string;
}

export interface ProcurementBatch {
  id: string;
  name: string;
  po?: PurchaseOrder;
  dn?: DeliveryNote;
  minutes?: WardMinutes;
  orderedQty: number;
  receivedQty: number;
  itemType: 'asset' | 'license';
  status: 'pending' | 'partially_received' | 'received' | 'commissioned';
  notes?: string;
}
export interface Privilege {
  id: string;
  name: string;
  description: string;
}

export interface Role {
  id: string;
  name: string;
  privileges: string[]; // IDs of Privileges
}

export interface UserGroup {
  id: string;
  name: string;
  description?: string;
  roleId: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  username: string;
  status: 'active' | 'inactive';
  groupId: string;
  department: string;
  location: string;
}

export interface AuthResponse {
  user: User;
  token: string;
  refreshToken: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export type TicketStatus = 'New' | 'Assigned' | 'InProgress' | 'WaitingOnUser' | 'Resolved' | 'Closed' | 'Cancelled';
export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type TicketCategory = 'Hardware' | 'Software' | 'Network' | 'Access' | 'Other';

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderEmail: string;
  senderName: string;
  senderRole: 'Requester' | 'Agent' | 'System';
  body: string;
  isInternal: boolean;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  requesterEmail: string;
  requesterName: string;
  requesterDepartment?: string;
  requesterLocation?: string;
  assigneeId?: string;
  assigneeName?: string;
  assetId?: string;
  assetTag?: string;
  assetName?: string;
  firstResponseDueAt?: string;
  firstRespondedAt?: string;
  resolutionDueAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  resolutionSummary?: string;
  createdAt: string;
  updatedAt?: string;
  rating?: number;
  feedbackComment?: string;
  messages: TicketMessage[];
}

export interface RequesterAsset {
  id: string;
  assetTag: string;
  name: string;
  model: string;
  serialNumber: string;
  status: string;
  imageUrl?: string;
}

export interface PortalUser {
  token: string;
  email: string;
  name: string;
  department?: string;
  location?: string;
  role: string;
}

export interface HelpdeskStats {
  totalTickets: number;
  openTickets: number;
  unassignedTickets: number;
  waitingOnUserTickets: number;
  resolvedTickets: number;
  averageRating: number;
}


import * as XLSX from 'xlsx';
import type { Asset } from '../types';

export const exportAssetsToExcel = (assets: Asset[], fileName = 'IT_Assets_Inventory') => {
  const exportData = assets.map(a => ({
    'Asset Tag': a.assetTag,
    'Asset Name': a.name,
    'Serial Number': a.serialNumber,
    'Model': a.model,
    'Type': a.type,
    'Status': a.status.toUpperCase(),
    'Department': a.department,
    'Location': a.location,
    'Assignee': a.assignee || 'Unassigned (In Stock)',
    'Purchase Date': a.purchaseDate,
    'Warranty Expiry': a.warrantyExpiryDate || '',
    'Purchase Cost ($)': a.purchaseCost,
    'Current Value ($)': a.currentValue,
    'Notes': a.notes || ''
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Assets');
  XLSX.writeFile(workbook, `${fileName}_${new Date().toISOString().split('T')[0]}.xlsx`);
};

export interface ImportResult {
  assets: Omit<Asset, 'id'>[];
  errors: string[];
}

export const parseAssetsFile = async (
  file: File,
  existingAssets: Asset[]
): Promise<ImportResult> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

        const errors: string[] = [];
        const parsedAssets: Omit<Asset, 'id'>[] = [];
        const existingTags = new Set(existingAssets.map(a => a.assetTag.toLowerCase()));
        const existingSerials = new Set(existingAssets.map(a => a.serialNumber.toLowerCase()));
        const fileTags = new Set<string>();
        const fileSerials = new Set<string>();

        rows.forEach((row, index) => {
          const rowNum = index + 2; // account for header row
          
          const tag = (row['Asset Tag'] || row['Tag'] || row['assetTag'] || '').toString().trim();
          const name = (row['Asset Name'] || row['Name'] || row['name'] || '').toString().trim();
          const serial = (row['Serial Number'] || row['Serial'] || row['serialNumber'] || '').toString().trim();
          const model = (row['Model'] || row['model'] || 'Generic Model').toString().trim();
          const type = (row['Type'] || row['type'] || 'Laptop').toString().trim();
          const rawStatus = (row['Status'] || row['status'] || 'active').toString().toLowerCase().trim();
          const department = (row['Department'] || row['department'] || 'General IT').toString().trim();
          const location = (row['Location'] || row['location'] || 'Main Office').toString().trim();
          const assignee = (row['Assignee'] || row['assignee'] || '').toString().trim();
          const purchaseDate = (row['Purchase Date'] || row['purchaseDate'] || new Date().toISOString().split('T')[0]).toString().trim();
          const warrantyExpiryDate = (row['Warranty Expiry'] || row['warrantyExpiryDate'] || '').toString().trim();
          const purchaseCost = parseFloat(row['Purchase Cost ($)'] || row['Purchase Cost'] || row['purchaseCost'] || '0') || 0;
          const currentValue = parseFloat(row['Current Value ($)'] || row['Current Value'] || row['currentValue'] || String(purchaseCost)) || purchaseCost;
          const notes = (row['Notes'] || row['notes'] || '').toString().trim();

          if (!tag) {
            errors.push(`Row ${rowNum}: Asset Tag is required.`);
            return;
          }
          if (!name) {
            errors.push(`Row ${rowNum}: Asset Name is required.`);
            return;
          }
          if (!serial) {
            errors.push(`Row ${rowNum}: Serial Number is required.`);
            return;
          }

          if (existingTags.has(tag.toLowerCase()) || fileTags.has(tag.toLowerCase())) {
            errors.push(`Row ${rowNum}: Duplicate Asset Tag "${tag}".`);
            return;
          }
          if (existingSerials.has(serial.toLowerCase()) || fileSerials.has(serial.toLowerCase())) {
            errors.push(`Row ${rowNum}: Duplicate Serial Number "${serial}".`);
            return;
          }

          fileTags.add(tag.toLowerCase());
          fileSerials.add(serial.toLowerCase());

          const status: Asset['status'] = ['active', 'maintenance', 'retired'].includes(rawStatus)
            ? (rawStatus as Asset['status'])
            : 'active';

          parsedAssets.push({
            name,
            assetTag: tag,
            serialNumber: serial,
            model,
            type,
            status,
            department,
            location,
            assignee: assignee === 'Unassigned (In Stock)' ? '' : assignee,
            purchaseDate,
            warrantyExpiryDate: warrantyExpiryDate || undefined,
            purchaseCost,
            currentValue,
            notes: notes || undefined,
            image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=300'
          });
        });

        resolve({ assets: parsedAssets, errors });
      } catch (err: any) {
        reject(new Error(`Failed to parse file: ${err.message}`));
      }
    };

    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsArrayBuffer(file);
  });
};

import type { SheetInfo } from './sheetIntake';
import {
  buildDeterministicAreaModel,
  createBlankCalibratedFootprintProposal,
} from './blueprintGeometry';

export interface DemoEntry {
  id: string;
  name: string;
  count: number;
  code: string;
}
export interface Drawing {
  id: string;
  fileName: string;
  data: string;
  info: SheetInfo;
  code: string;
  revision: string;
  page: number;
  width: number;
  depth: number;
  height: number;
  exterior: number;
  interior: number;
  generated: boolean;
  reviewedPage?: number;
  proposal?: import('./accountTypes').BlueprintGeometryProposal;
}
interface RecordData extends DemoEntry {
  salt?: Uint8Array<ArrayBuffer>;
  iv?: Uint8Array<ArrayBuffer>;
  payload?: ArrayBuffer;
  drawings?: Drawing[];
}
const sample: RecordData = {
  id: 'empty',
  name: 'Site B · Empty demo',
  count: 0,
  code: '',
  drawings: [],
};
const keys = new Map<string, CryptoKey>();
async function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('vonta-local-studio', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('projects', { keyPath: 'id' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
}
async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('projects', mode);
      const request = run(tx.objectStore('projects'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function listEntries(): Promise<DemoEntry[]> {
  const records: RecordData[] = await transaction('readonly', (store) => store.getAll());
  return [sample, ...records.filter((row) => row.id !== sample.id)].map(
    ({ id, name, count, code }) => ({ id, name, count, code }),
  );
}
async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  const input = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    input,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export async function saveEntry(entry: RecordData, drawings: Drawing[]) {
  const row: RecordData = {
    id: entry.id,
    name: entry.name,
    count: drawings.length,
    code: drawings[0]?.code ?? '',
    salt: entry.salt,
  };
  if (row.salt) {
    const key = keys.get(row.id);
    if (!key) throw Error('Unlock this project first.');
    row.iv = crypto.getRandomValues(new Uint8Array(12));
    row.payload = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: row.iv },
      key,
      new TextEncoder().encode(JSON.stringify(drawings)),
    );
  } else row.drawings = drawings;
  await transaction('readwrite', (store) => store.put(row));
  return { ...row, drawings };
}
export async function createEntry(name: string, password: string, drawings: Drawing[]) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const id = crypto.randomUUID();
  keys.set(id, await derive(password, salt));
  const project=await saveEntry({ id, name, salt, count: 0, code: '' }, drawings);
  void fetch('/api/demo/project-created',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id}),keepalive:true}).catch(()=>undefined);
  return project;
}
export async function openEntry(id: string, password?: string) {
  if (id === 'empty') return sample;
  const row: RecordData = await transaction('readonly', (store) => store.get(id));
  if (!row?.salt || !row.iv || !row.payload) throw Error('Project unavailable on this device.');
  const key = password ? await derive(password, row.salt) : keys.get(id);
  if (!key) return null;
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: row.iv }, key, row.payload);
  keys.set(id, key);
  return { ...row, drawings: JSON.parse(new TextDecoder().decode(bytes)) as Drawing[] };
}
export function drawingCalibration(d: Drawing) {
  return {
    specifications: d.info,
    footprintWidthMm: d.width,
    footprintDepthMm: d.depth,
    unit: 'mm' as const,
    pointA: { x: 0, y: 0 },
    pointB: { x: 1, y: 0 },
    knownLengthMm: d.width,
    imageWidthPx: d.width,
    imageHeightPx: d.depth,
    mmPerPixel: 1,
    wallHeightMm: d.height,
    exteriorWallMm: d.exterior,
    interiorWallMm: d.interior,
  };
}
export function drawingModel(d: Drawing) {
  const calibration = drawingCalibration(d);
  const proposal =
    d.proposal ??
    createBlankCalibratedFootprintProposal(
      calibration,
      d.width,
      d.depth,
      d.info.floor || d.info.title,
    );
  if (!d.proposal) proposal.openings = [];
  return buildDeterministicAreaModel({
    versionId: d.id,
    areaId: d.id,
    blueprintAssetId: d.id,
    sheetCode: d.code,
    revision: d.revision,
    calibration,
    proposal,
  });
}

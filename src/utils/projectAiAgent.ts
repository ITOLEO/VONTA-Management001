import type { Department, RoomDefinition, SpatialPin } from '../domain/types';

export type ProjectAiMode = 'default' | 'plan' | 'max';

export interface ProjectAiModeSpec {
  mode: ProjectAiMode;
  stepIndex: 0 | 1 | 2;
  shortLabel: string;
  axisLabel: string;
  title: string;
  description: string;
  promptDirective: string;
}

export const PROJECT_AI_MODES: readonly ProjectAiModeSpec[] = [
  {
    mode: 'default',
    stepIndex: 0,
    shortLabel: 'Default',
    axisLabel: 'DEFAULT',
    title: 'Default mode',
    description: 'Balanced speed for quick site answers & Pin drafts',
    promptDirective:
      'Give a concise, practical answer (2 crisp plain-text paragraphs max) grounded in the active project data and sound construction practice.',
  },
  {
    mode: 'plan',
    stepIndex: 1,
    shortLabel: 'Plan',
    axisLabel: 'PLAN',
    title: 'Plan mode',
    description: 'Structured work sequencing, QC checklists & Field Pins',
    promptDirective:
      'Respond with a clear step-by-step construction execution or inspection plan (2-3 plain-text paragraphs) covering sequence, dependencies, QC evidence, and safety checks.',
  },
  {
    mode: 'max',
    stepIndex: 2,
    shortLabel: 'Max',
    axisLabel: 'MAX',
    title: 'Max mode',
    description: 'Work longer for deeper budget, team & engineering analysis',
    promptDirective:
      'Deliver a thorough senior construction-management analysis (3-4 structured plain-text paragraphs) cross-referencing budget variance, workforce coverage, open Field Pins, material exceptions, and engineering risks.',
  },
] as const;

export function getProjectAiModeSpec(mode: unknown): ProjectAiModeSpec {
  if (mode === 'plan') return PROJECT_AI_MODES[1];
  if (mode === 'max') return PROJECT_AI_MODES[2];
  return PROJECT_AI_MODES[0];
}

export function getProjectAiModeByStep(step: number): ProjectAiModeSpec {
  const clamped = Math.max(0, Math.min(2, Math.round(step)));
  return PROJECT_AI_MODES[clamped];
}

/**
 * Only Contractor and Architect dashboards have access to the in-project AI Agent.
 * Workers, Foremen, Accounting, Owners, and unknown roles are excluded.
 */
export function canUseProjectAiAgent(role: string | null | undefined): boolean {
  if (typeof role !== 'string') return false;
  const normalized = role.trim().toLowerCase();
  return normalized === 'contractor' || normalized === 'architect';
}

export const MAX_AI_ATTACHMENTS = 4;
export const MAX_AI_ATTACHMENT_BYTES = 4 * 1024 * 1024; // 4 MB per attachment

export const ALLOWED_AI_ATTACHMENT_MIME_TYPES = new Set<string>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
]);

export interface ProjectAiAttachmentInput {
  id?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  base64Data?: string;
  source: 'upload' | 'camera' | 'drive';
  referenceNote?: string;
}

export function validateProjectAiAttachment(
  attachment: Pick<ProjectAiAttachmentInput, 'fileName' | 'mimeType' | 'sizeBytes' | 'source' | 'base64Data'>
): { ok: true } | { ok: false; error: string } {
  const cleanName = attachment.fileName.trim();
  if (!cleanName || cleanName.length > 180) {
    return { ok: false, error: 'Attachment file name is invalid or too long.' };
  }

  if (attachment.source === 'drive') {
    return { ok: true };
  }

  const mime = attachment.mimeType.trim().toLowerCase();
  if (!ALLOWED_AI_ATTACHMENT_MIME_TYPES.has(mime)) {
    return {
      ok: false,
      error: `Unsupported file type (${mime || 'unknown'}). Upload PNG, JPG, WebP, PDF, CSV, or TXT files.`,
    };
  }

  if (!Number.isFinite(attachment.sizeBytes) || attachment.sizeBytes <= 0) {
    return { ok: false, error: 'Attachment file appears to be empty.' };
  }

  if (attachment.sizeBytes > MAX_AI_ATTACHMENT_BYTES) {
    return {
      ok: false,
      error: `File "${cleanName}" exceeds the 4 MB limit per attachment.`,
    };
  }

  if (attachment.base64Data !== undefined && typeof attachment.base64Data !== 'string') {
    return { ok: false, error: 'Attachment payload is malformed.' };
  }

  return { ok: true };
}

export interface ProjectAiProposedPin {
  title: string;
  department: Department;
  roomId: string;
  roomName: string;
  assigneeName: string;
  description: string;
}

export interface ProjectAiSnapshot {
  projectId: string;
  projectName: string;
  isDemo: boolean;
  sheetLabel: string;
  userRole: 'contractor' | 'architect';
  activeModule: string;
  rooms: Array<{
    id: string;
    name: string;
    areaLabel: string;
  }>;
  pinStats: {
    total: number;
    open: number;
    inProgress: number;
    pendingReview: number;
    approved: number;
    verifiedProgressPercent: number;
    materialExceptions: number;
    missingBeforePhotos: number;
    missingAfterPhotos: number;
  };
  pins: Array<{
    id: string;
    title: string;
    roomName: string;
    department: string;
    status: string;
    assigneeName: string;
    materialLines: number;
    hasMaterialException: boolean;
  }>;
  departments: Array<{
    name: string;
    allocatedAmount: number | null;
    usedAmount: number;
    remainingAmount: number | null;
    openCommitments: number;
    isOverrun: boolean;
    currency: string;
  }>;
  teamSummary: {
    totalMembers: number;
    activeWorkers: number;
    foremenCount: number;
    todayPresent: number;
    todayIzin: number;
    todayAlfa: number;
    pendingIzinRequests: number;
    membersPreview: Array<{
      name: string;
      role: string;
      division: string;
      isForeman: boolean;
    }>;
  };
  driveFilesPreview: Array<{
    code: string;
    title: string;
    revision: string;
    department: string;
  }>;
}

export interface ProjectAiActionStep {
  label: string;
  detail?: string;
  kind: 'context' | 'analysis' | 'pin' | 'safety';
}

const VALID_DEPARTMENTS: readonly Department[] = ['Civil', 'Electrical', 'Plumbing', 'Finishing'];

export function normalizeDepartmentName(raw: unknown): Department {
  if (typeof raw !== 'string') return 'Civil';
  const lowered = raw.trim().toLowerCase();
  if (lowered.includes('elec') || lowered.includes('listrik') || lowered.includes('mep')) {
    return 'Electrical';
  }
  if (lowered.includes('plumb') || lowered.includes('pipa') || lowered.includes('air') || lowered.includes('sanit')) {
    return 'Plumbing';
  }
  if (
    lowered.includes('finish') ||
    lowered.includes('cat') ||
    lowered.includes('plaster') ||
    lowered.includes('skim') ||
    lowered.includes('interior') ||
    lowered.includes('keramik')
  ) {
    return 'Finishing';
  }
  const exact = VALID_DEPARTMENTS.find((d) => d.toLowerCase() === lowered);
  return exact ?? 'Civil';
}

export function normalizeProposedPin(
  raw: unknown,
  availableRooms: Array<{ id: string; name: string }>,
  defaultAssignee: string
): ProjectAiProposedPin | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
  if (!title) return null;

  const department = normalizeDepartmentName(obj.department);
  const rawRoomId = typeof obj.roomId === 'string' ? obj.roomId.trim().toLowerCase() : '';
  const rawRoomName = typeof obj.roomName === 'string' ? obj.roomName.trim().toLowerCase() : '';

  const matchedRoom =
    availableRooms.find((r) => r.id.toLowerCase() === rawRoomId) ??
    availableRooms.find((r) => r.name.toLowerCase() === rawRoomName) ??
    availableRooms.find(
      (r) =>
        (rawRoomName && r.name.toLowerCase().includes(rawRoomName)) ||
        (rawRoomId && r.id.toLowerCase().includes(rawRoomId))
    ) ??
    availableRooms[0] ?? { id: 'ruang-rapat', name: 'Ruang Rapat' };

  const assigneeRaw =
    typeof obj.assigneeName === 'string' && obj.assigneeName.trim()
      ? obj.assigneeName.trim().slice(0, 80)
      : defaultAssignee;

  const description =
    typeof obj.description === 'string' && obj.description.trim()
      ? obj.description.trim().slice(0, 480)
      : `Field work item for ${department} in ${matchedRoom.name}.`;

  return {
    title,
    department,
    roomId: matchedRoom.id,
    roomName: matchedRoom.name,
    assigneeName: assigneeRaw,
    description,
  };
}

/**
 * Validates that a suggested link stays strictly inside safe relative VONTA project routes.
 */
export function sanitizeProjectSuggestedPath(
  rawPath: unknown,
  allowedPrefix: string
): string | null {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//') || trimmed.includes('://') || trimmed.includes('..')) {
    return null;
  }
  const cleanPrefix = allowedPrefix.replace(/\/+$/, '');
  if (trimmed === cleanPrefix || trimmed.startsWith(`${cleanPrefix}/`)) {
    return trimmed;
  }
  return null;
}

/**
 * Resolves a deterministic interior wall or floor anchor point inside a known room
 * so AI-created Field Pins land cleanly on valid 3D model geometry without overlapping existing pins.
 */
export function resolveRoomAnchorForPin(
  rooms: RoomDefinition[],
  roomId: string,
  existingPinsCount: number
): {
  roomId: string;
  roomName: string;
  elementId: string;
  elementName: string;
  surfaceSide: string;
  point: { x: number; y: number; z: number };
  normal: { x: number; y: number; z: number };
} {
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0];
  const offsetIndex = existingPinsCount % 5;
  const lateralOffset = (offsetIndex - 2) * 0.35;

  if (room?.id === 'ruang-rapat') {
    return {
      roomId: 'ruang-rapat',
      roomName: 'Ruang Rapat',
      elementId: 'W-PART-RAPAT-ARSIP',
      elementName: 'Shared Partition Wall (Ruang Rapat / Ruang Arsip)',
      surfaceSide: 'Ruang Rapat side (North face)',
      point: {
        x: Math.round((2.05 + lateralOffset) * 100) / 100,
        y: 1.45,
        z: -0.05,
      },
      normal: { x: 0, y: 0, z: -1 },
    };
  }

  if (room?.id === 'ruang-arsip') {
    return {
      roomId: 'ruang-arsip',
      roomName: 'Ruang Arsip',
      elementId: 'W-PART-RAPAT-ARSIP',
      elementName: 'Shared Partition Wall (Ruang Rapat / Ruang Arsip)',
      surfaceSide: 'Ruang Arsip side (South face)',
      point: {
        x: Math.round((2.05 + lateralOffset) * 100) / 100,
        y: 1.45,
        z: 0.05,
      },
      normal: { x: 0, y: 0, z: 1 },
    };
  }

  if (room) {
    const cx = (room.bounds.minX + room.bounds.maxX) / 2;
    const cz = (room.bounds.minZ + room.bounds.maxZ) / 2;
    return {
      roomId: room.id,
      roomName: room.name,
      elementId: 'W-PART-CENTRAL',
      elementName: 'Central Partition Wall',
      surfaceSide: `${room.name} interior face`,
      point: {
        x: Math.round(cx * 100) / 100,
        y: 1.45,
        z: Math.round((cz + lateralOffset) * 100) / 100,
      },
      normal: { x: -1, y: 0, z: 0 },
    };
  }

  return {
    roomId: 'ruang-kerja',
    roomName: 'Ruang Kerja',
    elementId: 'W-PART-CENTRAL',
    elementName: 'Central Partition Wall',
    surfaceSide: 'Ruang Kerja side (West face)',
    point: { x: -0.05, y: 1.45, z: Math.round(lateralOffset * 100) / 100 },
    normal: { x: -1, y: 0, z: 0 },
  };
}

/**
 * Formats a concise plain-text project context block for Gemini system/user context
 * while omitting any developer identifiers, secrets, or sensitive credentials.
 */
export function serializeProjectSnapshotForPrompt(snapshot: ProjectAiSnapshot): string {
  const lines: string[] = [
    `ACTIVE PROJECT: ${snapshot.projectName} (${snapshot.isDemo ? 'Demo Project' : 'Live Project'})`,
    `ACTIVE ROLE: ${snapshot.userRole.toUpperCase()}`,
    `CURRENT WORKSPACE SECTION: ${snapshot.activeModule}`,
    `REFERENCE SHEET: ${snapshot.sheetLabel}`,
    `ROOMS (${snapshot.rooms.length}): ${snapshot.rooms.map((r) => `${r.name} [id:${r.id}, ${r.areaLabel}]`).join('; ') || 'None registered yet'}`,
    `FIELD PINS SUMMARY: total=${snapshot.pinStats.total}, open=${snapshot.pinStats.open}, in_progress=${snapshot.pinStats.inProgress}, pending_qc=${snapshot.pinStats.pendingReview}, approved=${snapshot.pinStats.approved}, verified_progress=${snapshot.pinStats.verifiedProgressPercent}%, material_exceptions=${snapshot.pinStats.materialExceptions}, missing_before_photos=${snapshot.pinStats.missingBeforePhotos}, missing_after_photos=${snapshot.pinStats.missingAfterPhotos}`,
  ];

  if (snapshot.pins.length > 0) {
    lines.push(
      `PIN REGISTER (top ${Math.min(snapshot.pins.length, 15)}): ${snapshot.pins
        .slice(0, 15)
        .map(
          (p) =>
            `${p.id} "${p.title}" | room=${p.roomName} | dept=${p.department} | status=${p.status} | assignee=${p.assigneeName} | materialLines=${p.materialLines}${p.hasMaterialException ? ' (material_exception)' : ''}`
        )
        .join(' ; ')}`
    );
  }

  if (snapshot.departments.length > 0) {
    lines.push(
      `BUDGET BY DEPARTMENT: ${snapshot.departments
        .map(
          (d) =>
            `${d.name}: allocated=${d.allocatedAmount ?? 'not_set'} ${d.currency}, used=${d.usedAmount} ${d.currency}, remaining=${d.remainingAmount ?? 'n/a'} ${d.currency}, openCommitments=${d.openCommitments} ${d.currency}${d.isOverrun ? ' [OVERRUN]' : ''}`
        )
        .join(' ; ')}`
    );
  }

  lines.push(
    `TEAM & ATTENDANCE: totalMembers=${snapshot.teamSummary.totalMembers}, activeWorkers=${snapshot.teamSummary.activeWorkers}, foremen=${snapshot.teamSummary.foremenCount}, todayPresent=${snapshot.teamSummary.todayPresent}, todayLeave=${snapshot.teamSummary.todayIzin}, todayAbsent=${snapshot.teamSummary.todayAlfa}, pendingLeaveRequests=${snapshot.teamSummary.pendingIzinRequests}`
  );

  if (snapshot.teamSummary.membersPreview.length > 0) {
    lines.push(
      `TEAM ROSTER: ${snapshot.teamSummary.membersPreview
        .slice(0, 12)
        .map((m) => `${m.name} (${m.isForeman ? 'Foreman' : m.role}, ${m.division})`)
        .join(', ')}`
    );
  }

  if (snapshot.driveFilesPreview.length > 0) {
    lines.push(
      `REGISTERED SHEETS: ${snapshot.driveFilesPreview
        .slice(0, 8)
        .map((f) => `${f.code} ${f.revision} - ${f.title} (${f.department})`)
        .join(' ; ')}`
    );
  }

  return lines.join('\n');
}

export function computePinStatsFromList(pins: SpatialPin[]): ProjectAiSnapshot['pinStats'] {
  let open = 0;
  let inProgress = 0;
  let pendingReview = 0;
  let approved = 0;
  let materialExceptions = 0;
  let missingBeforePhotos = 0;
  let missingAfterPhotos = 0;

  for (const pin of pins) {
    if (pin.status === 'open') open += 1;
    else if (pin.status === 'in_progress') inProgress += 1;
    else if (pin.status === 'pending_review') pendingReview += 1;
    else if (pin.status === 'approved') approved += 1;

    if (pin.materials.some((m) => m.issuedQty < m.requiredQty)) {
      materialExceptions += 1;
    }
    if (!pin.evidence.before) missingBeforePhotos += 1;
    if (!pin.evidence.after) missingAfterPhotos += 1;
  }

  const total = pins.length;
  return {
    total,
    open,
    inProgress,
    pendingReview,
    approved,
    verifiedProgressPercent: total === 0 ? 0 : Math.round((approved / total) * 100),
    materialExceptions,
    missingBeforePhotos,
    missingAfterPhotos,
  };
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canUseProjectAiAgent,
  getProjectAiModeByStep,
  getProjectAiModeSpec,
  normalizeDepartmentName,
  normalizeProposedPin,
  resolveRoomAnchorForPin,
  sanitizeProjectSuggestedPath,
  serializeProjectSnapshotForPrompt,
  validateProjectAiAttachment,
  type ProjectAiSnapshot,
} from './projectAiAgent';
import { buildA03PaviliunKerjaModel } from '../domain/a03Geometry';

test('canUseProjectAiAgent allows only contractor and architect roles', () => {
  assert.equal(canUseProjectAiAgent('contractor'), true);
  assert.equal(canUseProjectAiAgent('Contractor'), true);
  assert.equal(canUseProjectAiAgent('architect'), true);
  assert.equal(canUseProjectAiAgent('ARCHITECT'), true);

  assert.equal(canUseProjectAiAgent('worker'), false);
  assert.equal(canUseProjectAiAgent('foreman'), false);
  assert.equal(canUseProjectAiAgent('accounting'), false);
  assert.equal(canUseProjectAiAgent('owner'), false);
  assert.equal(canUseProjectAiAgent('business_owner'), false);
  assert.equal(canUseProjectAiAgent(''), false);
  assert.equal(canUseProjectAiAgent(null), false);
  assert.equal(canUseProjectAiAgent(undefined), false);
});

test('mode resolution maps default/plan/max and clamps step slider indexes', () => {
  assert.equal(getProjectAiModeSpec('default').stepIndex, 0);
  assert.equal(getProjectAiModeSpec('plan').stepIndex, 1);
  assert.equal(getProjectAiModeSpec('max').stepIndex, 2);
  assert.equal(getProjectAiModeSpec('unknown').mode, 'default');

  assert.equal(getProjectAiModeByStep(-2).mode, 'default');
  assert.equal(getProjectAiModeByStep(0).mode, 'default');
  assert.equal(getProjectAiModeByStep(1).mode, 'plan');
  assert.equal(getProjectAiModeByStep(2).mode, 'max');
  assert.equal(getProjectAiModeByStep(9).mode, 'max');
});

test('validateProjectAiAttachment enforces MIME allowlist and 4 MB limit', () => {
  assert.equal(
    validateProjectAiAttachment({
      fileName: 'site-photo.png',
      mimeType: 'image/png',
      sizeBytes: 250_000,
      source: 'upload',
      base64Data: 'abc',
    }).ok,
    true
  );

  assert.equal(
    validateProjectAiAttachment({
      fileName: 'A-03-R00.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 0,
      source: 'drive',
    }).ok,
    true
  );

  const badMime = validateProjectAiAttachment({
    fileName: 'payload.exe',
    mimeType: 'application/x-msdownload',
    sizeBytes: 1024,
    source: 'upload',
  });
  assert.equal(badMime.ok, false);

  const tooBig = validateProjectAiAttachment({
    fileName: 'huge.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 6 * 1024 * 1024,
    source: 'camera',
  });
  assert.equal(tooBig.ok, false);
});

test('normalizeDepartmentName and normalizeProposedPin map construction intents safely', () => {
  assert.equal(normalizeDepartmentName('pipa air bersih'), 'Plumbing');
  assert.equal(normalizeDepartmentName('instalasi listrik'), 'Electrical');
  assert.equal(normalizeDepartmentName('pengecatan dinding'), 'Finishing');
  assert.equal(normalizeDepartmentName('struktur kolom'), 'Civil');

  const rooms = [
    { id: 'ruang-kerja', name: 'Ruang Kerja' },
    { id: 'ruang-rapat', name: 'Ruang Rapat' },
    { id: 'ruang-arsip', name: 'Ruang Arsip' },
  ];

  const pin = normalizeProposedPin(
    {
      title: 'Perbaikan kebocoran pipa riser',
      department: 'plumbing',
      roomName: 'Ruang Rapat',
      description: 'Cek sambungan PPR PN-16 pada dinding utara dan lakukan pressure test.',
    },
    rooms,
    'Dedi Kurniawan (Demo)'
  );

  assert.ok(pin);
  assert.equal(pin.roomId, 'ruang-rapat');
  assert.equal(pin.roomName, 'Ruang Rapat');
  assert.equal(pin.department, 'Plumbing');
  assert.equal(pin.assigneeName, 'Dedi Kurniawan (Demo)');

  assert.equal(normalizeProposedPin({ title: '   ' }, rooms, 'Fallback'), null);
});

test('sanitizeProjectSuggestedPath rejects external and traversal URLs', () => {
  assert.equal(
    sanitizeProjectSuggestedPath('/demo/projects/paviliun-kerja/spatial', '/demo/projects/paviliun-kerja'),
    '/demo/projects/paviliun-kerja/spatial'
  );
  assert.equal(
    sanitizeProjectSuggestedPath('https://evil.example/phish', '/demo/projects/paviliun-kerja'),
    null
  );
  assert.equal(
    sanitizeProjectSuggestedPath('//evil.example', '/demo/projects/paviliun-kerja'),
    null
  );
  assert.equal(
    sanitizeProjectSuggestedPath('/demo/projects/paviliun-kerja/../other', '/demo/projects/paviliun-kerja'),
    null
  );
  assert.equal(
    sanitizeProjectSuggestedPath('/admin/secret', '/demo/projects/paviliun-kerja'),
    null
  );
});

test('resolveRoomAnchorForPin returns finite coordinates inside A03 rooms', () => {
  const model = buildA03PaviliunKerjaModel();
  const anchor = resolveRoomAnchorForPin(model.rooms, 'ruang-rapat', 2);
  assert.equal(anchor.roomId, 'ruang-rapat');
  assert.equal(anchor.elementId, 'W-PART-RAPAT-ARSIP');
  assert.ok(Number.isFinite(anchor.point.x));
  assert.ok(Number.isFinite(anchor.point.y));
  assert.ok(Number.isFinite(anchor.point.z));
});

test('serializeProjectSnapshotForPrompt includes budget, pins, and team overview cleanly', () => {
  const snapshot: ProjectAiSnapshot = {
    projectId: 'proj-paviliun-kerja-a03',
    projectName: 'Paviliun Kerja',
    isDemo: true,
    sheetLabel: 'A-03 R00',
    userRole: 'contractor',
    activeModule: 'Overview',
    rooms: [{ id: 'ruang-rapat', name: 'Ruang Rapat', areaLabel: '4,075 × 2,875 mm' }],
    pinStats: {
      total: 2,
      open: 2,
      inProgress: 0,
      pendingReview: 0,
      approved: 0,
      verifiedProgressPercent: 0,
      materialExceptions: 2,
      missingBeforePhotos: 2,
      missingAfterPhotos: 2,
    },
    pins: [
      {
        id: 'A03-PIN-01',
        title: 'Wall surface preparation',
        roomName: 'Ruang Rapat',
        department: 'Finishing',
        status: 'open',
        assigneeName: 'Budi Santoso (Demo)',
        materialLines: 2,
        hasMaterialException: true,
      },
    ],
    departments: [
      {
        name: 'Civil',
        allocatedAmount: 45_000_000,
        usedAmount: 23_150_000,
        remainingAmount: 21_850_000,
        openCommitments: 4_500_000,
        isOverrun: false,
        currency: 'IDR',
      },
    ],
    teamSummary: {
      totalMembers: 8,
      activeWorkers: 4,
      foremenCount: 1,
      todayPresent: 1,
      todayIzin: 0,
      todayAlfa: 0,
      pendingIzinRequests: 0,
      membersPreview: [{ name: 'Budi Santoso', role: 'contractor', division: 'Civil', isForeman: false }],
    },
    driveFilesPreview: [{ code: 'A-03', title: 'Ground Floor Plan', revision: 'R00', department: 'Civil' }],
  };

  const text = serializeProjectSnapshotForPrompt(snapshot);
  assert.ok(text.includes('Paviliun Kerja'));
  assert.ok(text.includes('A03-PIN-01'));
  assert.ok(text.includes('45000000'));
  assert.ok(text.includes('Ruang Rapat'));
});

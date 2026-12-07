import { InMemoryVontaRepository, VontaDomainService } from './vontaService';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVontaApp } from '../../server';
import { dxfEntities } from './planSource';
import { parseReview } from './planReview';
import { drawingCalibration, drawingModel, type Drawing } from '../domain/localStudio';
import { sheetInfo } from '../domain/sheetIntake';
import { createBlankCalibratedFootprintProposal } from '../domain/blueprintGeometry';

test('DXF retains model-space lines and units, excludes paper space and binary files', () => {
  const text =
    '0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nLINE\n10\n0\n20\n0\n11\n5800\n21\n0\n0\nTEXT\n67\n1\n1\nPAPER\n0\nENDSEC\n0\nEOF';
  const result = dxfEntities(Buffer.from(text));
  assert.match(result, /INSUNITS code 4/);
  assert.match(result, /11=5800/);
  assert.doesNotMatch(result, /PAPER/);
  assert.throws(() => dxfEntities(Buffer.from([0, 1])));
  assert.throws(() => dxfEntities(Buffer.from('Not a file')));
});
test('Unreadable or absent values are not guessed', () => {
  const result = parseReview({
    isPlan: false,
    north: '500',
    height: -20,
    depth: 'unknown',
    scale: '1:50',
    ax: 2,
  });
  assert.deepEqual(result.info, {});
  assert.deepEqual(result.sizes, {});
  assert.equal(result.isPlan, false);
  assert.throws(() => parseReview({ title: 'Logo' }));
});
test('Review endpoint authenticates, reads specs and passes corrections to the Gemini SDK before building 3D', async (t) => {
  const app = createVontaApp({
    service: new VontaDomainService(new InMemoryVontaRepository()),
    authVerifier: async (token) =>
      token === 'test'
        ? { userId: 'unit-user', email: 'test@example.org', displayName: 'Tester' }
        : null,
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.on('listening', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const realFetch = globalThis.fetch;
  const existing = process.env.GEMINI_API_KEY;
  t.after(() => {
    server.close();
    globalThis.fetch = realFetch;
    if (existing === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = existing;
  });
  const fileName = 'site.pdf',
    base64Data = Buffer.from('%PDF-1.7 test').toString('base64');
  const submit = (fields: object, auth = true) =>
    realFetch('http://127.0.0.1:' + addr.port + '/api/blueprint-review', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(auth ? { Authorization: 'Bearer test' } : {}),
      },
      body: JSON.stringify({
        fileName,
        base64Data,
        planPage: 1,
        mimeType: 'application/pdf',
        action: 'analyze',
        ...fields,
      }),
    });
  assert.equal((await submit({}, false)).status, 401);
  assert.equal((await submit({ base64Data: 'not-a-pdf' })).status, 400);
  delete process.env.GEMINI_API_KEY;
  assert.equal((await submit({})).status, 503);
  process.env.GEMINI_API_KEY = 'offline-test';
  const drawing: Drawing = {
    id: 'd1',
    fileName,
    data: '',
    info: { ...sheetInfo(fileName), materials: 'concrete' },
    code: 'A-03',
    revision: 'R00',
    page: 1,
    width: 9000,
    depth: 6000,
    height: 3450,
    exterior: 150,
    interior: 100,
    generated: true,
  };
  const calibration = drawingCalibration(drawing);
  const proposal = createBlankCalibratedFootprintProposal(calibration, 9000, 6000);
  proposal.walls[0].heightMm = 2222;
  proposal.walls.push({
    ...proposal.walls[0],
    id: 'inside',
    category: 'interior_partition',
    startXMm: 3200,
    endXMm: 3200,
    startZMm: 0,
    endZMm: 6000,
  });
  const requests: string[] = [];
  globalThis.fetch = async (input, init) => {
    requests.push(String(init?.body ?? (input instanceof Request ? await input.text() : '')));
    const answer =
      requests.length === 1 ? { isPlan: true, width: 9000, title: 'Office' } : proposal;
    return Response.json({
      candidates: [
        {
          content: { role: 'model', parts: [{ text: JSON.stringify(answer) }] },
          finishReason: 'STOP',
        },
      ],
    });
  };
  const first = await submit({});
  assert.equal(first.status, 200);
  assert.equal((await first.json()).info.title, 'Office');
  const second = await submit({
    action: 'generate',
    calibration,
    areaName: 'Office',
    sheetCode: drawing.code,
  });
  assert.equal(second.status, 200);
  const response = await second.json();
  assert.match(requests[1], /concrete/);
  assert.match(requests[1], /3450/);
  assert.match(requests[1], /6000/);
  assert.equal(response.proposal.walls[0].heightMm, 3450);
  const model = drawingModel({ ...drawing, proposal: response.proposal });
  assert.ok(model.elements.some((el) => el.category === 'interior_partition'));
  assert.ok(model.openings.length > 0);
});

test('Angled partitions keep their thickness, rotation and opening cutouts', () => {
  const drawing: Drawing = {
    id: 'drawing',
    fileName: 'plan.pdf',
    data: '',
    info: sheetInfo('plan.pdf'),
    code: 'A',
    revision: 'R01',
    page: 1,
    width: 9000,
    depth: 6000,
    height: 3200,
    exterior: 150,
    interior: 100,
    generated: true,
  };
  const proposal = createBlankCalibratedFootprintProposal(drawingCalibration(drawing), 9000, 6000);
  proposal.walls.push({
    ...proposal.walls[0],
    id: 'diag',
    category: 'interior_partition',
    startXMm: 0,
    startZMm: 0,
    endXMm: 3000,
    endZMm: 4000,
    thicknessMm: 100,
  });
  proposal.openings.push({
    id: 'diag-window',
    kind: 'window',
    wallId: 'diag',
    code: 'W1',
    widthMm: 1000,
    offsetMm: 1000,
    sillMm: 900,
    topMm: 2100,
  });
  const boxes = drawingModel({ ...drawing, proposal }).elements.find((e) => e.id === 'diag')!.boxes;
  assert.ok(boxes.some((b) => b.kind === 'glass'));
  assert.ok(boxes.every((b) => Math.abs((b.rotationY ?? 0) + Math.atan2(4, 3)) < 1e-6));
  assert.ok(boxes.filter((b) => b.kind === 'wall').every((b) => b.size.z === 0.1));
});

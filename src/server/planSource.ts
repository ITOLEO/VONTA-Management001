// Only send model-space drawing entities. Ignore preview images, handles, dictionaries and XData.
export function dxfEntities(bytes: Buffer) {
  if (bytes.includes(0)) throw Error('Export ASCII DXF instead of binary DXF.');
  const lines = bytes.toString('utf8').trim().split(/\r?\n/);
  let section = '',
    kind = '',
    units = 'unspecified',
    length = 0;
  const records: string[][] = [];
  let entry: string[] | undefined;
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = lines[i].trim(),
      value = lines[i + 1].trim();
    if (code === '0' && value === 'SECTION') {
      section = lines[i + 3]?.trim();
      continue;
    }
    if (code === '0' && value === 'ENDSEC') {
      section = '';
      continue;
    }
    if (section === 'HEADER' && code === '9' && value === '$INSUNITS')
      units = lines[i + 3]?.trim().slice(0, 4);
    if (section !== 'ENTITIES') continue;
    if (code === '0') {
      kind = value;
      entry = undefined;
      if (
        ![
          'LINE',
          'LWPOLYLINE',
          'VERTEX',
          'POLYLINE',
          'SEQEND',
          'ARC',
          'CIRCLE',
          'TEXT',
          'MTEXT',
          'DIMENSION',
          'INSERT',
        ].includes(kind)
      )
        continue;
      entry = [kind];
      records.push(entry);
    } else if (entry && code === '67' && value === '1') {
      records.pop();
      entry = undefined;
    } else if (entry && /^(1|2|3|8|1[0-8]|2[0-8]|4[0-2]|5[01]|70)$/.test(code)) {
      if (value.length > 1000) throw Error('Export a simplified DXF.');
      entry.push(code + '=' + value);
      length += value.length + 4;
    }
    if (length > 120000 || records.length > 2500)
      throw Error('Export a smaller DXF or a plotted PDF.');
  }
  if (!records.some((row) => ['LINE', 'LWPOLYLINE', 'VERTEX'].includes(row[0])))
    throw Error('Use an exploded 2D model-space DXF or plotted PDF.');
  return (
    'AutoCAD ASCII DXF. INSUNITS code ' +
    units +
    '. Convert drawing units to millimetres. Y points north. Do not infer missing block geometry.\n' +
    records.map((r) => r.join(' ')).join('\n')
  );
}
export function sourcePart(mimeType: string, base64Data: string) {
  return mimeType === 'application/octet-stream'
    ? { text: dxfEntities(Buffer.from(base64Data, 'base64')) }
    : { inlineData: { mimeType, data: base64Data } };
}

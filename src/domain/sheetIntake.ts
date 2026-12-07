export const referenceFormats = [
  'dwg',
  'dxf',
  'skp',
  'layout',
  'ifc',
  'dae',
  'stl',
  'glb',
  'gltf',
  'obj',
  'dwt',
  'dwf',
  'dwfx',
  'doc',
  'docx',
  'odt',
  'rtf',
  'txt',
  'xls',
  'xlsx',
  'ods',
  'csv',
  'tsv',
  'ppt',
  'pptx',
  'odp',
  'svg',
  'gdoc',
  'gsheet',
  'gslides',
  'gdraw',
  'gform',
  'gsite',
  'gmap',
  'gtable',
  'gjam',
  'zip',
  'webp',
  'mp4',
];
export const sourceTypes: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  ...Object.fromEntries(referenceFormats.map((ext) => [ext, 'application/octet-stream'])),
};
export const acceptedSources = Object.keys(sourceTypes)
  .map((ext) => '.' + ext)
  .join(',');
export function sourceType(name: string) {
  const extension = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  return extension && Object.hasOwn(sourceTypes, extension) ? sourceTypes[extension] : '';
}
export const sourceHelp =
  'Gemini reads PDF, JPG, PNG and 2D ASCII DXF. Plot DWG to PDF or export a SketchUp plan to PNG. Other native files are references only.';
export const sheetFields = {
  title: 'Drawing title',
  discipline: 'Discipline',
  floor: 'Level / zone',
  scale: 'Drawing scale (1:n)',
  author: 'Prepared by',
  date: 'Issue date',
  datum: 'Finished floor elevation (mm)',
  north: 'North (°)',
  axes: 'Grid axes / references',
  materials: 'Materials & finishes',
  openings: 'Door & window schedule',
  services: 'Electrical & plumbing',
  notes: 'Sections, details & revision notes',
};
export type SheetInfo = Record<keyof typeof sheetFields, string>;
export function sheetInfo(name: string): SheetInfo {
  return {
    title: name.replace(/\.[^.]+$/, ''),
    discipline: '',
    floor: '',
    scale: '',
    author: '',
    date: '',
    datum: '',
    north: '',
    axes: '',
    materials: '',
    openings: '',
    services: '',
    notes: '',
  };
}

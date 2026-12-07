import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileUp, Box, ArrowLeft } from 'lucide-react';
import {
  createEntry,
  manualModel,
  openEntry,
  saveEntry,
  type Drawing,
} from '../domain/localStudio';
import { acceptedSources, sheetInfo, sourceHelp, sourceType } from '../domain/sheetIntake';
import { validateBlueprintUploadFile } from '../domain/blueprintGeometry';
import { OrbitableModelPreview } from '../components/OrbitableModelPreview';
import { SheetFields } from '../components/SheetFields';

const input = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5';
const primary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-[#a64011] px-5 py-2.5 font-semibold text-white disabled:opacity-50';
const dimensions = {
  page: 'Page',
  width: 'Width (mm)',
  depth: 'Depth (mm)',
  height: 'Wall height (mm)',
  exterior: 'Outer wall (mm)',
  interior: 'Partition (mm)',
};
type Project = NonNullable<Awaited<ReturnType<typeof openEntry>>>;

async function readDrawing(file: File): Promise<Drawing> {
  const type = sourceType(file.name);
  const check = validateBlueprintUploadFile({
    fileName: file.name,
    mimeType: type,
    sizeBytes: file.size,
  });
  if (!check.valid) throw Error(check.message);
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error('Could not read this file.'));
    reader.readAsDataURL(file.slice(0, file.size, type));
  });
  return {
    id: crypto.randomUUID(),
    data,
    fileName: file.name,
    info: sheetInfo(file.name),
    code: file.name.replace(/\.[^.]+$/, ''),
    revision: 'R00',
    page: 1,
    width: 0,
    depth: 0,
    height: 0,
    exterior: 0,
    interior: 0,
    generated: false,
  };
}

export default function LocalStudioRoute() {
  const { id } = useParams();
  return <LocalStudio key={id} />;
}
function LocalStudio() {
  const { id = 'new', tab } = useParams();
  const create = id === 'new';
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>();
  const [sheet, setSheet] = useState<Drawing>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [selected, select] = useState(0);
  const workspace = tab === 'spatial';
  const drawings = project?.drawings ?? [];
  const current = drawings[selected];
  const base = '/demo/studio/' + id;
  useEffect(() => {
    if (create) return;
    let active = true;
    openEntry(id)
      .then((value) => {
        if (active) setProject(value);
      })
      .catch((err) => setError(err.message));
    return () => {
      active = false;
    };
  }, [id, create]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this project.');
    } finally {
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const password = String(values.get('password'));
    void run(async () => {
      if (!create) {
        try {
          setProject(await openEntry(id, password));
        } catch {
          throw Error('Check your project password.');
        }
        return;
      }
      const name = String(values.get('name')).trim();
      if (!name) throw Error('Enter a project name.');
      if (password !== values.get('confirm')) throw Error('Project passwords must match.');
      const items = empty ? [] : await Promise.all(files.map(readDrawing));
      if (new Set(items.map((item) => item.data)).size !== items.length)
        throw Error('Remove duplicate files before continuing.');
      const row = await createEntry(name, password, items);
      navigate('/demo/studio/' + row.id + (items.length ? '/review' : ''), { replace: true });
    });
  }
  async function add(file: File) {
    if (!project) return;
    const next = await readDrawing(file);
    if (drawings.some((item) => item.data === next.data))
      throw Error('This file already exists in the project.');
    if (id === 'empty') {
      setSheet(next);
      return;
    }
    setProject(await saveEntry(project, [...drawings, next]));
    select(drawings.length);
    setSheet(next);
  }
  function review(event: FormEvent<HTMLFormElement>, draft: Drawing) {
    event.preventDefault();
    const generate =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'generate';
    void run(async () => {
      if (!project) return;
      if (!draft.code.trim() || !draft.info.title.trim() || !draft.revision.trim())
        throw Error('Enter a title, sheet code and revision.');
      if (generate) manualModel(draft);
      const updated = { ...draft, generated: generate };
      const list = drawings.some((item) => item.id === draft.id)
        ? drawings.map((item) => (item.id === draft.id ? updated : item))
        : [...drawings, updated];
      if (id === 'empty') setProject({ ...project, drawings: list });
      else setProject(await saveEntry(project, list));
      select(list.findIndex((item) => item.id === draft.id));
      setSheet(undefined);
      navigate(base + (generate ? '/spatial' : ''));
    });
  }
  const draft = sheet ?? (tab === 'review' ? current : undefined);
  return (
    <div className="min-h-screen bg-white text-sm text-[#1b2a4a]">
      <header className="flex flex-wrap items-center gap-6 border-b border-slate-200 px-6 py-4">
        <Link className="flex items-center gap-2 font-semibold" to="/demo/projects">
          <ArrowLeft size={16} /> VONTA / Projects
        </Link>
        {project && (
          <>
            <strong>{project.name}</strong>
            {['Overview', 'Workspace'].map((text, i) => (
              <Link
                key={text}
                className={workspace === !!i ? 'text-orange-800 font-semibold' : ''}
                to={base + (i ? '/spatial' : '')}
                onClick={() => {
                  setSheet(undefined);
                  setError('');
                }}
              >
                {text}
              </Link>
            ))}
          </>
        )}
      </header>
      <main className="mx-auto max-w-7xl p-5 md:p-10">
        <p className="mb-5 text-slate-600">
          {id === 'empty'
            ? 'Empty demo · resets when you leave this project.'
            : 'Local demo · project files stay in this browser. Use a private account for shared projects.'}
        </p>
        {error && (
          <div
            role="alert"
            className="sticky top-0 z-10 mb-4 rounded-lg bg-red-50 p-4 text-red-800"
          >
            {error}
          </div>
        )}
        {create || project === null ? (
          <form onSubmit={submit} className="mx-auto max-w-xl space-y-5">
            <h1 className="text-3xl font-semibold">
              {create ? 'Create new project' : 'Unlock project'}
            </h1>
            {create && (
              <label className="block">
                Project name
                <input name="name" required maxLength={100} className={input} />
              </label>
            )}
            <label className="block">
              Project password
              <input
                required
                type="password"
                minLength={8}
                name="password"
                autoComplete={create ? 'new-password' : 'current-password'}
                className={input}
              />
            </label>
            {create && (
              <>
                <label className="block">
                  Confirm password
                  <input
                    required
                    name="confirm"
                    type="password"
                    autoComplete="new-password"
                    className={input}
                  />
                </label>
                <div className="flex gap-6">
                  {['Upload blueprint', 'Start empty'].map((title, i) => (
                    <label key={title}>
                      <input type="radio" checked={empty === !!i} onChange={() => setEmpty(!!i)} />{' '}
                      {title}
                    </label>
                  ))}
                </div>
                {!empty && (
                  <label className="block text-slate-600">
                    {sourceHelp}
                    <input
                      type="file"
                      multiple
                      required
                      accept={acceptedSources}
                      className={input}
                      onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                    />
                  </label>
                )}
              </>
            )}
            <button className={primary} disabled={busy}>
              {create ? (empty ? 'Create empty project' : 'Create & review') : 'Unlock project'}
            </button>
          </form>
        ) : !project ? (
          <p>Opening project…</p>
        ) : draft ? (
          <form className="grid gap-8 lg:grid-cols-2" onSubmit={(event) => review(event, draft)}>
            <section className="self-start lg:sticky lg:top-6">
              <h1 className="mb-2 text-2xl font-semibold">Review blueprint</h1>
              <a
                download={draft.fileName}
                href={draft.data}
                className="break-all text-orange-800 underline"
              >
                {draft.fileName}
              </a>
              <div className="mt-5 bg-slate-50">
                {draft.data.startsWith('data:image/') ? (
                  <img src={draft.data} alt={draft.fileName} />
                ) : draft.data.startsWith('data:application/pdf') ? (
                  <iframe
                    className="h-[60vh] w-full"
                    title="Blueprint"
                    src={draft.data + '#page=' + draft.page}
                  />
                ) : (
                  <p className="p-6">
                    Open this source in its original app to read dimensions. Export PDF for an
                    inline preview.
                  </p>
                )}
              </div>
              <p className="mt-4 text-slate-600">
                Enter verified measurements. The local 3D preview builds a rectangular perimeter
                from your dimensions. Interior details stay in the sheet notes.
              </p>
            </section>
            <section className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                {(['code', 'revision'] as const).map((key) => (
                  <label key={key}>
                    {key === 'code' ? 'Sheet code' : 'Revision'}
                    <input
                      required
                      className={input}
                      value={draft[key]}
                      onChange={(e) => setSheet({ ...draft, [key]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <SheetFields info={draft.info} change={(info) => setSheet({ ...draft, info })} />
              <h2 className="font-semibold">Model dimensions</h2>
              <div className="grid grid-cols-2 gap-3">
                {(Object.keys(dimensions) as (keyof typeof dimensions)[]).map((key) => (
                  <label key={key}>
                    {dimensions[key]}
                    <input
                      required
                      type="number"
                      min={['width', 'depth'].includes(key) ? 1500 : key === 'height' ? 1800 : 1}
                      max={key === 'exterior' || key === 'interior' ? 1000 : 1000000}
                      className={input}
                      value={draft[key] || ''}
                      onChange={(e) => setSheet({ ...draft, [key]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>
              <div className="flex gap-4">
                <button disabled={busy} formNoValidate value="save">
                  Save draft
                </button>
                <button disabled={busy} className={primary} value="generate">
                  <Box size={17} /> Generate 3D
                </button>
              </div>
            </section>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-3xl font-semibold">{workspace ? 'Workspace' : project.name}</h1>
              <label className={primary + ' cursor-pointer'}>
                <FileUp size={17} /> Upload blueprint
                <input
                  className="sr-only"
                  disabled={busy}
                  type="file"
                  accept={acceptedSources}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void run(() => add(file));
                  }}
                />
              </label>
            </div>
            {current ? (
              <div className="mt-7 grid gap-6 md:grid-cols-[270px_1fr]">
                <aside>
                  <h2 className="mb-3 font-semibold">Blueprints ({drawings.length})</h2>
                  {drawings.map((item, i) => (
                    <button
                      key={item.id}
                      className={
                        'block w-full break-words rounded-lg p-3 text-left ' +
                        (selected === i ? 'bg-orange-50' : '')
                      }
                      onClick={() => select(i)}
                    >
                      {item.code} · {item.revision}
                      <br />
                      {item.info.title}
                    </button>
                  ))}
                </aside>
                <section>
                  <div className="mb-4 flex justify-between">
                    <h2 className="text-xl font-semibold">{current.info.title}</h2>
                    <button className="text-orange-800" onClick={() => setSheet(current)}>
                      Edit specifications
                    </button>
                  </div>
                  {current.generated ? (
                    <OrbitableModelPreview
                      elements={manualModel(current).elements}
                      label={current.code}
                      heightClass="h-[57vh]"
                    />
                  ) : (
                    <button className={primary} onClick={() => setSheet(current)}>
                      Review before generating 3D
                    </button>
                  )}
                </section>
              </div>
            ) : (
              <section className="mt-8 flex min-h-[54vh] flex-col items-center justify-center gap-4 bg-stone-50 p-6 text-center">
                <Box size={42} strokeWidth={1.3} />
                <h2 className="text-2xl font-semibold">Upload your first blueprint</h2>
                <p className="max-w-lg leading-6">
                  Export a dimensioned floor plan from AutoCAD or SketchUp, then use Upload
                  blueprint to review it here.
                </p>
                <p className="max-w-xl text-slate-600">{sourceHelp}</p>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

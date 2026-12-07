import { PasswordStrength } from '../components/PasswordStrength';
import { PasswordField } from '../components/PasswordField';
import { Button } from '../components/Button';
import { FileDropzone } from '../components/FileDropzone';
import { PlanSources } from '../components/PlanSources';
import { PlanAnalysis, generatePlan } from '../components/PlanAnalysis';
import { useAuth } from '../context/AuthContext';
import { validateCalibration } from '../domain/blueprintGeometry';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileUp, Box, ArrowLeft } from 'lucide-react';
import {
  createEntry,
  drawingModel,
  drawingCalibration,
  openEntry,
  saveEntry,
  type Drawing,
} from '../domain/localStudio';
import { acceptedSources, sheetInfo, sourceHelp, sourceType } from '../domain/sheetIntake';
import { validateBlueprintUploadFile } from '../domain/blueprintGeometry';
import { OrbitableModelPreview } from '../components/OrbitableModelPreview';
import { SheetFields } from '../components/SheetFields';

const input = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5';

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
  const { accessToken } = useAuth();
  const [passwordValue, setPasswordValue] = useState('');
  const [analysis, setAnalysis] = useState('idle');
  const [manual, setManual] = useState(false);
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
      if (!empty && !files.length) throw Error('Choose a file or select Start empty.');
      if (password.length < 8) throw Error('Use at least 8 characters.');
      const items = empty ? [] : await Promise.all(files.map(readDrawing));
      if (new Set(items.map((item) => item.data)).size !== items.length)
        throw Error('Remove duplicate files before continuing.');
      const row = await createEntry(name, password, items);
      navigate('/demo/studio/' + row.id + (items.length ? '/review' : ''), { replace: true });
    });
  }
  async function add(file: File) {
    if (!project) return;
    setAnalysis('idle');
    setManual(false);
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
      const updated: Drawing = {
        ...draft,
        generated: generate,
        proposal: undefined,
        reviewedPage: analysis === 'ready' ? draft.page : draft.reviewedPage,
      };
      if (generate) {
        if (analysis === 'loading' || analysis === 'blocked')
          throw Error('Select a valid floor plan before generating.');
        const calibration = drawingCalibration(draft);
        const errors = validateCalibration(calibration);
        if (errors.length) throw Error(errors[0]);
        if (!manual) {
          updated.proposal = await generatePlan(
            {
              fileName: draft.fileName,
              base64Data: draft.data.split(',')[1],
              planPage: draft.page,
            },
            accessToken,
            { sheetCode: draft.code, areaName: draft.info.floor || draft.info.title, calibration },
          );
        }
        drawingModel(updated);
      }
      setManual(false);
      setAnalysis('idle');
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
  const model = current?.generated && !draft ? drawingModel(current) : null;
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
                  setAnalysis('idle');
                  setManual(false);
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
            ? 'Empty demo · resets on exit. PDF, DXF and image uploads are sent to Gemini for analysis.'
            : 'Local demo · drawings are saved in this browser. PDF, DXF and image uploads are sent to Gemini for analysis.'}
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
            {create ? (
              <>
                <PasswordStrength
                  label="Project password"
                  name="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={passwordValue}
                  onValueChange={setPasswordValue}
                  showSuggest
                  placeholder="Minimum 8 characters"
                />
                <PasswordField
                  label="Confirm password"
                  required
                  name="confirm"
                  autoComplete="new-password"
                  placeholder="Re-enter project password"
                />
                <div className="flex gap-2" role="group" aria-label="Starting point">
                  {['Upload blueprint', 'Start empty'].map((title, i) => (
                    <Button
                      key={title}
                      type="button"
                      variant={empty === !!i ? 'navy' : 'secondary'}
                      aria-pressed={empty === !!i}
                      onClick={() => {
                        setEmpty(!!i);
                        setFiles([]);
                      }}
                    >
                      {title}
                    </Button>
                  ))}
                </div>
                {!empty && (
                  <>
                    <FileDropzone
                      multiple
                      maxFiles={12}
                      accept={acceptedSources}
                      maxSize={12 * 1024 * 1024}
                      onFilesChange={setFiles}
                      label="Upload blueprints"
                      description={sourceHelp}
                      note="Use one sheet per file. Online analysis supports up to 3 MB per sheet."
                    />
                    <PlanSources onFile={(file) => setFiles([file])} />
                    {files.length > 0 && (
                      <p className="break-words">
                        Selected for review · {files.map((file) => file.name).join(', ')}
                      </p>
                    )}
                  </>
                )}
              </>
            ) : (
              <PasswordField
                label="Project password"
                required
                name="password"
                autoComplete="current-password"
              />
            )}
            <Button type="submit" loading={busy}>
              {create ? (empty ? 'Create empty project' : 'Create & review') : 'Unlock project'}
            </Button>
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
                Check the floor plan, page and measurements. Gemini proposes walls, partitions,
                rooms and openings. Check the resulting 3D preview against the source before use.
              </p>
            </section>
            <div>
              <PlanAnalysis
                key={draft.id}
                token={accessToken}
                source={{
                  fileName: draft.fileName,
                  base64Data: draft.data.split(',')[1],
                  planPage: draft.page,
                }}
                auto={draft.reviewedPage !== draft.page}
                onState={setAnalysis}
                apply={({ info, sizes, code, revision }) => {
                  const { width, depth, height, exterior, interior } = sizes;
                  setSheet({
                    ...draft,
                    info: { ...draft.info, ...info },
                    code: code || draft.code,
                    revision: revision || draft.revision,
                    width: width ?? draft.width,
                    depth: depth ?? draft.depth,
                    height: height ?? draft.height,
                    exterior: exterior ?? draft.exterior,
                    interior: interior ?? draft.interior,
                  });
                }}
              />
              <fieldset disabled={busy || analysis === 'loading'} className="space-y-5">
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
                    <label
                      key={key}
                      hidden={key === 'page' && sourceType(draft.fileName) !== 'application/pdf'}
                    >
                      {dimensions[key]}
                      <input
                        required
                        type="number"
                        min={['width', 'depth'].includes(key) ? 1500 : key === 'height' ? 1800 : 1}
                        max={key === 'exterior' || key === 'interior' ? 1000 : 1000000}
                        className={input}
                        value={draft[key] || ''}
                        onChange={(e) => {
                          const value = Number(e.target.value);
                          setSheet(
                            key === 'page'
                              ? {
                                  ...draft,
                                  page: value,
                                  reviewedPage: undefined,
                                  info: sheetInfo(draft.fileName),
                                  width: 0,
                                  depth: 0,
                                  height: 0,
                                  exterior: 0,
                                  interior: 0,
                                  code: sheetInfo(draft.fileName).title,
                                  revision: 'R00',
                                }
                              : { ...draft, [key]: value },
                          );
                        }}
                      />
                    </label>
                  ))}
                </div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={manual}
                    onChange={(e) => setManual(e.target.checked)}
                  />
                  Manual perimeter only · no AI interiors
                </label>
                <div className="flex gap-4">
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={busy}
                    formNoValidate
                    value="save"
                  >
                    Save draft
                  </Button>
                  <Button
                    type="submit"
                    loading={busy}
                    disabled={
                      analysis === 'blocked' ||
                      (!manual &&
                        sourceType(draft.fileName) === 'application/octet-stream' &&
                        !/\.dxf$/i.test(draft.fileName))
                    }
                    value="generate"
                  >
                    <Box size={17} /> {manual ? 'Build perimeter' : 'Generate 3D'}
                  </Button>
                </div>
              </fieldset>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-3xl font-semibold">{workspace ? 'Workspace' : project.name}</h1>
              <Button
                type="button"
                onClick={() => document.getElementById('studio-upload')?.click()}
                disabled={busy}
              >
                <FileUp size={17} />
                Upload blueprint
              </Button>
              <label hidden>
                <FileUp size={17} /> Upload blueprint
                <input
                  id="studio-upload"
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
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setAnalysis('idle');
                        setManual(false);
                        setSheet(current);
                      }}
                    >
                      Edit specifications
                    </Button>
                  </div>
                  {current.generated && (
                    <p className="mb-3 text-slate-600">
                      {current.proposal
                        ? current.proposal.walls.length +
                          ' walls · ' +
                          current.proposal.rooms.length +
                          ' rooms · ' +
                          current.proposal.openings.length +
                          ' openings · Review required'
                        : 'Manual perimeter only'}
                    </p>
                  )}
                  {model && (
                    <p className="mb-2 text-sm">
                      Model span {model.footprintWidthMm} × {model.footprintDepthMm} mm · Entered
                      dimensions {current.width} × {current.depth} mm
                    </p>
                  )}
                  {model ? (
                    <OrbitableModelPreview
                      elements={model.elements}
                      label={current.code}
                      heightClass="h-[57vh]"
                    />
                  ) : (
                    <Button
                      onClick={() => {
                        setAnalysis('idle');
                        setManual(false);
                        setSheet(current);
                      }}
                    >
                      Review before generating 3D
                    </Button>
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
                <PlanSources onFile={(file) => void run(() => add(file))} />
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

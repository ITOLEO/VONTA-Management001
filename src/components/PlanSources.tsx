import { useEffect, useState } from 'react';
import { Button } from './Button';
import { pickerConfigured, preparePicker, pickDrawing } from '../lib/googleWorkspace';
export function PlanSources({ onFile }: { onFile: (file: File) => void }) {
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (pickerConfigured)
      void preparePicker()
        .then(() => setReady(true))
        .catch((e) => setError(e.message));
  }, []);
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        loading={busy}
        disabled={!ready}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            const file = await pickDrawing();
            if (file) onFile(file);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Drive import failed.');
          } finally {
            setBusy(false);
          }
        }}
      >
        Import from Drive
      </Button>
      <a
        className="vonta-btn vonta-btn-secondary vonta-btn-sm"
        href="/plugins/vonta-sheet.lsp"
        download
      >
        AutoCAD · VONTAPDF
      </a>
      <a
        className="vonta-btn vonta-btn-secondary vonta-btn-sm"
        href="/plugins/vonta-plan.rbz"
        download
      >
        SketchUp · Export PNG
      </a>
      {!pickerConfigured && (
        <p className="text-xs text-[#4F5C67]">
          Drive is not connected. Export your Google document as PDF to upload it here.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

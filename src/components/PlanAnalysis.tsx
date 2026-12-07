import { useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import { sourceType } from '../domain/sheetIntake';
import type { parseReview } from '../server/planReview';
import type { BlueprintGeometryProposal, BlueprintCalibration } from '../domain/accountTypes';
type Analysis = ReturnType<typeof parseReview>;
type Source = { fileName: string; base64Data: string; planPage: number };
export async function requestPlan<T>(
  source: Source,
  accessToken?: string | null,
  generate?: { sheetCode: string; areaName: string; calibration: BlueprintCalibration },
  signal?: AbortSignal,
): Promise<T> {
  if (source.base64Data.length > 4200000) throw Error('Export one page under 3 MB for Gemini.');
  const response = await fetch(
    accessToken ? '/api/blueprint-review' : '/api/demo/blueprint-review',
    {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}),
      },
      body: JSON.stringify({
        ...source,
        mimeType: sourceType(source.fileName),
        action: generate ? 'generate' : 'analyze',
        ...generate,
      }),
    },
  );
  const data = await response.json().catch(() => null);
  if (response.status === 401)
    throw Error('Sign in with an architect demo or private account for Gemini analysis.');
  if (!response.ok || !data)
    throw Error(data?.message || 'Analysis unavailable. Save a draft and retry.');
  return data;
}
export async function generatePlan(
  source: Source,
  token: string | null | undefined,
  options: NonNullable<Parameters<typeof requestPlan>[2]>,
) {
  const { proposal } = await requestPlan<{ proposal: BlueprintGeometryProposal }>(
    source,
    token,
    options,
  );
  if (!proposal?.walls?.length) throw Error('No verified wall geometry returned.');
  return proposal;
}
export function PlanAnalysis({
  source,
  token,
  auto,
  apply,
  onState,
}: {
  source: Source;
  token?: string | null;
  auto: boolean;
  apply: (analysis: Analysis) => void;
  onState: (state: 'loading' | 'blocked' | 'ready' | 'failed') => void;
}) {
  const [retry, setRetry] = useState(0);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const latest = useRef({ apply, onState });
  latest.current = { apply, onState };
  const { fileName, base64Data, planPage } = source;
  const supported = sourceType(fileName) !== 'application/octet-stream' || /\.dxf$/i.test(fileName);
  useEffect(() => {
    if (!supported || (!auto && !retry) || !planPage) return;
    const controller = new AbortController();
    setLoading(true);
    setMessage('Reading the drawing and dimensions…');
    latest.current.onState('loading');
    const timer = setTimeout(async () => {
      try {
        const data = await requestPlan<Analysis>(
          { fileName, base64Data, planPage },
          token,
          undefined,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (!data.isPlan) {
          setMessage(
            'No floor plan detected on this page. Select the correct page or upload a dimensioned plan.',
          );
          latest.current.onState('blocked');
          return;
        }
        latest.current.apply(data);
        latest.current.onState('ready');
        setMessage(
          'Gemini reviewed this page. Check each value and complete missing measurements before generation.',
        );
      } catch (e) {
        if (controller.signal.aborted) return;
        latest.current.onState('failed');
        setMessage(e instanceof Error ? e.message : 'Analysis failed.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fileName, base64Data, planPage, token, retry, supported, auto]);
  if (!supported)
    return <p>Export this sheet as PDF or PNG from its original app for Gemini analysis.</p>;
  return (
    <div className="my-4 flex flex-wrap items-center gap-3 border-y border-[#D9DEE2] py-3">
      <p role="status" className="min-w-48 flex-1 text-sm text-[#4F5C67]">
        {message ||
          'Saved specifications restored. Reanalyzing replaces fields detected on this page.'}
      </p>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={loading}
        onClick={() => setRetry((n) => n + 1)}
      >
        Analyze again
      </Button>
    </div>
  );
}

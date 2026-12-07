import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { validateDeleteProjectPhrase } from '../domain/accountTypes';
import { Button } from './Button';
import { Dialog, DialogContent, DialogFooter } from './Dialog';

export interface DeleteProjectImpactCounts {
  areaCount?: number;
  blueprintCount?: number;
  publishedModelCount?: number;
  pinCount?: number;
}

interface DeleteProjectModalProps {
  open: boolean;
  projectName: string;
  projectId: string;
  impact?: DeleteProjectImpactCounts;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: (payload: { keyword: string; typedProjectName: string }) => void;
}

export function DeleteProjectModal({
  open,
  projectName,
  projectId,
  impact,
  busy = false,
  error = null,
  onCancel,
  onConfirm,
}: DeleteProjectModalProps) {
  const [keyword, setKeyword] = useState('');
  const [typedProjectName, setTypedProjectName] = useState('');
  const [submittedAttempt, setSubmittedAttempt] = useState(false);

  useEffect(() => {
    if (open) {
      setKeyword('');
      setTypedProjectName('');
      setSubmittedAttempt(false);
    }
  }, [open, projectId, projectName]);

  const phraseCheck = validateDeleteProjectPhrase({
    keyword,
    typedProjectName,
    actualProjectName: projectName,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedAttempt(true);
    if (!phraseCheck.valid) return;
    onConfirm({ keyword, typedProjectName });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onCancel();
      }}
    >
      <DialogContent
        title="Delete project"
        description={`You are about to delete ${projectName} (${projectId}).`}
        size="lg"
        preventClose={busy}
        testId="delete-project-modal"
      >
        {/* Impact Summary & Logical Deletion Disclosure */}
        <div className="rounded-2xl border border-[#B42318]/25 bg-[#FEF3F2]/70 p-3.5 text-[13px] leading-[19px] text-[#1B2A4A]">
          <div className="flex items-center gap-2 font-semibold text-[#B42318]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Logical deletion &amp; access revocation</span>
          </div>
          <p className="mt-1 text-[#4F5C67]">
            This project will be logically deleted: it disappears from every member’s directory, all
            project routes and private blueprint files lose access immediately, and a restricted
            deletion audit record is preserved in History.
          </p>
          {impact && (
            <dl className="mt-2.5 grid grid-cols-2 gap-2 border-t border-[#B42318]/20 pt-2.5 text-[12px] sm:grid-cols-4">
              <div>
                <dt className="text-[#4F5C67]">Areas</dt>
                <dd className="font-semibold text-[#1B2A4A] tabular-nums">{impact.areaCount ?? 0}</dd>
              </div>
              <div>
                <dt className="text-[#4F5C67]">Blueprints</dt>
                <dd className="font-semibold text-[#1B2A4A] tabular-nums">
                  {impact.blueprintCount ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-[#4F5C67]">Published models</dt>
                <dd className="font-semibold text-[#1B2A4A] tabular-nums">
                  {impact.publishedModelCount ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-[#4F5C67]">Work Pins</dt>
                <dd className="font-semibold text-[#1B2A4A] tabular-nums">{impact.pinCount ?? 0}</dd>
              </div>
            </dl>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <div className="text-[13px] leading-[18px] text-[#4F5C67]">
              Required confirmation phrase (exact case and spaces):
            </div>
            <div
              data-testid="expected-delete-phrase"
              className="mt-1 rounded-2xl border border-[#D9DEE2] bg-[#F4F3EF] px-3 py-2 font-mono text-[13px] font-semibold text-[#1B2A4A] select-all"
            >
              {phraseCheck.expectedPhrase}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[120px_auto_1fr] sm:items-end">
            <div>
              <label
                htmlFor="delete-project-keyword-input"
                className="block text-[13px] font-medium text-[#1B2A4A]"
              >
                Type DELETE
              </label>
              <input
                id="delete-project-keyword-input"
                data-testid="delete-keyword-input"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={submittedAttempt && Boolean(phraseCheck.keywordError)}
                className="mt-1 h-11 w-full rounded-xl border border-[#D9DEE2] bg-white px-3 font-mono text-[14px] text-[#1B2A4A]"
              />
            </div>

            <div className="flex h-11 items-center justify-center rounded-xl border border-[#D9DEE2] bg-[#F4F3EF] px-3 font-mono text-[13px] font-semibold text-[#1B2A4A]">
              PROJECT
            </div>

            <div>
              <label
                htmlFor="delete-project-name-input"
                className="block text-[13px] font-medium text-[#1B2A4A]"
              >
                Exact project name
              </label>
              <input
                id="delete-project-name-input"
                data-testid="delete-name-input"
                type="text"
                value={typedProjectName}
                onChange={(e) => setTypedProjectName(e.target.value)}
                placeholder={projectName}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={submittedAttempt && Boolean(phraseCheck.projectNameError)}
                className="mt-1 h-11 w-full rounded-xl border border-[#D9DEE2] bg-white px-3 text-[15px] text-[#1B2A4A]"
              />
            </div>
          </div>

          {submittedAttempt && (phraseCheck.keywordError || phraseCheck.projectNameError) && (
            <div role="alert" className="text-[13px] leading-[18px] font-medium text-[#B42318]">
              {phraseCheck.keywordError || phraseCheck.projectNameError}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-[#B42318]/35 bg-[#FEF3F2] p-3 text-[13px] leading-[18px] font-medium text-[#B42318]"
            >
              {error}
            </div>
          )}

          <DialogFooter>
            <Button variant="secondary" disabled={busy} onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={busy}
              disabled={!phraseCheck.valid}
              data-testid="confirm-delete-project-btn"
            >
              {busy ? 'Deleting…' : 'Delete project'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

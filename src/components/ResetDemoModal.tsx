import { useEffect, useRef } from 'react';
import { Button } from './Button';
import { Dialog, DialogContent, DialogFooter } from './Dialog';

interface ResetDemoModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ResetDemoModal({ open, onCancel, onConfirm }: ResetDemoModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
    >
      <DialogContent
        title="Reset Contractor Demo?"
        description="This restores Paviliun Kerja (A-03 R00) back to the two initial demo Spatial Pins (A03-PIN-01 and A03-PIN-02), removing any added Pins, material lines, simulated Before/After photos, or locally loaded blueprint images."
        size="md"
        testId="reset-demo-modal"
      >
        <DialogFooter className="mt-2">
          <Button ref={cancelBtnRef} variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm}>
            Confirm Reset
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

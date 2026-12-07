import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { ApiClientError, privateApi } from '../data/privateApi';
import type { AuthorizedProject, BuiltAreaModelSpec } from '../domain/accountTypes';
import { computePolygonAreaSqm, validateClosedRoomBoundary } from '../domain/blueprintGeometry';
import { useToast } from '../context/ToastContext';
import { Button } from './Button';
import { Dialog, DialogContent, DialogFooter } from './Dialog';

interface AddRoomBoundaryModalProps {
  open: boolean;
  accessToken: string;
  projectId: string;
  areaId: string;
  areaName: string;
  model: BuiltAreaModelSpec;
  onClose: () => void;
  onSaved: (project: AuthorizedProject) => void;
}

export function AddRoomBoundaryModal({
  open,
  accessToken,
  projectId,
  areaId,
  areaName,
  model,
  onClose,
  onSaved,
}: AddRoomBoundaryModalProps) {
  const { showToast } = useToast();
  const [roomName, setRoomName] = useState('');
  const [pointsMm, setPointsMm] = useState<Array<{ xMm: number; zMm: number }>>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const areaSqm = useMemo(() => computePolygonAreaSqm(pointsMm), [pointsMm]);
  const validation = useMemo(
    () => validateClosedRoomBoundary({ name: roomName, polygonMm: pointsMm }),
    [roomName, pointsMm],
  );

  const widthMm = Math.max(2000, model.footprintWidthMm);
  const depthMm = Math.max(2000, model.footprintDepthMm);

  const handlePlanClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xFrac = Math.min(0.98, Math.max(0.02, (e.clientX - rect.left) / rect.width));
    const zFrac = Math.min(0.98, Math.max(0.02, (e.clientY - rect.top) / rect.height));
    const xMm = Math.round((xFrac * widthMm) / 50) * 50;
    const zMm = Math.round((zFrac * depthMm) / 50) * 50;
    setPointsMm((prev) => [...prev, { xMm, zMm }]);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.valid) {
      setError(validation.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const savedName = roomName.trim();
      const res = await privateApi.addVerifiedRoom(accessToken, projectId, areaId, {
        name: savedName,
        polygonMm: pointsMm,
      });
      setRoomName('');
      setPointsMm([]);
      onSaved(res.project);
      showToast({
        title: 'Room boundary saved',
        description: `${savedName} added to ${areaName}.`,
        tone: 'success',
      });
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not save room boundary.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) onClose();
      }}
    >
      <DialogContent
        title={`Add verified room · ${areaName}`}
        description="Click at least 3 corners on the calibrated plan below to define a closed room boundary. A room label alone cannot create a verified room."
        size="lg"
        preventClose={saving}
        testId="add-room-boundary-modal"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="new-room-name" className="block text-[14px] font-medium text-[#1B2A4A]">
              Room name <span className="text-[#B42318]">*</span>
            </label>
            <input
              id="new-room-name"
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="e.g. Pantry / Storage Room"
              className="mt-1 h-11 w-full rounded-xl border border-[#D9DEE2] px-3 text-[15px] text-[#1B2A4A]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[13px] text-[#4F5C67]">
              <span>
                Calibrated floor plan ({widthMm.toLocaleString('en-US')} ×{' '}
                {depthMm.toLocaleString('en-US')} mm)
              </span>
              <Button variant="ghost" size="sm" onClick={() => setPointsMm([])}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset points ({pointsMm.length})
              </Button>
            </div>

            <svg
              onClick={handlePlanClick}
              viewBox={`0 0 ${widthMm} ${depthMm}`}
              className="h-[260px] w-full cursor-crosshair rounded-2xl border border-[#D9DEE2] bg-[#F4F3EF]"
            >
              {/* Outer calibrated floor perimeter */}
              <rect
                x={0}
                y={0}
                width={widthMm}
                height={depthMm}
                fill="#FFFFFF"
                stroke="#1B2A4A"
                strokeWidth={Math.max(40, widthMm * 0.008)}
              />

              {/* Existing rooms */}
              {model.rooms.map((r) => (
                <rect
                  key={r.id}
                  x={(r.bounds.minX + widthMm / 2000) * 1000}
                  y={(r.bounds.minZ + depthMm / 2000) * 1000}
                  width={Math.max(100, (r.bounds.maxX - r.bounds.minX) * 1000)}
                  height={Math.max(100, (r.bounds.maxZ - r.bounds.minZ) * 1000)}
                  fill="rgba(27, 42, 74, 0.06)"
                  stroke="rgba(27, 42, 74, 0.35)"
                  strokeWidth={Math.max(20, widthMm * 0.004)}
                />
              ))}

              {/* New closed polygon boundary */}
              {pointsMm.length >= 2 && (
                <polygon
                  points={pointsMm.map((p) => `${p.xMm},${p.zMm}`).join(' ')}
                  fill="rgba(212, 101, 47, 0.18)"
                  stroke="#A64011"
                  strokeWidth={Math.max(30, widthMm * 0.006)}
                />
              )}
              {pointsMm.map((p, idx) => (
                <circle
                  key={`${p.xMm}-${p.zMm}-${idx}`}
                  cx={p.xMm}
                  cy={p.zMm}
                  r={Math.max(80, widthMm * 0.012)}
                  fill="#A64011"
                />
              ))}
            </svg>

            <div className="mt-2 flex items-center justify-between text-[13px]">
              <span className="text-[#4F5C67] tabular-nums">
                Vertices: <strong className="text-[#1B2A4A]">{pointsMm.length}</strong> · Area:{' '}
                <strong className="text-[#1B2A4A]">{areaSqm.toFixed(2)} m²</strong>
              </span>
              {validation.valid && (
                <span className="inline-flex items-center gap-1 font-medium text-[#166534]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Valid closed boundary
                </span>
              )}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-[#B42318]/35 bg-[#FEF3F2] p-3 text-[13px] text-[#B42318]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <DialogFooter className="border-t border-[#D9DEE2] pt-4">
            <Button variant="secondary" disabled={saving} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={saving}
              disabled={!validation.valid}
              data-testid="save-verified-room-btn"
            >
              {saving ? 'Saving…' : 'Save verified room'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

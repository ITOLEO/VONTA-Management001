import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown, ChevronUp, Layers, RotateCcw, RotateCw, SlidersHorizontal, Sun } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';
import { ScrubInput } from './ScrubInput';
import type { CameraPoseTelemetry } from '../utils/cameraInspectorSync';

export interface WorkspaceViewportAdjustments {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  fovDeg: number;
  yawDeg: number;
  lightPct: number;
  wallOpacityPct: number;
}

export const DEFAULT_WORKSPACE_ADJUSTMENTS: WorkspaceViewportAdjustments = {
  offsetX: 6.8,
  offsetY: 9.2,
  offsetZ: -10.4,
  fovDeg: 42,
  yawDeg: 147,
  lightPct: 100,
  wallOpacityPct: 100,
};

export interface WorkspaceTransformInspectorProps {
  value: WorkspaceViewportAdjustments;
  cameraDefaults?: CameraPoseTelemetry | null;
  onChange: (next: WorkspaceViewportAdjustments) => void;
  onAxisChange?: (axis: 'x' | 'y' | 'z', nextValue: number) => void;
  onYawChange?: (nextYawDeg: number) => void;
  onReset: () => void;
  defaultOpen?: boolean;
  expandDirection?: 'up' | 'down';
}

export function WorkspaceTransformInspector({
  value,
  cameraDefaults,
  onChange,
  onAxisChange,
  onYawChange,
  onReset,
  defaultOpen = false,
  expandDirection = 'up',
}: WorkspaceTransformInspectorProps) {
  const [open, setOpen] = useState(defaultOpen);
  const reduced = useReducedMotion();

  const defaultX = cameraDefaults?.x ?? DEFAULT_WORKSPACE_ADJUSTMENTS.offsetX;
  const defaultY = cameraDefaults?.y ?? DEFAULT_WORKSPACE_ADJUSTMENTS.offsetY;
  const defaultZ = cameraDefaults?.z ?? DEFAULT_WORKSPACE_ADJUSTMENTS.offsetZ;
  const defaultYaw = cameraDefaults?.yawDeg ?? DEFAULT_WORKSPACE_ADJUSTMENTS.yawDeg;
  const defaultFov = cameraDefaults?.fovDeg ?? DEFAULT_WORKSPACE_ADJUSTMENTS.fovDeg;

  const patch = <K extends keyof WorkspaceViewportAdjustments>(
    key: K,
    nextVal: WorkspaceViewportAdjustments[K]
  ) => {
    onChange({ ...value, [key]: nextVal });
  };

  const handleAxis = (axis: 'x' | 'y' | 'z', nextVal: number) => {
    if (onAxisChange) {
      onAxisChange(axis, nextVal);
      return;
    }
    const key = axis === 'x' ? 'offsetX' : axis === 'y' ? 'offsetY' : 'offsetZ';
    patch(key, nextVal);
  };

  const handleYaw = (nextYawDeg: number) => {
    if (onYawChange) {
      onYawChange(nextYawDeg);
      return;
    }
    patch('yawDeg', nextYawDeg);
  };

  const isModified =
    Math.abs(value.offsetX - defaultX) > 0.05 ||
    Math.abs(value.offsetY - defaultY) > 0.05 ||
    Math.abs(value.offsetZ - defaultZ) > 0.05 ||
    Math.abs(value.fovDeg - defaultFov) > 0.5 ||
    Math.abs(value.yawDeg - defaultYaw) > 0.5 ||
    value.lightPct !== DEFAULT_WORKSPACE_ADJUSTMENTS.lightPct ||
    value.wallOpacityPct !== DEFAULT_WORKSPACE_ADJUSTMENTS.wallOpacityPct;

  const opensUp = expandDirection === 'up';

  const panelTransition = reduced
    ? { duration: 0 }
    : {
        height: { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.standard] },
        opacity: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.standard] },
        y: { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.standard] },
      };

  const controlsBody = (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="inspector-controls"
          data-testid="workspace-scrub-inspector-body"
          initial={reduced ? { opacity: 1, height: 'auto', y: 0 } : { opacity: 0, height: 0, y: opensUp ? 8 : -8 }}
          animate={{ opacity: 1, height: 'auto', y: 0 }}
          exit={reduced ? { opacity: 0, height: 0, y: 0 } : { opacity: 0, height: 0, y: opensUp ? 8 : -8 }}
          transition={panelTransition}
          className="overflow-hidden"
          style={{ transformOrigin: opensUp ? 'bottom center' : 'top center' }}
        >
          <div
            className={
              opensUp
                ? 'mb-2 space-y-1.5 border-b border-[#D9DEE2] pb-2.5'
                : 'mt-2 space-y-1.5 border-t border-[#D9DEE2] pt-2.5'
            }
          >
            <div className="grid grid-cols-2 gap-1.5">
              <ScrubInput
                label="X"
                ariaLabel="Camera X position"
                value={value.offsetX}
                defaultValue={defaultX}
                min={-30}
                max={30}
                step={0.1}
                precision={1}
                unit="m"
                testId="scrub-3d-x"
                onChange={(next) => handleAxis('x', next)}
              />
              <ScrubInput
                label="Y"
                ariaLabel="Camera elevation Y"
                value={value.offsetY}
                defaultValue={defaultY}
                min={0.5}
                max={30}
                step={0.1}
                precision={1}
                unit="m"
                testId="scrub-3d-y"
                onChange={(next) => handleAxis('y', next)}
              />
              <ScrubInput
                label="Z"
                ariaLabel="Camera Z position"
                value={value.offsetZ}
                defaultValue={defaultZ}
                min={-30}
                max={30}
                step={0.1}
                precision={1}
                unit="m"
                testId="scrub-3d-z"
                onChange={(next) => handleAxis('z', next)}
              />
              <ScrubInput
                label="FOV"
                ariaLabel="Camera lens field of view"
                value={value.fovDeg}
                defaultValue={defaultFov}
                min={24}
                max={72}
                step={1}
                unit="°"
                track
                testId="scrub-3d-fov"
                onChange={(next) => patch('fovDeg', next)}
              />
              <ScrubInput
                label={<RotateCw className="h-3.5 w-3.5" aria-hidden="true" />}
                ariaLabel="Camera orbit yaw angle"
                value={value.yawDeg}
                defaultValue={defaultYaw}
                min={-180}
                max={180}
                step={1}
                unit="°"
                testId="scrub-3d-yaw"
                onChange={handleYaw}
              />
              <ScrubInput
                label={<Sun className="h-3.5 w-3.5" aria-hidden="true" />}
                ariaLabel="Scene lighting intensity"
                value={value.lightPct}
                defaultValue={DEFAULT_WORKSPACE_ADJUSTMENTS.lightPct}
                min={50}
                max={160}
                step={1}
                unit="%"
                track
                testId="scrub-3d-light"
                onChange={(next) => patch('lightPct', next)}
              />
            </div>

            <ScrubInput
              label={<Layers className="h-3.5 w-3.5" aria-hidden="true" />}
              ariaLabel="Wall opacity X-ray"
              value={value.wallOpacityPct}
              defaultValue={DEFAULT_WORKSPACE_ADJUSTMENTS.wallOpacityPct}
              min={25}
              max={100}
              step={1}
              unit="%"
              track
              testId="scrub-3d-walls"
              onChange={(next) => patch('wallOpacityPct', next)}
            />

            <button
              type="button"
              onClick={onReset}
              data-testid="workspace-scrub-reset-btn"
              className="mt-1 inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D9DEE2] bg-[#FAF9F6] px-2.5 text-[12px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#4F5C67]" aria-hidden="true" />
              <span>Reset view</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const toggleButton = (
    <button
      type="button"
      onClick={() => setOpen((prev) => !prev)}
      aria-expanded={open}
      data-testid="workspace-scrub-inspector-toggle"
      className="flex min-h-[34px] w-full items-center justify-between gap-2 rounded-xl px-2 py-1 text-left transition-colors hover:bg-[#F4F3EF]"
    >
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold tracking-tight text-[#1B2A4A]">
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#A64011]" aria-hidden="true" />
        <span>3D Inspector</span>
        {isModified && (
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#D4652F]"
            aria-label="Modified from default"
          />
        )}
      </span>
      {opensUp ? (
        open ? (
          <ChevronDown className="h-3.5 w-3.5 text-[#4F5C67]" aria-hidden="true" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-[#4F5C67]" aria-hidden="true" />
        )
      ) : open ? (
        <ChevronUp className="h-3.5 w-3.5 text-[#4F5C67]" aria-hidden="true" />
      ) : (
        <ChevronDown className="h-3.5 w-3.5 text-[#4F5C67]" aria-hidden="true" />
      )}
    </button>
  );

  return (
    <section
      aria-label="3D Viewport inspector"
      data-testid="workspace-scrub-inspector"
      data-expand-direction={expandDirection}
      className={`pointer-events-auto flex flex-col rounded-2xl border border-[#D9DEE2] bg-white/95 shadow-sm backdrop-blur transition-[width,padding] duration-200 ${
        open ? 'w-[244px] p-2.5 shadow-lg' : 'w-[172px] p-1.5'
      }`}
    >
      {opensUp ? (
        <>
          {controlsBody}
          {toggleButton}
        </>
      ) : (
        <>
          {toggleButton}
          {controlsBody}
        </>
      )}
    </section>
  );
}

export default WorkspaceTransformInspector;

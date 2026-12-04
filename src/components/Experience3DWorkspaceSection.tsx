import { useMemo, useState } from 'react';
import { SpatialViewport3D } from './SpatialViewport3D';
import { WorkspaceCompassWidget } from './WorkspaceCompassWidget';
import ScrollRevealTitle from './ScrollRevealTitle';
import {
  buildPaviliunShowcaseData,
  EXPERIENCE_3D_COPY,
  EXPERIENCE_3D_LAYERS,
  EXPERIENCE_3D_VIEWPORT_CONFIG,
} from '../utils/experience3dShowcase';

const NOOP = () => {};

export default function Experience3DWorkspaceSection() {
  const { model, pins, initialAzimuthDeg } = useMemo(() => buildPaviliunShowcaseData(), []);
  const [cameraAzimuthDeg, setCameraAzimuthDeg] = useState<number>(initialAzimuthDeg);

  return (
    <section
      id="experience-3d-workspace"
      data-testid="experience-3d-workspace-section"
      aria-labelledby="experience-3d-workspace-heading"
      className="vt-experience-3d"
    >
      <div className="vt-experience-3d-top-grid" aria-hidden="true" />
      <div className="vt-inner">
        <div className="vt-experience-3d-head">
          <ScrollRevealTitle
            delay={0.04}
            duration={0.66}
            stagger={0.08}
            testId="experience-3d-heading-reveal"
          >
            <h2 id="experience-3d-workspace-heading">{EXPERIENCE_3D_COPY.heading}</h2>
          </ScrollRevealTitle>
        </div>
      </div>

      <div
        data-testid="landing-3d-workspace-frame"
        className="vt-experience-3d-frame"
      >
        <SpatialViewport3D
          model={model}
          pins={pins}
          selectedPinId={null}
          selectedElementId={null}
          activeRoomId={null}
          layers={EXPERIENCE_3D_LAYERS}
          createMode={false}
          pendingHit={null}
          cameraCommand={null}
          onSelectPin={NOOP}
          onSelectElement={NOOP}
          onClearSelection={NOOP}
          onCreateSurfaceHit={NOOP}
          onCreateVoidClick={NOOP}
          canDraw={false}
          hideLocalDrawings={true}
          readOnlyViewer={EXPERIENCE_3D_VIEWPORT_CONFIG.readOnlyViewer}
          showcaseMode={EXPERIENCE_3D_VIEWPORT_CONFIG.showcaseMode}
          northAngleDeg={EXPERIENCE_3D_VIEWPORT_CONFIG.northAngleDeg}
          showGroundCompass={EXPERIENCE_3D_VIEWPORT_CONFIG.showGroundCompass}
          onCameraAzimuthChange={setCameraAzimuthDeg}
        />

        <div
          data-testid="landing-3d-compass-wrap"
          className="vt-experience-3d-compass"
        >
          <WorkspaceCompassWidget
            cameraAzimuthDeg={cameraAzimuthDeg}
            northAngleDeg={EXPERIENCE_3D_VIEWPORT_CONFIG.northAngleDeg}
            showGroundCompass={false}
            showGridToggle={EXPERIENCE_3D_VIEWPORT_CONFIG.showGridToggle}
            onToggleGroundCompass={NOOP}
          />
        </div>

        <div
          data-testid="landing-3d-bottom-blur"
          className="vt-experience-3d-bottom-blur"
          aria-hidden="true"
        />
        <div
          data-testid="landing-3d-bottom-fade"
          className="vt-experience-3d-bottom-fade"
          aria-hidden="true"
        />
      </div>
    </section>
  );
}

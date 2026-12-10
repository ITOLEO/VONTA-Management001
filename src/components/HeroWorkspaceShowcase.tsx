import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useDownwardScrollReveal } from '../utils/downwardScrollReveal';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Download,
  Eraser,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Layers,
  MapPin,
  MousePointer2,
  Palette,
  Pencil,
  Redo2,
  Ruler,
  Search,
  Shapes,
  Share2,
  SlidersHorizontal,
  Undo2,
  User,
  type LucideIcon,
} from 'lucide-react';
import { SpatialViewport3D, type CameraFocusCommand } from './SpatialViewport3D';
import { WorkspaceCompassWidget } from './WorkspaceCompassWidget';
import { VontaEmblemMark } from './VontaWordmark';
import {
  buildPaviliunShowcaseData,
  EXPERIENCE_3D_LAYERS,
  EXPERIENCE_3D_VIEWPORT_CONFIG,
} from '../utils/experience3dShowcase';
import {
  HERO_WORKSPACE_MODULE_SUMMARIES,
  HERO_WORKSPACE_TABS,
  HERO_WORKSPACE_TOOLS,
  resolveHeroWorkspaceTool,
  type HeroWorkspaceTab,
  type HeroWorkspaceToolDef,
} from '../utils/heroWorkspacePreview';
import type { LayerKey } from '../domain/types';

const NOOP = () => {};

const TOOL_ICONS: Record<HeroWorkspaceToolDef['id'], LucideIcon> = {
  cursor: MousePointer2,
  draw: Pencil,
  measure: Ruler,
  rooms: Shapes,
  eraser: Eraser,
  layers: SlidersHorizontal,
  palette: Palette,
};

const STROKE_WEIGHTS = ['2px', '4px', '6px'] as const;

const SHOWCASE_POPUP_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function HeroWorkspaceShowcase() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const showcaseRef = useRef<HTMLDivElement | null>(null);
  const reveal = useDownwardScrollReveal(showcaseRef, {
    disabled: prefersReducedMotion,
    enterOffsetRatio: 0.14,
  });
  const { model, pins, initialAzimuthDeg } = useMemo(() => buildPaviliunShowcaseData(), []);

  const [activeTab, setActiveTab] = useState<HeroWorkspaceTab>('Workspace');
  const [activeToolId, setActiveToolId] = useState<HeroWorkspaceToolDef['id']>('cursor');
  const [strokeIndex, setStrokeIndex] = useState<number>(1);
  const [showGroundCompass, setShowGroundCompass] = useState<boolean>(false);
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>(EXPERIENCE_3D_LAYERS);
  const [cameraAzimuthDeg, setCameraAzimuthDeg] = useState<number>(initialAzimuthDeg);
  const [cameraCommand, setCameraCommand] = useState<CameraFocusCommand | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [pinListOpen, setPinListOpen] = useState<boolean>(false);
  const [modelInfoOpen, setModelInfoOpen] = useState<boolean>(false);
  const [shareCopied, setShareCopied] = useState<boolean>(false);

  const activeTool = resolveHeroWorkspaceTool(activeToolId);
  const activeSummary =
    activeTab === 'Workspace' ? null : HERO_WORKSPACE_MODULE_SUMMARIES[activeTab];

  const handleResetOverall = () => {
    setActiveTab('Workspace');
    setSelectedPinId(null);
    setCameraCommand({ id: Date.now(), kind: 'overall' });
  };

  const handleSelectPinPreview = (pinId: string) => {
    const pin = pins.find((item) => item.id === pinId);
    if (!pin) return;
    setActiveTab('Workspace');
    setSelectedPinId(pin.id);
    setCameraCommand({ id: Date.now(), kind: 'pin', pin });
  };

  const handleShareClick = () => {
    const shareUrl = `${window.location.origin}/demo/projects/paviliun-kerja/spatial`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  };

  return (
    <div
      ref={showcaseRef}
      data-testid="hero-workspace-showcase"
      data-reveal-state={reveal.visible ? 'visible' : 'hidden'}
      data-reveal-run={reveal.runId}
      data-reveal-animate={reveal.animate ? 'true' : 'false'}
      className="vt-hero-showcase"
    >
      <motion.div
        className="vt-hero-showcase-frame will-change-transform"
        initial={false}
        animate={
          reveal.visible
            ? { opacity: 1, y: 0, scale: 1 }
            : { opacity: 0, y: 84, scale: 0.96 }
        }
        transition={
          reveal.visible && reveal.animate
            ? {
                duration: 0.85,
                delay: 0.06,
                ease: SHOWCASE_POPUP_EASE,
              }
            : { duration: 0 }
        }
      >
        {/* Browser window chrome matching showcase framing */}
        <div className="vt-hero-showcase-chrome">
          <div className="vt-hero-showcase-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="vt-hero-showcase-url">app.vonta.id/paviliun-kerja/workspace</div>
          <Link
            to="/demo/projects/paviliun-kerja/spatial"
            className="vt-hero-showcase-openlink"
          >
            <span>Open live</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Inner VONTA Paviliun Kerja Workspace UI */}
        <div className="vt-hero-showcase-app">
          {/* Top navigation bar inside workspace */}
          <div className="vt-hero-showcase-topbar">
            <div className="vt-hero-showcase-topbar-brand">
              <VontaEmblemMark className="h-[24px] w-auto" alt="VONTA" />
              <span className="vt-hero-showcase-slash" aria-hidden="true">
                /
              </span>
              <span className="vt-hero-showcase-project">
                <span>Paviliun Kerja</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Paviliun Kerja workspace sections"
              className="vt-hero-showcase-tabs"
            >
              {HERO_WORKSPACE_TABS.map((tab) => {
                const isActive = tab === activeTab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={`hero-preview-tab-${tab.toLowerCase()}`}
                    onClick={() => setActiveTab(tab)}
                    className={`vt-hero-showcase-tab${isActive ? ' is-active' : ''}`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="vt-hero-showcase-topbar-right">
              <button
                type="button"
                aria-label="Toggle Pin list"
                title="Toggle Pin list"
                onClick={() => {
                  setActiveTab('Workspace');
                  setPinListOpen((open) => !open);
                }}
                className="vt-hero-showcase-iconbtn"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Toggle model info"
                title="Toggle model info"
                onClick={() => {
                  setActiveTab('Workspace');
                  setModelInfoOpen((open) => !open);
                }}
                className="vt-hero-showcase-iconbtn"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <Link
                to="/demo/access"
                className="vt-hero-showcase-user"
                title="Switch role demo"
              >
                <span className="vt-hero-showcase-user-meta">
                  <strong>architect-demo</strong>
                  <span>Paviliun Kerja</span>
                </span>
                <span className="vt-hero-showcase-avatar" aria-hidden="true">
                  <User className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>
          </div>

          {/* Workspace body: Left hierarchy panel + 3D spatial canvas */}
          <div className="vt-hero-showcase-body">
            <aside className="vt-hero-showcase-sidebar" aria-label="Workspace areas and pins">
              <div className="vt-hero-showcase-sidebar-top">
                <div className="vt-hero-showcase-sec-label">Workspace</div>
                <button
                  type="button"
                  onClick={handleResetOverall}
                  className={`vt-hero-showcase-area-row${selectedPinId === null ? ' is-neutral-active' : ''}`}
                >
                  <span className="vt-hero-showcase-area-left">
                    <Layers className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                    <span>All areas</span>
                  </span>
                  <span className="vt-hero-showcase-count">{pins.length}</span>
                </button>

                <div className="vt-hero-showcase-sec-head">
                  <span>Building Areas</span>
                  <span>1</span>
                </div>

                <button
                  type="button"
                  onClick={handleResetOverall}
                  className="vt-hero-showcase-floor-card"
                >
                  <div className="vt-hero-showcase-floor-top">
                    <strong>Ground Floor</strong>
                    <span>{pins.length}</span>
                  </div>
                  <div className="vt-hero-showcase-floor-sub">3 rooms · Sheet A-03</div>
                </button>
              </div>

              <div className="vt-hero-showcase-sidebar-bottom">
                <button
                  type="button"
                  aria-expanded={pinListOpen}
                  data-testid="hero-preview-pin-list-toggle"
                  onClick={() => setPinListOpen((open) => !open)}
                  className="vt-hero-showcase-disclosure"
                >
                  <span className="vt-hero-showcase-area-left">
                    <MapPin className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                    <span>Pin list</span>
                  </span>
                  <span className="vt-hero-showcase-count">{pins.length}</span>
                </button>

                {pinListOpen && (
                  <ul className="vt-hero-showcase-pinlist">
                    {pins.map((pin) => {
                      const isPinActive = selectedPinId === pin.id;
                      return (
                        <li key={pin.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectPinPreview(pin.id)}
                            className={`vt-hero-showcase-pinitem${isPinActive ? ' is-selected' : ''}`}
                          >
                            <span className="truncate">{pin.title}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <button
                  type="button"
                  aria-expanded={modelInfoOpen}
                  onClick={() => setModelInfoOpen((open) => !open)}
                  className="vt-hero-showcase-disclosure"
                >
                  <span className="vt-hero-showcase-area-left">
                    <Info className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                    <span>Model info</span>
                  </span>
                </button>

                {modelInfoOpen && (
                  <div className="vt-hero-showcase-modelinfo">
                    <div>
                      <span>Sheet</span>
                      <strong>A-03</strong>
                    </div>
                    <div>
                      <span>Scale</span>
                      <strong>1:100</strong>
                    </div>
                    <div>
                      <span>Rooms</span>
                      <strong>3 calibrated</strong>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* Main 3D spatial viewport stage */}
            <div className="vt-hero-showcase-stage">
              {/* Vertical left tool dock */}
              <div className="vt-hero-showcase-dock" role="toolbar" aria-label="Workspace tools">
                {HERO_WORKSPACE_TOOLS.map((tool) => {
                  const Icon = TOOL_ICONS[tool.id];
                  const isActive = tool.id === activeToolId;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      aria-label={`${tool.label} (${tool.shortcut})`}
                      aria-pressed={isActive}
                      title={`${tool.label} (${tool.shortcut})`}
                      data-testid={`hero-preview-tool-${tool.id}`}
                      onClick={() => {
                        setActiveTab('Workspace');
                        setActiveToolId(tool.id);
                      }}
                      className={`vt-hero-showcase-toolbtn${isActive ? ' is-active' : ''}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  );
                })}
                <span className="vt-hero-showcase-dock-sep" aria-hidden="true" />
                <button
                  type="button"
                  aria-label="Reset camera view"
                  title="Reset camera view"
                  onClick={handleResetOverall}
                  className="vt-hero-showcase-toolbtn"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Focus first Field Pin"
                  title="Focus first Field Pin"
                  onClick={() => {
                    if (pins[0]) handleSelectPinPreview(pins[0].id);
                  }}
                  className="vt-hero-showcase-toolbtn"
                >
                  <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="vt-hero-showcase-dock-sep" aria-hidden="true" />
                <button
                  type="button"
                  aria-label={layers.pins ? 'Hide Pins on 3D model' : 'Show Pins on 3D model'}
                  aria-pressed={layers.pins}
                  title={layers.pins ? 'Hide Pins' : 'Show Pins'}
                  onClick={() =>
                    setLayers((prev) => ({
                      ...prev,
                      pins: !prev.pins,
                    }))
                  }
                  className="vt-hero-showcase-toolbtn"
                >
                  {layers.pins ? (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Cycle stroke width"
                  title="Cycle markup stroke width"
                  onClick={() => setStrokeIndex((idx) => (idx + 1) % STROKE_WEIGHTS.length)}
                  className="vt-hero-showcase-stroke-btn"
                >
                  {STROKE_WEIGHTS[strokeIndex]}
                </button>
              </div>

              {/* Active tool chip */}
              <div className="vt-hero-showcase-tool-chip" data-testid="hero-preview-active-tool">
                <span className="vt-hero-showcase-tool-dot" aria-hidden="true" />
                <span>{activeTool.label}</span>
                <kbd>{activeTool.shortcut}</kbd>
              </div>

              {/* Top-right Download / Share / Open view bar */}
              <div className="vt-hero-showcase-actions">
                <Link
                  to="/demo/projects/paviliun-kerja/spatial"
                  className="vt-hero-showcase-action-btn"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download view</span>
                </Link>
                <span className="vt-hero-showcase-action-sep" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleShareClick}
                  className="vt-hero-showcase-action-btn"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{shareCopied ? 'Link copied' : 'Share view'}</span>
                </button>
                <span className="vt-hero-showcase-action-sep" aria-hidden="true" />
                <Link
                  to="/demo/projects/paviliun-kerja/spatial"
                  aria-label="Open interactive Paviliun Kerja workspace"
                  className="vt-hero-showcase-action-btn is-icon"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Compass + live Grid toggle */}
              <div className="vt-hero-showcase-compass">
                <WorkspaceCompassWidget
                  cameraAzimuthDeg={cameraAzimuthDeg}
                  northAngleDeg={EXPERIENCE_3D_VIEWPORT_CONFIG.northAngleDeg}
                  showGroundCompass={showGroundCompass}
                  showGridToggle={true}
                  onToggleGroundCompass={() => setShowGroundCompass((prev) => !prev)}
                />
              </div>

              {/* Non-scroll-hijacking real 3D SpatialViewport3D mount */}
              <div className="vt-hero-showcase-canvas-wrap pointer-events-none" aria-hidden="true">
                <SpatialViewport3D
                  model={model}
                  pins={pins}
                  selectedPinId={selectedPinId}
                  selectedElementId={null}
                  activeRoomId={null}
                  layers={layers}
                  createMode={false}
                  pendingHit={null}
                  cameraCommand={cameraCommand}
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
                  showGroundCompass={showGroundCompass}
                  onCameraAzimuthChange={setCameraAzimuthDeg}
                />
              </div>

              {/* Module summary overlay when inspecting Overview / PIN / Warehouse / Accounting / Team / Attendance */}
              <AnimatePresence mode="wait">
                {activeSummary && (
                  <motion.div
                    key={activeSummary.tab}
                    data-testid="hero-preview-module-card"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
                    className="vt-hero-showcase-module-overlay"
                  >
                    <div className="vt-hero-showcase-module-card">
                      <div className="vt-hero-showcase-module-eyebrow">{activeSummary.eyebrow}</div>
                      <h3>{activeSummary.title}</h3>
                      <div className="vt-hero-showcase-module-grid">
                        {activeSummary.metrics.map((metric) => (
                          <div key={metric.label} className="vt-hero-showcase-metric">
                            <span>{metric.label}</span>
                            <strong>{metric.value}</strong>
                          </div>
                        ))}
                      </div>
                      <div className="vt-hero-showcase-module-foot">
                        <Link to={activeSummary.ctaPath} className="vt-hero-showcase-module-cta">
                          <span>{activeSummary.ctaLabel}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setActiveTab('Workspace')}
                          className="vt-hero-showcase-module-back"
                        >
                          Back to 3D Workspace
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Bottom gradient fade blending the frame cleanly into the landing page background */}
        <div className="vt-hero-showcase-fade" aria-hidden="true" />
      </motion.div>
    </div>
  );
}

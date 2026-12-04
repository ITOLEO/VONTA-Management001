export type HowItWorksIconKey =
  | 'compass'
  | 'box'
  | 'mappin'
  | 'layers'
  | 'users';

export interface HowItWorksStep {
  id: string;
  tabLabel: string;
  iconKey: HowItWorksIconKey;
  overviewTitle: string;
  overviewParagraphs: string[];
  workflowHeading: string;
  workflowSteps: string[];
  expectSummary: string;
  expectPoints: string[];
  actionLabel: string;
  path: string;
}

const SAMPLE_BASE = '/demo/projects/paviliun-kerja';

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    id: 'sheet-calibration',
    tabLabel: 'Sheet calibration',
    iconKey: 'compass',
    overviewTitle: 'Sheet calibration',
    overviewParagraphs: [
      'Anchor every issued drawing sheet to true physical site dimensions before crews cut steel or pour formwork. Open Sheet A-03 inside the Blueprint Register, pick two verifiable reference points—such as structural grid lines A to C—and lock the exact millimeter span so every room perimeter inherits one trusted scale.',
      'Whenever studio revisions arrive mid-build, VONTA preserves calibrated room coordinates and flags shifted openings, wall thicknesses, or revised elevation notes side by side. Foremen, estimators, and field crews no longer guess from printed PDFs or conflicting markups buried across chat threads.',
    ],
    workflowHeading: 'How to use it',
    workflowSteps: [
      'Upload the issued PDF or CAD floor plan sheet into the Blueprint Register and select the active level.',
      'Click two known structural grid intersections and enter the verified millimeter span to lock scale.',
      'Trace room boundaries and tag wall zones so every trade works from identical site coordinates.',
      'Publish the calibrated sheet so linked 3D walls and Field Pins inherit updated geometry.',
    ],
    expectSummary:
      'Every room boundary, opening width, and wall reference resolves to one calibrated baseline shared across studio and site tablets.',
    expectPoints: [
      'Zero scale drift between architectural A-03 revisions and field laser checks.',
      'Clear revision log showing which floor plan is active and which sheets are superseded.',
      'One-click jump from any calibrated room boundary straight into its 3D wall inspection.',
    ],
    actionLabel: 'Explore Sheet calibration',
    path: `${SAMPLE_BASE}/blueprints`,
  },
  {
    id: 'spatial-model',
    tabLabel: '3D room inspection',
    iconKey: 'box',
    overviewTitle: '3D room inspection',
    overviewParagraphs: [
      'Turn calibrated floor plans into an interactive, room-by-room 3D workspace that foremen, contractors, and business owners can orbit directly in the browser. Isolate Paviliun Kerja zones, click an individual concrete or partition wall, and inspect dimensions alongside scheduled field tasks.',
      'Private sketch markups and laser-verified clearance notes stay anchored straight onto the 3D surface they describe. Instead of digging through folders of unlabelled site photos, teams tap the wall in space to review open work, materials, and inspection readiness.',
    ],
    workflowHeading: 'How to use it',
    workflowSteps: [
      'Open the Spatial Workspace for your project and select a floor level or isolated room zone.',
      'Orbit, zoom, or click directly on any wall segment to inspect structural and finish layers.',
      'Toggle Field Pin overlays or private markup strokes to catch clashes before crew mobilization.',
      'Anchor a new Pin directly onto the wall face to turn an inspection note into an assigned job.',
    ],
    expectSummary:
      'Every trade supervisor inspects identical wall geometry and active Pin clusters before committing crew hours on site.',
    expectPoints: [
      'Instant room isolation that clears visual clutter on tight fit-out and renovation zones.',
      'Live spatial markers displaying open tasks, rework flags, and approved surfaces in context.',
      'Shareable read-only workspace views for consultants, supervisors, or property owners.',
    ],
    actionLabel: 'Explore 3D room inspection',
    path: `${SAMPLE_BASE}/spatial`,
  },
  {
    id: 'field-pins-qc',
    tabLabel: 'Field Pin & QC',
    iconKey: 'mappin',
    overviewTitle: 'Field Pin & QC',
    overviewParagraphs: [
      'Replace fragmented WhatsApp updates with structured Field Pins anchored directly to a specific wall or room in VONTA. Each Pin bundles the trade department, assigned foreman, step-by-step surface prep checklist, and required material quantities into a single accountable record.',
      'Before any plastering, waterproofing, or MEP rough-in task can be signed off, site crews upload dated before-and-after photographs inside the Pin. Foremen and contractors verify workmanship against the drawing spec before approving completion.',
    ],
    workflowHeading: 'How to use it',
    workflowSteps: [
      'Select a wall or room spot and create a Field Pin assigned to the responsible trade department.',
      'Specify target surface prep instructions, inspection criteria, and planned material quantities.',
      'Upload dated before-and-after site photos from mobile view as work progresses on the floor.',
      'Review evidence inside the Pin board and record Foreman or Contractor QC sign-off.',
    ],
    expectSummary:
      'A complete, timestamped photographic audit trail for every finished wall—ready for progress reviews and client handover.',
    expectPoints: [
      'Side-by-side before and after site evidence tied permanently to room coordinates.',
      'Instant filtering by status (Open, Needs Rework, Ready for Review, Approved).',
      'Eliminates unverified progress claims by requiring visual proof before sign-off.',
    ],
    actionLabel: 'Explore Field Pin & QC',
    path: `${SAMPLE_BASE}/pin`,
  },
  {
    id: 'materials-budgets',
    tabLabel: 'Materials & budgets',
    iconKey: 'layers',
    overviewTitle: 'Materials & budgets',
    overviewParagraphs: [
      'Connect physical site execution straight to procurement and department ledgers so material overruns never hide until month-end. Every Field Pin declares the cement, skim coat, timber, or steel quantities budgeted for that room before warehouse requests are raised.',
      'As materials flow through Store Requests, Purchase Requests, Market Lists, and Goods Receipts, VONTA reconciles approved charges back against each department allocation. Accounting spots unit-price drift or excess wastage while crews are still working in that zone.',
    ],
    workflowHeading: 'How to use it',
    workflowSteps: [
      'Attach estimated material line items directly onto each active Field Pin scope.',
      'Issue Store Requests from site stock or escalate shortages to formal Purchase Requests.',
      'Record Goods Receipts upon site delivery so inventory levels and committed spend stay synced.',
      'Open the Accounting Ledger to track monthly allocations, posted charges, and variance live.',
    ],
    expectSummary:
      'End-to-end cost traceability from one bag of mortar on Wall A-03 all the way up to the owner project ledger.',
    expectPoints: [
      'Live department variance checks across Structural, Finishing, and MEP budgets.',
      'Deduplicated source record IDs preventing double-counted warehouse material charges.',
      'Early visibility into overruns before unapproved restock orders are placed.',
    ],
    actionLabel: 'Explore Materials & budgets',
    path: `${SAMPLE_BASE}/accounting`,
  },
  {
    id: 'crew-approvals',
    tabLabel: 'Crew & approvals',
    iconKey: 'users',
    overviewTitle: 'Crew & approvals',
    overviewParagraphs: [
      'Keep daily site attendance, role permissions, and milestone approvals synchronized across all five VONTA roles—Worker, Foreman, Accounting, Contractor, and Business Owner. Morning shift check-ins verify who is on site and which room zone each crew covers.',
      'Every workspace exposes only the actions meant for that role, protecting engineering sheets and financial ledgers from accidental edits. Once field QC passes and receipts balance, business owners review verified progress and cashflow from one clean summary.',
    ],
    workflowHeading: 'How to use it',
    workflowSteps: [
      'Assign project members with role-specific permissions across field, warehouse, and accounting.',
      'Log daily crew check-ins, department rosters, and leave notes inside the Attendance log.',
      'Route completed Field Pins and budget allocations through Foreman and Accounting review.',
      'Share live read-only links or Owner dashboards for transparent progress drawdown sign-off.',
    ],
    expectSummary:
      'Accountable daily site operations where verified attendance, inspected rooms, and approved budgets stay aligned.',
    expectPoints: [
      'Role-scoped workspaces preventing accidental edits to budgets or calibrated blueprints.',
      'Daily attendance records tied directly to active department schedules.',
      'Clear executive readiness for weekly site coordination and owner approvals.',
    ],
    actionLabel: 'Explore Crew & approvals',
    path: `${SAMPLE_BASE}/attendance`,
  },
];

export const VONTA_AI_STEPS: HowItWorksStep[] = [
  {
    id: 'ai-blueprint-scale',
    tabLabel: 'Blueprint AI',
    iconKey: 'compass',
    overviewTitle: 'Automated Blueprint & Scale Assist',
    overviewParagraphs: [
      'Upload issued CAD or PDF floor plans and let Vonta AI detect structural grid intersections, wall partitions, and room perimeters automatically. Instead of manually tracing every corridor on Sheet A-03, estimators confirm detected millimeter spans in seconds.',
      'Whenever updated revisions arrive from the architecture studio, Vonta AI compares overlapping sheets side by side—highlighting shifted door openings, wall thickness deltas, and affected Pin zones before crews cut rebar or frame partitions.',
    ],
    workflowHeading: 'How Vonta AI assists',
    workflowSteps: [
      'Upload the latest issued drawing sheet into the Blueprint Register for instant grid detection.',
      'Confirm the suggested millimeter reference span between structural axes to calibrate the entire level.',
      'Inspect highlighted revision deltas comparing active sheets against superseded studio drawings.',
      'Sync updated room boundaries straight into the 3D Spatial Workspace and open Field Pins.',
    ],
    expectSummary:
      'Faster sheet calibration and automatic revision diffing across every drawing cycle without manual re-tracing.',
    expectPoints: [
      'Instant side-by-side highlight of moved openings, walls, and room boundaries.',
      'Consistent millimeter calibration carried automatically into 3D room volumes.',
      'Zero unflagged drawing discrepancies reaching active site formwork.',
    ],
    actionLabel: 'Open Blueprint AI workflow',
    path: `${SAMPLE_BASE}/blueprints`,
  },
  {
    id: 'ai-spatial-checks',
    tabLabel: 'Spatial scan',
    iconKey: 'box',
    overviewTitle: '3D Clash & Readiness Scan',
    overviewParagraphs: [
      'Vonta AI continuously scans room geometry, MEP chases, and active Pin locations inside the 3D Spatial Workspace to flag conflicts before trades mobilize. Unresolved wall openings, missing clearance notes, or overlapping schedules surface cleanly by room.',
      'Supervisors orbit straight to flagged wall segments in Paviliun Kerja, review linked drawings and material allocations in context, and clear blockers days ahead of scheduled pours.',
    ],
    workflowHeading: 'How Vonta AI assists',
    workflowSteps: [
      'Run a room readiness scan inside the 3D Spatial Workspace before issuing weekly trade clearances.',
      'Review prioritized clash alerts pinned directly onto affected concrete or partition wall faces.',
      'Inspect linked dimensions, material specs, and prerequisite finish steps in one side panel.',
      'Convert verified spatial findings into assigned Field Pins with one click.',
    ],
    expectSummary:
      'Proactive spatial conflict checks anchored directly onto live 3D room surfaces.',
    expectPoints: [
      'Room-by-room readiness scores highlighting incomplete rough-in prerequisites.',
      'Direct camera focus jumping straight to each flagged wall inside the 3D model.',
      'Clear accountability tying spatial conflicts to trade supervisors.',
    ],
    actionLabel: 'Explore 3D Spatial Scan',
    path: `${SAMPLE_BASE}/spatial`,
  },
  {
    id: 'ai-qc-vision',
    tabLabel: 'QC vision',
    iconKey: 'mappin',
    overviewTitle: 'Pin Photo QC Verification',
    overviewParagraphs: [
      'Every before-and-after photograph uploaded to a Field Pin is checked by Vonta AI for completeness, surface readiness cues, and alignment against the Pin checklist. Missing proof angles or incomplete prep steps are flagged right before submission.',
      'Foremen and contractors spend less time chasing blurred photos across chat threads and focus straight on high-priority sign-offs backed by structured visual evidence.',
    ],
    workflowHeading: 'How Vonta AI assists',
    workflowSteps: [
      'Capture site progress photos directly inside any active Field Pin from mobile or tablet.',
      'Vonta AI validates image clarity, before/after pairing, and checklist step coverage.',
      'Review auto-summarized workmanship notes alongside room coordinates on the Pin board.',
      'Approve compliant Pins for handover or route rework flags straight back to the crew.',
    ],
    expectSummary:
      'Cleaner inspection packages with verified photo coverage before Foreman QC sign-off.',
    expectPoints: [
      'Automatic detection of missing after-work evidence or unaddressed prep steps.',
      'Consistent QC summaries attached permanently to every room Pin record.',
      'Faster daily inspection throughput across active finishing zones.',
    ],
    actionLabel: 'Inspect QC Pin board',
    path: `${SAMPLE_BASE}/pin`,
  },
  {
    id: 'ai-cost-forecast',
    tabLabel: 'Cost forecast',
    iconKey: 'layers',
    overviewTitle: 'Material & Variance Forecasting',
    overviewParagraphs: [
      'Vonta AI monitors Store Requests, Market Lists, Goods Receipts, and posted ledger charges to spot unit-price drift and abnormal material drawdowns early. If cement, skim coat, or steel requests outpace scheduled Pin quantities, Accounting sees it immediately.',
      'Project owners and estimators receive clear variance projections by department—Structural, Finishing, and MEP—long before cost overruns lock into monthly statements.',
    ],
    workflowHeading: 'How Vonta AI assists',
    workflowSteps: [
      'Compare requested warehouse quantities against baseline estimates attached to active Pins.',
      'Spot flagged unit-price jumps or repeated restock surges across Market Lists and Receipts.',
      'Inspect projected department spend curves inside the live Accounting Ledger.',
      'Hold unbudgeted purchase escalations for contractor review before PO release.',
    ],
    expectSummary:
      'Early detection of material wastage, duplicate requests, and department budget variance.',
    expectPoints: [
      'Per-department spend trajectory alerts tied directly to site consumption.',
      'Automated cross-checks against Goods Receipts to block unverified charges.',
      'Clear audit trail showing which Field Pins drove each material drawdown.',
    ],
    actionLabel: 'View Accounting Forecast',
    path: `${SAMPLE_BASE}/accounting`,
  },
  {
    id: 'ai-site-digest',
    tabLabel: 'Site digest',
    iconKey: 'users',
    overviewTitle: 'Automated Daily Site Briefs',
    overviewParagraphs: [
      'At shift close, Vonta AI synthesizes daily attendance logs, completed Field Pins, warehouse receipts, and pending approvals into one clear operational digest tailored for Foremen, Contractors, and Business Owners.',
      'Instead of compiling manual spreadsheets every evening, leadership opens a structured morning brief showing exact room progress, active crew counts, and bottlenecks needing immediate decisions.',
    ],
    workflowHeading: 'How Vonta AI assists',
    workflowSteps: [
      'Daily attendance check-ins, Pin updates, and Goods Receipts stream in passively during shifts.',
      'Vonta AI compiles room-level completion progress alongside open rework items.',
      'Foremen and Accounting verify highlighted exceptions directly in their role workspaces.',
      'Business Owners review verified milestone readiness and cashflow status at a glance.',
    ],
    expectSummary:
      'Zero manual end-of-day reporting overhead with synchronized operational briefs for every role.',
    expectPoints: [
      'Instant morning summaries covering crew headcount, inspected rooms, and spend.',
      'Actionable exception list prioritizing stalled approvals or delayed materials.',
      'Consistent alignment across site crews, studio architects, and owners.',
    ],
    actionLabel: 'Open Site Attendance & Briefs',
    path: `${SAMPLE_BASE}/attendance`,
  },
];

export function getAdjacentHowItWorksIndex(
  currentIndex: number,
  direction: 'prev' | 'next',
  total = HOW_IT_WORKS_STEPS.length
): number {
  if (total <= 0) return 0;
  const safeCurrent = ((currentIndex % total) + total) % total;
  return direction === 'next' ? (safeCurrent + 1) % total : (safeCurrent - 1 + total) % total;
}

export function resolveHowItWorksStep(
  index: number,
  steps: HowItWorksStep[] = HOW_IT_WORKS_STEPS
): HowItWorksStep {
  const safe = Math.max(0, Math.min(steps.length - 1, Math.trunc(index)));
  return steps[safe];
}

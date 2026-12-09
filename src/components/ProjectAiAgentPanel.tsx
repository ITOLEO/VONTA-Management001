import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  HardDrive,
  History,
  Image as ImageIcon,
  MapPin,
  Mic,
  MicOff,
  Plus,
  ShieldAlert,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOptionalDemo } from '../context/DemoContext';
import { DEMO_TODAY, useOptionalDemoAddendum } from '../context/DemoAddendumContext';
import { usePrivateProjects } from '../context/PrivateProjectsContext';
import { privateApi } from '../data/privateApi';
import { computeDepartmentBudgetSummary } from '../domain/budgetLedger';
import { maskProfanityWithStars } from '../utils/vontaAiModeration';
import {
  computePinStatsFromList,
  getProjectAiModeByStep,
  getProjectAiModeSpec,
  MAX_AI_ATTACHMENTS,
  PROJECT_AI_MODES,
  resolveRoomAnchorForPin,
  validateProjectAiAttachment,
  type ProjectAiActionStep,
  type ProjectAiAttachmentInput,
  type ProjectAiMode,
  type ProjectAiProposedPin,
  type ProjectAiSnapshot,
} from '../utils/projectAiAgent';
import {
  buildProjectAiHistoryStorageKey,
  deleteThreadInAccountHistory,
  formatThreadTimestamp,
  getActiveThreadMessages,
  readProjectAiAccountHistory,
  resolveProjectAiAccountKey,
  selectThreadInAccountHistory,
  startNewThreadInAccountHistory,
  updateActiveThreadMessages,
  writeProjectAiAccountHistory,
  type ProjectAiAccountHistory,
  type ProjectAiStoredMessage,
} from '../utils/projectAiHistory';

interface ComposerAttachment extends ProjectAiAttachmentInput {
  id: string;
  previewUrl?: string | null;
}

type AgentMessage = ProjectAiStoredMessage;

function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

interface ProjectAiAgentPanelProps {
  moduleLabel: string;
  onExitAiAgent: () => void;
  closeMobileOnNavigate?: () => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function createUid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readFileAsBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      resolve({ base64, dataUrl });
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function formatDurationLabel(ms?: number): string {
  if (!ms || ms < 1000) return '<1s';
  const secs = Math.round(ms / 1000);
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}m ${rem}s`;
}

export function ProjectAiAgentPanel({
  moduleLabel,
  onExitAiAgent,
  closeMobileOnNavigate,
}: ProjectAiAgentPanelProps) {
  const location = useLocation();
  const { user, accessToken } = useAuth();
  const demo = useOptionalDemo();
  const demoAddendum = useOptionalDemoAddendum();
  const { activeProject, syncProjectInCache } = usePrivateProjects();

  const isDemoRoute = location.pathname.startsWith('/demo/');
  const isDemoMode = Boolean(demo && (isDemoRoute || !activeProject));

  const accountKey = useMemo(
    () =>
      resolveProjectAiAccountKey({
        authUserId: user?.id ?? null,
        authEmail: user?.email ?? null,
        demoPersonaId: demoAddendum?.activePersona.accountId ?? null,
        isDemoMode,
      }),
    [user?.id, user?.email, demoAddendum?.activePersona.accountId, isDemoMode]
  );

  // Persisted per-account chat history shared across every page/route for the active account
  const [accountHistory, setAccountHistory] = useState<ProjectAiAccountHistory>(() =>
    readProjectAiAccountHistory(getBrowserStorage(), accountKey)
  );
  const messages = useMemo(() => getActiveThreadMessages(accountHistory), [accountHistory]);

  const activeProjectName = isDemoMode
    ? demo?.state.project.name ?? 'Paviliun Kerja'
    : activeProject?.name ?? 'Active Project';

  // Reload account-scoped history whenever user switches accounts or updates in another tab
  useEffect(() => {
    setAccountHistory(readProjectAiAccountHistory(getBrowserStorage(), accountKey));
  }, [accountKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const expectedStorageKey = buildProjectAiHistoryStorageKey(accountKey);
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === expectedStorageKey) {
        setAccountHistory(readProjectAiAccountHistory(getBrowserStorage(), accountKey));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [accountKey]);

  const setMessages = useCallback(
    (updater: AgentMessage[] | ((prev: AgentMessage[]) => AgentMessage[])) => {
      setAccountHistory((prevHistory) => {
        const nextHistory = updateActiveThreadMessages(
          prevHistory,
          (prevMessages) => (typeof updater === 'function' ? updater(prevMessages) : updater),
          {
            newThreadId: createUid('thread'),
            projectName: activeProjectName,
          }
        );
        writeProjectAiAccountHistory(getBrowserStorage(), accountKey, nextHistory);
        return nextHistory;
      });
    },
    [accountKey, activeProjectName]
  );

  const [inputText, setInputText] = useState('');
  const [mode, setMode] = useState<ProjectAiMode>('default');
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([]);
  const [composerNotice, setComposerNotice] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // Interactive popovers matching Images 3, 4, 5
  const [newChatMenuOpen, setNewChatMenuOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [drivePickerOpen, setDrivePickerOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [expandedActionIds, setExpandedActionIds] = useState<Record<string, boolean>>({});
  const [creatingPinMsgId, setCreatingPinMsgId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const newChatPopoverRef = useRef<HTMLDivElement | null>(null);
  const attachPopoverRef = useRef<HTMLDivElement | null>(null);
  const modePopoverRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const activeRole: 'contractor' | 'architect' = useMemo(() => {
    const rawRole = isDemoMode
      ? demoAddendum?.activePersona.role ?? 'contractor'
      : activeProject?.membership.role ?? 'contractor';
    return rawRole.toLowerCase() === 'architect' ? 'architect' : 'contractor';
  }, [isDemoMode, demoAddendum?.activePersona.role, activeProject?.membership.role]);

  const routePrefix = useMemo(() => {
    if (isDemoMode) return '/demo/projects/paviliun-kerja';
    if (activeProject) return `/projects/${encodeURIComponent(activeProject.id)}`;
    return '/demo/projects/paviliun-kerja';
  }, [isDemoMode, activeProject]);

  // Build real-time structured snapshot of the active project
  const projectSnapshot = useMemo<ProjectAiSnapshot>(() => {
    if (isDemoMode && demo) {
      const deptSummaries = demoAddendum
        ? demo.departments.map((dept) => {
            const computed = computeDepartmentBudgetSummary({
              ledger: demoAddendum.budgetLedger,
              department: dept,
              periodMode: 'month',
              selectedDate: DEMO_TODAY,
            });
            return {
              name: dept.name,
              allocatedAmount: computed.allocatedAmount,
              usedAmount: computed.postedUsedAmount,
              remainingAmount: computed.remainingAmount,
              openCommitments: computed.openCommitmentsAmount,
              isOverrun: computed.isOverrun,
              currency: computed.currency,
            };
          })
        : [];

      const todayMetrics = demoAddendum ? demoAddendum.getDemoDepartmentAttendance('All')[0] : null;
      const members = demoAddendum?.members ?? [];

      return {
        projectId: demo.state.project.id,
        projectName: demo.state.project.name,
        isDemo: true,
        sheetLabel: `${demo.state.project.sheetCode} ${demo.state.project.sheetRevision}`,
        userRole: activeRole,
        activeModule: moduleLabel,
        rooms: demo.model.rooms.map((r) => ({
          id: r.id,
          name: r.name,
          areaLabel: r.areaLabel,
        })),
        pinStats: computePinStatsFromList(demo.state.pins),
        pins: demo.state.pins.map((p) => ({
          id: p.id,
          title: p.title,
          roomName: p.roomName,
          department: p.department,
          status: p.status,
          assigneeName: p.assigneeName,
          materialLines: p.materials.length,
          hasMaterialException: p.materials.some((m) => m.issuedQty < m.requiredQty),
        })),
        departments: deptSummaries,
        teamSummary: {
          totalMembers: members.length,
          activeWorkers: members.filter((m) => m.role === 'worker' && m.status === 'active').length,
          foremenCount: members.filter((m) => m.hasMandorGrant && m.status === 'active').length,
          todayPresent: todayMetrics?.presentCount ?? 0,
          todayIzin: todayMetrics?.excusedIzinCount ?? 0,
          todayAlfa: todayMetrics?.alfaCount ?? 0,
          pendingIzinRequests:
            demoAddendum?.izinRequests.filter((r) => r.status === 'pending').length ?? 0,
          membersPreview: members.slice(0, 12).map((m) => ({
            name: m.displayName,
            role: m.role,
            division: m.division,
            isForeman: m.hasMandorGrant,
          })),
        },
        driveFilesPreview: demo.blueprintSheets
          .filter((s) => !s.isSuperseded)
          .slice(0, 8)
          .map((s) => ({
            code: s.sheetCode,
            title: s.title,
            revision: s.revision,
            department: s.departmentNames.join(' + '),
          })),
      };
    }

    // Live authenticated private project snapshot
    const projectRooms =
      (activeProject?.modelVersions ?? [])
        .filter((mv) => mv.status === 'published')
        .flatMap((mv) =>
          (mv.geometry?.rooms ?? []).map((r) => ({
            id: r.id,
            name: r.name,
            areaLabel: r.areaLabel || (typeof r.areaSqm === 'number' ? `${r.areaSqm.toFixed(1)} m²` : ''),
          }))
        );

    const livePins = activeProject?.pins ?? [];
    const total = livePins.length;
    const open = livePins.filter((p) => p.status === 'open').length;
    const inProgress = livePins.filter((p) => p.status === 'in_progress').length;
    const pendingReview = livePins.filter((p) => p.status === 'pending_review').length;
    const approved = livePins.filter((p) => p.status === 'approved').length;

    return {
      projectId: activeProject?.id ?? 'private-project',
      projectName: activeProject?.name ?? 'Active Project',
      isDemo: false,
      sheetLabel:
        activeProject?.blueprints[0]
          ? `${activeProject.blueprints[0].sheetCode} ${activeProject.blueprints[0].revision}`
          : 'No published sheet yet',
      userRole: activeRole,
      activeModule: moduleLabel,
      rooms: projectRooms,
      pinStats: {
        total,
        open,
        inProgress,
        pendingReview,
        approved,
        verifiedProgressPercent: total === 0 ? 0 : Math.round((approved / total) * 100),
        materialExceptions: 0,
        missingBeforePhotos: 0,
        missingAfterPhotos: 0,
      },
      pins: livePins.slice(0, 20).map((p) => ({
        id: p.id,
        title: p.title,
        roomName: p.roomName,
        department: p.department || 'Civil',
        status: p.status,
        assigneeName: p.assigneeName,
        materialLines: p.materials?.length ?? 0,
        hasMaterialException: (p.materials ?? []).some((m) => m.issuedQty < m.requiredQty),
      })),
      departments: [],
      teamSummary: {
        totalMembers: 1,
        activeWorkers: 0,
        foremenCount: 0,
        todayPresent: 0,
        todayIzin: 0,
        todayAlfa: 0,
        pendingIzinRequests: 0,
        membersPreview: activeProject
          ? [
              {
                name: activeProject.contractorDisplayName,
                role: activeProject.membership.role,
                division: 'Civil',
                isForeman: false,
              },
            ]
          : [],
      },
      driveFilesPreview: (activeProject?.blueprints ?? []).slice(0, 8).map((bp) => ({
        code: bp.sheetCode,
        title: bp.fileName || bp.areaName,
        revision: bp.revision,
        department: bp.areaName,
      })),
    };
  }, [isDemoMode, demo, demoAddendum, activeProject, activeRole, moduleLabel]);

  // Auto-scroll chat feed when new messages arrive
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, isSending]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 124)}px`;
  }, [inputText]);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!newChatMenuOpen && !attachMenuOpen && !modeMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (newChatMenuOpen && newChatPopoverRef.current && !newChatPopoverRef.current.contains(target)) {
        setNewChatMenuOpen(false);
      }
      if (attachMenuOpen && attachPopoverRef.current && !attachPopoverRef.current.contains(target)) {
        setAttachMenuOpen(false);
        setDrivePickerOpen(false);
      }
      if (modeMenuOpen && modePopoverRef.current && !modePopoverRef.current.contains(target)) {
        setModeMenuOpen(false);
      }
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewChatMenuOpen(false);
        setAttachMenuOpen(false);
        setDrivePickerOpen(false);
        setModeMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [newChatMenuOpen, attachMenuOpen, modeMenuOpen]);

  // Clean up speech recognition & inflight fetch on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleStartNewChat = useCallback(() => {
    abortControllerRef.current?.abort();
    setAccountHistory((prev) => {
      const next = startNewThreadInAccountHistory(prev);
      writeProjectAiAccountHistory(getBrowserStorage(), accountKey, next);
      return next;
    });
    setInputText('');
    setAttachments([]);
    setComposerNotice(null);
    setIsSending(false);
    setNewChatMenuOpen(false);
    setExpandedActionIds({});
    textareaRef.current?.focus();
  }, [accountKey]);

  const handleSelectThread = useCallback(
    (threadId: string) => {
      abortControllerRef.current?.abort();
      setAccountHistory((prev) => {
        const next = selectThreadInAccountHistory(prev, threadId);
        writeProjectAiAccountHistory(getBrowserStorage(), accountKey, next);
        return next;
      });
      setIsSending(false);
      setComposerNotice(null);
      setNewChatMenuOpen(false);
    },
    [accountKey]
  );

  const handleDeleteThread = useCallback(
    (threadId: string) => {
      setAccountHistory((prev) => {
        const next = deleteThreadInAccountHistory(prev, threadId);
        writeProjectAiAccountHistory(getBrowserStorage(), accountKey, next);
        return next;
      });
    },
    [accountKey]
  );

  const handleFilesSelected = useCallback(
    async (e: ChangeEvent<HTMLInputElement>, source: 'upload' | 'camera') => {
      const files = Array.from(e.target.files ?? []);
      e.target.value = '';
      if (files.length === 0) return;

      setComposerNotice(null);
      const remainingSlots = MAX_AI_ATTACHMENTS - attachments.length;
      if (remainingSlots <= 0) {
        setComposerNotice(`Maximum ${MAX_AI_ATTACHMENTS} attachments per message.`);
        return;
      }

      const toProcess = files.slice(0, remainingSlots);
      const added: ComposerAttachment[] = [];

      for (const file of toProcess) {
        const check = validateProjectAiAttachment({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          source,
        });
        if (!check.ok) {
          setComposerNotice(check.error);
          continue;
        }
        try {
          const { base64, dataUrl } = await readFileAsBase64(file);
          added.push({
            id: createUid('att'),
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            base64Data: base64,
            source,
            previewUrl: file.type.startsWith('image/') ? dataUrl : null,
          });
        } catch {
          setComposerNotice(`Could not read "${file.name}". Please try another file.`);
        }
      }

      if (added.length > 0) {
        setAttachments((prev) => [...prev, ...added].slice(0, MAX_AI_ATTACHMENTS));
      }
      setAttachMenuOpen(false);
      setDrivePickerOpen(false);
    },
    [attachments.length]
  );

  const handleAttachDriveSheet = useCallback(
    (sheet: { code: string; title: string; revision: string; department: string }) => {
      setComposerNotice(null);
      if (attachments.length >= MAX_AI_ATTACHMENTS) {
        setComposerNotice(`Maximum ${MAX_AI_ATTACHMENTS} attachments per message.`);
        return;
      }
      const fileName = `${sheet.code}-${sheet.revision} · ${sheet.title}`;
      if (attachments.some((a) => a.fileName === fileName)) {
        setAttachMenuOpen(false);
        setDrivePickerOpen(false);
        return;
      }
      setAttachments((prev) => [
        ...prev,
        {
          id: createUid('drv'),
          fileName,
          mimeType: 'application/pdf',
          sizeBytes: 0,
          source: 'drive',
          referenceNote: `Project Drive Blueprint (${sheet.department})`,
          previewUrl: null,
        },
      ]);
      setAttachMenuOpen(false);
      setDrivePickerOpen(false);
    },
    [attachments]
  );

  const handleRemoveAttachment = useCallback((id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const handleToggleVoice = useCallback(() => {
    setComposerNotice(null);
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setComposerNotice('Voice input is not supported in this browser. Type your message instead.');
      return;
    }

    try {
      const rec = new RecognitionCtor();
      rec.lang = 'id-ID';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setComposerNotice('Microphone permission was denied or unavailable.');
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setComposerNotice('Could not start voice dictation on this device.');
    }
  }, [isListening]);

  const handleCancelRequest = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsSending(false);
    setMessages((prev) => [
      ...prev,
      {
        id: createUid('cancel'),
        role: 'assistant',
        paragraphs: ['Permintaan dibatalkan. Silakan ajukan pertanyaan baru kapan saja.'],
        mode,
        isCanceled: true,
        createdAt: Date.now(),
      },
    ]);
  }, [mode]);

  const handleCreateProposedPin = useCallback(
    async (msgId: string, pinDraft: ProjectAiProposedPin) => {
      setCreatingPinMsgId(msgId);
      setComposerNotice(null);

      try {
        if (isDemoMode && demo) {
          const anchor = resolveRoomAnchorForPin(
            demo.model.rooms,
            pinDraft.roomId,
            demo.state.pins.length
          );
          const deptMatch = demo.departments.find(
            (d) => d.name.toLowerCase() === pinDraft.department.toLowerCase()
          );
          const created = demo.createPin({
            hit: {
              elementId: anchor.elementId,
              elementName: anchor.elementName,
              roomId: anchor.roomId as 'ruang-kerja' | 'ruang-rapat' | 'ruang-arsip',
              roomName: anchor.roomName,
              surfaceSide: anchor.surfaceSide,
              point: anchor.point,
              normal: anchor.normal,
            },
            title: pinDraft.title,
            department: pinDraft.department,
            assigneeName: pinDraft.assigneeName,
            description: pinDraft.description,
            color: deptMatch?.defaultPinColor,
          });

          if (!created.ok) {
            setComposerNotice(created.error);
            return;
          }

          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? {
                    ...m,
                    createdPinResult: {
                      pinId: created.createdPin.id,
                      title: created.createdPin.title,
                      roomName: created.createdPin.roomName,
                      workspacePath: `${routePrefix}/spatial`,
                    },
                  }
                : m
            )
          );
          return;
        }

        if (!isDemoMode && activeProject && accessToken) {
          const publishedModel = (activeProject.modelVersions ?? []).find(
            (mv) => mv.status === 'published'
          );
          if (!publishedModel) {
            setComposerNotice(
              'Publish a calibrated blueprint model first before anchoring a live Field Pin.'
            );
            return;
          }
          const modelRooms = publishedModel.geometry?.rooms ?? [];
          const matchedRoom =
            modelRooms.find(
              (r) =>
                r.id === pinDraft.roomId ||
                r.name.toLowerCase() === pinDraft.roomName.toLowerCase()
            ) ?? modelRooms[0];

          const res = await privateApi.createProjectPin(accessToken, activeProject.id, {
            areaId: publishedModel.areaId,
            roomId: matchedRoom?.id ?? 'room-1',
            roomName: matchedRoom?.name ?? pinDraft.roomName,
            elementId: 'wall-ai-anchor',
            elementName: `${matchedRoom?.name ?? pinDraft.roomName} Wall`,
            surfaceSide: `${matchedRoom?.name ?? pinDraft.roomName} interior face`,
            title: pinDraft.title,
            category: pinDraft.department,
            assignedWorkerName: pinDraft.assigneeName,
            description: pinDraft.description,
            position: matchedRoom?.center
              ? { x: matchedRoom.center.x, y: 1.4, z: matchedRoom.center.z }
              : { x: 0, y: 1.4, z: 0 },
            normal: { x: 0, y: 0, z: 1 },
          });
          syncProjectInCache(res.project);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? {
                    ...m,
                    createdPinResult: {
                      pinId: res.pin.id,
                      title: res.pin.title,
                      roomName: res.pin.roomName,
                      workspacePath: `${routePrefix}/spatial`,
                    },
                  }
                : m
            )
          );
        }
      } catch (err) {
        setComposerNotice(
          err instanceof Error ? err.message : 'Could not create the Field Pin right now.'
        );
      } finally {
        setCreatingPinMsgId(null);
      }
    },
    [isDemoMode, demo, activeProject, accessToken, routePrefix, syncProjectInCache]
  );

  const submitMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      const currentAttachments = attachments;
      if ((!trimmed && currentAttachments.length === 0) || isSending) return;

      setComposerNotice(null);
      setNewChatMenuOpen(false);
      setAttachMenuOpen(false);
      setDrivePickerOpen(false);
      setModeMenuOpen(false);

      const displayPrompt =
        trimmed ||
        `Analisis lampiran: ${currentAttachments.map((a) => a.fileName).join(', ')}`;
      const { maskedText } = maskProfanityWithStars(displayPrompt);

      const userMsgId = createUid('u');
      const userMessage: AgentMessage = {
        id: userMsgId,
        role: 'user',
        paragraphs: [maskedText],
        attachments: currentAttachments.map((a) => ({
          id: a.id,
          fileName: a.fileName,
          mimeType: a.mimeType,
          source: a.source,
          previewUrl: a.previewUrl,
        })),
        createdAt: Date.now(),
      };

      const sessionContext = messages
        .filter((m) => !m.isError && !m.isCanceled)
        .slice(-6)
        .map((m) => ({
          role: m.role,
          text: m.paragraphs.join('\n\n'),
        }));

      setMessages((prev) => [...prev, userMessage]);
      setInputText('');
      setAttachments([]);
      setIsSending(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (!isDemoMode && accessToken) {
          headers.Authorization = `Bearer ${accessToken}`;
        }

        const res = await fetch('/api/vonta-ai/project-chat', {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            isDemo: isDemoMode,
            projectId: projectSnapshot.projectId,
            userRole: activeRole,
            routePrefix,
            mode,
            message: trimmed,
            snapshot: projectSnapshot,
            sessionMessages: sessionContext,
            attachments: currentAttachments.map((a) => ({
              fileName: a.fileName,
              mimeType: a.mimeType,
              sizeBytes: a.sizeBytes,
              base64Data: a.base64Data,
              source: a.source,
              referenceNote: a.referenceNote,
            })),
          }),
        });

        const data = await res.json().catch(() => null);

        if (!res.ok || !data?.ok) {
          const errMessage =
            typeof data?.message === 'string' && data.message.trim()
              ? data.message.trim()
              : 'VONTA AI Agent could not process your request right now. Please try again.';
          setMessages((prev) => [
            ...prev,
            {
              id: createUid('err'),
              role: 'assistant',
              paragraphs: [errMessage],
              mode,
              isError: true,
              createdAt: Date.now(),
            },
          ]);
          return;
        }

        const serverUserText =
          typeof data.moderatedUserText === 'string' && data.moderatedUserText
            ? data.moderatedUserText
            : maskedText;

        const assistantId = createUid('a');
        const assistantMsg: AgentMessage = {
          id: assistantId,
          role: 'assistant',
          paragraphs:
            Array.isArray(data.reply?.paragraphs) && data.reply.paragraphs.length > 0
              ? data.reply.paragraphs
              : ['Silakan ajukan pertanyaan mengenai proyek ini atau pekerjaan konstruksi Anda.'],
          mode: data.mode ?? mode,
          durationMs: typeof data.durationMs === 'number' ? data.durationMs : undefined,
          actionSteps: Array.isArray(data.reply?.actionSteps) ? data.reply.actionSteps : [],
          proposedPin: data.reply?.proposedPin ?? null,
          suggestedLink: data.reply?.suggestedLink ?? null,
          isWarning: Boolean(data.isWarning),
          createdAt: Date.now(),
        };

        // Expand Action history automatically when a Pin draft is included
        if (assistantMsg.proposedPin) {
          setExpandedActionIds((prev) => ({ ...prev, [assistantId]: true }));
        }

        setMessages((prev) =>
          prev
            .map((m) => (m.id === userMsgId ? { ...m, paragraphs: [serverUserText] } : m))
            .concat(assistantMsg)
        );
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: createUid('net'),
            role: 'assistant',
            paragraphs: [
              'Tidak dapat terhubung ke VONTA AI Agent saat ini. Periksa koneksi Anda lalu coba lagi.',
            ],
            mode,
            isError: true,
            createdAt: Date.now(),
          },
        ]);
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsSending(false);
      }
    },
    [attachments, isSending, messages, isDemoMode, accessToken, projectSnapshot, activeRole, routePrefix, mode]
  );

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitMessage(inputText);
    }
  };

  const activeModeSpec = getProjectAiModeSpec(mode);

  return (
    <div
      data-testid="project-ai-agent-panel"
      className="vonta-ai-rail flex h-full min-h-0 w-full flex-col bg-white text-[#1B2A4A]"
    >
      {/* Top Header (Matches Reference Image 2 + Explicit Return-to-Navbar Control) */}
      <header className="flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-[#D9DEE2] px-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            data-testid="project-ai-back-to-nav"
            aria-label="Back to navigation sidebar"
            title="Back to navigation"
            onClick={onExitAiAgent}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-transparent text-[#4F5C67] transition-colors hover:bg-[#F4F3EF] hover:text-[#1B2A4A]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FFF3EB] text-[#D4652F]"
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[14px] leading-tight font-semibold tracking-[-0.015em] text-[#1B2A4A]">
                  VONTA AI
                </span>
                <span className="shrink-0 rounded-md border border-[#D9DEE2] bg-[#F4F3EF] px-1.5 py-0.5 text-[11px] leading-none font-semibold text-[#4F5C67] capitalize">
                  {activeRole}
                </span>
              </div>
              <p className="truncate text-[11.5px] leading-tight text-[#4F5C67]">
                {projectSnapshot.projectName}
              </p>
            </div>
          </div>
        </div>

        {/* Top-Right '+' Button & Popover (Reference Image 3 — Start new chat + quick actions, NO persisted history) */}
        <div className="relative flex shrink-0 items-center" ref={newChatPopoverRef}>
          <button
            type="button"
            data-testid="project-ai-new-chat-trigger"
            aria-label="New chat and quick actions"
            aria-haspopup="menu"
            aria-expanded={newChatMenuOpen}
            onClick={() => {
              setNewChatMenuOpen((prev) => !prev);
              setAttachMenuOpen(false);
              setModeMenuOpen(false);
            }}
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
              newChatMenuOpen
                ? 'border-[#D4652F]/40 bg-[#FFF3EB] text-[#A64011]'
                : 'border-transparent text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]'
            }`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>

          {newChatMenuOpen && (
            <div
              role="menu"
              data-testid="project-ai-new-chat-menu"
              aria-label="Session actions"
              className="vonta-ai-popover absolute top-[calc(100%+6px)] right-0 z-50 w-[264px] rounded-2xl border border-[#D9DEE2] bg-white p-1.5 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                data-testid="project-ai-start-new-chat"
                onClick={handleStartNewChat}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-semibold text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF]"
              >
                <Plus className="h-4 w-4 shrink-0 text-[#D4652F]" aria-hidden="true" />
                <span>Start new chat</span>
              </button>

              <div className="my-1 border-t border-[#E6E8EB]" />

              {accountHistory.threads.length === 0 ? (
                <p
                  data-testid="project-ai-history-empty"
                  className="px-3 py-2 text-[12px] text-[#4F5C67]"
                >
                  Belum ada riwayat percakapan.
                </p>
              ) : (
                <div
                  data-testid="project-ai-history-list"
                  className="max-h-[280px] space-y-0.5 overflow-y-auto"
                >
                  {accountHistory.threads.map((thread) => {
                    const isActiveThread = thread.id === accountHistory.activeThreadId;
                    return (
                      <div
                        key={thread.id}
                        data-testid="project-ai-history-item"
                        className={`group flex items-center gap-1 rounded-xl transition-colors ${
                          isActiveThread ? 'bg-[#FFF3EB]/85' : 'hover:bg-[#F4F3EF]'
                        }`}
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelectThread(thread.id)}
                          className="flex min-w-0 flex-1 cursor-pointer flex-col px-3 py-2 text-left"
                        >
                          <span
                            className={`truncate text-[13px] font-semibold ${
                              isActiveThread ? 'text-[#A64011]' : 'text-[#1B2A4A]'
                            }`}
                          >
                            {thread.title}
                          </span>
                          <span className="truncate text-[11.5px] text-[#4F5C67]">
                            {formatThreadTimestamp(thread.updatedAt)}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete conversation ${thread.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteThread(thread.id);
                          }}
                          className="mr-1.5 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#4F5C67] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white/80 hover:text-[#B42318] focus-visible:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Scrollable Conversation Viewport */}
      <div
        ref={scrollRef}
        data-testid="project-ai-messages-scroll"
        className="flex-1 overflow-y-auto px-3.5 py-4"
      >
        {messages.length === 0 ? (
          <div data-testid="project-ai-empty-canvas" className="h-full" />
        ) : (
          <div className="flex flex-col gap-5">
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div
                    data-testid="project-ai-user-message"
                    className="max-w-[90%] rounded-2xl border border-[#D9DEE2] bg-[#F4F3EF] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#1B2A4A]"
                  >
                    <p className="m-0 whitespace-pre-wrap">{msg.paragraphs.join('\n\n')}</p>
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.attachments.map((att) => (
                          <span
                            key={att.id}
                            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#D9DEE2] bg-white px-2 py-1 text-[11.5px] font-medium text-[#1B2A4A]"
                          >
                            {att.previewUrl ? (
                              <img
                                src={att.previewUrl}
                                alt=""
                                className="h-4 w-4 rounded object-cover"
                              />
                            ) : att.source === 'drive' ? (
                              <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#D4652F]" aria-hidden="true" />
                            ) : (
                              <FileText className="h-3.5 w-3.5 shrink-0 text-[#4F5C67]" aria-hidden="true" />
                            )}
                            <span className="truncate max-w-[140px]">{att.fileName}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  key={msg.id}
                  data-testid="project-ai-assistant-message"
                  className="flex flex-col items-start gap-2.5"
                >
                  {/* Meta status line (matching Reference Image 2: "VONTA AI · Mode · Ran for ...") */}
                  <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#4F5C67]">
                    <span className="font-semibold text-[#1B2A4A]">VONTA AI</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {msg.isCanceled
                        ? 'Canceled'
                        : `${getProjectAiModeSpec(msg.mode).shortLabel}${
                            msg.durationMs ? ` · Ran for ${formatDurationLabel(msg.durationMs)}` : ''
                          }`}
                    </span>
                  </div>

                  {/* Collapsible Action History Card (Reference Image 2 in VONTA colors) */}
                  {((msg.actionSteps && msg.actionSteps.length > 0) || msg.proposedPin) && (
                    <div className="w-full overflow-hidden rounded-2xl border border-[#D9DEE2] bg-[#FAF9F6]">
                      <button
                        type="button"
                        aria-expanded={expandedActionIds[msg.id] ?? true}
                        onClick={() =>
                          setExpandedActionIds((prev) => ({
                            ...prev,
                            [msg.id]: !(prev[msg.id] ?? true),
                          }))
                        }
                        className="flex w-full cursor-pointer items-center justify-between gap-2 border-b border-[#E6E8EB] px-3 py-2 text-left text-[12px] font-semibold text-[#4F5C67] transition-colors hover:bg-[#F4F3EF] hover:text-[#1B2A4A]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <History className="h-3.5 w-3.5 text-[#D4652F]" aria-hidden="true" />
                          <span>Action history</span>
                        </span>
                        {(expandedActionIds[msg.id] ?? true) ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      {(expandedActionIds[msg.id] ?? true) && (
                        <div className="space-y-2 px-3 py-2.5">
                          <p className="m-0 text-[12px] text-[#4F5C67]">
                            Key steps for {projectSnapshot.projectName}:
                          </p>
                          <ul className="space-y-1.5">
                            {(msg.actionSteps ?? []).map((step, idx) => (
                              <li
                                key={idx}
                                className="flex items-start gap-2 text-[12.5px] leading-snug text-[#1B2A4A]"
                              >
                                {step.kind === 'pin' ? (
                                  <MapPin
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4652F]"
                                    aria-hidden="true"
                                  />
                                ) : step.kind === 'safety' ? (
                                  <ShieldAlert
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A64011]"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Wrench
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4F5C67]"
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="min-w-0 flex-1">
                                  <span className="font-medium">{step.label}</span>
                                  {step.detail && (
                                    <span className="block text-[11.5px] text-[#4F5C67]">
                                      {step.detail}
                                    </span>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>

                          {/* Actionable Proposed Field Pin Card */}
                          {msg.proposedPin && (
                            <div
                              data-testid="project-ai-proposed-pin"
                              className="mt-2 rounded-xl border border-[#D4652F]/35 bg-white p-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="m-0 text-[12.5px] font-semibold text-[#1B2A4A]">
                                    {msg.proposedPin.title}
                                  </p>
                                  <p className="mt-0.5 text-[11.5px] text-[#4F5C67]">
                                    {msg.proposedPin.roomName} · {msg.proposedPin.department} ·{' '}
                                    {msg.proposedPin.assigneeName}
                                  </p>
                                </div>
                              </div>
                              <p className="mt-1.5 mb-2.5 text-[12px] leading-relaxed text-[#4F5C67]">
                                {msg.proposedPin.description}
                              </p>

                              {msg.createdPinResult ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#166534]/25 bg-[#ECFDF3] px-2.5 py-1.5 text-[12px] font-semibold text-[#166534]">
                                  <span className="inline-flex items-center gap-1.5">
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Created {msg.createdPinResult.pinId}</span>
                                  </span>
                                  <Link
                                    to={msg.createdPinResult.workspacePath}
                                    onClick={() => closeMobileOnNavigate?.()}
                                    className="underline underline-offset-2"
                                  >
                                    Open 3D Workspace
                                  </Link>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  data-testid="project-ai-create-pin-btn"
                                  disabled={creatingPinMsgId === msg.id}
                                  onClick={() =>
                                    void handleCreateProposedPin(msg.id, msg.proposedPin!)
                                  }
                                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#A64011] px-3 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#8C350E] disabled:cursor-not-allowed disabled:opacity-55"
                                >
                                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>
                                    {creatingPinMsgId === msg.id
                                      ? 'Creating Field Pin...'
                                      : 'Create Field Pin in 3D Workspace'}
                                  </span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Plain-text Assistant Response */}
                  <div
                    className={`w-full space-y-2.5 text-[13.5px] leading-[1.64] ${
                      msg.isWarning
                        ? 'border-l-2 border-[#D4652F] pl-3 text-[#1B2A4A]'
                        : msg.isError
                          ? 'rounded-xl border border-[#B42318]/25 bg-[#FEF2F2] px-3 py-2 text-[#B42318]'
                          : 'text-[#1B2A4A]'
                    }`}
                  >
                    {msg.paragraphs.map((para, idx) => (
                      <p key={idx} className="m-0 whitespace-pre-line">
                        {para}
                      </p>
                    ))}
                  </div>

                  {msg.suggestedLink && (
                    <Link
                      to={msg.suggestedLink.path}
                      onClick={() => closeMobileOnNavigate?.()}
                      className="text-[13px] font-semibold text-[#A64011] underline decoration-[1.5px] underline-offset-4 transition-colors hover:text-[#1B2A4A]"
                    >
                      {msg.suggestedLink.label}
                    </Link>
                  )}

                  {/* Thumbs Up / Down Feedback Row (Reference Image 2) */}
                  {!msg.isError && !msg.isCanceled && (
                    <div className="flex items-center gap-1 pt-0.5">
                      <button
                        type="button"
                        aria-label="Helpful response"
                        aria-pressed={msg.feedback === 'up'}
                        onClick={() =>
                          setMessages((prev) =>
                            prev.map((m) =>
                              m.id === msg.id
                                ? { ...m, feedback: m.feedback === 'up' ? null : 'up' }
                                : m
                            )
                          )
                        }
                        className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                          msg.feedback === 'up'
                            ? 'bg-[#FFF3EB] text-[#A64011]'
                            : 'text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Not helpful response"
                        aria-pressed={msg.feedback === 'down'}
                        onClick={() =>
                          setMessages((prev) =>
                            prev.map((m) =>
                              m.id === msg.id
                                ? { ...m, feedback: m.feedback === 'down' ? null : 'down' }
                                : m
                            )
                          )
                        }
                        className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                          msg.feedback === 'down'
                            ? 'bg-[#FFF3EB] text-[#A64011]'
                            : 'text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]'
                        }`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            {isSending && (
              <div
                data-testid="project-ai-thinking"
                aria-live="polite"
                className="flex flex-col items-start gap-1.5"
              >
                <span className="text-[11.5px] font-semibold text-[#1B2A4A]">
                  VONTA AI · {activeModeSpec.shortLabel}
                </span>
                <div className="flex items-center gap-2 text-[13px] text-[#4F5C67]">
                  <span>Analyzing {projectSnapshot.projectName}</span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D4652F]" />
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D4652F] [animation-delay:150ms]" />
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D4652F] [animation-delay:300ms]" />
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hidden Real File & Camera Inputs */}
      <input
        ref={uploadInputRef}
        type="file"
        data-testid="project-ai-file-input"
        accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.txt,.csv,.json"
        multiple
        onChange={(e) => void handleFilesSelected(e, 'upload')}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        data-testid="project-ai-camera-input"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFilesSelected(e, 'camera')}
        className="hidden"
      />

      {/* Bottom Rounded Composer Card (Matches Reference Images 2, 4, 5 in VONTA Colors) */}
      <div className="shrink-0 border-t border-[#E6E8EB] bg-white px-3 pt-2.5 pb-3">
        {composerNotice && (
          <div
            role="status"
            data-testid="project-ai-notice"
            className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#D4652F]/30 bg-[#FFF3EB] px-2.5 py-1.5 text-[12px] text-[#A64011]"
          >
            <span className="min-w-0 flex-1">{composerNotice}</span>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setComposerNotice(null)}
              className="shrink-0 cursor-pointer rounded p-0.5 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitMessage(inputText);
          }}
          className="vonta-ai-composer rounded-2xl border border-[#D9DEE2] bg-[#FAF9F6] px-3 pt-2.5 pb-2 transition-colors focus-within:border-[#1B2A4A]"
        >
          {/* Attached Files Preview Chips (Reference Image 2) */}
          {attachments.length > 0 && (
            <div
              data-testid="project-ai-attachments-bar"
              className="mb-2 flex flex-wrap gap-1.5"
            >
              {attachments.map((att) => (
                <div
                  key={att.id}
                  data-testid="project-ai-attachment-chip"
                  className="flex max-w-[220px] items-center gap-2 rounded-xl border border-[#D9DEE2] bg-white px-2 py-1.5"
                >
                  {att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt=""
                      className="h-7 w-7 shrink-0 rounded-lg border border-[#E6E8EB] object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4F3EF] text-[#1B2A4A]">
                      {att.source === 'drive' ? (
                        <HardDrive className="h-3.5 w-3.5 text-[#D4652F]" aria-hidden="true" />
                      ) : att.mimeType.startsWith('image/') ? (
                        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-[12px] leading-tight font-semibold text-[#1B2A4A]">
                      {att.fileName}
                    </p>
                    <p className="m-0 text-[10.5px] leading-tight text-[#4F5C67] capitalize">
                      {att.source === 'drive'
                        ? 'Project Drive'
                        : att.mimeType.startsWith('image/')
                          ? 'Image'
                          : 'Document'}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${att.fileName}`}
                    onClick={() => handleRemoveAttachment(att.id)}
                    className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            data-testid="project-ai-input"
            aria-label="Ask VONTA AI Agent"
            rows={2}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder="Tanya progres, keuangan, tim, teknis konstruksi, atau buat Field Pin..."
            className="w-full resize-none border-none bg-transparent text-[13.5px] leading-relaxed text-[#1B2A4A] placeholder-[#64748B] focus:outline-none"
          />

          {/* Bottom Controls Row: [+] Attach | [Mode v] [Mic] [Send] */}
          <div className="mt-2 flex items-center justify-between gap-2">
            {/* Left: '+' Attachment Menu (Reference Image 4: Drive, Upload Files, Camera) */}
            <div className="relative" ref={attachPopoverRef}>
              <button
                type="button"
                data-testid="project-ai-attach-trigger"
                aria-label="Attach files, Drive sheet, or camera photo"
                aria-haspopup="menu"
                aria-expanded={attachMenuOpen}
                onClick={() => {
                  setAttachMenuOpen((prev) => !prev);
                  setDrivePickerOpen(false);
                  setModeMenuOpen(false);
                  setNewChatMenuOpen(false);
                }}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                  attachMenuOpen
                    ? 'border-[#D4652F]/50 bg-[#FFF3EB] text-[#A64011]'
                    : 'border-[#D9DEE2] bg-white text-[#4F5C67] hover:border-[#1B2A4A]/40 hover:text-[#1B2A4A]'
                }`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>

              {attachMenuOpen && (
                <div
                  role="menu"
                  data-testid="project-ai-attach-menu"
                  aria-label="Attachment sources"
                  className="vonta-ai-popover absolute bottom-[calc(100%+10px)] left-0 z-50 w-[216px] rounded-2xl border border-[#D9DEE2] bg-white p-1.5 shadow-xl"
                >
                  {!drivePickerOpen ? (
                    <div className="space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="project-ai-attach-drive"
                        onClick={() => setDrivePickerOpen(true)}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF]"
                      >
                        <HardDrive className="h-4 w-4 shrink-0 text-[#4F5C67]" aria-hidden="true" />
                        <span>Drive</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="project-ai-attach-upload"
                        onClick={() => uploadInputRef.current?.click()}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF]"
                      >
                        <Upload className="h-4 w-4 shrink-0 text-[#4F5C67]" aria-hidden="true" />
                        <span>Upload Files</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="project-ai-attach-camera"
                        onClick={() => cameraInputRef.current?.click()}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF]"
                      >
                        <Camera className="h-4 w-4 shrink-0 text-[#4F5C67]" aria-hidden="true" />
                        <span>Camera</span>
                      </button>
                    </div>
                  ) : (
                    <div data-testid="project-ai-drive-picker" className="space-y-1">
                      <div className="flex items-center justify-between border-b border-[#E6E8EB] px-2 pb-1.5">
                        <button
                          type="button"
                          onClick={() => setDrivePickerOpen(false)}
                          className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-[#4F5C67] hover:text-[#1B2A4A]"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Project Drive</span>
                        </button>
                      </div>
                      {projectSnapshot.driveFilesPreview.length === 0 ? (
                        <p className="px-2 py-2 text-[12px] text-[#4F5C67]">
                          Belum ada sheet blueprint tersimpan di proyek ini.
                        </p>
                      ) : (
                        <div className="max-h-[190px] space-y-0.5 overflow-y-auto">
                          {projectSnapshot.driveFilesPreview.map((sheet) => (
                            <button
                              key={`${sheet.code}-${sheet.revision}`}
                              type="button"
                              onClick={() => handleAttachDriveSheet(sheet)}
                              className="flex w-full cursor-pointer flex-col rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-[#F4F3EF]"
                            >
                              <span className="truncate text-[12.5px] font-semibold text-[#1B2A4A]">
                                {sheet.code} {sheet.revision} · {sheet.title}
                              </span>
                              <span className="truncate text-[11px] text-[#4F5C67]">
                                {sheet.department}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right: Mode Slider Pill + Voice Mic + Send/Stop */}
            <div className="flex items-center gap-1.5">
              {/* Mode Selector Pill & Popover (Reference Image 5: DEFAULT · PLAN · MAX slider) */}
              <div className="relative" ref={modePopoverRef}>
                <button
                  type="button"
                  data-testid="project-ai-mode-trigger"
                  aria-haspopup="dialog"
                  aria-expanded={modeMenuOpen}
                  aria-label={`AI response mode: ${activeModeSpec.shortLabel}`}
                  onClick={() => {
                    setModeMenuOpen((prev) => !prev);
                    setAttachMenuOpen(false);
                    setNewChatMenuOpen(false);
                  }}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[12.5px] font-semibold transition-colors ${
                    modeMenuOpen
                      ? 'border-[#D4652F]/50 bg-[#FFF3EB] text-[#A64011]'
                      : 'border-[#D9DEE2] bg-white text-[#1B2A4A] hover:border-[#1B2A4A]/40'
                  }`}
                >
                  <span>{activeModeSpec.shortLabel}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${modeMenuOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {modeMenuOpen && (
                  <div
                    role="dialog"
                    data-testid="project-ai-mode-popover"
                    aria-label="Select AI reasoning mode"
                    className="vonta-ai-popover absolute right-[-74px] bottom-[calc(100%+12px)] z-50 w-[min(276px,calc(100vw-48px))] rounded-2xl border border-[#D9DEE2] bg-white p-3.5 shadow-xl"
                  >
                    {/* Axis Labels */}
                    <div className="mb-2.5 flex items-center justify-between">
                      {PROJECT_AI_MODES.map((spec) => {
                        const isSelected = spec.mode === mode;
                        return (
                          <button
                            key={spec.mode}
                            type="button"
                            data-testid={`project-ai-mode-opt-${spec.mode}`}
                            onClick={() => setMode(spec.mode)}
                            className={`cursor-pointer rounded-md px-1 py-0.5 text-[11px] font-semibold tracking-wider transition-colors ${
                              isSelected
                                ? 'text-[#A64011]'
                                : 'text-[#4F5C67] hover:text-[#1B2A4A]'
                            }`}
                          >
                            {spec.axisLabel}
                          </button>
                        );
                      })}
                    </div>

                    {/* 3-Step VONTA Gradient Slider Track */}
                    <div className="vonta-ai-mode-slider-wrap relative flex h-8 items-center">
                      <div className="vonta-ai-mode-track relative h-6 w-full overflow-hidden rounded-full border border-[#D9DEE2] bg-[#F4F3EF]">
                        <div
                          className="vonta-ai-mode-fill h-full rounded-full transition-[width] duration-150"
                          style={{
                            width:
                              activeModeSpec.stepIndex === 0
                                ? '24px'
                                : activeModeSpec.stepIndex === 1
                                  ? '52%'
                                  : '100%',
                          }}
                        />
                        {/* Step Tick Markers */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-[12px] h-1 w-1 -translate-y-1/2 rounded-full bg-[#4F5C67]/45"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#4F5C67]/45"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 right-[12px] h-1 w-1 -translate-y-1/2 rounded-full bg-[#4F5C67]/45"
                        />
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={1}
                        aria-label="AI mode slider"
                        data-testid="project-ai-mode-slider"
                        value={activeModeSpec.stepIndex}
                        onChange={(e) => {
                          const nextSpec = getProjectAiModeByStep(Number(e.target.value));
                          setMode(nextSpec.mode);
                        }}
                        className="vonta-ai-mode-range absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />

                      {/* Visual Elevated Thumb */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border border-[#1B2A4A]/15 bg-white shadow-md transition-[left] duration-150"
                        style={{
                          left:
                            activeModeSpec.stepIndex === 0
                              ? '2px'
                              : activeModeSpec.stepIndex === 1
                                ? 'calc(50% - 10px)'
                                : 'calc(100% - 22px)',
                        }}
                      />
                    </div>

                    <div className="mt-3">
                      <p
                        data-testid="project-ai-mode-title"
                        className="m-0 text-[13.5px] font-semibold text-[#1B2A4A]"
                      >
                        {activeModeSpec.title}
                      </p>
                      <p className="mt-0.5 mb-0 text-[12px] leading-snug text-[#4F5C67]">
                        {activeModeSpec.description}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Voice Input Mic Button */}
              <button
                type="button"
                data-testid="project-ai-voice-btn"
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                aria-pressed={isListening}
                onClick={handleToggleVoice}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                  isListening
                    ? 'border-[#D4652F] bg-[#FFF3EB] text-[#D4652F] animate-pulse'
                    : 'border-[#D9DEE2] bg-white text-[#4F5C67] hover:border-[#1B2A4A]/40 hover:text-[#1B2A4A]'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {/* Circular Send / Stop Button */}
              {isSending ? (
                <button
                  type="button"
                  data-testid="project-ai-stop"
                  aria-label="Stop generating"
                  onClick={handleCancelRequest}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#A64011] text-white transition-colors hover:bg-[#8C350E]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  data-testid="project-ai-send"
                  aria-label="Send message to VONTA AI Agent"
                  disabled={!inputText.trim() && attachments.length === 0}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#1B2A4A] text-white transition-colors hover:bg-[#2A3F6C] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

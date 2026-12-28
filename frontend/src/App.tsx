import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { SwarmCanvas } from './components/SwarmCanvas';
import { Preloader } from './components/Preloader';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { InsectNoteBanner } from './components/InsectNoteBanner';
import { FeatureShowcase } from './components/FeatureShowcase';
import { WorkflowDemo } from './components/WorkflowDemo';
import { ProductShowcase } from './components/ProductShowcase';
import { ClosingSection } from './components/ClosingSection';
import { InsectSwitcher } from './components/InsectSwitcher';
import { HoneycombCursor } from './components/HoneycombCursor';
import { PlantsOverlayCanvas } from './components/PlantsOverlayCanvas';
import { MobileInsectDecor } from './components/MobileInsectDecor';
import { VoiceModal } from './components/VoiceModal';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { AnalyticsModal } from './components/AnalyticsModal';
import { SilentBoundary } from './components/ErrorBoundary';
import { safeGetItem, safeRemoveItem, safeSetItem } from './utils/safeStorage';
import { startUsageTracker, trackUsageMode } from './utils/usageTracker';
import { FullPageChat } from './components/FullPageChat';
import { StickmanArena } from './components/StickmanArena';
import { MoodPopupModal, type MoodPopupContext } from './components/MoodPopupModal';
import type { MoodAction } from './data/moodPlaybooks';
import { FloatingMoodBadge } from './components/FloatingMoodBadge';
import { SANCTUARIES, type FeatureHighlight, type MoodOption } from './data/aureviaContent';
import {
  checkAiHealth,
  loadAiSettings,
  saveAiSettings,
  type AiSettings,
  type AiStatusInfo,
} from './utils/aiClient';
import { AmbientMusicEngine } from './utils/audioEngine';
import { isNaturalSpeechActive } from './utils/hindiVoice';
import type {
  Conversation,
  HabitItem,
  InsectType,
  MoodEntry,
  SanctuaryItem,
  ShapeId,
  SwarmEngineHandle,
  SwarmSettings,
  WellnessTab,
} from './types';

gsap.registerPlugin(ScrollTrigger);

const SECTION_PAIRS: [ShapeId, ShapeId][] = [
  ['hero', 'features'],
  ['features', 'workflow'],
  ['workflow', 'showcase'],
  ['showcase', 'closing'],
];

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = safeGetItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function App() {
  const engineRef = useRef<SwarmEngineHandle | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const bgmRef = useRef<AmbientMusicEngine | null>(null);
  const freqPlayingRef = useRef(false);
  const voiceOpenRef = useRef(false);

  const [chatPageOpen, setChatPageOpen] = useState(() => window.location.hash === '#/chat');
  const [arenaOpen, setArenaOpen] = useState(() => window.location.hash === '#/arena');
  const [chatInitialPrompt, setChatInitialPrompt] = useState<string | null>(null);
  const [preloaderVisible, setPreloaderVisible] = useState(
    () => window.location.hash !== '#/chat' && window.location.hash !== '#/arena',
  );
  const [entered, setEntered] = useState(
    () => window.location.hash === '#/chat' || window.location.hash === '#/arena',
  );
  const [insectType, setInsectType] = useState<InsectType>('ants');
  const [swarmSettings, setSwarmSettings] = useState<SwarmSettings>(() =>
    safeLoad<SwarmSettings>('aurevia-swarm-settings', { density: 1, speed: 1, glow: 1 }),
  );
  const swarmSettingsRef = useRef<SwarmSettings>(swarmSettings);
  swarmSettingsRef.current = swarmSettings;
  const enteredRef = useRef(entered);
  enteredRef.current = entered;
  const insectTypeRef = useRef(insectType);
  insectTypeRef.current = insectType;
  const [activeSanctuary, setActiveSanctuary] = useState<SanctuaryItem>(SANCTUARIES[0]);
  const [panelMode, setPanelMode] = useState<'chat' | 'clarity'>('chat');
  const [wellnessTab, setWellnessTab] = useState<WellnessTab>('frequency');
  const [suggestedFreqId, setSuggestedFreqId] = useState<string | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [apiSettingsOpen, setApiSettingsOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(() => window.location.hash === '#/stats');
  const [aiSettings, setAiSettings] = useState<AiSettings>(() => loadAiSettings());
  const aiSettingsRef = useRef<AiSettings>(aiSettings);
  aiSettingsRef.current = aiSettings;
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  // Non-blocking side badge nudge + on-demand 10-Emoji Mood Modal (never traps or interrupts the user!)
  const [moodPopup, setMoodPopup] = useState<{
    open: boolean;
    context: MoodPopupContext;
    modeName: string;
  }>({ open: false, context: 'manual', modeName: 'AUREVIA' });
  const [moodNudge, setMoodNudge] = useState<string | null>(null);
  const [moodSphereSpinning, setMoodSphereSpinning] = useState(false);
  const nudgeTimerRef = useRef<number | null>(null);
  const lastBeforeMoodRef = useRef<MoodEntry | null>(null);
  const welcomedRef = useRef(false);

  const triggerMoodNudge = useCallback((message: string, durationMs = 6500) => {
    setMoodNudge(message);
    if (nudgeTimerRef.current !== null) window.clearTimeout(nudgeTimerRef.current);
    nudgeTimerRef.current = window.setTimeout(() => setMoodNudge(null), durationMs);
  }, []);

  // Live AI provider status (Gemini Flash / Local Backend / Hosted Render)
  const [aiStatus, setAiStatus] = useState<AiStatusInfo>({ state: 'waking', label: 'Checking…' });

  // Ambient music (enabled by default, starts cleanly on first user gesture!)
  const [bgmEnabled, setBgmEnabled] = useState(() => safeGetItem('aurevia-bgm-enabled') !== 'false');
  const [bgmVolume, setBgmVolume] = useState(() => {
    const n = Number(safeGetItem('aurevia-bgm-volume'));
    return Number.isFinite(n) && n > 0 && n <= 100 ? n : 62;
  });

  // Real localStorage data (same keys as original AUREVIA — safe on restricted WebViews!)
  const [saveChats, setSaveChats] = useState(() => safeGetItem('aurevia-save-chats') !== 'false');
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const enabled = safeGetItem('aurevia-save-chats') !== 'false';
    const saved = enabled ? safeLoad<Conversation[]>('aurevia-convs', []) : [];
    return saved.length ? saved : [{ id: `conv-${Date.now()}`, title: 'New Reflection', messages: [] }];
  });
  const [activeConvId, setActiveConvId] = useState(() => conversations[0]?.id || `conv-${Date.now()}`);
  const [moods, setMoods] = useState<MoodEntry[]>(() => safeLoad<MoodEntry[]>('aurevia-moods', []));
  const [habits, setHabits] = useState<HabitItem[]>(() => safeLoad<HabitItem[]>('aurevia-habits', []));

  voiceOpenRef.current = voiceOpen;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2500);
  }, []);

  const handleEngineReady = useCallback((handle: SwarmEngineHandle | null) => {
    engineRef.current = handle;
    if (!handle) return;
    handle.setSwarmSettings(swarmSettingsRef.current);
    handle.setInsectType(insectTypeRef.current);
    handle.setAccentColor(insectTypeRef.current === 'plants' ? '#34D399' : '#F5C451');
    if (enteredRef.current) {
      handle.triggerPreloaderEnter();
    }
  }, []);

  // Start anonymous device & session duration tracker (zero chat/mood content sent!)
  useEffect(() => {
    return startUsageTracker(() => aiSettingsRef.current);
  }, []);

  // Poll active AI provider health (Gemini Flash key or configured backend)
  useEffect(() => {
    let active = true;
    const check = async () => {
      const info = await checkAiHealth(aiSettings);
      if (active) setAiStatus(info);
    };
    check();
    const id = window.setInterval(check, 30000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [aiSettings]);

  const handleSaveAiSettings = useCallback(
    (next: AiSettings) => {
      setAiSettings(next);
      saveAiSettings(next);
      showToast(
        next.mode === 'local'
          ? `Connected to local backend proxy (${next.customBackendUrl || '/api'})`
          : 'Switched to hosted Render backend',
      );
    },
    [showToast],
  );

  // Ambient music lifecycle (auto-ducks during Gemini Neural Hindi speech, Frequency Lake, or Voice Mode)
  useEffect(() => {
    try {
      const engine = new AmbientMusicEngine(() =>
        Boolean(isNaturalSpeechActive() || freqPlayingRef.current || voiceOpenRef.current),
      );
      bgmRef.current = engine;
      return () => {
        try {
          engine.teardown();
        } catch {
          // ignore
        }
        bgmRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, []);

  // Unlock & start ambient music gracefully on first user click if bypassed preloader (e.g. direct #/chat load)
  useEffect(() => {
    if (!bgmEnabled || !entered) return;
    const unlock = () => {
      bgmRef.current?.start(bgmVolume);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [bgmEnabled, entered, bgmVolume]);

  const handleToggleBgm = useCallback(() => {
    setBgmEnabled((prev) => {
      const next = !prev;
      safeSetItem('aurevia-bgm-enabled', next ? 'true' : 'false');
      if (next) {
        bgmRef.current?.start(bgmVolume);
        showToast('Relaxing ambient music on');
      } else {
        bgmRef.current?.stop();
        showToast('Ambient music off');
      }
      return next;
    });
  }, [bgmVolume, showToast]);

  const handleBgmVolumeChange = useCallback((val: number) => {
    setBgmVolume(val);
    safeSetItem('aurevia-bgm-volume', String(val));
    if (val > 0 && !bgmEnabled) {
      setBgmEnabled(true);
      safeSetItem('aurevia-bgm-enabled', 'true');
      bgmRef.current?.start(val);
    } else {
      bgmRef.current?.setVolume(val);
    }
  }, [bgmEnabled]);

  // Lock page scrolling during Preloader splash
  useEffect(() => {
    if (!entered) {
      document.body.classList.add('preloader-locked');
      window.scrollTo(0, 0);
    } else {
      document.body.classList.remove('preloader-locked');
    }
    return () => {
      document.body.classList.remove('preloader-locked');
    };
  }, [entered]);

  // Initialize Lenis smooth momentum scrolling synced with GSAP ticker + ScrollTrigger
  useEffect(() => {
    let lenis: Lenis | null = null;
    try {
      lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        smoothWheel: true,
      });
    } catch {
      return undefined;
    }
    lenisRef.current = lenis;
    if (!entered) lenis.stop();

    const onLenisScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onLenisScroll);

    const tickerFn = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis?.off('scroll', onLenisScroll);
      gsap.ticker.remove(tickerFn);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, []);

  // GSAP ScrollTrigger morph choreography between adjacent sections
  useEffect(() => {
    if (!entered) return;
    lenisRef.current?.start();

    const ctx = gsap.context(() => {
      engineRef.current?.setActiveSection('hero');
      engineRef.current?.updateAnchors();

      SECTION_PAIRS.forEach(([fromId, toId]) => {
        const triggerEl = document.getElementById(toId);
        if (!triggerEl) return;
        ScrollTrigger.create({
          trigger: triggerEl,
          start: 'top 92%',
          end: 'top 18%',
          scrub: true,
          onUpdate: (self) => {
            engineRef.current?.setSectionState(fromId, toId, self.progress, self.getVelocity());
          },
          onLeave: () => engineRef.current?.setActiveSection(toId),
          onLeaveBack: () => engineRef.current?.setActiveSection(fromId),
        });
      });

      document.querySelectorAll<HTMLElement>('section > div').forEach((block) => {
        if (block.closest('#hero')) return;
        gsap.fromTo(
          block,
          { y: 24, opacity: 0.72 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: block,
              start: 'top 86%',
              once: true,
            },
          },
        );
      });
    });

    const refreshId = window.setTimeout(() => {
      ScrollTrigger.refresh();
      engineRef.current?.updateAnchors();
    }, 150);

    return () => {
      window.clearTimeout(refreshId);
      ctx.revert();
    };
  }, [entered]);

  const handleUpdateMoods = useCallback((next: MoodEntry[]) => {
    setMoods(next);
    safeSetItem('aurevia-moods', JSON.stringify(next));
  }, []);

  const openMoodPopup = useCallback(
    (context: MoodPopupContext, modeName: string) => {
      setMoodNudge(null);
      setMoodSphereSpinning(true); // Continuously spins the 3D mood sphere once clicked!
      setMoodPopup({ open: true, context, modeName });
    },
    [],
  );

  const handleSelectPopupMood = useCallback(
    (option: MoodOption) => {
      const trigger =
        moodPopup.context === 'after-mode'
          ? `After ${moodPopup.modeName}`
          : moodPopup.context === 'before-mode'
            ? `Before ${moodPopup.modeName}`
            : 'Instant Check-In';

      const entry: MoodEntry = {
        emoji: option.emoji,
        label: option.label,
        trigger,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      lastBeforeMoodRef.current = entry;
      handleUpdateMoods([entry, ...moods].slice(0, 50));
      engineRef.current?.setAccentColor(option.color);
      showToast(`Mood saved: ${option.emoji} ${option.label} — suggested reset plan ready!`);
    },
    [moodPopup.context, moodPopup.modeName, moods, handleUpdateMoods, showToast],
  );

  const handleSkipMoodPopup = useCallback(() => {
    setMoodPopup((prev) => ({ ...prev, open: false }));
  }, []);

  const launchVoiceWithMoodCheck = useCallback(() => {
    trackUsageMode('Voice');
    lastBeforeMoodRef.current = moods[0] || null;
    setVoiceOpen(true);
  }, [moods]);

  const closeVoiceWithMoodCheck = useCallback(() => {
    setVoiceOpen(false);
    triggerMoodNudge(
      'Start aur Unfiltered use karne ke baad mood mein kya difference aaya? Mood Mode mein select karein ✨',
      8500,
    );
  }, [triggerMoodNudge]);

  const handleEnter = useCallback(() => {
    engineRef.current?.triggerPreloaderEnter();
    if (bgmEnabled) {
      void bgmRef.current?.start(bgmVolume);
    }
    setEntered(true);
    window.setTimeout(() => setPreloaderVisible(false), 760);
    if (!welcomedRef.current) {
      welcomedRef.current = true;
      // Gently pop & enlarge the side mood badge + brief notification highlighting all 10 features!
      window.setTimeout(() => {
        triggerMoodNudge('Abhi mood kaisa hai? 10 features ready — naya: Fight with Enemy (Manhoos) ✨', 9500);
      }, 950);
    }
  }, [bgmEnabled, bgmVolume, triggerMoodNudge]);

  const handleInsectChange = useCallback((type: InsectType) => {
    setInsectType(type);
    engineRef.current?.setInsectType(type);
    if (type === 'plants') {
      engineRef.current?.setAccentColor('#34D399');
    } else {
      engineRef.current?.setAccentColor('#F5C451');
    }
  }, []);

  const handleSwarmSettingsChange = useCallback((next: SwarmSettings) => {
    setSwarmSettings(next);
    engineRef.current?.setSwarmSettings(next);
    try {
      localStorage.setItem('aurevia-swarm-settings', JSON.stringify(next));
    } catch {
      // ignore quota/storage errors
    }
  }, []);

  const handleSelectSanctuary = useCallback((item: SanctuaryItem) => {
    setActiveSanctuary(item);
    engineRef.current?.setAccentColor(item.accentHex);
  }, []);

  // Keep URL hash (#/chat, #/arena, #/stats) & Lenis scroll synced cleanly
  useEffect(() => {
    const syncHash = () => {
      setChatPageOpen(window.location.hash === '#/chat');
      setArenaOpen(window.location.hash === '#/arena');
      setAnalyticsOpen(window.location.hash === '#/stats');
    };
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, []);

  useEffect(() => {
    const modalLocksScroll = voiceOpen || moodPopup.open || apiSettingsOpen || analyticsOpen;
    if (arenaOpen) {
      document.body.classList.add('preloader-locked', 'arena-active');
      lenisRef.current?.stop();
      bgmRef.current?.stop();
    } else {
      document.body.classList.remove('arena-active');
      if (chatPageOpen || modalLocksScroll) {
        document.body.classList.add('preloader-locked');
        lenisRef.current?.stop();
      } else if (entered) {
        document.body.classList.remove('preloader-locked');
        lenisRef.current?.start();
        if (bgmEnabled) void bgmRef.current?.start(bgmVolume);
      }
    }
  }, [arenaOpen, chatPageOpen, voiceOpen, moodPopup.open, apiSettingsOpen, analyticsOpen, entered, bgmEnabled, bgmVolume]);

  const handleOpenArena = useCallback(() => {
    trackUsageMode('Manhoos');
    setChatPageOpen(false);
    setArenaOpen(true);
    if (window.location.hash !== '#/arena') {
      window.history.pushState(null, '', '#/arena');
    }
  }, []);

  const handleCloseArena = useCallback(() => {
    setArenaOpen(false);
    if (window.location.hash === '#/arena') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleOpenFullChat = useCallback(
    (mode: 'chat' | 'clarity' = 'chat', initialPrompt?: string) => {
      trackUsageMode(mode === 'clarity' ? 'Clarity' : 'Chat');
      lastBeforeMoodRef.current = moods[0] || null;
      setPanelMode(mode);
      if (initialPrompt) setChatInitialPrompt(initialPrompt);
      setChatPageOpen(true);
      if (window.location.hash !== '#/chat') {
        window.history.pushState(null, '', '#/chat');
      }
    },
    [moods],
  );

  const handleCloseFullChat = useCallback(
    (skipAfterNudge = false) => {
      const exitedMode = panelMode === 'clarity' ? 'Clarity Flow' : 'Chat';
      setChatPageOpen(false);
      if (window.location.hash === '#/chat') {
        window.history.pushState(null, '', window.location.pathname + window.location.search);
      }
      if (!skipAfterNudge) {
        triggerMoodNudge(
          `Start aur ${exitedMode} ke baad mood mein kya difference aaya? Mood Mode mein select karein ✨`,
          8500,
        );
      }
    },
    [panelMode, triggerMoodNudge],
  );

  const handleNavigate = useCallback(
    (sectionId: string, tab?: WellnessTab) => {
      if (sectionId === 'workflow') {
        handleOpenFullChat('chat');
        return;
      }
      if (tab) {
        setWellnessTab(tab);
        const tabModeMap: Record<WellnessTab, 'Frequency' | 'Breathe' | 'Mood' | 'Habits'> = {
          frequency: 'Frequency',
          breathe: 'Breathe',
          mood: 'Mood',
          habits: 'Habits',
        };
        trackUsageMode(tabModeMap[tab]);
      } else if (sectionId === 'closing') {
        trackUsageMode('Safety');
      }
      const el = document.getElementById(sectionId);
      if (!el) return;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(el, { duration: 1.2 });
      } else {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [handleOpenFullChat],
  );

  const handleLaunchMoodAction = useCallback(
    (action: MoodAction) => {
      if (action.type === 'arena') {
        handleOpenArena();
        return;
      }
      if (action.type === 'voice') {
        launchVoiceWithMoodCheck();
        return;
      }
      if (action.type === 'clarity') {
        handleOpenFullChat('clarity');
        return;
      }
      if (action.type === 'chat') {
        handleOpenFullChat('chat', action.prompt);
        return;
      }
      if (action.type === 'tab') {
        if (action.freqId) setSuggestedFreqId(action.freqId);
        handleNavigate('showcase', action.tab);
      }
    },
    [handleOpenArena, launchVoiceWithMoodCheck, handleOpenFullChat, handleNavigate],
  );

  const handleOpenSanctuary = useCallback(
    (item: SanctuaryItem) => {
      if (item.openArena) {
        handleOpenArena();
        return;
      }
      if (item.openVoice) {
        launchVoiceWithMoodCheck();
        return;
      }
      if (item.openClarity) {
        handleOpenFullChat('clarity');
        return;
      }
      if (item.targetSection === 'workflow') {
        handleOpenFullChat('chat');
        return;
      }
      handleNavigate(item.targetSection, item.targetTab);
    },
    [handleNavigate, handleOpenFullChat, handleOpenArena, launchVoiceWithMoodCheck],
  );

  const handleOpenFeature = useCallback(
    (feat: FeatureHighlight) => {
      if (feat.openArena) {
        handleOpenArena();
        return;
      }
      if (feat.openVoice) {
        launchVoiceWithMoodCheck();
        return;
      }
      if (feat.openClarity) {
        handleOpenFullChat('clarity');
        return;
      }
      if (feat.targetSection === 'workflow') {
        handleOpenFullChat('chat');
        return;
      }
      handleNavigate(feat.targetSection, feat.targetTab);
    },
    [handleNavigate, handleOpenFullChat, handleOpenArena, launchVoiceWithMoodCheck],
  );

  // localStorage persistence handlers
  const handleUpdateConversations = useCallback(
    (next: Conversation[]) => {
      setConversations(next);
      if (saveChats) {
        safeSetItem('aurevia-convs', JSON.stringify(next.slice(0, 25)));
      }
    },
    [saveChats],
  );

  const handleToggleSaveChats = useCallback(
    (enabled: boolean) => {
      setSaveChats(enabled);
      safeSetItem('aurevia-save-chats', enabled ? 'true' : 'false');
      if (!enabled) safeRemoveItem('aurevia-convs');
      else safeSetItem('aurevia-convs', JSON.stringify(conversations.slice(0, 25)));
    },
    [conversations],
  );

  const handleNewConv = useCallback(() => {
    const c: Conversation = { id: `conv-${Date.now()}`, title: 'New Reflection', messages: [] };
    handleUpdateConversations([c, ...conversations]);
    setActiveConvId(c.id);
  }, [conversations, handleUpdateConversations]);

  const handleDeleteConv = useCallback(() => {
    const remaining = conversations.filter((c) => c.id !== activeConvId);
    const next = remaining.length
      ? remaining
      : [{ id: `conv-${Date.now()}`, title: 'New Reflection', messages: [] }];
    handleUpdateConversations(next);
    setActiveConvId(next[0].id);
  }, [activeConvId, conversations, handleUpdateConversations]);

  const handleUpdateHabits = useCallback((next: HabitItem[]) => {
    setHabits(next);
    safeSetItem('aurevia-habits', JSON.stringify(next));
  }, []);

  const handleExportData = useCallback(() => {
    const blob = new Blob(
      [JSON.stringify({ app: 'AUREVIA', conversations, moods, habits }, null, 2)],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aurevia-my-data.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Local data exported safely');
  }, [conversations, moods, habits, showToast]);

  const handleDeleteAllData = useCallback(() => {
    if (!window.confirm('Delete all local AUREVIA data?')) return;
    ['aurevia-convs', 'aurevia-moods', 'aurevia-habits'].forEach((k) => safeRemoveItem(k));
    const fresh: Conversation = { id: `conv-${Date.now()}`, title: 'New Reflection', messages: [] };
    setConversations([fresh]);
    setActiveConvId(fresh.id);
    setMoods([]);
    setHabits([]);
    showToast('All local data deleted');
  }, [showToast]);

  const handleFreqPlayingChange = useCallback((playing: boolean) => {
    freqPlayingRef.current = playing;
  }, []);

  return (
    <div className="relative min-h-screen w-full bg-[#070C17] text-[#F1F5F9]">
      {/* Full-screen fixed GPU WebGL insect/botanical swarm overlay (auto-falls back to 2D Canvas if WebGL unavailable) */}
      {!arenaOpen && (
        <SilentBoundary name="swarm-canvas">
          <SwarmCanvas
            entered={entered}
            insectType={insectType}
            onEngineReady={handleEngineReady}
          />
        </SilentBoundary>
      )}

      {/* Layered dark-theme botanical canvas overlay (active smoothly when mode === 'plants', works over /chat too) */}
      {!arenaOpen && (
        <SilentBoundary name="plants-overlay">
          <PlantsOverlayCanvas
            active={insectType === 'plants'}
            settings={swarmSettings}
            overChat={chatPageOpen}
          />
        </SilentBoundary>
      )}

      {/* Always-on lightweight mobile/tablet insect flight trails, edge companions & touch tap ripples */}
      {!arenaOpen && !chatPageOpen && (
        <SilentBoundary name="mobile-decor">
          <MobileInsectDecor mode={insectType} visible={entered} />
        </SilentBoundary>
      )}

      {/* 100vh AUREVIA Preloader Splash Overlay */}
      <Preloader visible={preloaderVisible} onEnter={handleEnter} />

      {/* Sticky Minimalist AUREVIA Navbar */}
      <Navbar
        visible={entered}
        aiStatus={aiStatus}
        bgmEnabled={bgmEnabled}
        bgmVolume={bgmVolume}
        onToggleBgm={handleToggleBgm}
        onBgmVolumeChange={handleBgmVolumeChange}
        onOpenVoice={launchVoiceWithMoodCheck}
        onOpenApiSettings={() => setApiSettingsOpen(true)}
        onOpenAnalytics={() => {
          setAnalyticsOpen(true);
          if (window.location.hash !== '#/stats') {
            window.history.pushState(null, '', '#/stats');
          }
        }}
        onOpenArena={handleOpenArena}
        onNavigate={handleNavigate}
      />

      {/* Five-Section Living Swarm AUREVIA Experience */}
      <main
        className={`relative z-10 transition-opacity duration-700 ${
          entered ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <HeroSection
          onNavigate={handleNavigate}
          onOpenVoice={launchVoiceWithMoodCheck}
          onOpenArena={handleOpenArena}
        />
        <InsectNoteBanner onOpenChat={() => handleOpenFullChat('chat')} onOpenArena={handleOpenArena} />
        <FeatureShowcase
          activeSanctuary={activeSanctuary}
          onSelectSanctuary={handleSelectSanctuary}
          onOpenSanctuary={handleOpenSanctuary}
          onOpenFeature={handleOpenFeature}
          onFeatureAccent={(hex) => engineRef.current?.setAccentColor(hex)}
          onNavigate={handleNavigate}
        />
        <WorkflowDemo
          panelMode={panelMode}
          aiSettings={aiSettings}
          onChangePanelMode={setPanelMode}
          onOpenFullChat={handleOpenFullChat}
          onDispatchStream={(src, lines) =>
            engineRef.current?.triggerWorkflowRun(src || [true, true, true], lines || 4)
          }
          onSetStreaming={(active) => engineRef.current?.setWorkflowLooping(active)}
          onCompletePulse={() => engineRef.current?.triggerWorkflowApprove()}
          onOpenVoice={launchVoiceWithMoodCheck}
          onOpenApiSettings={() => setApiSettingsOpen(true)}
          onToast={showToast}
          conversations={conversations}
          activeConvId={activeConvId}
          saveChats={saveChats}
          onToggleSaveChats={handleToggleSaveChats}
          onNewConv={handleNewConv}
          onSelectConv={setActiveConvId}
          onDeleteConv={handleDeleteConv}
          onUpdateConversations={handleUpdateConversations}
        />
        <ProductShowcase
          activeTab={wellnessTab}
          aiSettings={aiSettings}
          suggestedFreqId={suggestedFreqId}
          onConsumeSuggestedFreq={() => setSuggestedFreqId(null)}
          onLaunchMoodAction={handleLaunchMoodAction}
          onTabChange={setWellnessTab}
          onMoodAccent={(hex) => engineRef.current?.setAccentColor(hex)}
          onFreqPlayingChange={handleFreqPlayingChange}
          onToast={showToast}
          moods={moods}
          onUpdateMoods={handleUpdateMoods}
          habits={habits}
          onUpdateHabits={handleUpdateHabits}
        />
        <ClosingSection
          onExportData={handleExportData}
          onDeleteAllData={handleDeleteAllData}
          onOpenAnalytics={() => {
            setAnalyticsOpen(true);
            if (window.location.hash !== '#/stats') {
              window.history.pushState(null, '', '#/stats');
            }
          }}
          onNavigate={handleNavigate}
        />
      </main>

      {/* Dedicated Full-Page Chat Sanctuary & Clarity Flow */}
      <FullPageChat
        open={chatPageOpen}
        panelMode={panelMode}
        aiSettings={aiSettings}
        aiStatus={aiStatus}
        initialPrompt={chatInitialPrompt}
        onConsumeInitialPrompt={() => setChatInitialPrompt(null)}
        onChangePanelMode={setPanelMode}
        onClose={() => handleCloseFullChat(false)}
        onOpenVoice={launchVoiceWithMoodCheck}
        onOpenApiSettings={() => setApiSettingsOpen(true)}
        onOpenMoodCheckIn={() => {
          handleCloseFullChat(true);
          handleNavigate('showcase', 'mood');
        }}
        onQuickLogMood={(emoji, label) => {
          const entry: MoodEntry = {
            emoji,
            label,
            trigger: 'Post-chat check-in',
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          handleUpdateMoods([entry, ...moods].slice(0, 40));
          showToast(`Mood saved: ${emoji} ${label}`);
        }}
        onToast={showToast}
        conversations={conversations}
        activeConvId={activeConvId}
        saveChats={saveChats}
        onToggleSaveChats={handleToggleSaveChats}
        onNewConv={handleNewConv}
        onSelectConv={setActiveConvId}
        onDeleteConv={handleDeleteConv}
        onUpdateConversations={handleUpdateConversations}
      />

      {/* Unfiltered Voice Mode Modal */}
      <VoiceModal
        open={voiceOpen}
        aiSettings={aiSettings}
        onOpenMoodCheckIn={() => handleNavigate('showcase', 'mood')}
        onClose={closeVoiceWithMoodCheck}
      />

      {/* Universal 10-Emoji Mood Check-In + Adaptive Feature Guidance Popup */}
      <MoodPopupModal
        open={moodPopup.open}
        context={moodPopup.context}
        modeName={moodPopup.modeName}
        beforeMood={lastBeforeMoodRef.current}
        onSelect={handleSelectPopupMood}
        onLaunchAction={handleLaunchMoodAction}
        onSkip={handleSkipMoodPopup}
      />

      {/* Dedicated Fight with Enemy (Manhoos) Arena (#/arena) */}
      <StickmanArena
        open={arenaOpen}
        onClose={handleCloseArena}
        onOpenWellness={(sectionId, tab) => {
          handleCloseArena();
          window.setTimeout(() => handleNavigate(sectionId, tab), 120);
        }}
      />

      {/* Always-Visible Bottom-Left Gemini Logo + Elevated 3D Spinning Mood Sphere (z-85: stays visible OVER Mood Modal!) */}
      {!arenaOpen && (
        <FloatingMoodBadge
          visible={entered}
          currentMood={moods[0] || null}
          nudgeMessage={moodNudge}
          isSpinning={moodSphereSpinning}
          accentHex={activeSanctuary.accentHex}
          onClick={() => openMoodPopup('manual', 'AUREVIA')}
        />
      )}

      {/* Gemini Flash Free-Tier / Backend API Settings Modal */}
      <ApiSettingsModal
        open={apiSettingsOpen}
        settings={aiSettings}
        onSave={handleSaveAiSettings}
        onClose={() => setApiSettingsOpen(false)}
      />

      {/* Owner-Only Device & Session Duration Analytics Modal (#/stats) */}
      <AnalyticsModal
        open={analyticsOpen}
        aiSettings={aiSettings}
        onSwitchToLocal={() => {
          handleSaveAiSettings({ mode: 'local', customBackendUrl: '' });
        }}
        onClose={() => {
          setAnalyticsOpen(false);
          if (window.location.hash === '#/stats') {
            window.history.pushState(null, '', window.location.pathname + window.location.search);
          }
        }}
        onToast={showToast}
      />

      {/* Bottom-Right Floating Mode Switcher + Sub Settings (hidden inside Fight Arena) */}
      {!arenaOpen && (
        <InsectSwitcher
          value={insectType}
          settings={swarmSettings}
          compact={chatPageOpen}
          onChange={handleInsectChange}
          onSettingsChange={handleSwarmSettingsChange}
        />
      )}

      {/* Mode-aware Cursor Lure (Honeycomb for insects, 3D Water Drop for Plants; normal cursor inside Fight Arena) */}
      {!arenaOpen && (
        <SilentBoundary name="cursor-lure">
          <HoneycombCursor mode={insectType} />
        </SilentBoundary>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#F5C451]/40 bg-[#0E1626]/95 px-4 py-2 text-xs font-medium text-[#F5C451] shadow-xl backdrop-blur-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { SwarmCanvas } from './components/SwarmCanvas';
import { Preloader } from './components/Preloader';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { FeatureShowcase } from './components/FeatureShowcase';
import { WorkflowDemo } from './components/WorkflowDemo';
import { ProductShowcase } from './components/ProductShowcase';
import { ClosingSection } from './components/ClosingSection';
import { InsectSwitcher } from './components/InsectSwitcher';
import { HoneycombCursor } from './components/HoneycombCursor';
import { VoiceModal } from './components/VoiceModal';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { SANCTUARIES, type FeatureHighlight } from './data/aureviaContent';
import {
  checkAiHealth,
  loadAiSettings,
  saveAiSettings,
  type AiSettings,
  type AiStatusInfo,
} from './utils/aiClient';
import { AmbientMusicEngine } from './utils/audioEngine';
import type {
  Conversation,
  HabitItem,
  InsectType,
  MoodEntry,
  SanctuaryItem,
  ShapeId,
  SwarmEngineHandle,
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
    const raw = localStorage.getItem(key);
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

  const [preloaderVisible, setPreloaderVisible] = useState(true);
  const [entered, setEntered] = useState(false);
  const [insectType, setInsectType] = useState<InsectType>('ants');
  const [activeSanctuary, setActiveSanctuary] = useState<SanctuaryItem>(SANCTUARIES[0]);
  const [panelMode, setPanelMode] = useState<'chat' | 'clarity'>('chat');
  const [wellnessTab, setWellnessTab] = useState<WellnessTab>('frequency');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [apiSettingsOpen, setApiSettingsOpen] = useState(false);
  const [aiSettings, setAiSettings] = useState<AiSettings>(() => loadAiSettings());
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  // Live AI provider status (Gemini Flash / Local Backend / Hosted Render)
  const [aiStatus, setAiStatus] = useState<AiStatusInfo>({ state: 'waking', label: 'Checking…' });

  // Ambient music
  const [bgmEnabled, setBgmEnabled] = useState(() => localStorage.getItem('aurevia-bgm-enabled') === 'true');
  const [bgmVolume, setBgmVolume] = useState(() => {
    const n = Number(localStorage.getItem('aurevia-bgm-volume'));
    return Number.isFinite(n) && n > 0 && n <= 100 ? n : 45;
  });

  // Real localStorage data (same keys as original AUREVIA!)
  const [saveChats, setSaveChats] = useState(() => localStorage.getItem('aurevia-save-chats') !== 'false');
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const enabled = localStorage.getItem('aurevia-save-chats') !== 'false';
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

  // Ambient music lifecycle
  useEffect(() => {
    const engine = new AmbientMusicEngine(
      () =>
        Boolean(
          (typeof window.speechSynthesis !== 'undefined' && window.speechSynthesis.speaking) ||
            freqPlayingRef.current ||
            voiceOpenRef.current,
        ),
    );
    bgmRef.current = engine;
    return () => {
      engine.teardown();
      bgmRef.current = null;
    };
  }, []);

  const handleToggleBgm = useCallback(() => {
    setBgmEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('aurevia-bgm-enabled', next ? 'true' : 'false');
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
    localStorage.setItem('aurevia-bgm-volume', String(val));
    if (val > 0 && !bgmEnabled) {
      setBgmEnabled(true);
      localStorage.setItem('aurevia-bgm-enabled', 'true');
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
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    if (!entered) lenis.stop();

    const onLenisScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onLenisScroll);

    const tickerFn = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.off('scroll', onLenisScroll);
      gsap.ticker.remove(tickerFn);
      lenis.destroy();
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

  const handleEnter = useCallback(() => {
    engineRef.current?.triggerPreloaderEnter();
    setEntered(true);
    window.setTimeout(() => setPreloaderVisible(false), 760);
  }, []);

  const handleInsectChange = useCallback((type: InsectType) => {
    setInsectType(type);
    engineRef.current?.setInsectType(type);
  }, []);

  const handleSelectSanctuary = useCallback((item: SanctuaryItem) => {
    setActiveSanctuary(item);
    engineRef.current?.setAccentColor(item.accentHex);
  }, []);

  const handleNavigate = useCallback((sectionId: string, tab?: WellnessTab) => {
    if (tab) setWellnessTab(tab);
    const el = document.getElementById(sectionId);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { duration: 1.2 });
    } else {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleOpenSanctuary = useCallback(
    (item: SanctuaryItem) => {
      if (item.openVoice) {
        setVoiceOpen(true);
        return;
      }
      if (item.openClarity) {
        setPanelMode('clarity');
        handleNavigate('workflow');
        return;
      }
      if (item.targetSection === 'workflow') {
        setPanelMode('chat');
      }
      handleNavigate(item.targetSection, item.targetTab);
    },
    [handleNavigate],
  );

  const handleOpenFeature = useCallback(
    (feat: FeatureHighlight) => {
      if (feat.openVoice) {
        setVoiceOpen(true);
        return;
      }
      if (feat.openClarity) {
        setPanelMode('clarity');
        handleNavigate('workflow');
        return;
      }
      if (feat.targetSection === 'workflow') {
        setPanelMode('chat');
      }
      handleNavigate(feat.targetSection, feat.targetTab);
    },
    [handleNavigate],
  );

  // localStorage persistence handlers
  const handleUpdateConversations = useCallback(
    (next: Conversation[]) => {
      setConversations(next);
      if (saveChats) {
        localStorage.setItem('aurevia-convs', JSON.stringify(next.slice(0, 25)));
      }
    },
    [saveChats],
  );

  const handleToggleSaveChats = useCallback(
    (enabled: boolean) => {
      setSaveChats(enabled);
      localStorage.setItem('aurevia-save-chats', enabled ? 'true' : 'false');
      if (!enabled) localStorage.removeItem('aurevia-convs');
      else localStorage.setItem('aurevia-convs', JSON.stringify(conversations.slice(0, 25)));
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

  const handleUpdateMoods = useCallback((next: MoodEntry[]) => {
    setMoods(next);
    localStorage.setItem('aurevia-moods', JSON.stringify(next));
  }, []);

  const handleUpdateHabits = useCallback((next: HabitItem[]) => {
    setHabits(next);
    localStorage.setItem('aurevia-habits', JSON.stringify(next));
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
    ['aurevia-convs', 'aurevia-moods', 'aurevia-habits'].forEach((k) => localStorage.removeItem(k));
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
      {/* Full-screen fixed GPU WebGL insect swarm overlay (z-20, pointer-events: none) */}
      <SwarmCanvas onEngineReady={handleEngineReady} />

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
        onOpenVoice={() => setVoiceOpen(true)}
        onOpenApiSettings={() => setApiSettingsOpen(true)}
        onNavigate={handleNavigate}
      />

      {/* Five-Section Living Swarm AUREVIA Experience */}
      <main
        className={`relative z-10 transition-opacity duration-700 ${
          entered ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <HeroSection onNavigate={handleNavigate} />
        <FeatureShowcase
          activeSanctuary={activeSanctuary}
          onSelectSanctuary={handleSelectSanctuary}
          onOpenSanctuary={handleOpenSanctuary}
          onOpenFeature={handleOpenFeature}
          onNavigate={handleNavigate}
        />
        <WorkflowDemo
          panelMode={panelMode}
          aiSettings={aiSettings}
          onChangePanelMode={setPanelMode}
          onDispatchStream={(src, lines) =>
            engineRef.current?.triggerWorkflowRun(src || [true, true, true], lines || 4)
          }
          onCompletePulse={() => engineRef.current?.triggerWorkflowApprove()}
          onOpenVoice={() => setVoiceOpen(true)}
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
          onNavigate={handleNavigate}
        />
      </main>

      {/* Unfiltered Voice Mode Modal */}
      <VoiceModal open={voiceOpen} aiSettings={aiSettings} onClose={() => setVoiceOpen(false)} />

      {/* Gemini Flash Free-Tier / Backend API Settings Modal */}
      <ApiSettingsModal
        open={apiSettingsOpen}
        settings={aiSettings}
        onSave={handleSaveAiSettings}
        onClose={() => setApiSettingsOpen(false)}
      />

      {/* Bottom-Right Floating Live Species Pill Switcher */}
      <InsectSwitcher value={insectType} onChange={handleInsectChange} />

      {/* Realistic Golden Honeycomb Cursor Lure (desktop fine-pointer) */}
      <HoneycombCursor />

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

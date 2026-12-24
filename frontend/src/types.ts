export type InsectType = 'ants' | 'beetles' | 'fireflies' | 'bees' | 'mixed' | 'plants';

export interface SwarmSettings {
  density: number; // 0.3..1.4
  speed: number;   // 0.4..1.8
  glow: number;    // 0.35..1.5
}

export type ShapeId =
  | 'preloader'
  | 'hero'
  | 'features'
  | 'workflow'
  | 'showcase'
  | 'closing';

export type ChatLanguage = 'english' | 'hinglish' | 'hindi';

export type WellnessTab = 'frequency' | 'breathe' | 'mood' | 'habits';

export interface SanctuaryItem {
  id: string;
  label: string;
  zone: string;
  title: string;
  description: string;
  ctaLabel: string;
  targetSection: 'workflow' | 'showcase' | 'closing';
  targetTab?: WellnessTab;
  openVoice?: boolean;
  openClarity?: boolean;
  openArena?: boolean;
  accentHex: string;
  icon: 'message' | 'sparkles' | 'wind' | 'waves' | 'smile' | 'sprout' | 'mic' | 'shield' | 'swords';
}

export interface FrequencyPreset {
  id: string;
  emoji: string;
  title: string;
  tag: string;
  hzLabel: string;
  base: number;
  beat: number;
  mins: number;
  desc: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
  isCrisis?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
}

export interface MoodEntry {
  emoji: string;
  label: string;
  trigger: string;
  time: string;
}

export interface HabitItem {
  text: string;
  done: boolean;
}

export interface SwarmEngineHandle {
  setInsectType: (type: InsectType) => void;
  setSwarmSettings: (settings: SwarmSettings) => void;
  setAccentColor: (hex: string) => void;
  triggerPreloaderEnter: () => void;
  triggerWorkflowRun: (activeSources: [boolean, boolean, boolean], lineCount: number) => void;
  setWorkflowLooping: (looping: boolean) => void;
  triggerWorkflowApprove: () => void;
  setSectionState: (from: ShapeId, to: ShapeId, progress: number, velocity: number) => void;
  setActiveSection: (shape: ShapeId) => void;
  updateAnchors: () => void;
}

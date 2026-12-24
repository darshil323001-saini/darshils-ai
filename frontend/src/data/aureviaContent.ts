import type { FrequencyPreset, InsectType, SanctuaryItem } from '../types';

export const API_BASE = 'https://darshils-ai.onrender.com';

export const INSECT_OPTIONS: { id: InsectType; label: string }[] = [
  { id: 'ants', label: 'Ants' },
  { id: 'beetles', label: 'Beetles' },
  { id: 'fireflies', label: 'Fireflies' },
  { id: 'bees', label: 'Bees' },
  { id: 'mixed', label: 'Mixed' },
  { id: 'plants', label: 'Plants' },
];

export interface MoodOption {
  emoji: string;
  label: string;
  meaning: string;
  color: string;
  accentHex: string;
}

export const MOOD_OPTIONS: MoodOption[] = [
  { emoji: '😊', label: 'Happy', meaning: 'Khush / Accha feel', color: '#F5C451', accentHex: '#F5C451' },
  { emoji: '😌', label: 'Calm', meaning: 'Shant & relaxed', color: '#34D399', accentHex: '#34D399' },
  { emoji: '😐', label: 'Neutral', meaning: 'Theek-thaak / Normal', color: '#94A3B8', accentHex: '#94A3B8' },
  { emoji: '😔', label: 'Sad', meaning: 'Udaas / Mann bhaari', color: '#60A5FA', accentHex: '#60A5FA' },
  { emoji: '🤯', label: 'Overthinking', meaning: 'Dimaag ruk nahi raha', color: '#A78BFA', accentHex: '#A78BFA' },
  { emoji: '😰', label: 'Stressed', meaning: 'Pressure & tension', color: '#FB923C', accentHex: '#FB923C' },
  { emoji: '😡', label: 'Angry', meaning: 'Gussa / Frustration', color: '#F87171', accentHex: '#F87171' },
  { emoji: '😟', label: 'Anxious', meaning: 'Ghabrahat / Bechaini', color: '#FBBF24', accentHex: '#FBBF24' },
  { emoji: '😴', label: 'Tired', meaning: 'Thaka hua / Low energy', color: '#818CF8', accentHex: '#818CF8' },
  { emoji: '🫂', label: 'Lonely', meaning: 'Akela feel ho raha hai', color: '#F472B6', accentHex: '#F472B6' },
];

export const ROTATING_SUBTITLES = [
  'Overthinking Relief',
  'Judgment-Free Listening',
  'Mindful Clarity',
  'Emotional Understanding',
  'A Space to Be Yourself',
];

export const SUGGESTED_PROMPTS = [
  {
    id: 'overthinking',
    tag: 'OVERTHINKING',
    text: "I can't stop overthinking",
    summary: 'Untangle racing thought loops gently with grounded perspective.',
    activeSources: [true, true, true] as [boolean, boolean, boolean],
  },
  {
    id: 'studies',
    tag: 'ACADEMIC STRESS',
    text: 'I feel stressed about studies',
    summary: 'Break exam overwhelm into one calm, manageable next step.',
    activeSources: [true, true, true] as [boolean, boolean, boolean],
  },
  {
    id: 'lonely',
    tag: 'EMOTIONAL CARE',
    text: 'I feel low and lonely today',
    summary: 'A warm, judgment-free reflection space when the day feels heavy.',
    activeSources: [true, true, true] as [boolean, boolean, boolean],
  },
];

export const SANCTUARIES: SanctuaryItem[] = [
  {
    id: 'mood',
    label: 'Mood',
    zone: 'Zone 01 • Start & End Here',
    title: 'Mood Check-In',
    description:
      'Start by checking how you feel right now—and check again after chatting. Log 5 daily moods privately on your device, shift the swarm atmosphere, or request a calm AI reflection.',
    ctaLabel: 'Check My Mood Now',
    targetSection: 'showcase',
    targetTab: 'mood',
    accentHex: '#A78BFA',
    icon: 'smile',
  },
  {
    id: 'chat',
    label: 'Chat',
    zone: 'Zone 02 • Live AI Reflection',
    title: 'Chat Sanctuary',
    description:
      'Judgment-free AI conversation in English, Hinglish, or Hindi with local history, save toggle, copy, listen (TTS), stop/retry, and built-in crisis guardrails.',
    ctaLabel: 'Open Chat Sanctuary',
    targetSection: 'workflow',
    accentHex: '#F5C451',
    icon: 'message',
  },
  {
    id: 'clarity',
    label: 'Clarity',
    zone: 'Zone 03 • 4-Step CBT Flow',
    title: 'Clarity Cave',
    description:
      '4 gentle structured questions (Situation → Thoughts → Perspective → Next Step) to break overthinking loops and send straight into AI reflection.',
    ctaLabel: 'Start 4-Step Flow',
    targetSection: 'workflow',
    openClarity: true,
    accentHex: '#38BDF8',
    icon: 'sparkles',
  },
  {
    id: 'breathe',
    label: 'Breathe',
    zone: 'Zone 04 • Offline Pacing',
    title: 'Breathe Garden',
    description:
      'Guided animated breathing (Gentle 4-6, 4-4-6 Calm, 4-4-4-4 Box) plus 3-2-1 sensory room grounding. Never force breath-holding.',
    ctaLabel: 'Open Breathe Garden',
    targetSection: 'showcase',
    targetTab: 'breathe',
    accentHex: '#34D399',
    icon: 'wind',
  },
  {
    id: 'frequency',
    label: 'Frequency',
    zone: 'Zone 05 • Offline Web Audio',
    title: 'Frequency Lake',
    description:
      '12 interactive 3D flip cards of Tesla binaural beats paired with live waveform visualizer, timer (5–20m), and Soft Rain / Ocean / Brown Noise.',
    ctaLabel: 'Open Frequency Lake',
    targetSection: 'showcase',
    targetTab: 'frequency',
    accentHex: '#60A5FA',
    icon: 'waves',
  },
  {
    id: 'habits',
    label: 'Habits',
    zone: 'Zone 06 • Zero-Guilt Steps',
    title: 'Daily Habits',
    description:
      'Tiny, gentle daily intentions with quick adds and an SVG progress ring—zero guilt, zero streak pressure, 100% stored in your browser.',
    ctaLabel: 'Open Daily Habits',
    targetSection: 'showcase',
    targetTab: 'habits',
    accentHex: '#2DD4BF',
    icon: 'sprout',
  },
  {
    id: 'voice',
    label: 'Voice',
    zone: 'Zone 07 • Hands-Free Audio',
    title: 'Unfiltered Voice Mode',
    description:
      'Speak naturally inside the ocean-ripple voice modal using browser Speech Recognition, spoken replies, pause controls, and crisis detection.',
    ctaLabel: 'Launch Voice Mode',
    targetSection: 'workflow',
    openVoice: true,
    accentHex: '#FB923C',
    icon: 'mic',
  },
  {
    id: 'arena',
    label: 'Manhoos',
    zone: 'Zone 08 • Playful Anger Relief',
    title: 'Fight with Enemy (Manhoos)',
    description:
      'Kisi baat par gussa aa raha hai ya kisi ne din kharab kar diya? Real life mein stress rakhne ke bajay usse "Hamari Musibat" ka custom naam dein aur 2.5D arena mein apni bhadaas safely nikaalein.',
    ctaLabel: 'Play Fight with Enemy (Manhoos)',
    targetSection: 'workflow',
    openArena: true,
    accentHex: '#FB7185',
    icon: 'swords',
  },
  {
    id: 'safety',
    label: 'Safety',
    zone: 'Zone 09 • Trust & Helplines',
    title: 'Privacy & Safety',
    description:
      'Anonymous by default—no sign-up. One-click JSON export, full local delete, and instant 24/7 crisis resources (112, Tele-MANAS 14416, KIRAN).',
    ctaLabel: 'View Privacy & Helplines',
    targetSection: 'closing',
    accentHex: '#F472B6',
    icon: 'shield',
  },
];

export interface FeatureHighlight {
  num: string;
  title: string;
  badge: string;
  badgeColor: string;
  summary: string;
  detail: string;
  targetSection: 'workflow' | 'showcase' | 'closing';
  targetTab?: 'frequency' | 'breathe' | 'mood' | 'habits';
  openVoice?: boolean;
  openClarity?: boolean;
  openArena?: boolean;
}

export const ALL_FEATURES: FeatureHighlight[] = [
  {
    num: '01',
    title: 'Mood Check-In & Trends',
    badge: 'START HERE',
    badgeColor: '#A78BFA',
    summary: 'Check your mood when you enter—and again after chatting.',
    detail: 'Private local tracking, visual swarm shift & AI reflection.',
    targetSection: 'showcase',
    targetTab: 'mood',
  },
  {
    num: '02',
    title: 'AI Chat Sanctuary',
    badge: 'LIVE AI',
    badgeColor: '#F5C451',
    summary: 'Judgment-free reflection in English, Hinglish & Hindi.',
    detail: 'Full-page chat, natural Indian voice, copy, stop & retry.',
    targetSection: 'workflow',
  },
  {
    num: '03',
    title: '4-Step Clarity Cave',
    badge: 'CBT FLOW',
    badgeColor: '#38BDF8',
    summary: 'Situation → Thoughts → Perspective → Realistic next step.',
    detail: 'Guided reframing that sends straight into AI chat.',
    targetSection: 'workflow',
    openClarity: true,
  },
  {
    num: '04',
    title: 'Frequency Lake (12 Beats)',
    badge: 'OFFLINE',
    badgeColor: '#60A5FA',
    summary: 'Tesla binaural beats + Rain, Ocean & Brown Noise.',
    detail: '12 3D flip cards, mood matcher, waveform & timer.',
    targetSection: 'showcase',
    targetTab: 'frequency',
  },
  {
    num: '05',
    title: 'Breathe & 3-2-1 Ground',
    badge: 'OFFLINE',
    badgeColor: '#34D399',
    summary: 'Gentle 4-6, 4-4-6 Calm & 4-4-4-4 Box breathing.',
    detail: 'Includes sensory 3-2-1 room grounding exercise.',
    targetSection: 'showcase',
    targetTab: 'breathe',
  },
  {
    num: '06',
    title: 'Zero-Guilt Daily Habits',
    badge: 'PRIVATE',
    badgeColor: '#2DD4BF',
    summary: 'Simple habits at your own pace with no streak stress.',
    detail: 'Quick-add intentions and animated SVG progress ring.',
    targetSection: 'showcase',
    targetTab: 'habits',
  },
  {
    num: '07',
    title: 'Unfiltered Voice Mode',
    badge: 'VOICE',
    badgeColor: '#FB923C',
    summary: 'Hands-free spoken reflection with ocean ripple visual.',
    detail: 'Live SpeechRecognition + spoken replies + crisis guard.',
    targetSection: 'workflow',
    openVoice: true,
  },
  {
    num: '08',
    title: 'Ambient Music Engine',
    badge: 'AUDIO',
    badgeColor: '#F5C451',
    summary: 'Warm synth pads, ocean texture & soft piano notes.',
    detail: 'Toggle in navbar anytime — auto-ducks during speech.',
    targetSection: 'showcase',
    targetTab: 'frequency',
  },
  {
    num: '09',
    title: 'Fight with Enemy (Manhoos)',
    badge: 'ANGER RELIEF',
    badgeColor: '#FB7185',
    summary: 'Gussa ya din kharab hua? Apni tension ko "Hamari Musibat" ka custom naam dein aur arena mein safely stress release karein.',
    detail: '2.5D Stickman battle • 4 weapons (Katana, Staff, Twin Blades, Fists) • Rain Dojo & Ember Rooftop.',
    targetSection: 'workflow',
    openArena: true,
  },
  {
    num: '10',
    title: 'Privacy & 24/7 Safety',
    badge: 'SAFETY',
    badgeColor: '#F472B6',
    summary: 'No login, localStorage-only, export/delete anytime.',
    detail: 'Auto crisis filter: 112 • Tele-MANAS 14416 • KIRAN.',
    targetSection: 'closing',
  },
];

export const FREQ_DATA: FrequencyPreset[] = [
  { id: 'overthinking', emoji: '🤯', title: 'Overthinking', tag: 'Racing thoughts', hzLabel: '10 Hz Alpha', base: 200, beat: 10, mins: 10, desc: 'Slows racing thought loops into calm clarity.' },
  { id: 'anger', emoji: '😡', title: 'Anger', tag: 'Frustration', hzLabel: '6 Hz Theta • 396 Hz', base: 396, beat: 6, mins: 8, desc: 'Cools emotional intensity.' },
  { id: 'study', emoji: '🎯', title: 'Study Focus', tag: 'Exams & work', hzLabel: '40 Hz Gamma', base: 220, beat: 40, mins: 15, desc: 'Boosts sharp focus & retention.' },
  { id: 'anxiety', emoji: '😰', title: 'Anxiety', tag: 'Restless', hzLabel: '4.5 Hz Theta • 432 Hz', base: 432, beat: 4.5, mins: 10, desc: 'Grounds an anxious nervous system.' },
  { id: 'procrastination', emoji: '🦥', title: 'Procrastination', tag: 'Stuck', hzLabel: '18 Hz Beta', base: 210, beat: 18, mins: 10, desc: 'Activates mental energy to start.' },
  { id: 'low', emoji: '😔', title: 'Low Mood', tag: 'Sad or lonely', hzLabel: '528 Hz • 8 Hz Alpha', base: 528, beat: 8, mins: 10, desc: 'Brings gentle soothing lightness.' },
  { id: 'sleep', emoji: '😴', title: 'Deep Sleep', tag: 'Night', hzLabel: '2 Hz Delta', base: 140, beat: 2, mins: 20, desc: 'Prepares your brain for deep sleep.' },
  { id: 'fatigue', emoji: '🔋', title: 'Mental Fatigue', tag: 'Drained', hzLabel: '12 Hz Low Beta', base: 200, beat: 12, mins: 8, desc: 'Quick mental reset.' },
  { id: 'creativity', emoji: '💡', title: 'Creativity', tag: 'Fresh ideas', hzLabel: '7.83 Hz Schumann', base: 180, beat: 7.83, mins: 15, desc: 'Opens calm creative flow.' },
  { id: 'meditation', emoji: '🧘', title: 'Meditation', tag: 'Stillness', hzLabel: '5 Hz Theta', base: 174, beat: 5, mins: 15, desc: 'Deepens quiet awareness.' },
  { id: 'doubt', emoji: '🛡️', title: 'Self-Doubt', tag: 'Insecurity', hzLabel: '396 Hz • 10 Hz Alpha', base: 396, beat: 10, mins: 10, desc: 'Builds steady confidence.' },
  { id: 'unwind', emoji: '🌆', title: 'Unwind', tag: 'Daily stress', hzLabel: '8 Hz Alpha', base: 190, beat: 8, mins: 10, desc: 'Melts away daily stress.' },
];

export const BREATH_PATTERNS = {
  gentle: {
    label: 'Gentle 4-6',
    subtitle: 'Gentle 4s Inhale • 6s Exhale (No Hold)',
    steps: [
      { phase: 'Inhale', duration: 4000, scale: 1.28 },
      { phase: 'Exhale', duration: 6000, scale: 0.96 },
    ],
  },
  '4-4-6': {
    label: '4-4-6 Calm',
    subtitle: '4s Inhale • 4s Hold • 6s Exhale',
    steps: [
      { phase: 'Inhale', duration: 4000, scale: 1.3 },
      { phase: 'Hold', duration: 4000, scale: 1.3 },
      { phase: 'Exhale', duration: 6000, scale: 0.96 },
    ],
  },
  box: {
    label: '4-4-4-4 Box',
    subtitle: '4s Inhale • 4s Hold • 4s Exhale • 4s Hold',
    steps: [
      { phase: 'Inhale', duration: 4000, scale: 1.3 },
      { phase: 'Hold', duration: 4000, scale: 1.3 },
      { phase: 'Exhale', duration: 4000, scale: 0.96 },
      { phase: 'Hold', duration: 4000, scale: 0.96 },
    ],
  },
} as const;

export const QUICK_HABITS = [
  '10 min walk',
  '2 min slow breathing',
  'No phone 20 min before sleep',
];

export const CRISIS_PATTERNS = [
  /\b(suicide|suicidal|kill myself|end my life|want to die|hurt myself|self[- ]?harm|cut myself|overdose)\b/i,
  /(marna chahta|marna chahti|khud ko maar|zindagi khatam|aatmahatya|jeena nahi chahta)/i,
];

export function isCrisisMessage(text: string): boolean {
  return CRISIS_PATTERNS.some((rx) => rx.test(text || ''));
}

export const CRISIS_RESPONSE_TEXT =
  `Your safety matters most. **AUREVIA is an AI tool and cannot provide emergency help.**\n\nPlease reach out right now:\n- **India Emergency:** 112\n- **Tele-MANAS (24/7 Free):** 14416 / 1800-891-4416\n- **KIRAN Helpline:** 1800-599-0019\n- **Global:** findahelpline.com`;

export const CLARITY_STEPS = [
  {
    step: 1,
    kicker: 'Step 1 of 4 • Understand the Situation',
    question: 'What happened, or what is weighing on you right now?',
    placeholder: 'e.g., My exams are next week and I feel behind...',
  },
  {
    step: 2,
    kicker: 'Step 2 of 4 • Thoughts & Feelings',
    question: 'What recurring thoughts or emotions are showing up?',
    placeholder: 'e.g., I feel anxious and keep thinking I will fail...',
  },
  {
    step: 3,
    kicker: 'Step 3 of 4 • Alternative Perspective',
    question: 'Without dismissing your feelings, what else might be true?',
    placeholder: "e.g., It's normal to feel stressed, and I still have time...",
  },
  {
    step: 4,
    kicker: 'Step 4 of 4 • One Realistic Next Step',
    question: 'What is one small, realistic step you could try next?',
    placeholder: 'e.g., Review one chapter for 25 minutes, then rest...',
  },
];

export const HELPLINES = [
  { label: 'India Emergency Services', value: '112' },
  { label: 'Tele-MANAS (Govt. of India, 24/7 Free)', value: '14416 / 1800-891-4416' },
  { label: 'KIRAN Mental Health Helpline', value: '1800-599-0019' },
  { label: 'Vandrevala Foundation', value: '+91 9999 666 555' },
  { label: 'USA / Canada', value: '988' },
];

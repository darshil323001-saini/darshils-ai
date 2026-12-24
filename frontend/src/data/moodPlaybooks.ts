import type { WellnessTab } from '../types';

export type MoodAction =
  | { type: 'tab'; tab: WellnessTab; freqId?: string }
  | { type: 'chat'; prompt?: string }
  | { type: 'clarity' }
  | { type: 'voice' }
  | { type: 'arena' };

export type MoodStepIcon =
  | 'wind'
  | 'swords'
  | 'waves'
  | 'sparkles'
  | 'message'
  | 'mic'
  | 'sprout';

export interface MoodPlaybookStep {
  stage: string;
  featureName: string;
  hint: string;
  cta: string;
  accentHex: string;
  icon: MoodStepIcon;
  action: MoodAction;
}

export interface MoodPlaybook {
  label: string;
  headline: string;
  scienceNote: string;
  steps: [MoodPlaybookStep, MoodPlaybookStep, MoodPlaybookStep];
}

/**
 * Evidence-informed Mood -> Feature sequence across all 10 AUREVIA moods.
 * Grounded in affective regulation science (circumplex arousal downshifting,
 * CBT cognitive reframing, Polyvagal breathing/grounding, sensory auditory pacing,
 * and safe symbolic discharge AFTER physiological calming rather than raw spiking).
 */
export const MOOD_PLAYBOOKS: Record<string, MoodPlaybook> = {
  Angry: {
    label: 'Angry',
    headline: 'Pehle gussa shaant karo — phir safely stress nikaalo',
    scienceNote:
      'High-arousal anger mein seedha fight ya react karne se tension badhti hai. Pehle slow exhale se heart rate neeche laao, phir playful arena mein bhadaas nikaalo.',
    steps: [
      {
        stage: 'STEP 1 • PEHLE SHAANT HO',
        featureName: 'Breathe Garden (Gentle 4-6)',
        hint: 'Sirf 60 sec lambi exhale karo — dimaag aur heart rate instantly cool down honge.',
        cta: 'Start Breathing',
        accentHex: '#34D399',
        icon: 'wind',
        action: { type: 'tab', tab: 'breathe' },
      },
      {
        stage: 'STEP 2 • PHIR BHADAAS NIKAALO',
        featureName: 'Fight with Enemy (Manhoos)',
        hint: 'Jis par gussa aa raha hai use "Hamari Musibat" naam do aur safely match khelkar tension discharge karo.',
        cta: 'Open Arena',
        accentHex: '#FB7185',
        icon: 'swords',
        action: { type: 'arena' },
      },
      {
        stage: 'STEP 3 • FINAL COOL DOWN',
        featureName: 'Frequency Lake (Anger • 396 Hz)',
        hint: '6 Hz Theta sound ke saath 5 min rest lo taaki mood poori tarah steady aur fresh ho jaye.',
        cta: 'Play 396 Hz',
        accentHex: '#60A5FA',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'anger' },
      },
    ],
  },

  Overthinking: {
    label: 'Overthinking',
    headline: 'Pehle game se loop todo — phir clear mind se socho',
    scienceNote:
      'Active timing aur reflexes wali gameplay (visuospatial focus) dimaag ke "what-if" rumination loops ko turant interrupt karti hai. Uske baad Clarity Cave 2x zyada effective hota hai.',
    steps: [
      {
        stage: 'STEP 1 • LOOP INTERRUPT',
        featureName: 'Fight with Enemy (Manhoos)',
        hint: '2 min action & combos par focus karo — overthinking auto-pause ho jayegi (apni tension ko enemy ka naam do!).',
        cta: 'Break Loop',
        accentHex: '#FB7185',
        icon: 'swords',
        action: { type: 'arena' },
      },
      {
        stage: 'STEP 2 • CLEAR THINKING',
        featureName: '4-Step Clarity Cave',
        hint: 'Loop tootne ke baad Situation → Thoughts → Perspective → 1 realistic step mein sort karo.',
        cta: 'Start Clarity Flow',
        accentHex: '#38BDF8',
        icon: 'sparkles',
        action: { type: 'clarity' },
      },
      {
        stage: 'STEP 3 • DIMAAG SLOW KARO',
        featureName: 'Frequency Lake (10 Hz Alpha)',
        hint: 'Overthinking beat mind ko calm Alpha focus state par settle karta hai.',
        cta: 'Play 10 Hz Alpha',
        accentHex: '#60A5FA',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'overthinking' },
      },
    ],
  },

  Stressed: {
    label: 'Stressed',
    headline: 'Pehle pressure release karo — phir 1 chhota step lo',
    scienceNote:
      'Stress mein body tight hoti hai aur mind tunnel-vision mein chala jata hai. Pehle 4-4-6 breath se tension ghatao, phir playful match se mood reset karke Clarity Flow par aao.',
    steps: [
      {
        stage: 'STEP 1 • BODY RELAX KARO',
        featureName: 'Breathe Garden (4-4-6 Calm)',
        hint: 'Kandhe dheele chhodo aur 4-4-6 breathing se nervous system ka pressure kam karo.',
        cta: 'Calm Breath',
        accentHex: '#34D399',
        icon: 'wind',
        action: { type: 'tab', tab: 'breathe' },
      },
      {
        stage: 'STEP 2 • PLAYFUL RESET',
        featureName: 'Fight with Enemy (Manhoos)',
        hint: 'Exam/kaam ke stress ko "Hamari Musibat" ka naam do — 1 quick match se mind turant fresh hoga.',
        cta: 'Release Stress',
        accentHex: '#FB7185',
        icon: 'swords',
        action: { type: 'arena' },
      },
      {
        stage: 'STEP 3 • LOAD SORT KARO',
        featureName: '4-Step Clarity Cave',
        hint: 'Ab fresh dimaag se poore pressure ko sirf 1 doable next step mein convert karo.',
        cta: 'Open Clarity',
        accentHex: '#38BDF8',
        icon: 'sparkles',
        action: { type: 'clarity' },
      },
    ],
  },

  Anxious: {
    label: 'Anxious',
    headline: 'Bechaini ko ground karke safe present mein wapas aao',
    scienceNote:
      'Anxiety future threat par bhaagti hai. Sensory 3-2-1 grounding aur low Theta audio dimaag ko turant "abhi safe hai" signal bhejte hain.',
    steps: [
      {
        stage: 'STEP 1 • GROUND RIGHT NOW',
        featureName: 'Breathe & 3-2-1 Grounding',
        hint: 'Gentle 4-6 (no breath hold!) + room grounding se ghabrahat seconds mein settle hoti hai.',
        cta: 'Ground Now',
        accentHex: '#34D399',
        icon: 'wind',
        action: { type: 'tab', tab: 'breathe' },
      },
      {
        stage: 'STEP 2 • NERVOUS SYSTEM RESET',
        featureName: 'Frequency Lake (4.5 Hz Theta)',
        hint: '432 Hz • 4.5 Hz Theta soothing sound restlessness ko shaant karta hai.',
        cta: 'Play 432 Hz',
        accentHex: '#60A5FA',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'anxiety' },
      },
      {
        stage: 'STEP 3 • BOL KAR HALKA HO',
        featureName: 'Unfiltered Voice Mode',
        hint: 'Agar typing bhaari lag rahi hai to seedha bol kar apna mann halka kar lo.',
        cta: 'Start Voice',
        accentHex: '#FB923C',
        icon: 'mic',
        action: { type: 'voice' },
      },
    ],
  },

  Sad: {
    label: 'Sad',
    headline: 'Fake positivity nahi — gentle warmth aur sunne wala space',
    scienceNote:
      'Udaasi mein zabardasti khush hone se behtar hai feeling ko validate karna, phir soft sound aur chhote self-care step se halkapan laana.',
    steps: [
      {
        stage: 'STEP 1 • DIL KI BAAT BOLO',
        featureName: 'Chat Sanctuary',
        hint: 'English, Hinglish ya हिंदी mein bina kisi judge ke jo mann mein hai likh do.',
        cta: 'Talk Gently',
        accentHex: '#F5C451',
        icon: 'message',
        action: { type: 'chat', prompt: 'I feel low and heavy today. Just listen warmly without rushing me.' },
      },
      {
        stage: 'STEP 2 • SOFT LIFT',
        featureName: 'Frequency Lake (Low Mood • 528 Hz)',
        hint: '528 Hz + 8 Hz Alpha warm frequency gentle lightness aur sukoon deta hai.',
        cta: 'Play 528 Hz',
        accentHex: '#60A5FA',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'low' },
      },
      {
        stage: 'STEP 3 • KIND TINY STEP',
        featureName: 'Zero-Guilt Daily Habits',
        hint: 'Bas 1 soft self-care step chuno — paani peena, walk, ya screen break.',
        cta: 'Open Habits',
        accentHex: '#2DD4BF',
        icon: 'sprout',
        action: { type: 'tab', tab: 'habits' },
      },
    ],
  },

  Lonely: {
    label: 'Lonely',
    headline: 'Pehle warm baat se mann halka karo — phir playful distraction lo',
    scienceNote:
      'Akelepan mein pehle human-like voice/chat warmth zaroori hai; uske baad ek energetic game khali/bored mind ko positively engage karta hai.',
    steps: [
      {
        stage: 'STEP 1 • VOICE CONVERSATION',
        featureName: 'Unfiltered Voice Mode',
        hint: 'Baat karo aur natural Indian voice mein warm reply suno — akela feel kam hoga.',
        cta: 'Open Voice',
        accentHex: '#FB923C',
        icon: 'mic',
        action: { type: 'voice' },
      },
      {
        stage: 'STEP 2 • OPEN REFLECTION',
        featureName: 'Chat Sanctuary',
        hint: 'Jo baat kisi dost ko kehna mushkil lag raha ho, yahan aaraam se share karo.',
        cta: 'Open Chat',
        accentHex: '#F5C451',
        icon: 'message',
        action: { type: 'chat', prompt: 'I am feeling lonely today. Keep me company with a warm, grounded conversation.' },
      },
      {
        stage: 'STEP 3 • HEALTHY DISTRACTION',
        featureName: 'Fight with Enemy (Manhoos)',
        hint: 'Mann thoda halka ho jaye to ek fun match khelkar bored/empty feel se bahar niklo!',
        cta: 'Play Quick Match',
        accentHex: '#FB7185',
        icon: 'swords',
        action: { type: 'arena' },
      },
    ],
  },

  Tired: {
    label: 'Tired',
    headline: 'Aaj pressure nahi — battery recharge karne ka time hai',
    scienceNote:
      'Thake hue brain par heavy thinking daalne se burnout badhta hai. Low-demand passive audio aur gentle exhale recovery ko fast karte hain.',
    steps: [
      {
        stage: 'STEP 1 • PASSIVE RECHARGE',
        featureName: 'Frequency Lake (Mental Fatigue • 12 Hz)',
        hint: 'Aankhein band karke sirf 5–8 min suno — zero effort mental reset.',
        cta: 'Play Reset Beat',
        accentHex: '#60A5FA',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'fatigue' },
      },
      {
        stage: 'STEP 2 • SOFT EXHALE',
        featureName: 'Breathe Garden (Gentle 4-6)',
        hint: 'Aaraam se 5–6 slow breaths lo taaki body fatigue release ho.',
        cta: 'Gentle Breath',
        accentHex: '#34D399',
        icon: 'wind',
        action: { type: 'tab', tab: 'breathe' },
      },
      {
        stage: 'STEP 3 • DEEP REST',
        featureName: 'Frequency Lake (Deep Sleep • 2 Hz Delta)',
        hint: 'Raat ko ya nap se pehle Delta beat deep recovery ke liye best hai.',
        cta: 'Play 2 Hz Delta',
        accentHex: '#818CF8',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'sleep' },
      },
    ],
  },

  Neutral: {
    label: 'Neutral',
    headline: 'Balanced mood perfect base hai focus aur growth ke liye',
    scienceNote:
      'Jab mind na zyada up ho na down, tab small routines aur crisp focus flows banana sabse aasan aur lasting hota hai.',
    steps: [
      {
        stage: 'STEP 1 • SET DIRECTION',
        featureName: 'Zero-Guilt Daily Habits',
        hint: 'Is calm baseline par 1–2 simple intentions lock kar lo.',
        cta: 'Open Habits',
        accentHex: '#2DD4BF',
        icon: 'sprout',
        action: { type: 'tab', tab: 'habits' },
      },
      {
        stage: 'STEP 2 • SHARP FLOW',
        featureName: 'Frequency Lake (Study Focus • 40 Hz)',
        hint: 'Exams, coding ya kaam ke liye 40 Hz Gamma sharp concentration boost karta hai.',
        cta: 'Play 40 Hz Focus',
        accentHex: '#60A5FA',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'study' },
      },
      {
        stage: 'STEP 3 • IDEA CHECK-IN',
        featureName: 'Chat Sanctuary',
        hint: 'Aaj ka plan ya creative idea brainstorm karo bina kisi clutter ke.',
        cta: 'Brainstorm',
        accentHex: '#F5C451',
        icon: 'message',
        action: { type: 'chat', prompt: 'My mood is balanced today. Help me pick one meaningful focus goal.' },
      },
    ],
  },

  Calm: {
    label: 'Calm',
    headline: 'Is shanti ko lock karo aur deep flow mein enjoy karo',
    scienceNote:
      'Calm state ko savor karne se emotional resilience strong hoti hai aur mind stress days mein jaldi recover karta hai.',
    steps: [
      {
        stage: 'STEP 1 • DEEPEN STILLNESS',
        featureName: 'Frequency Lake (Meditation • 5 Hz Theta)',
        hint: 'Is sukoon ko aur gehra karne ke liye quiet 5 Hz Theta awareness enjoy karo.',
        cta: 'Play 5 Hz Theta',
        accentHex: '#60A5FA',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'meditation' },
      },
      {
        stage: 'STEP 2 • CREATIVE FLOW',
        featureName: 'Frequency Lake (Schumann • 7.83 Hz)',
        hint: 'Shant dimaag se fresh ideas aur creativity naturally nikalti hai.',
        cta: 'Open Audio',
        accentHex: '#34D399',
        icon: 'waves',
        action: { type: 'tab', tab: 'frequency', freqId: 'creativity' },
      },
      {
        stage: 'STEP 3 • ANCHOR IT',
        featureName: 'Chat Sanctuary (Gratitude Note)',
        hint: 'Ek line likhkar save karo ki aaj kya achha feel karwa raha hai.',
        cta: 'Save Note',
        accentHex: '#F5C451',
        icon: 'message',
        action: { type: 'chat', prompt: 'I feel calm and peaceful right now. Help me anchor this feeling in one short note.' },
      },
    ],
  },

  Happy: {
    label: 'Happy',
    headline: 'Awesome energy! Is khushi ko savor karo aur momentum badhao',
    scienceNote:
      'Positive mood ko capture karna ("savoring") uski duration badhata hai aur mushkil dinon ke liye strong mental anchor banata hai.',
    steps: [
      {
        stage: 'STEP 1 • CAPTURE THE WIN',
        featureName: 'Chat Sanctuary',
        hint: 'Likho ki aaj kya achha hua — taaki low days par ye note tumhe remind kare.',
        cta: 'Save Happy Note',
        accentHex: '#F5C451',
        icon: 'message',
        action: { type: 'chat', prompt: 'I am feeling really happy today! Help me celebrate and remember this win.' },
      },
      {
        stage: 'STEP 2 • BUILD MOMENTUM',
        featureName: 'Zero-Guilt Daily Habits',
        hint: 'High energy mein 1 exciting chhota goal add karke streak-free win lo.',
        cta: 'Open Habits',
        accentHex: '#2DD4BF',
        icon: 'sprout',
        action: { type: 'tab', tab: 'habits' },
      },
      {
        stage: 'STEP 3 • BONUS FUN',
        featureName: 'Fight with Enemy (Manhoos)',
        hint: 'Achha mood hai to ek playful match jeet kar energy double karo — "अब आया मज़ा!"',
        cta: 'Play For Fun',
        accentHex: '#FB7185',
        icon: 'swords',
        action: { type: 'arena' },
      },
    ],
  },
};

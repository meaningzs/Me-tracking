import type { EmotionId } from './types.ts'

export interface Emotion {
  id: EmotionId
  label: string
  emoji: string
  /** -1 … 1 ; used only for internal analysis, never shown as a score */
  valence: number
  color: string
}

// Deliberately no red: negative feelings use muted cool tones so nothing reads as "failure".
export const EMOTIONS: Emotion[] = [
  { id: 'calm', label: '평온', emoji: '😌', valence: 0.6, color: '#8fb8a8' },
  { id: 'proud', label: '뿌듯함', emoji: '😊', valence: 1, color: '#f5c27a' },
  { id: 'excited', label: '설렘', emoji: '✨', valence: 0.8, color: '#e8a8c0' },
  { id: 'meh', label: '귀찮음', emoji: '😑', valence: -0.2, color: '#a8a29e' },
  { id: 'anxious', label: '불안', emoji: '😟', valence: -0.6, color: '#9fa8d8' },
  { id: 'irritated', label: '짜증', emoji: '😤', valence: -0.6, color: '#c8a0d8' },
  { id: 'tired', label: '지침', emoji: '😩', valence: -0.8, color: '#7f9cb5' },
  { id: 'down', label: '우울', emoji: '😞', valence: -0.9, color: '#6b7fa3' },
]

export const EMOTION_MAP: Record<EmotionId, Emotion> = Object.fromEntries(EMOTIONS.map((e) => [e.id, e])) as Record<
  EmotionId,
  Emotion
>

/** Emotions treated as burnout signals ("지침·우울") */
export const BURNOUT_EMOTIONS: EmotionId[] = ['tired', 'down']

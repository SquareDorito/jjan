export interface QuickReactionDef {
  emoji: string;
  label: string;
}

export const PRIMARY_CHEERS_EMOJI = '🍻';

export const QUICK_REACTIONS: QuickReactionDef[] = [
  { emoji: '🍻', label: 'Jjan!' },
  { emoji: '🔥', label: 'Fire' },
  { emoji: '🥂', label: 'Cheers' },
  { emoji: '💀', label: 'Dead' },
  { emoji: '🏃', label: 'On my way' },
];

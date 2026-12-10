import type { EventKind } from './types/replay';

export const KIND_COLOR: Record<EventKind, string> = {
  SESSION: '#38BDF8',
  TOOL: '#94A3B8',
  FILE: '#10B981',
  CMD: '#A78BFA',
  GATE: '#F59E0B',
  EVAL: '#22D3EE',
  VISUAL: '#F472B6',
  REPAIR: '#F43F5E',
  WAIT: '#64748B',
};

export const colorOf = (k: string): string => (KIND_COLOR as Record<string, string>)[k] ?? '#94A3B8';

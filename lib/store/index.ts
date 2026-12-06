import 'server-only';
import { env } from '@/lib/env';
import { memoryStore } from './memory';
import { supabaseStore } from './supabase';
import type { Store } from './types';

export function getStore(): Store {
  if (env('DATA_DRIVER') === 'memory') return memoryStore;
  return supabaseStore;
}

export type { Store } from './types';

/**
 * Progress on the device (client only). One JSON blob in localStorage; export
 * and import are plain text so a learner can move it to another phone or to
 * the standalone app with copy and paste.
 */
import { cleanProgress, emptyProgress } from './engine'
import type { Progress } from './types'

const KEY = 'ht-checkride-v1'
/** The storage key — other tabs listen for it to stay in step. */
export const STORE_KEY = KEY

export function loadProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? cleanProgress(JSON.parse(raw)) : emptyProgress()
  } catch {
    return emptyProgress()
  }
}

export function saveProgress(p: Progress): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}

export function exportProgress(p: Progress): string {
  return JSON.stringify({ app: 'checkride', exportedAt: new Date().toISOString(), progress: p })
}

/** Accepts what exportProgress wrote (or a bare progress object). Null when it isn't ours. */
export function importProgress(text: string): Progress | null {
  try {
    const o = JSON.parse(text)
    const body = o && typeof o === 'object' && 'progress' in o ? (o as { progress: unknown }).progress : o
    if (!body || typeof body !== 'object' || (body as { v?: unknown }).v !== 1) return null
    return cleanProgress(body)
  } catch {
    return null
  }
}

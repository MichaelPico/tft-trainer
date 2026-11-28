import { useSyncExternalStore } from 'react'

/** Per quiz, per entity: times right/wrong and whether the last answer was right. */
interface Rec {
  r: number
  w: number
  last: boolean
}
type Store = Record<string, Record<string, Rec>>

const KEY = 'tft-progress-v1'
const listeners = new Set<() => void>()

let store: Store = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
})()

const set = (next: Store) => {
  store = next
  try {
    localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    // Storage unavailable (private mode etc.): progress just won't persist.
  }
  listeners.forEach((l) => l())
}

export const recordAnswer = (quiz: string, apiName: string, ok: boolean) => {
  const p = store[quiz]?.[apiName] ?? { r: 0, w: 0, last: true }
  set({ ...store, [quiz]: { ...store[quiz], [apiName]: { r: p.r + +ok, w: p.w + +!ok, last: ok } } })
}

export const resetProgress = () => set({})

/** Weak = last answer was wrong, or wrong more often than right. */
export const isWeak = (s: Store, quiz: string, apiName: string) => {
  const p = s[quiz]?.[apiName]
  return !!p && (!p.last || p.w > p.r)
}

export const useProgress = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => store,
  )

import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Action } from '../store.ts'
import type { AppState } from '../types.ts'
import { diffDocs, docFromState, docsEqual, isEmptyDiff, merge3 } from './doc.ts'
import { loadBase, pullDoc, pushDiff, saveBase, supabase } from './engine.ts'

export type SyncPhase = 'local' | 'connecting' | 'syncing' | 'synced' | 'offline' | 'error'

export interface CloudSync {
  enabled: boolean
  phase: SyncPhase
  error?: string
  email?: string
  anonymous: boolean
  lastSyncedAt?: number
  syncNow: () => void
  /** Attach an email to this (anonymous) account, or sign in to an existing one from another device. */
  requestEmail: (email: string, mode: 'link' | 'signin') => Promise<void>
  verifyCode: (email: string, code: string, mode: 'link' | 'signin') => Promise<void>
  signOut: () => Promise<void>
}

const PUSH_DEBOUNCE = 1200
const PULL_INTERVAL = 60_000

export function useCloudSync(state: AppState, dispatch: Dispatch<Action>): CloudSync {
  const sb = supabase
  const [session, setSession] = useState<Session | null>(null)
  const [phase, setPhase] = useState<SyncPhase>(sb ? 'connecting' : 'local')
  const [error, setError] = useState<string>()
  const [lastSyncedAt, setLastSyncedAt] = useState<number>()
  const stateRef = useRef(state)
  stateRef.current = state
  const running = useRef(false)
  const again = useRef(false)
  const uid = session?.user.id

  // ---- auth: no login wall — every device starts as an anonymous user ----
  useEffect(() => {
    if (!sb) return
    let alive = true
    sb.auth.getSession().then(async ({ data }) => {
      if (!alive) return
      if (data.session) return setSession(data.session)
      const { error } = await sb.auth.signInAnonymously()
      if (error && alive) { setPhase('error'); setError(`익명 로그인 실패: ${error.message}`) }
    })
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [sb])

  const runSync = useCallback(async () => {
    if (!sb || !uid) return
    if (running.current) { again.current = true; return }
    running.current = true
    setPhase('syncing')
    try {
      do {
        again.current = false
        const local = docFromState(stateRef.current)
        const remote = await pullDoc(sb, uid)
        const merged = merge3(loadBase(uid), local, remote)
        const diff = diffDocs(remote, merged)
        if (!isEmptyDiff(diff)) await pushDiff(sb, uid, diff)
        saveBase(uid, merged)
        if (!docsEqual(local, merged)) dispatch({ type: 'hydrate', doc: merged, basedOn: local })
      } while (again.current)
      setPhase('synced'); setError(undefined); setLastSyncedAt(Date.now())
    } catch (e) {
      if (!navigator.onLine) setPhase('offline')
      else { setPhase('error'); setError(e instanceof Error ? e.message : String(e)) }
    } finally {
      running.current = false
    }
  }, [sb, uid, dispatch])

  // initial sync per account
  useEffect(() => { if (uid) runSync() }, [uid, runSync])

  // push local edits (debounced); skip when nothing changed since the last agreed doc
  useEffect(() => {
    if (!uid) return
    const base = loadBase(uid)
    if (base && docsEqual(docFromState(state), base)) return
    const t = setTimeout(runSync, PUSH_DEBOUNCE)
    return () => clearTimeout(t)
  }, [state, uid, runSync])

  // pull other devices' edits
  useEffect(() => {
    if (!uid) return
    const onVisible = () => document.visibilityState === 'visible' && runSync()
    const iv = setInterval(onVisible, PULL_INTERVAL)
    window.addEventListener('online', runSync)
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(iv)
      window.removeEventListener('online', runSync)
      window.removeEventListener('focus', onVisible)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [uid, runSync])

  const requestEmail = useCallback(async (email: string, mode: 'link' | 'signin') => {
    if (!sb) return
    const redirect = location.origin + location.pathname
    const { error } = mode === 'link'
      ? await sb.auth.updateUser({ email }, { emailRedirectTo: redirect })
      : await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: redirect } })
    if (error) throw new Error(error.message)
  }, [sb])

  const verifyCode = useCallback(async (email: string, code: string, mode: 'link' | 'signin') => {
    if (!sb) return
    const { error } = await sb.auth.verifyOtp({ email, token: code.trim(), type: mode === 'link' ? 'email_change' : 'email' })
    if (error) throw new Error(error.message)
  }, [sb])

  const signOut = useCallback(async () => {
    if (!sb) return
    await sb.auth.signOut()
    dispatch({ type: 'reset' }) // the data lives in the account; don't leak it into the next anonymous user
    await sb.auth.signInAnonymously()
  }, [sb, dispatch])

  const email = session?.user.email ?? undefined
  const anonymous = session?.user.is_anonymous ?? true
  return useMemo(() => ({
    enabled: !!sb, phase, error, email, anonymous, lastSyncedAt,
    syncNow: runSync, requestEmail, verifyCode, signOut,
  }), [sb, phase, error, email, anonymous, lastSyncedAt, runSync, requestEmail, verifyCode, signOut])
}

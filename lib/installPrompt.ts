'use client'

// "Install app" support for studio sites (PWA). Chrome/Edge/Samsung fire `beforeinstallprompt` once,
// early in the page load, when the site is installable; we keep that event so a button rendered
// later (booking success, account page) can open the browser's install dialog. iOS Safari has no
// such event: there we show Share → Add to Home Screen instructions instead.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach(l => l())

/** Call once on the client (InstallCapture in the studio layout). Safe to call repeatedly. */
let started = false
export function startInstallCapture() {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault() // keep Chrome's own mini-infobar from competing with our prompt
    deferred = e as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => { installed = true; deferred = null; notify() })
}

export function subscribeInstall(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export type InstallMode = 'prompt' | 'ios' | null

/** What we can offer on this device right now: a one-tap prompt, iOS instructions, or nothing. */
export function installMode(): InstallMode {
  if (typeof window === 'undefined' || installed) return null
  if (isStandalone() || isFramed()) return null
  if (deferred) return 'prompt'
  if (isIOS()) return 'ios'
  return null
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const e = deferred
  deferred = null
  await e.prompt()
  const { outcome } = await e.userChoice
  notify()
  return outcome === 'accepted'
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function isFramed() {
  try { return window.self !== window.top } catch { return true }
}

function isIOS() {
  const ua = navigator.userAgent
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

export type IosBrowser = 'safari' | 'chrome' | 'other-browser' | 'in-app'

/**
 * Which browser an iPhone/iPad page is in; null when not on iOS. Only Safari can add a site to the
 * Home Screen on every iOS version (Chrome and others only from iOS 16.4, and not reliably), and a
 * browser inside another app (Instagram, Facebook, Gmail…) never can.
 *   - other browsers name themselves: CriOS (Chrome), FxiOS, EdgiOS, OPiOS, DuckDuckGo…
 *   - an app's own web view (WKWebView) has no "Safari/" token, or names the app (FBAN, Instagram…)
 *   - Safari inside an app (SFSafariViewController, e.g. WhatsApp, Messages) looks exactly like
 *     Safari, so it can't be told apart: the steps say what to do if Add to Home Screen is missing.
 */
export function iosBrowser(): IosBrowser | null {
  if (typeof navigator === 'undefined' || !isIOS()) return null
  const ua = navigator.userAgent
  if (/CriOS\//.test(ua)) return 'chrome'
  if (/FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|Ddg\/|DuckDuckGo|Focus\//.test(ua)) return 'other-browser'
  if (/FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|Line\/|Twitter|TikTok|musical_ly|Pinterest|GSA\//.test(ua)) return 'in-app'
  if (!/Safari\//.test(ua) && !ua.includes('Macintosh')) return 'in-app'
  return 'safari'
}

/** iOS version from the user agent, e.g. [16, 7]; null if unknown (iPad in desktop mode, not iOS). */
export function iosVersion(): [number, number] | null {
  if (typeof navigator === 'undefined') return null
  const m = navigator.userAgent.match(/(?:iPhone|CPU) OS (\d+)_(\d+)/)
  return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : null
}

/** iPhone/iPad web app notifications need iOS 16.4+. false only when we know it's older. */
export function iosSupportsPush(): boolean {
  const v = iosVersion()
  return !v || v[0] > 16 || (v[0] === 16 && v[1] >= 4)
}

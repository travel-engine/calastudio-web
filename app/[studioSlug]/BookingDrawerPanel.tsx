'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase'
import { PASSWORD_HINT, authErrorMessage, passwordProblem } from '@/lib/passwordPolicy'
import { useBookingFlow, type BookingOptions, type PassTemplateOption } from '@/lib/store/bookingFlow'
import { dateOfBirthFromMetadata, dateOfBirthLimits } from '@/lib/memberTypes'
import { displayName, isNameRequiredError, namesFromMetadata } from '@/lib/names'
import StripePaymentForm, { preloadPaymentForm } from './StripePaymentForm'
import PriceTag from '@/app/components/PriceTag'
import MembershipPurchaseModal from './MembershipPurchaseModal'
import { priceLabel, type MembershipOffer } from '@/lib/memberships'
import { formatDate, formatDateTimeWithWeekday, formatTime } from '@/lib/dates'
import styles from './photofirst.module.css'
import InstallAppPrompt from './InstallAppPrompt'
import CalendarLinks from './CalendarLinks'
import { studioPath } from '@/lib/seo'
import PasswordInput from '@/app/components/PasswordInput'
import EarlyBirdPrice from './EarlyBirdPrice'
import SocialSignIn from '@/app/components/SocialSignIn'
import { BOOKING_RESUME_KEY } from '@/lib/bookingResume'
import { clearDeadSession, SESSION_EXPIRED_MESSAGE } from '@/lib/deadSession'
import { DEMO_SIGN_UP_CLOSED_MESSAGE, isDemoSignUpClosed } from '@/lib/demo'
import { useMemberSchedule } from '@/lib/store/memberSchedule'
import { isAlreadyPaid, waitForPayment } from '@/lib/confirmPayment'

const apiUrl = process.env.NEXT_PUBLIC_API_URL

function formatDateTime(iso: string, timeZone: string | null) {
  return formatDateTimeWithWeekday(iso, timeZone)
}

function timeOnly(iso: string, timeZone: string | null) {
  return formatTime(iso, timeZone)
}

function durationMinutes(startIso: string, endIso: string) {
  const mins = Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000)
  return mins > 0 ? mins : null
}

function spotsLabel(remaining: number | null) {
  if (remaining === null) return null
  if (remaining <= 0) return { text: 'Full', tone: 'full' as const }
  if (remaining <= 3) return { text: `Only ${remaining} left`, tone: 'low' as const }
  return { text: `${remaining} spots left`, tone: 'normal' as const }
}

function passCreditText(pt: PassTemplateOption) {
  if (pt.pass_type === 'unlimited') return 'Unlimited'
  if (pt.pass_type === 'credit' && pt.credit_count != null) {
    return `${pt.credit_count} class${pt.credit_count === 1 ? '' : 'es'}`
  }
  return null // shape without pass detail (e.g. the booking endpoint's fallback list)
}

function passExpiryText(pt: PassTemplateOption) {
  const v = pt.expiry_rolling_value
  if (pt.expiry_type === 'fixed_date') return pt.expiry_fixed_date ? `valid until ${formatDate(pt.expiry_fixed_date)}` : null
  if (pt.expiry_type === 'rolling_days' && v) return `valid ${v} day${v === 1 ? '' : 's'}`
  if (pt.expiry_type === 'rolling_months' && v) return `valid ${v} month${v === 1 ? '' : 's'}`
  return null
}

function creditsLine(memberCost: number, guestCost: number, guestCount: number) {
  const guests = guestCount * guestCost
  const total = memberCost + guests
  if (total <= 0) return null
  if (guestCount <= 0) return `Uses ${total} credit${total === 1 ? '' : 's'}`
  return `Uses ${total} credits — ${memberCost} for you + ${guests} for guest${guestCount === 1 ? '' : 's'}`
}

function formatMoney(amount: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount) }
  catch { return `${currency} ${amount.toFixed(2)}` }
}

// Why a member's membership can't book this class (booking-options membership_not_usable_reason).
const MEMBERSHIP_NOT_USABLE: Record<NonNullable<BookingOptions['membership_not_usable_reason']>, string> = {
  not_covered: 'Your membership doesn’t cover this class.',
  cap_reached: 'You’ve used all the sessions on your membership for this period.',
  outside_period: 'This class is outside your membership dates.',
  payment_overdue: 'Your membership payment is overdue, so it can’t be used to book until it’s paid. Check your email for a link to pay.',
  on_hold: 'Your membership is on hold on this date.',
}

const STEP_LABELS: Record<string, string> = {
  auth: 'Step 1 of 2 — sign in',
  agreements: 'Before you continue',
  options: 'Step 2 of 2 — payment',
  waitlist: 'Waitlist',
  'waitlist-joined': 'Waitlist',
  confirming: 'One moment',
  success: 'Booked',
  error: '',
}

const RESUME_KEY = BOOKING_RESUME_KEY

export default function BookingDrawerPanel() {
  const {
    studioSlug, occurrence, step, bookedMode, accessToken, orgId, stripeAccountId, paymentsEnabled, timeZone, brandColor,
    bookingOptions, confirmedBooking, errorMessage, joiningWaitlist, joinedWaitlistEntry,
    close, setStep, setAuth, setBookingOptions, setConfirmedBooking, setError,
    goToWaitlist, setJoinedWaitlist, openOccurrence,
  } = useBookingFlow()
  const accountHref = studioSlug ? studioPath(studioSlug, '/account') : '/'

  // Google / Apple sign-in leaves the page. Remember which class was being booked so the panel
  // reopens on it when the provider sends the member back (same tab, so sessionStorage survives).
  const stashBookingForReturn = () => {
    if (!studioSlug || !occurrence) return
    try {
      sessionStorage.setItem(RESUME_KEY, JSON.stringify({
        at: Date.now(), studioSlug, occurrence,
        opts: { brandColor, stripeAccountId, paymentsEnabled, timeZone },
      }))
    } catch { /* storage unavailable: the member just picks the class again */ }
  }
  useEffect(() => {
    let saved: string | null = null
    try { saved = sessionStorage.getItem(RESUME_KEY); sessionStorage.removeItem(RESUME_KEY) } catch { return }
    if (!saved) return
    try {
      const r = JSON.parse(saved)
      if (Date.now() - r.at < 30 * 60 * 1000 && r.occurrence && r.studioSlug) openOccurrence(r.studioSlug, r.occurrence, r.opts)
    } catch { /* ignore a malformed entry */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [checkingAuth, setCheckingAuth] = useState(true)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  // Signed in, but a new account still needs a first and last name: the token to retry with.
  const [nameToken, setNameToken] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [authMessage, setAuthMessage] = useState('')

  const [optionsLoading, setOptionsLoading] = useState(false)
  const [note, setNote] = useState('')
  const [alreadyBooked, setAlreadyBooked] = useState(false)
  // Their existing place on this class's waitlist, so the drawer doesn't offer to join it again.
  const [waitlistPlace, setWaitlistPlace] = useState<{ status: 'waiting' | 'promoted'; position: number } | null>(null)

  // Guests — only honored by the free/pass-credit booking path (BookWithSuitablePassAsync); the
  // backend rejects a nonzero guest_count outright on the drop-in card payment-intent endpoint.
  // No per-guest name/email collection — each guest is just labelled "{member name} - Guest N".
  const [guestCount, setGuestCount] = useState(0)
  // Membership vs pass, when both would work: the API books with the membership unless told
  // "use": "pass". The last choice is kept so a retry (after re-accepting the waiver) books the same way.
  const [preferPass, setPreferPass] = useState(false)
  const lastUseRef = useRef<'membership' | 'pass' | undefined>(undefined)
  const [joiningMembership, setJoiningMembership] = useState<MembershipOffer | null>(null)
  const [optionsReload, setOptionsReload] = useState(0)
  const [memberName, setMemberName] = useState('')

  const [waitlistBusy, setWaitlistBusy] = useState(false)
  const autoBookUntil = bookingOptions?.waitlist_auto_book_until ?? null
  const [waitlistError, setWaitlistError] = useState('')

  const [dropInSecret, setDropInSecret] = useState<string | null>(null)
  const paymentIdRef = useRef<string | undefined>(undefined)
  const [dropInBusy, setDropInBusy] = useState(false)
  const [purchaseSecret, setPurchaseSecret] = useState<{ templateId: string; clientSecret: string } | null>(null)
  const [purchaseBusyId, setPurchaseBusyId] = useState('')
  const [confirmingLabel, setConfirmingLabel] = useState('Confirming your booking...')

  // Terms & Liability Waiver acceptance — either shown as part of first-time registration, or as a
  // recovery step when an existing member's accepted waiver has gone stale since they last booked.
  const [waiverInfo, setWaiverInfo] = useState<{ required: boolean; version: number; text: string | null } | null>(null)
  const [waiverLoading, setWaiverLoading] = useState(false)
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [agreeWaiver, setAgreeWaiver] = useState(false)
  const [agreementsContext, setAgreementsContext] = useState<'register' | 'booking'>('register')
  const [agreementsBusy, setAgreementsBusy] = useState(false)
  const [agreementsError, setAgreementsError] = useState('')
  // What to retry after acceptance — a discriminant rather than a stored callback, since a callback
  // captured at failure time would close over that render's (possibly stale) agreeTerms/agreeWaiver
  // instead of what the member actually just checked.
  const [pendingRetryKind, setPendingRetryKind] = useState<'register' | 'confirm-booking' | 'drop-in-payment' | null>(null)
  const [pendingToken, setPendingToken] = useState('')
  // How many times the member has hit "Accept & continue" for this occurrence. A ref, not state, so
  // it's readable synchronously inside the awaited retry chain. Once they've accepted and the
  // retried action *still* comes back with a waiver/terms error, we stop re-showing the screen
  // (which the member can't do anything more about) and surface the real message instead — see
  // BookingService's IsActive-less member lookup vs the accept endpoint's IsActiveMemberAsync gate,
  // which can disagree and produce an unbreakable loop.
  const agreementsAttemptsRef = useRef(0)
  // Pass ids the member already held when a purchase started — so the post-payment poll can spot the
  // *newly issued* pass rather than comparing a date-only effective_from against a timestamp.
  const passIdsBeforePurchaseRef = useRef<Set<string>>(new Set())
  // A double-tap fires before the busy state disables the button; this ref stops the second tap from
  // creating a second PaymentIntent on the studio's Stripe account. Declared up here with the other
  // hooks: below the `if (!occurrence) return null` it ran only once the drawer opened, and React
  // threw #310 (more hooks than the previous render), so Book crashed the page.
  const paymentStartingRef = useRef(false)

  const isWaiverOrTermsError = (message: string) =>
    message.includes('Terms & Conditions') || message.includes('Liability Waiver') || message.includes('liability waiver')

  // Call at the top of each isWaiverOrTermsError branch: true means "already accepted once and it
  // still failed — don't loop", and it has already routed to the error step with the real message.
  const agreementsLoopExhausted = (message: string) => {
    if (agreementsAttemptsRef.current < 1) return false
    setError(message ||
      "We couldn't confirm your agreement acceptance with the studio. Please contact them to finish your booking.")
    return true
  }

  // Booking-options doesn't itself know about capacity (only occurrence.spots_remaining does, a
  // page-load-time snapshot) — so a normal booking attempt can still lose the capacity race between
  // reaching the options step and submitting. BookingService.cs surfaces exactly these two messages
  // for that case; catching them here routes into the same join-waitlist flow instead of a dead end.
  const isCapacityFullError = (message: string) =>
    message.includes('This session is full') || message.includes("enough spots left")

  const loadWaiverInfo = async () => {
    if (!studioSlug) return
    setWaiverLoading(true)
    try {
      const res = await fetch(`${apiUrl}/api/public/${studioSlug}/liability-waiver`)
      if (res.ok) setWaiverInfo(await res.json())
    } finally {
      setWaiverLoading(false)
    }
  }

  // The API answered 401: Supabase has ended this sign-in (e.g. signed out on another device).
  // Clear the stale copy and go back to the sign-in form with a note, instead of an error that
  // "try again" can never fix.
  const handleDeadSession = async () => {
    await clearDeadSession()
    setAuth({ accessToken: '', orgId: '' })
    // So the schedule's Book buttons stop passing the dead sign-in along.
    useMemberSchedule.setState({ registered: false, accessToken: null, byOccurrence: {} })
    setAuthMessage(SESSION_EXPIRED_MESSAGE)
    setStep('auth')
  }

  // `nameHint`: the name Google / Apple gave, for a member who signed in that way (no name typed).
  const resolveAuth = async (token: string, nameHint: { first_name: string; last_name: string; date_of_birth?: string } = { first_name: '', last_name: '' }) => {
    if (!occurrence || !studioSlug) return
    const registerRes = await fetch(`${apiUrl}/api/public/${studioSlug}/members/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ first_name: firstName.trim() || nameHint.first_name, last_name: lastName.trim() || nameHint.last_name, phone: null, date_of_birth: dateOfBirth || nameHint.date_of_birth || null, accept_terms: agreeTerms, accept_waiver: agreeWaiver })
    })
    if (registerRes.status === 401) { await handleDeadSession(); return }
    if (!registerRes.ok) {
      const data = await registerRes.json().catch(() => null)
      if (isDemoSignUpClosed(registerRes.status, data)) {
        // Not a member here and can't become one: sign the browser out so the form shows again.
        await handleDeadSession()
        setAuthMessage(DEMO_SIGN_UP_CLOSED_MESSAGE)
        return
      }
      const message: string = data?.error ?? ''
      if (isWaiverOrTermsError(message)) {
        if (agreementsLoopExhausted(message)) return
        await loadWaiverInfo()
        setAgreementsContext('register')
        setAgreementsError(message)
        setPendingToken(token)
        setPendingRetryKind('register')
        setStep('agreements')
        return
      }
      if (isNameRequiredError(message)) {
        setFirstName(f => f || nameHint.first_name)
        setLastName(l => l || nameHint.last_name)
        setNameToken(token)
        return
      }
      setError(message || "Couldn't sign you in to this studio. Please try again.")
      return
    }
    setNameToken(null)
    const member = await registerRes.json()

    // Stripe config comes from the public org endpoint at open time (in the store) — the admin
    // GET /api/organisations/{id} is 403 for a member token. Only the member's own name is needed here.
    const profileRes = await fetch(
      `${apiUrl}/api/organisations/${member.organisation_id}/members/me`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
    if (profileRes.ok) setMemberName(displayName(await profileRes.json()))

    setAuth({ accessToken: token, orgId: member.organisation_id })
    setStep(joiningWaitlist ? 'waitlist' : 'options')
  }

  const handleAcceptAgreements = async () => {
    const attempt = agreementsAttemptsRef.current + 1
    agreementsAttemptsRef.current = attempt
    setAgreementsError('')
    setAgreementsBusy(true)
    try {
      if (agreementsContext === 'booking') {
        const res = await fetch(`${apiUrl}/api/organisations/${orgId}/liability-waiver/accept`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` }
        })
        if (!res.ok) {
          const body = await res.json().catch(() => null)
          const msg = body?.error || "Couldn't record your acceptance."
          if (attempt >= 2) { setError(`${msg} Please contact the studio to finish your booking.`); return }
          setAgreementsError(`${msg} Please try again.`)
          return
        }
      }
      if (pendingRetryKind === 'register') {
        await resolveAuth(pendingToken)
      } else if (pendingRetryKind === 'confirm-booking') {
        // handleConfirmBooking drives its own step (confirming → success/error/options).
        await handleConfirmBooking()
      } else if (pendingRetryKind === 'drop-in-payment') {
        // startDropInPayment only sets the client secret — bring the drawer back to the options
        // step so its inline Stripe form renders instead of leaving the agreements screen up.
        setStep('options')
        await startDropInPayment()
      }
    } finally {
      setAgreementsBusy(false)
    }
  }

  // Opened with known auth (skipping the sign-in step): fetch the member's name in the background
  // for guest labels; nothing waits on it.
  useEffect(() => {
    if (!accessToken || !orgId || memberName) return
    let cancelled = false
    fetch(`${apiUrl}/api/organisations/${orgId}/members/me`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(r => (r.ok ? r.json() : null))
      .then(p => { if (!cancelled && p) setMemberName(displayName(p)) })
      .catch(() => {})
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, orgId])

  // Booking a class they may pay for: have the card form ready by the time they choose to.
  useEffect(() => {
    if (step === 'options' && paymentsEnabled && stripeAccountId) preloadPaymentForm()
  }, [step, paymentsEnabled, stripeAccountId])

  // Escape closes the sheet, like the pass purchase sheet.
  useEffect(() => {
    if (!occurrence) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [occurrence, close])

  // New occurrence → fresh agreements attempt budget + purchase snapshot.
  useEffect(() => {
    agreementsAttemptsRef.current = 0
    passIdsBeforePurchaseRef.current = new Set()
  }, [occurrence?.occurrence_id])

  // Whenever the drawer reaches the auth step, first check for an already-signed-in member so
  // returning visitors skip straight past the sign-in form.
  useEffect(() => {
    if (step !== 'auth') return
    let cancelled = false
    setCheckingAuth(true)
    const supabase = createClient()
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (cancelled) return
      if (session) {
        await resolveAuth(session.access_token, { ...namesFromMetadata(session.user.user_metadata), date_of_birth: dateOfBirthFromMetadata(session.user.user_metadata) })
      }
      if (!cancelled) setCheckingAuth(false)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, occurrence?.occurrence_id])

  // Load booking-options once we reach the payment step for this occurrence — and, for a signed-in
  // member, check their own bookings first. booking-options itself doesn't know about the caller's
  // existing bookings, so without this a member re-clicking "Book" on a session they're already
  // confirmed into would walk straight into the payment step with no indication of that.
  useEffect(() => {
    if ((step !== 'options' && step !== 'waitlist') || !occurrence || !studioSlug) return
    let cancelled = false
    setOptionsLoading(true)
    setNote('')
    setWaitlistError('')
    setAlreadyBooked(false)
    setWaitlistPlace(null)
    setGuestCount(0)
    setPreferPass(false)
    Promise.all([
      fetch(`${apiUrl}/api/public/${studioSlug}/occurrences/${occurrence.occurrence_id}/booking-options`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined
      }),
      accessToken && orgId
        ? fetch(`${apiUrl}/api/organisations/${orgId}/members/me/bookings`, { headers: { Authorization: `Bearer ${accessToken}` } })
        : Promise.resolve(null),
      step === 'waitlist' && accessToken && orgId
        ? fetch(`${apiUrl}/api/organisations/${orgId}/members/me/waitlist`, { headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => null)
        : Promise.resolve(null),
    ]).then(async ([optionsRes, bookingsRes, waitlistRes]) => {
      if (cancelled) return
      // Opened with known auth (no register step) and the sign-in turned out to be dead.
      if (optionsRes.status === 401 || bookingsRes?.status === 401) { await handleDeadSession(); return }
      if (!optionsRes.ok) { setError("Couldn't load pricing options for this class."); return }

      if (bookingsRes?.ok) {
        const bookings = await bookingsRes.json()
        const existing = bookings.some((b: any) =>
          b.status === 'confirmed' && b.session_occurrence_id === occurrence.occurrence_id)
        if (existing) { setAlreadyBooked(true); return }
      }
      if (waitlistRes?.ok) {
        const places: { session_occurrence_id: string; status: string; position: number; token_expires_at: string | null }[] = await waitlistRes.json()
        const place = places.find(w => w.session_occurrence_id === occurrence.occurrence_id
          && (w.status === 'waiting' || (w.status === 'promoted' && !!w.token_expires_at && new Date(w.token_expires_at) > new Date())))
        if (place) { setWaitlistPlace({ status: place.status as 'waiting' | 'promoted', position: place.position }); return }
      }

      const data = await optionsRes.json()
      setBookingOptions(data)
    }).finally(() => { if (!cancelled) setOptionsLoading(false) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, occurrence?.occurrence_id, accessToken, orgId, optionsReload])

  if (!occurrence) return null

  const handleSignIn = async () => {
    setAuthBusy(true)
    setAuthMessage('')
    const supabase = createClient()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setAuthMessage(error.message); setAuthBusy(false); return }
    await resolveAuth(data.session.access_token)
    setAuthBusy(false)
  }

  const handleSignUp = async () => {
    if (!firstName.trim() || !lastName.trim()) { setAuthMessage('Please enter your first and last name.'); return }
    const problem = passwordProblem(password)
    if (problem) { setAuthMessage(problem); return }
    setAuthBusy(true)
    setAuthMessage('')
    const supabase = createClient()
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: {
        data: { full_name: `${firstName.trim()} ${lastName.trim()}`, first_name: firstName.trim(), last_name: lastName.trim(), phone: null, date_of_birth: dateOfBirth || null, ...(studioSlug ? { signup_studio: studioSlug } : {}) },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${accountHref}`,
      },
    })
    if (error) { setAuthMessage(authErrorMessage(error)); setAuthBusy(false); return }
    if (data.session) {
      await resolveAuth(data.session.access_token)
    } else {
      setAuthMessage("Check your email for a link to finish signing up, then come back here to book. It comes from your studio. If it's not in your inbox within a minute, check your Junk or Spam folder.")
    }
    setAuthBusy(false)
  }

  const handleForgotPassword = async () => {
    if (authBusy) return
    if (!email.trim()) { setAuthMessage('Enter your email address first, then tap "Forgot password?".'); return }
    setAuthBusy(true)
    setAuthMessage('')
    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/set-password${studioSlug ? `&studio=${encodeURIComponent(studioSlug)}` : ''}`,
    })
    // Same neutral wording regardless of whether the address is registered — don't leak that.
    setAuthMessage(error ? error.message : `Check your email — if an account exists for ${email}, a reset link is on its way. If it's not in your inbox within a minute, check your Junk or Spam folder.`)
    setAuthBusy(false)
  }

  // `afterPurchase`: the member has just paid for a pass to make this booking — if the booking then
  // fails, say plainly that the pass is safe in their account.
  const handleConfirmBooking = async (afterPurchase = false, use: 'membership' | 'pass' | undefined = lastUseRef.current) => {
    lastUseRef.current = use
    setConfirmingLabel('Confirming your booking...')
    setStep('confirming')
    try {
      const guestLabel = memberName || 'Member'
      const res = await fetch(`${apiUrl}/api/organisations/${orgId}/members/me/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          session_occurrence_id: occurrence.occurrence_id,
          ...(use ? { use } : {}),
          guest_count: guestCount,
          guests: Array.from({ length: guestCount }, (_, i) => ({
            first_name: `${guestLabel} - Guest ${i + 1}`, last_name: null, email: null,
          })),
        })
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.booked) {
        setConfirmedBooking({ id: data.booking.id, status: data.booking.status, guestCount, calendar_ics_url: data.booking.calendar_ics_url, calendar_google_url: data.booking.calendar_google_url })
      } else if (res.ok && !data?.booked) {
        setNote(use === 'membership'
          ? 'Your membership can’t be used for this class any more — choose another option below.'
          : 'That pass is no longer usable — choose another option below.')
        setBookingOptions({
          ...bookingOptions!,
          usable_pass_id: null,
          usable_pass_name: null,
          purchasable_pass_templates: data?.suitable_pass_templates ?? [],
          ...(use === 'membership' ? { usable_membership: null } : {}),
          purchasable_membership_templates: data?.suitable_membership_templates ?? bookingOptions?.purchasable_membership_templates ?? [],
        })
        setStep('options')
      } else {
        const message: string = data?.error ?? ''
        if (isWaiverOrTermsError(message)) {
          if (agreementsLoopExhausted(message)) return
          await loadWaiverInfo()
          setAgreementsContext('booking')
          setAgreementsError('')
          setPendingRetryKind('confirm-booking')
          setStep('agreements')
          return
        }
        if (isCapacityFullError(message)) { goToWaitlist(); return }
        const reason = message || "Couldn't complete your booking. Please try again."
        setError(afterPurchase
          ? `Your new pass is in your account and ready to use, but this class couldn't be booked: ${reason}`
          : reason)
      }
    } catch {
      setError("Couldn't reach the server. Please try again.")
    }
  }

  const handleJoinWaitlist = async () => {
    if (!occurrence || !bookedMode) return
    setWaitlistBusy(true)
    setWaitlistError('')
    try {
      const res = await fetch(`${apiUrl}/api/organisations/${orgId}/occurrences/${occurrence.occurrence_id}/waitlist/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ guest_count: guestCount })
      })
      const data = await res.json().catch(() => null)
      if (res.ok) {
        setJoinedWaitlist({ id: data.id, position: data.position })
        return
      }
      const message: string = data?.error ?? ''
      if (message.includes("There's room in this session")) {
        // Lost the (rare) other direction of the race — a spot opened up between page load and this
        // request. Send them back through the normal options step, which re-fetches fresh pricing.
        setStep('options')
        return
      }
      setWaitlistError(message || "Couldn't join the waitlist. Please try again.")
    } catch {
      setWaitlistError("Couldn't reach the server. Please try again.")
    } finally {
      setWaitlistBusy(false)
    }
  }

  const confirmPayment = () => fetch(`${apiUrl}/api/organisations/${orgId}/members/me/payments/${paymentIdRef.current}/confirm`, {
    method: 'POST', headers: { Authorization: `Bearer ${accessToken}` },
  })

  const pollForConfirmedBooking = async () => {
    setConfirmingLabel('Payment received — confirming your booking...')
    setStep('confirming')
    const match = await waitForPayment<any>({
      confirm: confirmPayment, paymentId: paymentIdRef.current, what: 'booking',
      look: async () => {
        const res = await fetch(`${apiUrl}/api/organisations/${orgId}/members/me/bookings`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        })
        if (!res.ok) return null
        return (await res.json()).find((b: any) => b.status === 'confirmed' && b.session_occurrence_id === occurrence.occurrence_id)
      },
    })
    if (match) { setConfirmedBooking({ id: match.id, status: match.status, guestCount: 0, calendar_ics_url: match.calendar_ics_url, calendar_google_url: match.calendar_google_url }); return }
    setError("Your payment went through, but your booking isn't showing yet. Please don't pay again. Check Home in a few minutes; if it's not there, contact the studio.")
  }

  const pollForIssuedPassThenBook = async (templateId: string) => {
    setConfirmingLabel('Payment received — issuing your pass...')
    setStep('confirming')
    const found = await waitForPayment({
      confirm: confirmPayment, paymentId: paymentIdRef.current, what: 'pass', tries: 12,
      look: async () => {
        const res = await fetch(`${apiUrl}/api/organisations/${orgId}/members/me/passes`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        })
        if (!res.ok) return null
        // The pass just issued: same template, and an id we didn't already hold.
        return (await res.json()).find((p: any) =>
          p.pass_template_id === templateId && !passIdsBeforePurchaseRef.current.has(p.id))
      },
    })
    if (found) { await handleConfirmBooking(true, 'pass'); return }
    setError("Your payment went through and your pass is on its way. Please don't pay again. Check My passes in a few minutes, then come back and book.")
  }

  // They'd already paid: once it's recorded, re-read the options, which now offer the pass or show
  // the booking.
  const showAlreadyPaid = (data: { status?: string; error?: string }) => {
    if (data.status === 'paid') setOptionsReload(n => n + 1)
    else setNote(data.error ?? "You've already paid for this. It will show in your account in a moment.")
  }

  const startDropInPayment = async () => {
    if (paymentStartingRef.current) return
    paymentStartingRef.current = true
    setDropInBusy(true)
    setNote('')
    try {
      const res = await fetch(`${apiUrl}/api/organisations/${orgId}/members/me/bookings/payment-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ session_occurrence_id: occurrence.occurrence_id })
      })
      const data = await res.json().catch(() => null)
      if (isAlreadyPaid(res, data)) { showAlreadyPaid(data); return }
      if (!res.ok) {
        const message: string = data?.error ?? ''
        if (isWaiverOrTermsError(message)) {
          if (agreementsLoopExhausted(message)) return
          await loadWaiverInfo()
          setAgreementsContext('booking')
          setAgreementsError('')
          setPendingRetryKind('drop-in-payment')
          setStep('agreements')
          return
        }
        if (isCapacityFullError(message)) { goToWaitlist(); return }
        setNote(message || "Couldn't start payment. Please try again.")
        return
      }
      paymentIdRef.current = data.payment_id
      setDropInSecret(data.client_secret)
    } finally {
      paymentStartingRef.current = false
      setDropInBusy(false)
    }
  }

  const startPassPurchase = async (templateId: string) => {
    if (paymentStartingRef.current) return
    paymentStartingRef.current = true
    setPurchaseBusyId(templateId)
    setNote('')
    try {
      const res = await fetch(`${apiUrl}/api/organisations/${orgId}/members/me/passes/${templateId}/payment-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      })
      const data = await res.json().catch(() => null)
      if (isAlreadyPaid(res, data)) { showAlreadyPaid(data); return }
      if (!res.ok) { setNote(data?.error ?? "Couldn't start payment. Please try again."); return }
      paymentIdRef.current = data.payment_id
      setPurchaseSecret({ templateId, clientSecret: data.client_secret })

      // Snapshot the passes the member already holds, so the post-payment poll can tell the
      // newly-issued one apart. Best-effort — an empty snapshot just means "first matching pass wins".
      try {
        const existing = await fetch(`${apiUrl}/api/organisations/${orgId}/members/me/passes`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
        if (existing.ok) {
          const list = await existing.json()
          passIdsBeforePurchaseRef.current = new Set(list.map((p: any) => p.id))
        }
      } catch { /* fall back to first-match */ }
    } finally {
      paymentStartingRef.current = false
      setPurchaseBusyId('')
    }
  }

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (authMode === 'signin') handleSignIn()
    else handleSignUp()
  }

  const modeLabel = (m: 'in_person' | 'online') => m === 'online' ? 'Online' : 'In-person'

  // Card payment is only possible when the studio has enabled payments and a connected account is
  // known (both from GET /api/public/{orgSlug}, carried in the store since the drawer has no admin
  // token). Without it the drop-in / buy-a-pass options can't be offered.
  const canPay = paymentsEnabled && !!stripeAccountId

  // Credits a booking costs — matches what BookingService debits. 0 for free / drop-in paths.
  const creditsCost = bookingOptions
    ? bookingOptions.member_credits_cost + guestCount * bookingOptions.guest_credits_cost
    : 0
  // Guests can be paid from several of the member's passes (the API draws the rest after the first),
  // so "short" means more guests than all their passes cover together.
  const guestsCovered = bookingOptions?.guest_max_with_passes
  const passCreditsShort = !!bookingOptions?.usable_pass_id && (guestsCovered != null
    ? guestCount > guestsCovered
    : bookingOptions.usable_pass_credits_remaining != null && creditsCost > bookingOptions.usable_pass_credits_remaining)
  // The passes this booking will use. The API picks them, and it isn't always the first pass: one
  // that covers everyone is used before splitting. Undefined on an older API, or when short.
  const passesUsed = bookingOptions?.pass_use?.find(u => u.guests === guestCount)?.passes
  const spillsToOtherPasses = !passesUsed && !!bookingOptions?.usable_pass_id && !passCreditsShort
    && bookingOptions.usable_pass_credits_remaining != null && creditsCost > bookingOptions.usable_pass_credits_remaining

  // The studio's passes, each with Buy now → Stripe → pass issued → booking made. Shown when the
  // member has no usable pass, and when their pass is short of credits for this booking.
  const renderPassOffers = () => {
    return bookingOptions?.purchasable_pass_templates?.map((pt: PassTemplateOption) => {
      const detail = [
        passCreditText(pt), passExpiryText(pt),
        pt.new_members_only ? 'New members only' : null,
        pt.limit_per_member ? `Limit ${pt.limit_per_member} per member` : null,
      ].filter(Boolean).join(' · ')
      return (
      <div key={pt.id} className={styles.optionCardPf} style={{ cursor: 'default', marginBottom: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div style={{ minWidth: 0 }}>
            <div className={styles.optionTitle}>{pt.name}</div>
            {detail && <span className={styles.optionNote}>{detail}</span>}
            {pt.description && <span className={styles.optionNote}>{pt.description}</span>}
            <span className={styles.optionNote}><PriceTag compact value={pt} currency={pt.currency} /></span>
          </div>
          {purchaseSecret?.templateId !== pt.id && (
            <button onClick={() => startPassPurchase(pt.id)} disabled={purchaseBusyId === pt.id} className={styles.smallBtn} style={{ flexShrink: 0 }}>
              {purchaseBusyId === pt.id ? 'Starting…' : 'Buy now'}
            </button>
          )}
        </div>
        {purchaseSecret?.templateId === pt.id && stripeAccountId && (
          <div style={{ marginTop: '14px' }}>
            <StripePaymentForm
              key={purchaseSecret.clientSecret}
              clientSecret={purchaseSecret.clientSecret}
              stripeAccountId={stripeAccountId}
              submitLabel="Buy & book"
              onSuccess={() => { setPurchaseSecret(null); pollForIssuedPassThenBook(pt.id) }}
              onError={msg => setNote(msg)}
              onExpired={() => { setPurchaseSecret(null); setNote("That payment is closed. If you've just paid, check Home before paying again — otherwise tap the button to start a new one.") }}
            />
          </div>
        )}
      </div>
    )})
  }

  // The membership's own guest rules apply when booking with it; each guest uses one of its sessions.
  // The studio's memberships that would cover this class: Join opens the purchase modal on top of
  // the drawer; once joined, booking-options is re-read and the membership is offered.
  const renderMembershipOffers = () => {
    const offers = bookingOptions?.purchasable_membership_templates ?? []
    if (!canPay || offers.length === 0) return null
    return offers.map(m => (
      <div key={m.id} className={styles.optionCardPf} style={{ cursor: 'default', marginBottom: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div style={{ minWidth: 0 }}>
            <div className={styles.optionTitle}>{m.name}</div>
            <span className={styles.optionNote}>Membership · {m.session_cap == null ? 'unlimited sessions' : `${m.session_cap} sessions per period`}</span>
            {m.description && <span className={styles.optionNote}>{m.description}</span>}
            <span className={styles.optionNote}>{priceLabel(m, formatMoney)}</span>
          </div>
          <button onClick={() => setJoiningMembership(m)} className={styles.smallBtn} style={{ flexShrink: 0 }}>Join</button>
        </div>
      </div>
    ))
  }

  const renderGuestSelector = (membership?: NonNullable<BookingOptions['usable_membership']>) => {
    if (!bookingOptions) return null
    const enabled = membership ? membership.guest_bookings_enabled : bookingOptions.guest_bookings_enabled
    const perBooking = membership ? (membership.guest_max_per_booking ?? 0) : bookingOptions.guest_max_per_booking
    if (!enabled || perBooking <= 0) return null

    const spotsRemaining = occurrence!.spots_remaining
    const spotsCap = spotsRemaining === null ? perBooking : Math.max(0, spotsRemaining - 1)
    const sessionsCap = membership?.sessions_left_this_period != null ? Math.max(0, membership.sessions_left_this_period - 1) : perBooking
    const maxGuests = Math.min(perBooking, spotsCap, sessionsCap)
    if (maxGuests <= 0) return null

    const credits = membership
      ? (membership.sessions_left_this_period != null && guestCount > 0 ? `Uses ${guestCount + 1} of your membership sessions.` : null)
      : creditsLine(bookingOptions.member_credits_cost, bookingOptions.guest_credits_cost, guestCount)

    return (
      <div className={styles.infoCard}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontWeight: 500, fontSize: '15px' }}>Bringing guests?</div>
          <select
            value={guestCount}
            onChange={e => setGuestCount(parseInt(e.target.value))}
            className={styles.selectPf}
          >
            {Array.from({ length: maxGuests + 1 }, (_, n) => (
              <option key={n} value={n}>{n === 0 ? 'No guests' : `${n} guest${n > 1 ? 's' : ''}`}</option>
            ))}
          </select>
        </div>
        {credits && (
          <div style={{ fontSize: '14px', color: 'var(--text-meta)', marginTop: '8px' }}>
            {credits}
          </div>
        )}
      </div>
    )
  }

  const durationMins = durationMinutes(occurrence.starts_at, occurrence.ends_at)
  const spots = spotsLabel(occurrence.spots_remaining)
  const drawerMeta = [
    formatDateTime(occurrence.starts_at, timeZone) + ' – ' + timeOnly(occurrence.ends_at, timeZone),
    durationMins ? `${durationMins} min` : null,
    occurrence.delivery_mode === 'online' ? 'Online' : (occurrence.location_name || 'In person'),
  ].filter(Boolean).join(' · ')

  return (
    <div className={styles.drawerOverlay} onClick={close}>
      <div className={styles.drawerPanel} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="booking-drawer-title">
        <div className={styles.drawerHead}>
          <div style={{ minWidth: 0 }}>
            {STEP_LABELS[step] && <div className={styles.drawerStep}>{STEP_LABELS[step]}</div>}
            <div id="booking-drawer-title" className={styles.drawerTitle}>{occurrence.session_name}</div>
            <div className={styles.drawerMeta}>{drawerMeta}</div>
            {occurrence.instructor_name && (
              <div className={styles.drawerMeta} style={{ marginTop: 2 }}>with {occurrence.instructor_name}</div>
            )}
            {spots && (
              <div
                className={styles.drawerMeta}
                style={{
                  marginTop: 4, fontWeight: 500,
                  color: spots.tone === 'full' ? 'var(--text-footer)' : spots.tone === 'low' ? 'var(--text-warn)' : 'var(--text-meta)',
                }}
              >
                {spots.text}
              </div>
            )}
            {occurrence.is_cancelled && (
              <div className={styles.noticeError} style={{ marginTop: 12, marginBottom: 0 }}>
                This class has been cancelled{occurrence.cancellation_reason ? ` — ${occurrence.cancellation_reason}` : ''}.
              </div>
            )}
          </div>
          <button type="button" aria-label="Close" onClick={close} className={styles.iconClose}>✕</button>
        </div>

        {step === 'auth' && (
          checkingAuth ? (
            <div className={styles.drawerStatus}>Checking…</div>
          ) : nameToken ? (
            <form style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} onSubmit={async e => {
              e.preventDefault()
              if (!firstName.trim() || !lastName.trim()) { setAuthMessage('Please enter your first and last name.'); return }
              setAuthMessage('')
              setAuthBusy(true)
              try { await resolveAuth(nameToken) } finally { setAuthBusy(false) }
            }}>
              <p className={styles.drawerText} style={{ margin: 0 }}>Please add your name to finish signing up.</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label htmlFor="bk-first" className={styles.fieldLabel}>First name</label>
                  <input id="bk-first" type="text" autoComplete="given-name" value={firstName} onChange={e => setFirstName(e.target.value)} className={styles.inputRect} />
                </div>
                <div>
                  <label htmlFor="bk-last" className={styles.fieldLabel}>Last name</label>
                  <input id="bk-last" type="text" autoComplete="family-name" value={lastName} onChange={e => setLastName(e.target.value)} className={styles.inputRect} />
                </div>
              </div>
              <button type="submit" disabled={authBusy} className={styles.blockBtn}>{authBusy ? 'Please wait…' : 'Continue'}</button>
              {authMessage && <div className={styles.noticeError} style={{ marginBottom: 0 }}>{authMessage}</div>}
            </form>
          ) : (
            <div>
              <p className={styles.drawerText}>
                {authMode === 'signin'
                  ? 'Sign in with your email to book. New here? Create an account — your class selection is saved.'
                  : 'Create your account to book. Your class selection is saved.'}
              </p>

              <div style={{ marginBottom: '16px' }}>
                <SocialSignIn variant="studio" onBeforeRedirect={stashBookingForReturn} />
              </div>

              <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {authMode === 'signup' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label htmlFor="bk-first" className={styles.fieldLabel}>First name</label>
                      <input id="bk-first" type="text" autoComplete="given-name" value={firstName} onChange={e => setFirstName(e.target.value)} className={styles.inputRect} />
                    </div>
                    <div>
                      <label htmlFor="bk-last" className={styles.fieldLabel}>Last name</label>
                      <input id="bk-last" type="text" autoComplete="family-name" value={lastName} onChange={e => setLastName(e.target.value)} className={styles.inputRect} />
                    </div>
                  </div>
                )}
                <div>
                  <label htmlFor="bk-email" className={styles.fieldLabel}>Email</label>
                  <input id="bk-email" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} className={styles.input} />
                </div>
                {authMode === 'signup' && (
                  <div>
                    <label htmlFor="bk-dob" className={styles.fieldLabel}>Date of birth (optional)</label>
                    <input id="bk-dob" type="date" autoComplete="bday" {...dateOfBirthLimits()} aria-describedby="bk-dob-hint" value={dateOfBirth} onChange={e => setDateOfBirth(e.target.value)} className={styles.input} />
                    <p id="bk-dob-hint" className={styles.drawerText} style={{ margin: '6px 0 0', fontSize: '14px' }}>Some studios have child and senior prices. You can&apos;t change this later.</p>
                  </div>
                )}
                <div>
                  <label htmlFor="bk-password" className={styles.fieldLabel}>Password</label>
                  <PasswordInput id="bk-password" value={password} onChange={e => setPassword(e.target.value)} className={styles.inputRect}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    aria-describedby={authMode === 'signup' ? 'bk-password-hint' : undefined} />
                  {authMode === 'signup' && (
                    <p id="bk-password-hint" style={{ margin: '6px 0 0', fontSize: '14px', color: 'var(--text-meta)' }}>{PASSWORD_HINT}</p>
                  )}
                  {authMode === 'signin' && (
                    <button type="button" onClick={handleForgotPassword} disabled={authBusy} className={styles.linkBtn} style={{ marginTop: '10px' }}>
                      Forgot password?
                    </button>
                  )}
                </div>

                <button type="submit" disabled={authBusy} className={styles.blockBtn}>
                  {authBusy ? 'Please wait…' : authMode === 'signin' ? 'Continue' : 'Create account'}
                </button>

                {authMessage && (
                  <div className={authMessage.includes('Check your email') ? styles.noticeOk : styles.noticeError} style={{ marginBottom: 0 }}>
                    {authMessage}
                  </div>
                )}

                <p style={{ textAlign: 'center', fontSize: '15px', color: 'var(--text-meta)' }}>
                  {authMode === 'signin' ? (
                    <>New here? <button type="button" onClick={() => { setAuthMode('signup'); setAuthMessage('') }} className={styles.linkBtn}>Create an account</button></>
                  ) : (
                    <>Already have an account? <button type="button" onClick={() => { setAuthMode('signin'); setAuthMessage('') }} className={styles.linkBtn}>Sign in</button></>
                  )}
                </p>
              </form>
            </div>
          )
        )}

        {step === 'agreements' && (
          waiverLoading ? (
            <div className={styles.drawerStatus}>Loading…</div>
          ) : (
            <div>
              <h3 className={styles.resultTitle} style={{ textAlign: 'left', fontSize: '18px' }}>
                {agreementsContext === 'register' ? 'Before you continue' : "This studio's waiver has changed"}
              </h3>
              <p className={styles.drawerText}>
                {agreementsContext === 'register'
                  ? 'Please review and accept the following to finish signing up.'
                  : 'Please review and re-accept the liability waiver to continue booking.'}
              </p>

              {waiverInfo?.text && (
                <div className={styles.infoCard} style={{ maxHeight: '160px', overflowY: 'auto', whiteSpace: 'pre-wrap', fontSize: '15px', color: 'var(--text-body)' }}>
                  {waiverInfo.text}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                {agreementsContext === 'register' && (
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '15px', cursor: 'pointer', color: 'var(--text-body)' }}>
                    <input type="checkbox" checked={agreeTerms} onChange={e => setAgreeTerms(e.target.checked)} style={{ marginTop: '2px' }} />
                    I accept the Terms &amp; Conditions
                  </label>
                )}
                {waiverInfo?.required && (
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '15px', cursor: 'pointer', color: 'var(--text-body)' }}>
                    <input type="checkbox" checked={agreeWaiver} onChange={e => setAgreeWaiver(e.target.checked)} style={{ marginTop: '2px' }} />
                    I accept the Liability Waiver
                  </label>
                )}
              </div>

              {agreementsError && (
                <div className={styles.noticeError} style={{ marginTop: '16px', marginBottom: 0 }}>{agreementsError}</div>
              )}

              <button
                onClick={handleAcceptAgreements}
                disabled={
                  agreementsBusy ||
                  (agreementsContext === 'register' && !agreeTerms) ||
                  (!!waiverInfo?.required && !agreeWaiver)
                }
                className={styles.blockBtn}
                style={{ marginTop: '16px' }}
              >
                {agreementsBusy ? 'Please wait…' : 'Accept & continue'}
              </button>
            </div>
          )
        )}

        {step === 'options' && (
          optionsLoading ? (
            <div className={styles.drawerStatus}>Loading options…</div>
          ) : alreadyBooked ? (
            <div className={styles.resultWrap}>
              <div className={`${styles.resultCircle} ${styles.resultCircleSolid}`}>✓</div>
              <h3 className={styles.resultTitle}>You&apos;re already booked in</h3>
              <p className={styles.drawerText}>
                You have a confirmed booking for {occurrence.session_name} on {formatDateTime(occurrence.starts_at, timeZone)}.
              </p>
              <a href={accountHref} className={styles.blockBtn} style={{ display: 'block', textAlign: 'center' }}>
                View my bookings
              </a>
            </div>
          ) : !bookingOptions ? (
            <div className={styles.drawerStatus}>Loading options…</div>
          ) : bookingOptions.is_bookable === false ? (
            // The API decides (booking-close window, how far ahead, cancelled, past). Never offer
            // payment for a class that can't be booked — that's how money gets taken for nothing.
            <div className={styles.resultWrap}>
              <h3 className={styles.resultTitle}>Booking has closed</h3>
              <p className={styles.drawerText}>
                {bookingOptions.not_bookable_reason || "This class can't be booked online any more. Please contact the studio."}
              </p>
              <button onClick={close} className={styles.blockBtn}>Back to the schedule</button>
            </div>
          ) : (
            <div>
              {note && <div className={styles.noticeWarn}>{note}</div>}

              {bookedMode && (
                <div style={{ fontSize: '15px', color: 'var(--text-meta)', marginBottom: '16px' }}>
                  Attending: <strong style={{ color: 'var(--ink)' }}>{modeLabel(bookedMode)}</strong>
                </div>
              )}

              {!bookingOptions.is_free && bookingOptions.membership_not_usable_reason && (
                <div className={styles.noticeWarn}>{MEMBERSHIP_NOT_USABLE[bookingOptions.membership_not_usable_reason]}</div>
              )}

              {bookingOptions.is_free ? (
                <div>
                  <p className={styles.drawerText}>This class is free — no payment required.</p>
                  {renderGuestSelector()}
                  <button onClick={() => handleConfirmBooking()} className={styles.blockBtn} style={{ marginTop: '12px' }}>
                    Confirm booking{guestCount > 0 ? ` (${guestCount + 1} spots)` : ''}
                  </button>
                </div>
              ) : bookingOptions.usable_membership && !preferPass ? (() => {
                const m = bookingOptions.usable_membership
                const left = m.sessions_left_this_period
                return (
                <div>
                  <div className={styles.infoCard}>
                    <div style={{ fontWeight: 500, fontSize: '15px' }}>Using your membership</div>
                    <div style={{ fontSize: '15px', color: 'var(--text-meta)', marginTop: '2px' }}>
                      {m.name} · {left == null ? 'unlimited sessions' : `${left} session${left === 1 ? '' : 's'} left this period`}
                    </div>
                  </div>
                  {renderGuestSelector(m)}
                  <button onClick={() => handleConfirmBooking(false, 'membership')} className={styles.blockBtn} style={{ marginTop: '12px' }}>
                    Confirm booking{guestCount > 0 ? ` (${guestCount + 1} spots)` : ''}
                  </button>
                  {bookingOptions.usable_pass_id && (
                    <button onClick={() => { setPreferPass(true); setGuestCount(0) }} className={styles.linkBtn} style={{ marginTop: '12px' }}>
                      Use my pass ({bookingOptions.usable_pass_name}) instead
                    </button>
                  )}
                </div>
                )
              })() : bookingOptions.usable_pass_id ? (
                <div>
                  <div className={styles.infoCard}>
                    <div style={{ fontWeight: 500, fontSize: '15px' }}>
                      {passesUsed && passesUsed.length > 1
                        ? `Using ${passesUsed.length} of your passes`
                        : 'Using your pass'}
                    </div>
                    {passesUsed ? passesUsed.map(p => (
                      <div key={p.member_pass_id} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '15px', color: 'var(--text-meta)', marginTop: '6px' }}>
                        <span style={{ minWidth: 0 }}>{p.name}</span>
                        <span style={{ flexShrink: 0, textAlign: 'right' }}>
                          {p.credits_left === null ? 'Unlimited' : `${p.credits} credit${p.credits === 1 ? '' : 's'}, ${p.credits_left} left after`}
                        </span>
                      </div>
                    )) : (
                      <div style={{ fontSize: '15px', color: 'var(--text-meta)', marginTop: '2px' }}>
                        {bookingOptions.usable_pass_name}
                        {bookingOptions.usable_pass_credits_remaining != null &&
                          ` · ${bookingOptions.usable_pass_credits_remaining} credit${bookingOptions.usable_pass_credits_remaining === 1 ? '' : 's'} left`}
                      </div>
                    )}
                  </div>
                  {renderGuestSelector()}
                  {spillsToOtherPasses && (
                    <div style={{ fontSize: '14px', color: 'var(--text-meta)', marginTop: '8px' }}>
                      The rest of the credits come from your other passes.
                    </div>
                  )}
                  {passCreditsShort && (() => {
                    const left = bookingOptions.usable_pass_credits_remaining ?? 0
                    const offers = canPay && (bookingOptions.purchasable_pass_templates?.length ?? 0) > 0
                    return (
                      <>
                        <div className={styles.noticeError}>
                          {guestsCovered != null
                            ? `Your passes have enough credits for ${guestsCovered === 0 ? 'no guests' : `${guestsCovered} guest${guestsCovered === 1 ? '' : 's'}`} in this class.`
                            : `This booking needs ${creditsCost} credits, but your pass has ${left} left.`}{' '}
                          {offers ? 'Bring fewer guests, or buy a new pass below.' : 'Bring fewer guests, or contact the studio.'}
                        </div>
                        {offers && <div style={{ marginTop: '12px' }}>{renderPassOffers()}</div>}
                      </>
                    )
                  })()}
                  <button
                    onClick={() => handleConfirmBooking(false, 'pass')}
                    disabled={passCreditsShort}
                    className={styles.blockBtn}
                    style={{ marginTop: '12px' }}
                  >
                    Confirm booking{guestCount > 0 ? ` (${guestCount + 1} spots)` : ''}
                  </button>
                  {bookingOptions.usable_membership && (
                    <button onClick={() => { setPreferPass(false); setGuestCount(0) }} className={styles.linkBtn} style={{ marginTop: '12px' }}>
                      Use my membership ({bookingOptions.usable_membership.name}) instead
                    </button>
                  )}
                </div>
              ) : !canPay ? (
                <p style={{ fontSize: '14px', color: 'var(--danger)' }}>
                  This class needs payment, but this studio hasn&apos;t set up card payments yet. Please contact the studio to book.
                </p>
              ) : (
                <div>
                  {!bookingOptions.drop_in_allowed && !bookingOptions.purchasable_pass_templates?.length && !bookingOptions.purchasable_membership_templates?.length ? (
                    <p style={{ fontSize: '14px', color: 'var(--danger)' }}>
                      No pricing options are available for this class. Please contact the studio.
                    </p>
                  ) : (
                    <>
                      <p className={styles.drawerText}>
                        {bookingOptions.purchasable_membership_templates?.length
                          ? `To book this class you need a membership or a pass${bookingOptions.drop_in_allowed ? ', or you can pay for a single drop-in' : ''}.`
                          : bookingOptions.drop_in_allowed
                            ? 'You need a pass to book this class, or you can pay for a single drop-in.'
                            : 'You need a pass to book this class.'}
                      </p>

                      {bookingOptions.drop_in_allowed && (
                        <div className={styles.optionCardPf} style={{ cursor: 'default', marginBottom: '10px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                            <div>
                              <div className={styles.optionTitle}>Pay drop-in</div>
                              <span className={styles.optionNote}><EarlyBirdPrice price={bookingOptions.base_price ?? 0} currency={bookingOptions.currency} info={bookingOptions} timeZone={timeZone} /></span>
                            </div>
                            {!dropInSecret && (
                              <button onClick={startDropInPayment} disabled={dropInBusy} className={styles.smallBtn}>
                                {dropInBusy ? 'Starting…' : 'Pay now'}
                              </button>
                            )}
                          </div>
                          {dropInSecret && stripeAccountId && (
                            <div style={{ marginTop: '14px' }}>
                              <StripePaymentForm
                                key={dropInSecret}
                                clientSecret={dropInSecret}
                                stripeAccountId={stripeAccountId}
                                submitLabel="Pay & book"
                                onSuccess={() => { setDropInSecret(null); pollForConfirmedBooking() }}
                                onError={msg => setNote(msg)}
                                onExpired={() => { setDropInSecret(null); setNote("That payment is closed. If you've just paid, check Home before paying again — otherwise tap the button to start a new one.") }}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {renderMembershipOffers()}
                      {renderPassOffers()}
                    </>
                  )}
                </div>
              )}
              {bookingOptions.cancellation_hours != null && (
                <p className={styles.drawerFootnote}>
                  Free cancellation up to {bookingOptions.cancellation_hours} hour{bookingOptions.cancellation_hours === 1 ? '' : 's'} before the class.
                </p>
              )}
            </div>
          )
        )}

        {step === 'waitlist' && (
          optionsLoading ? (
            <div className={styles.drawerStatus}>Loading…</div>
          ) : alreadyBooked ? (
            <div className={styles.resultWrap}>
              <div className={`${styles.resultCircle} ${styles.resultCircleSolid}`}>✓</div>
              <h3 className={styles.resultTitle}>You&apos;re already booked in</h3>
              <p className={styles.drawerText}>
                You have a confirmed booking for {occurrence.session_name} on {formatDateTime(occurrence.starts_at, timeZone)}.
              </p>
              <a href={accountHref} className={styles.blockBtn} style={{ display: 'block', textAlign: 'center' }}>
                View my bookings
              </a>
            </div>
          ) : waitlistPlace ? (
            <div className={styles.resultWrap}>
              <div className={`${styles.resultCircle} ${styles.resultCircleOutline}`}>{waitlistPlace.status === 'promoted' ? '✓' : waitlistPlace.position}</div>
              <h3 className={styles.resultTitle}>{waitlistPlace.status === 'promoted' ? 'A spot opened for you' : <>You&apos;re already on the waitlist</>}</h3>
              <p className={styles.drawerText}>
                {waitlistPlace.status === 'promoted'
                  ? <>Claim it from your account before the offer runs out.</>
                  : <>You&apos;re #{waitlistPlace.position} in line for {occurrence.session_name} on {formatDateTime(occurrence.starts_at, timeZone)}. {autoBookUntil ? <>If your turn comes up, we&apos;ll book you in and let you know.</> : <>We&apos;ll email you if a place opens.</>}</>}
              </p>
              <a href={`${accountHref}?tab=upcoming`} className={styles.blockBtn} style={{ display: 'block', textAlign: 'center' }}>
                {waitlistPlace.status === 'promoted' ? 'Claim my spot' : 'View my waitlist'}
              </a>
            </div>
          ) : (
            <div>
              <p className={styles.drawerText}>
                {autoBookUntil
                  ? <>This session is full. Join the waitlist and if a place opens on your turn, we&apos;ll book you in automatically.</>
                  : <>This session is full. Join the waitlist and we&apos;ll email you if a place opens.</>}
              </p>
              {autoBookUntil && (
                <div className={styles.infoCard} style={{ fontSize: '14px', lineHeight: 1.5 }}>
                  Until {formatDateTime(autoBookUntil, timeZone)}, a place that opens on your turn is booked for you with your pass or membership. After that, or if you don&apos;t have one for this class, we&apos;ll email you to claim it. Your card is never charged automatically. You can leave the waitlist any time.
                </div>
              )}

              {bookingOptions && bookingOptions.guest_bookings_enabled && bookingOptions.guest_max_per_booking > 0 && (
                <div className={styles.infoCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontWeight: 500, fontSize: '15px' }}>Waiting as a group?</div>
                    <select
                      value={guestCount}
                      onChange={e => setGuestCount(parseInt(e.target.value))}
                      className={styles.selectPf}
                    >
                      {Array.from({ length: bookingOptions.guest_max_per_booking + 1 }, (_, n) => (
                        <option key={n} value={n}>{n === 0 ? 'Just me' : `Me + ${n} guest${n > 1 ? 's' : ''}`}</option>
                      ))}
                    </select>
                  </div>
                  {guestCount > 0 && (
                    <div style={{ fontSize: '14px', color: 'var(--text-meta)', marginTop: '8px' }}>
                      You&apos;ll only be promoted once {guestCount + 1} spots open up together.
                    </div>
                  )}
                </div>
              )}

              {waitlistError && <div className={styles.noticeError}>{waitlistError}</div>}

              <button onClick={handleJoinWaitlist} disabled={waitlistBusy} className={styles.blockBtn} style={{ marginTop: '16px' }}>
                {waitlistBusy ? 'Joining…' : `Join the waitlist${guestCount > 0 ? ` (${guestCount + 1} spots)` : ''}`}
              </button>
            </div>
          )
        )}

        {step === 'waitlist-joined' && joinedWaitlistEntry && (
          <div className={styles.resultWrap}>
            <div className={`${styles.resultCircle} ${styles.resultCircleOutline}`}>{joinedWaitlistEntry.position}</div>
            <h3 className={styles.resultTitle}>You&apos;re on the waitlist</h3>
            <p className={styles.drawerText}>
              You&apos;re #{joinedWaitlistEntry.position} in line for {occurrence.session_name} on {formatDateTime(occurrence.starts_at, timeZone)}.{' '}
              {autoBookUntil
                ? <>If a place opens on your turn before {formatDateTime(autoBookUntil, timeZone)}, we&apos;ll book you in and let you know. If your plans change, leave the waitlist.</>
                : <>If a place opens we&apos;ll email you so you can claim it. Nothing is charged until you do.</>}
            </p>
            <a href={`${accountHref}?tab=upcoming`} className={styles.blockBtn} style={{ display: 'block', textAlign: 'center' }}>
              View my waitlist
            </a>
          </div>
        )}

        {step === 'confirming' && (
          <div className={styles.drawerStatus}>{confirmingLabel}</div>
        )}

        {step === 'success' && confirmedBooking && (
          <div className={styles.resultWrap}>
            <div className={`${styles.resultCircle} ${styles.resultCircleSolid}`}>✓</div>
            <h3 className={styles.resultTitle}>You&apos;re booked</h3>
            <p className={styles.drawerText}>
              {confirmedBooking.guestCount > 0
                ? `You and ${confirmedBooking.guestCount} guest${confirmedBooking.guestCount === 1 ? ' are' : 's are'} booked for`
                : "You're booked for"}{' '}
              {occurrence.session_name} on {formatDateTime(occurrence.starts_at, timeZone)}. A confirmation email is on its way.
            </p>
            <CalendarLinks icsUrl={confirmedBooking.calendar_ics_url} googleUrl={confirmedBooking.calendar_google_url} />
            <a href={accountHref} className={styles.blockBtn} style={{ display: 'block', textAlign: 'center' }}>
              View my bookings
            </a>
            {/* Right after booking is when members are most likely to want the app. Renders nothing
                inside the website widget, once installed, or after "Not now". */}
            {studioSlug && <div style={{ marginTop: 16 }}><InstallAppPrompt studioSlug={studioSlug} /></div>}
          </div>
        )}

        {step === 'error' && (
          <div>
            <div className={styles.noticeError}>{errorMessage}</div>
            <button onClick={() => setStep(joiningWaitlist ? 'waitlist' : 'options')} className={styles.blockBtn}>
              {joiningWaitlist ? 'Back to waitlist' : 'Back to options'}
            </button>
          </div>
        )}

        {/* Portalled so it sits above the drawer; React events still bubble to this panel, not the overlay. */}
        {joiningMembership && accessToken && stripeAccountId && studioSlug && createPortal(
          <MembershipPurchaseModal
            template={joiningMembership}
            orgId={orgId}
            token={accessToken}
            studioSlug={studioSlug}
            stripeAccountId={stripeAccountId}
            onClose={() => setJoiningMembership(null)}
            onPurchased={() => {
              // Re-read booking-options: the new membership is offered if it covers this class.
              setJoiningMembership(null)
              setOptionsReload(n => n + 1)
            }}
          />,
          document.body,
        )}
      </div>
    </div>
  )
}

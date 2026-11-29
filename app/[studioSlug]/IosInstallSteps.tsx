'use client'

// How to add the studio site to an iPhone/iPad Home Screen, for whichever browser the page is in.
// Shared by the install card and the notifications prompts. Not in Safari (another browser, or a
// browser inside Instagram, Facebook, Gmail…): "Open this page in Safari first" with Copy link.
// In Safari: Share → Add to Home Screen, plus what to do if it isn't there (Safari inside another
// app looks the same as Safari, so that one can't be detected). iOS older than 16.4: a note that
// notifications need an update (adding to the Home Screen still works).

import { useEffect, useState } from 'react'
import { Compass, Copy, Share, SquarePlus } from 'lucide-react'
import { iosBrowser, iosSupportsPush, type IosBrowser } from '@/lib/installPrompt'

export default function IosInstallSteps({ notifications = false, style }: {
  /** Where the point of installing is notifications: adds the iOS 16.4 note. */
  notifications?: boolean
  style?: React.CSSProperties
}) {
  const [browser, setBrowser] = useState<IosBrowser | null>(null)
  const [oldIos, setOldIos] = useState(false)
  const [host, setHost] = useState('')
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setBrowser(iosBrowser() ?? 'safari')
    setOldIos(!iosSupportsPush())
    setHost(window.location.host)
    setLink(window.location.origin + window.location.pathname)
  }, [])

  if (!browser) return null

  const text: React.CSSProperties = { fontSize: 14, lineHeight: 1.55, color: 'var(--text-body)', margin: 0 }
  const icon: React.CSSProperties = { verticalAlign: '-2px' }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt('Copy this link, then paste it into Safari:', link)
    }
  }

  const updateNote = notifications && oldIos && (
    <p style={{ ...text, color: 'var(--text-warn)' }}>
      Notifications on iPhone need iOS 16.4 or later. Update in <strong>Settings → General → Software Update</strong>.
    </p>
  )

  if (browser !== 'safari') {
    const where = browser === 'chrome' ? 'Chrome' : browser === 'in-app' ? 'this app’s browser' : 'this browser'
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, ...style }}>
        <p style={text}>
          You can&apos;t add it to your Home Screen from {where}. <strong>Open this page in Safari first</strong>:
          copy the link, open Safari, and paste it into the address bar.
        </p>
        <button type="button" onClick={copy} style={{
          alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40, padding: '0 14px',
          border: '1px solid var(--line-strong, var(--line))', borderRadius: 'var(--pill, 999px)', background: 'transparent',
          color: 'var(--ink)', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer',
        }}>
          <Copy size={15} aria-hidden /> {copied ? 'Link copied' : 'Copy link'}
        </button>
        <p style={{ ...text, color: 'var(--text-meta)' }}>Then, in Safari: Share → Add to Home Screen.</p>
        {updateNote}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, ...style }}>
      <ol style={{ ...text, paddingLeft: 20 }}>
        <li>Tap <Share size={15} aria-label="Share" style={icon} /> <strong>Share</strong> in Safari&rsquo;s toolbar.</li>
        <li>Scroll down and tap <SquarePlus size={15} aria-hidden style={icon} /> <strong>Add to Home Screen</strong>.</li>
        <li>Tap <strong>Add</strong>.</li>
      </ol>
      <p style={{ ...text, fontSize: 13, color: 'var(--text-meta)' }}>
        No Add to Home Screen? You&apos;re in another app&apos;s browser. Tap <Compass size={14} aria-label="the compass" style={icon} /> to
        open Safari, or open Safari and go to <strong>{host}</strong>.
      </p>
      {updateNote}
    </div>
  )
}

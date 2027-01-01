import styles from '@/app/home.module.css'
import { PRICING, aud } from './pricing'

export const FAQ = [
  {
    q: "I teach inside a gym's own schedule. Does that still work?",
    a: 'Yes. Use CalaStudio for the classes you run yourself. Classes the venue runs and sells stay on its own system; you decide what each arrangement allows.',
  },
  {
    q: 'Can one pass work at every place I teach?',
    a: 'Yes. Passes and memberships belong to you, so students can use them at any of your classes, or only the ones you choose.',
  },
  {
    q: 'Can I charge seniors, concession card holders or regulars less?',
    a: 'Yes. Set a discount once and it applies to the passes you choose, whether the student buys online or you add the pass for them. If someone fits more than one discount, you decide whether they add together.',
  },
  {
    q: 'Do my students need to download an app?',
    a: 'No. They book on your page in any browser. They can also add it to their phone\'s home screen, where it opens like an app and can send class reminders.',
  },
  {
    q: 'What does it cost?',
    a: `Start on Pay as you go: no monthly fee, just ${PRICING.percentage}% of each booking, plus GST. Or pay a flat ${aud(PRICING.monthly)} a month or ${aud(PRICING.annual)} a year, including GST, with no CalaStudio fee on bookings. Stripe's card fees apply on every plan.`,
  },
]

export default function Faq() {
  return (
    <section className={styles.faq} id="faq">
      <h2 className={styles.h2}>Questions teachers ask</h2>
      <div>
        {FAQ.map(f => (
          <div key={f.q} className={styles.faqItem}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

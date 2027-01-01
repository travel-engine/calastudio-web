import styles from '@/app/home.module.css'

// What a member sees: the price with the reason for any discount next to it. Example figures.
export default function PricingTransparency() {
  return (
    <section className={`${styles.transparency} ${styles.wrap}`}>
      <div className={styles.transparencyCopy}>
        <p className={styles.eyebrow}>Nothing hidden</p>
        <h2 className={styles.h2}>Every member can see why they pay what they pay.</h2>
        <p>Loyalty discounts, concession rates and early-bird prices are shown to members with the reason next to them. Trust builds itself.</p>
      </div>
      <div className={styles.priceCardWrap}>
        <div className={styles.priceCard}>
          <span className={styles.display} style={{ fontSize: 20 }}>Your pricing</span>
          <div className={styles.priceRule}>
            <div><strong>Senior discount</strong><small>10% off class passes</small></div>
            <strong style={{ color: 'var(--brand)' }}>−10%</strong>
          </div>
          <div className={styles.priceRule}>
            <div><strong>Loyalty discount</strong><small>300 classes: 1% off for every 100</small></div>
            <strong style={{ color: 'var(--brand)' }}>−3%</strong>
          </div>
          <div className={styles.priceTotal}>
            <span style={{ color: 'var(--ink-2)' }}>Your 10-class pass</span>
            <span><span className={styles.was}><span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>Was </span>$200.00</span><span className={styles.now}>$174.00</span></span>
          </div>
        </div>
      </div>
    </section>
  )
}

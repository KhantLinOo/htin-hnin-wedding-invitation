import { useEffect, useRef, useState } from 'react'
import coupleMonogram from '../assets/monogram-hh.png'

type Language = 'en' | 'my'
type Copy = { eyebrow: string; title: string; tap: string; open: string; continue: string; together: string; and: string; date: string; label: string }

const copy: Record<Language, Copy> = {
  en: { eyebrow: 'A little something, sealed with love', title: 'You are warmly invited', tap: 'Touch the envelope to open', open: 'Open invitation', continue: 'Enter our celebration', together: 'Together with our families', and: '&', date: 'April 24, 2027', label: 'Wedding invitation' },
  my: { eyebrow: 'ချစ်ခြင်းမေတ္တာဖြင့် ပိတ်ထားသော ဖိတ်စာလေး', title: 'မင်္ဂလာပွဲသို့ လေးစားစွာ ဖိတ်ကြားအပ်ပါသည်', tap: 'စာအိတ်ကို ထိ၍ ဖွင့်ပါ', open: 'ဖိတ်စာဖွင့်ရန်', continue: 'မင်္ဂလာပွဲသို့ ဝင်ရန်', together: 'မိသားစုများနှင့်အတူ', and: 'နှင့်', date: '၂၀၂၇ ခုနှစ်၊ ဧပြီလ ၂၄ ရက်', label: 'မင်္ဂလာဖိတ်စာ' },
}

type Props = { lang: Language; onLanguageChange: (lang: Language) => void; onEnter: () => void }
type Phase = 'sealed' | 'opening' | 'letter' | 'leaving'

export default function InvitationEnvelope({ lang, onLanguageChange, onEnter }: Props) {
  const [phase, setPhase] = useState<Phase>('sealed')
  const timer = useRef<number | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const continueButton = useRef<HTMLButtonElement>(null)
  const text = copy[lang]

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.body.style.overflow = 'hidden'
    trigger.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  useEffect(() => {
    if (phase === 'letter') continueButton.current?.focus()
  }, [phase])

  function openEnvelope() {
    if (phase !== 'sealed') return
    setPhase('opening')
    window.dispatchEvent(new Event('wedding-invitation:opened'))
    timer.current = window.setTimeout(() => setPhase('letter'), 850)
  }

  function enterSite() {
    setPhase('leaving')
    timer.current = window.setTimeout(onEnter, 650)
  }

  return <div className={`envelope-gate lang-${lang} phase-${phase}`} role="dialog" aria-modal="true" aria-label={text.label}>
    <div className="envelope-grain" aria-hidden="true" />
    <div className="envelope-particles" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
    <div className="envelope-topline"><span>H <b>♥</b> H</span><div className="gate-language" aria-label="Choose language"><button type="button" aria-pressed={lang === 'en'} onClick={() => onLanguageChange('en')}>EN</button><span>/</span><button type="button" aria-pressed={lang === 'my'} onClick={() => onLanguageChange('my')}>မြန်မာ</button></div></div>

    <div className="envelope-scene">
      <div className="envelope-letter" aria-live="polite">
        <div className="letter-inner">
          <img src={coupleMonogram} alt="" />
          <p className="letter-eyebrow">{text.together}</p>
          <h1><span className="letter-groom">Htin Lin</span><small>{text.and}</small><span className="letter-bride">Hnin Yadanar Oo</span></h1>
          <div className="letter-rule"><i/><span>✦</span><i/></div>
          <p className="letter-date">{text.date}</p>
          <span className="letter-place">MAWLAMYINE · MYANMAR</span>
          {phase === 'letter' && <button ref={continueButton} className="letter-continue" type="button" onClick={enterSite}>{text.continue}<span aria-hidden="true">↗</span></button>}
        </div>
      </div>
      <div className="envelope-body" aria-hidden="true"><div className="envelope-pocket"/><div className="envelope-flap"/><span className="envelope-seal">H <b>♥</b> H</span></div>
      {phase === 'sealed' && <button ref={trigger} className="envelope-trigger" type="button" onClick={openEnvelope} aria-label={text.open}><span className="sr-only">{text.open}</span></button>}
    </div>

    <div className="envelope-caption"><span className="caption-line"/><p>{phase === 'sealed' ? text.tap : phase === 'opening' ? text.open : text.title}</p><span className="caption-line"/></div>
    <span className="envelope-footnote">APRIL 24 · 2027</span>
  </div>
}

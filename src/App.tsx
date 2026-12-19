import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Heart, Menu, X } from 'lucide-react'
import { wedding } from './config/wedding'
import en from './i18n/translations/en'
import my from './i18n/translations/my'
import Admin from './Admin'
import { submitRsvp } from './services/firebaseRsvp'
import LoveStoryMusic from './components/LoveStoryMusic'
import groomChibi from './assets/groom-chibi.png'
import brideChibi from './assets/bride-chibi.png'
import coupleMonogram from './assets/monogram-hh.png'
import InvitationEnvelope from './components/InvitationEnvelope'

type Lang = 'en' | 'my'
const dictionaries = { en, my }

export default function App() {
  const [adminRoute, setAdminRoute] = useState(() => window.location.hash === '#admin')
  useEffect(() => {
    const syncRoute = () => setAdminRoute(window.location.hash === '#admin')
    window.addEventListener('hashchange', syncRoute)
    return () => window.removeEventListener('hashchange', syncRoute)
  }, [])
  return adminRoute ? <Admin /> : <InvitationSite />
}

function InvitationSite() {
  const [lang, setLang] = useState<Lang>(() => localStorage.getItem('wedding-language') === 'my' ? 'my' : 'en')
  const [menuOpen, setMenuOpen] = useState(false)
  const [active, setActive] = useState('hero')
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [notice, setNotice] = useState<'success' | 'invalid' | 'invalidEmail' | 'error' | ''>('')
  const [busy, setBusy] = useState(false)
  const [invitationOpen, setInvitationOpen] = useState(false)
  const t = dictionaries[lang]
  const navLinks = [{ id: 'couple', label: t.nav.couple }, { id: 'timeline', label: t.nav.timeline }, { id: 'gallery', label: t.nav.gallery }, { id: 'people', label: t.nav.people }, { id: 'details', label: t.nav.location }, { id: 'rsvp', label: t.nav.rsvp }]
  const months = useMemo(() => lang === 'my' ? '၂၀၂၇ ခုနှစ်၊ ဧပြီလ ၂၄ ရက်' : wedding.date, [lang])

  useEffect(() => { document.documentElement.lang = lang; localStorage.setItem('wedding-language', lang) }, [lang])
  useEffect(() => {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) setActive(entry.target.id) }), { rootMargin: '-35% 0px -55% 0px' })
    document.querySelectorAll('section[id], header[id]').forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    document.documentElement.classList.add('motion-ready')
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target) }
    }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })
    document.querySelectorAll('.section-head, .person, .timeline-item, .gallery-item, .people-layout, .details-panel, .rsvp-heading, .rsvp-form').forEach((el, i) => {
      ;(el as HTMLElement).style.setProperty('--reveal-order', String(i % 5))
      observer.observe(el)
    })
    return () => { observer.disconnect(); document.documentElement.classList.remove('motion-ready') }
  }, [])
  useEffect(() => {
    if (lightbox === null) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLightbox(null); if (e.key === 'ArrowRight') setLightbox(v => v === null ? 0 : (v + 1) % wedding.gallery.length); if (e.key === 'ArrowLeft') setLightbox(v => v === null ? 0 : (v + wedding.gallery.length - 1) % wedding.gallery.length) }
    window.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [lightbox])
  const jump = (id: string) => {
    setMenuOpen(false)
    if (id === 'hero') {
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
      return
    }
    document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setNotice('')
    const form = e.currentTarget, data = Object.fromEntries(new FormData(form).entries())
    if (!String(data.name || '').trim()) { setNotice('invalid'); return }
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email))) { setNotice('invalidEmail'); return }
    setBusy(true)
    try {
      if (String(data.website || '').trim()) return
      await submitRsvp({ name: String(data.name).trim(), email: String(data.email || '').trim(), phone: String(data.phone || '').trim(), guests: Number(data.guests), attendance: String(data.attendance), meal: String(data.meal || ''), message: String(data.message || '').trim(), language: lang })
      setNotice('success'); form.reset()
    }
    catch { setNotice('error') } finally { setBusy(false) }
  }

  return <div className={`site ${lang === 'my' ? 'lang-my' : 'lang-en'}`}>
    <div className="particle-field" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 9) % 96}%`, top: `${(i * 59 + 7) % 95}%`, width: `${i % 3 + 3}px`, height: `${i % 3 + 3}px`, animationDelay: `${i * -0.7}s`, animationDuration: `${6 + i % 5}s` }} />)}</div>
    <header className="nav" id="hero">
      <div className="nav-inner">
        <nav className="nav-side nav-left" aria-label="Primary navigation">{navLinks.slice(0, 3).map(({id,label}) => <a className={active === id ? 'active' : ''} href={`#${id}`} key={id} onClick={e => { e.preventDefault(); jump(id) }}>{label}</a>)}</nav>
        <a className="brand" href="#hero" onClick={e => { e.preventDefault(); jump('hero') }} aria-label={`${wedding.groom} and ${wedding.bride} home`}>HL <Heart size={17} fill="currentColor" strokeWidth={0} /> HY</a>
        <nav className="nav-side nav-right" aria-label="More navigation">{navLinks.slice(3).map(({id,label}) => <a className={active === id ? 'active' : ''} href={`#${id}`} key={id} onClick={e => { e.preventDefault(); jump(id) }}>{label}</a>)}<Language lang={lang} setLang={setLang} /></nav>
        <button className="menu-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}>{menuOpen ? <X /> : <Menu />}</button>
      </div>
      <div className={`mobile-menu ${menuOpen ? 'open' : ''}`} aria-hidden={!menuOpen}>
        {navLinks.map(({id,label}) => <a href={`#${id}`} key={id} onClick={e => { e.preventDefault(); jump(id) }}>{label}</a>)}<Language lang={lang} setLang={setLang} />
      </div>
    </header>

    <main>
      <section className="hero" aria-label="Wedding invitation">
        <div className="hero-photo" role="img" aria-label="A couple celebrating their wedding by the sea" />
        <div className="hero-wash" />
        <div className="invitation">
          <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 47 + 13) % 90 + 5}%`, top: `${(i * 67 + 19) % 86 + 7}%`, width: `${i % 4 + 3}px`, height: `${i % 4 + 3}px`, animationDelay: `${i * -0.35}s` }} />)}</div>
          <div className="stamp"><span>HL ♥ HY</span><small>{t.hero.save}</small></div>
          <p className="invite-eyebrow">{t.hero.eyebrow}</p>
          <img className="hero-monogram" src={coupleMonogram} alt="Floral gold H and H wedding monogram" />
          <div className="date-line"><i />{months}<i /></div>
          <div className="hero-loc">MAWLAMYINE · MYANMAR</div>
        </div>
        <a className="hero-scroll" href="#couple" onClick={e => { e.preventDefault(); jump('couple') }}>{t.hero.scroll}<ArrowDown size={15} /></a>
        <div className="hero-index">01 <span>—</span> 09</div>
      </section>

      <section className="intro section-pad" id="couple">
        <div className="section-head"><p className="kicker">{t.couple.kicker}</p><h2>{t.couple.title}</h2><span className="tiny-heart"><Heart size={15} fill="currentColor" /></span></div>
        <div className="couple-grid">
          <article className="person groom"><div className="portrait-wrap chibi-portrait"><img src={groomChibi} alt="Cute illustrated chibi avatar of the groom" loading="lazy"/><span className="portrait-num">01</span></div><div className="person-text"><span className="person-role">{t.couple.groom}</span><h3 className="profile-name name-groom">{wedding.groom}</h3><p>{t.couple.bioG}</p></div></article>
          <div className="couple-amp">&</div>
          <article className="person bride"><div className="portrait-wrap chibi-portrait"><img src={brideChibi} alt="Cute illustrated chibi avatar of the bride" loading="lazy"/><span className="portrait-num">02</span></div><div className="person-text"><span className="person-role">{t.couple.bride}</span><h3 className="profile-name name-bride">{wedding.bride}</h3><p>{t.couple.bioB}</p></div></article>
        </div>
      </section>

      <section className="story section-pad" id="timeline"><div className="section-head"><p className="kicker">{t.story.kicker}</p><h2>{t.story.title}</h2><p className="section-sub">{t.story.sub}</p><LoveStoryMusic labels={t.story.music}/></div><div className="timeline">{t.story.events.map((item, i) => <article className={`timeline-item ${i % 2 ? 'right' : ''}`} key={item.title}><div className="timeline-dot"><span>{String(i + 1).padStart(2, '0')}</span></div><div className="timeline-copy"><span className="timeline-date">{item.date}</span><h3>{item.title}</h3><p>{item.desc}</p></div></article>)}</div></section>

      <section className="gallery section-pad" id="gallery"><div className="section-head"><p className="kicker">{t.gallery.kicker}</p><h2>{t.gallery.title}</h2><p className="section-sub">{t.gallery.sub}</p></div><div className="gallery-grid">{wedding.gallery.map((url, i) => <button className={`gallery-item gallery-${i + 1}`} key={`${url}-${i}`} onClick={() => setLightbox(i)} aria-label={`Open photograph ${i + 1}`}><img src={url} alt={`Wedding memory ${i + 1}`} loading="lazy"/><span>0{i + 1}</span></button>)}</div></section>

      <section className="people section-pad" id="people"><div className="section-head"><p className="kicker">{t.people.kicker}</p><h2>{t.people.title}</h2><p className="section-sub">{t.people.sub}</p></div><div className="people-layout"><img src={wedding.couple} alt="A couple sharing a joyful moment" loading="lazy"/><div className="people-copy"><article><span className="person-role">01 — {t.people.family}</span><h3>{t.people.family}</h3><p>{t.people.familyText}</p></article><article><span className="person-role">02 — {t.people.friends}</span><h3>{t.people.friends}</h3><p>{t.people.friendsText}</p></article><Heart className="people-heart" size={23} /></div></div></section>

      <section className="details section-pad" id="details"><div className="details-photo" role="img" aria-label="Romantic wedding venue by the water"/><div className="details-panel"><p className="kicker">{t.details.kicker}</p><h2>{t.details.title}</h2><div className="detail-date">{months}</div><div className="detail-rule"/><dl><div><dt>{t.details.time}</dt><dd>{wedding.ceremony}</dd></div><div><dt>{t.details.reception}</dt><dd>{wedding.reception}</dd></div><div><dt>{t.details.venue}</dt><dd>{wedding.venue}<small>{wedding.address}</small></dd></div><div><dt>{t.details.dress}</dt><dd>{t.details.dressValue}</dd></div></dl><a className="outline-link" href={wedding.mapsUrl} target="_blank" rel="noreferrer">{t.details.directions}<ArrowRight size={16}/></a><p className="detail-note">{t.details.note}</p></div></section>

      <section className="rsvp section-pad" id="rsvp"><div className="rsvp-heading"><p className="kicker">{t.rsvp.kicker}</p><h2>{t.rsvp.title}</h2><p>{t.rsvp.sub}</p><div className="rsvp-flower">✳</div></div><form className="rsvp-form" onSubmit={submit} noValidate><label>{t.rsvp.name}<input name="name" autoComplete="name" required/></label><div className="form-row"><label>{t.rsvp.email}<input name="email" type="email" autoComplete="email"/></label><label>{t.rsvp.phone}<input name="phone" type="tel" autoComplete="tel"/></label></div><div className="form-row"><label>{t.rsvp.guests}<select name="guests" defaultValue="1">{[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n}</option>)}</select></label><label>{t.rsvp.meal}<select name="meal" defaultValue=""><option value="">{t.rsvp.mealOptions}</option><option value="standard">{t.rsvp.standard}</option><option value="vegetarian">{t.rsvp.vegetarian}</option></select></label></div><fieldset><legend>{t.rsvp.attendance}</legend><label className="radio-choice"><input type="radio" name="attendance" value="accept" defaultChecked/><span>{t.rsvp.yes}</span></label><label className="radio-choice"><input type="radio" name="attendance" value="decline"/><span>{t.rsvp.no}</span></label></fieldset><label>{t.rsvp.message}<textarea name="message" rows={3} placeholder={t.rsvp.placeholder}/></label><label className="rsvp-trap" aria-hidden="true" tabIndex={-1}>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off"/></label><div className="form-bottom"><button className="submit-button" disabled={busy}>{busy ? t.rsvp.sending : t.rsvp.submit}<ArrowRight size={16}/></button><button type="button" className="decline-button" onClick={() => { const f = document.querySelector<HTMLInputElement>('input[name="attendance"][value="decline"]'); if (f) f.checked = true; document.querySelector<HTMLFormElement>('.rsvp-form')?.requestSubmit() }}>{t.rsvp.decline}</button></div>{notice && <p className={`form-notice ${notice}`} role="status">{notice === 'invalid' ? t.rsvp.required : notice === 'invalidEmail' ? t.rsvp.invalidEmail : notice === 'error' ? t.rsvp.error : t.rsvp.success}</p>}</form></section>
    </main>

    <footer className="footer"><a href="#hero" className="footer-brand" onClick={e => { e.preventDefault(); jump('hero') }}>HL <Heart size={15} fill="currentColor" strokeWidth={0}/> HY</a><p>{t.footer.thanks}</p><span className="footer-date">{wedding.date} · {wedding.venue}</span><div className="footer-actions"><button className="top-button" onClick={() => jump('hero')} aria-label={t.footer.top}><ArrowUp size={17}/>{t.footer.top}</button><a href="#admin" className="admin-entry">{t.footer.admin}</a></div><small>© 2027 Htin Lin & Hnin Yadanar Oo · {t.footer.rights}</small></footer>
    {lightbox !== null && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Wedding gallery" onClick={() => setLightbox(null)}><button className="lightbox-close" onClick={() => setLightbox(null)} aria-label={t.lightbox.close}><X/></button><button className="lightbox-arrow prev" onClick={e => { e.stopPropagation(); setLightbox((lightbox + wedding.gallery.length - 1) % wedding.gallery.length) }} aria-label={t.lightbox.previous}><ArrowLeft/></button><img src={wedding.gallery[lightbox]} alt={`Wedding memory ${lightbox + 1}`} onClick={e => e.stopPropagation()}/><button className="lightbox-arrow next" onClick={e => { e.stopPropagation(); setLightbox((lightbox + 1) % wedding.gallery.length) }} aria-label={t.lightbox.next}><ArrowRight/></button><span className="lightbox-counter">{String(lightbox + 1).padStart(2,'0')} / {String(wedding.gallery.length).padStart(2,'0')}</span></div>}
    {!invitationOpen && <InvitationEnvelope lang={lang} onLanguageChange={setLang} onEnter={() => setInvitationOpen(true)} />}
  </div>
}

function Language({ lang, setLang }: { lang: Lang; setLang: (lang: Lang) => void }) { return <div className="language" aria-label="Choose language"><button className={lang === 'en' ? 'selected' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button><span>/</span><button className={lang === 'my' ? 'selected' : ''} aria-pressed={lang === 'my'} onClick={() => setLang('my')}>မြန်မာ</button></div> }

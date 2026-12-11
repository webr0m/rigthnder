import React, { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { Legal, Modal } from './Shared';
import LanguagePicker, { useLanguage } from './LanguagePicker';
import { GOOGLE_PLAY_LISTING } from './play-links.mjs';
import { REFERRAL_CODE_PATTERN } from './referrals.mjs';
import './marketing.css';
import IosInstallButton from './IosInstallButton';
const copy = {
  es: {
    title: ['INVITA.', 'CONECTA.', 'GANA BENEFICIOS.'],
    intro: 'El programa de afiliados de OnlyFachos se activa desde la app.',
    benefit: 'Tu principal beneficio será una versión sin anuncios',
    premium:
      'También podrás obtener funciones premium que anunciaremos en su momento. Las condiciones de acceso a los beneficios se comunicarán más adelante.',
    how: 'Actívalo desde la app',
    steps: [
      [
        'Abre OnlyFachos.',
        'En Android, instala OnlyFachos desde Google Play. En iPhone o iPad, abre el enlace de iOS de esta página. Crea tu cuenta o inicia sesión.',
      ],
      [
        'Activa tu enlace.',
        'En la app, ve a Mi perfil → Programa de afiliados y activa tu enlace personal.',
      ],
      [
        'Invita y consulta tus referidos.',
        'Comparte tu enlace. Tu invitado debe introducir el código o enlace al crear su cuenta en la app. Podrás consultar sus registros y confirmaciones desde tu panel.',
      ],
    ],
    play: 'Descargar en Google Play',
    ios: 'Si eres iOS (iPhone/iPad, etc.), usa este link para usar Only Fachos',
    invite: 'Tu código de invitación',
    inviteHelp:
      'Copia este código e introdúcelo durante el registro en la app para reconocer la invitación.',
    legal: ['Privacidad', 'Comunidad', 'Seguridad infantil', 'Eliminar cuenta'],
    contact: 'Contacto',
    age: 'Comunidad para mayores de 18 años.',
    image: 'Imagen de campaña creada con IA. Personas ficticias.',
  },
  en: {
    title: ['INVITE.', 'CONNECT.', 'EARN BENEFITS.'],
    intro: 'Activate the OnlyFachos affiliate program in the app.',
    benefit: 'Your main benefit will be an ad-free version',
    premium:
      'You will also be able to earn premium features that we will announce in due course. The conditions for accessing these benefits will be shared later.',
    how: 'Activate it in the app',
    steps: [
      [
        'Open OnlyFachos.',
        'On Android, install OnlyFachos from Google Play. On iPhone or iPad, open the iOS link on this page. Create an account or sign in.',
      ],
      [
        'Activate your link.',
        'In the app, go to My profile → Affiliate program and activate your personal link.',
      ],
      [
        'Invite and track referrals.',
        'Share your link. Your invitee must enter the code or link when creating an account in the app. Track sign-ups and confirmations in your dashboard.',
      ],
    ],
    play: 'Download on Google Play',
    ios: 'Using iOS (iPhone/iPad)? Use this link to access Only Fachos',
    invite: 'Your invitation code',
    inviteHelp: 'Copy this code and enter it when registering in the app to credit the invitation.',
    legal: ['Privacy', 'Community', 'Child safety', 'Delete account'],
    contact: 'Contact',
    age: 'A community for adults aged 18 and over.',
    image: 'AI-generated campaign image. Fictional people.',
  },
  de: {
    title: ['EINLADEN.', 'VERBINDEN.', 'VORTEILE SICHERN.'],
    intro: 'Aktiviere das OnlyFachos-Partnerprogramm in der App.',
    benefit: 'Dein wichtigster Vorteil wird eine werbefreie Version sein',
    premium:
      'Außerdem kannst du Premium-Funktionen erhalten, die wir zu gegebener Zeit ankündigen werden. Die Bedingungen für diese Vorteile geben wir später bekannt.',
    how: 'In der App aktivieren',
    steps: [
      [
        'Öffne OnlyFachos.',
        'Installiere OnlyFachos auf Android über Google Play. Öffne auf dem iPhone oder iPad den iOS-Link auf dieser Seite. Erstelle ein Konto oder melde dich an.',
      ],
      [
        'Aktiviere deinen Link.',
        'Gehe in der App zu Mein Profil → Partnerprogramm und aktiviere deinen persönlichen Link.',
      ],
      [
        'Einladen und Empfehlungen verfolgen.',
        'Teile deinen Link. Eingeladene Personen müssen den Code oder Link bei der Registrierung in der App eingeben. Im Dashboard siehst du Anmeldungen und Bestätigungen.',
      ],
    ],
    play: 'Bei Google Play herunterladen',
    ios: 'Du nutzt iOS (iPhone/iPad)? Verwende diesen Link für Only Fachos',
    invite: 'Dein Einladungscode',
    inviteHelp:
      'Kopiere diesen Code und gib ihn bei der Registrierung in der App ein, um die Einladung zuzuordnen.',
    legal: ['Datenschutz', 'Community', 'Kinderschutz', 'Konto löschen'],
    contact: 'Kontakt',
    age: 'Eine Community für Erwachsene ab 18 Jahren.',
    image: 'KI-generiertes Kampagnenbild. Fiktive Personen.',
  },
};
const legalRoutes = {
  '/privacidad': 'privacy',
  '/terminos': 'terms',
  '/seguridad-infantil': 'child-safety',
  '/eliminar-cuenta': 'account-deletion',
};
function Brand() {
  return (
    <span className="m-brand">
      ONLY<span>FACHOS</span>
    </span>
  );
}
export default function Marketing() {
  const lang = useLanguage(),
    c = copy[lang] || copy.es;
  const [legal, setLegal] = useState(legalRoutes[location.pathname] || null);
  const root = useRef(null);
  const code = new URLSearchParams(location.search).get('ref') || '';
  useEffect(() => {
    document.documentElement.dataset.theme = 'dark';
    document.title =
      'OnlyFachos · ' +
      ({ es: 'Programa de afiliados', en: 'Affiliate program', de: 'Partnerprogramm' }[lang] ||
        'OnlyFachos');
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('m-visible');
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 },
    );
    root.current.querySelectorAll('[data-reveal]').forEach((el) => observer.observe(el));
    const sync = () => setLegal(legalRoutes[location.pathname] || null);
    window.addEventListener('popstate', sync);
    return () => {
      observer.disconnect();
      window.removeEventListener('popstate', sync);
    };
  }, [lang]);
  function openLegal(event, path) {
    event.preventDefault();
    history.pushState({}, '', path);
    setLegal(legalRoutes[path]);
  }
  function closeLegal() {
    history.pushState({}, '', '/');
    setLegal(null);
  }
  return (
    <div ref={root} className="marketing m-paused">
      <header className="m-header">
        <a href="/" aria-label="OnlyFachos">
          <Brand />
        </a>
        <nav>
          <a href="#afiliados">{c.how}</a>
        </nav>
        <div className="m-header-actions">
          <LanguagePicker />
        </div>
      </header>
      <main>
        <section className="m-hero" aria-labelledby="m-title">
          <div className="m-hero-image">
            <img
              src="/marketing/encuentro-1942.webp"
              srcSet="/marketing/encuentro-960.webp 960w, /marketing/encuentro-1942.webp 1942w"
              sizes="100vw"
              fetchPriority="high"
              alt=""
              width="1942"
              height="809"
            />
          </div>
          <div className="m-hero-shade" />
          <div className="m-hero-copy">
            <h1 id="m-title">
              {c.title[0]}
              <br />
              <em>{c.title[1]}</em>
              <br />
              {c.title[2]}
            </h1>
            <p className="m-intro">{c.intro}</p>
            <a className="m-cta" href={GOOGLE_PLAY_LISTING}>
              <Play size={20} />
              {c.play}
            </a>
            <IosInstallButton
              href={'/ios/' + (REFERRAL_CODE_PATTERN.test(code) ? '?ref=' + code : '')}
            />
            <a
              className="m-ios-link"
              href={'/ios/' + (REFERRAL_CODE_PATTERN.test(code) ? '?ref=' + code : '')}
            >
              {c.ios}
            </a>
          </div>
        </section>
        <section className="m-affiliates m-wrap" id="beneficios">
          <div>
            <h2>{c.benefit}</h2>
            <p>{c.premium}</p>
          </div>
        </section>
        <section className="m-how m-wrap" id="afiliados">
          <div className="m-how-heading">
            <h2>{c.how}</h2>
          </div>
          {REFERRAL_CODE_PATTERN.test(code) && (
            <div className="m-referral-code">
              <label>
                {c.invite}
                <input readOnly value={code} onFocus={(e) => e.currentTarget.select()} />
              </label>
              <p>{c.inviteHelp}</p>
            </div>
          )}
          <div className="m-steps">
            {c.steps.map(([title, description]) => (
              <article key={title}>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="m-footer m-wrap">
        <div>
          <a href="/" aria-label="OnlyFachos">
            <Brand />
          </a>
          <p>{c.age}</p>
          <small>{c.image}</small>
        </div>
        <div className="m-footer-links">
          {Object.keys(legalRoutes).map((path, i) => (
            <a key={path} href={path} onClick={(e) => openLegal(e, path)}>
              {c.legal[i]}
            </a>
          ))}
          <a href="mailto:admin@webrom.cc">{c.contact}</a>
          <a href={GOOGLE_PLAY_LISTING}>Google Play</a>
        </div>
        <span className="m-copyright">© {new Date().getFullYear()} OnlyFachos · Webrom</span>
      </footer>
      {legal && (
        <Modal title={c.legal[Object.values(legalRoutes).indexOf(legal)]} onClose={closeLegal}>
          <Legal type={legal} />
        </Modal>
      )}
    </div>
  );
}

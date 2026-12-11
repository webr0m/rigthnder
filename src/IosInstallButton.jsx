import React, { useId, useState } from 'react';
import { Download, Share } from 'lucide-react';
import { useLanguage } from './LanguagePicker';
import './ios-install.css';

const copy = {
  es: {
    button: 'Instalar en iPhone',
    title: 'Añade OnlyFachos a tu iPhone o iPad',
    safari: 'Abre este enlace en Safari en tu iPhone o iPad:',
    open: 'Abrir OnlyFachos',
    share: 'Toca Compartir: el cuadrado con una flecha hacia arriba.',
    home: 'Elige Añadir a pantalla de inicio. Si no aparece, búscalo en Editar acciones.',
    add: 'Si aparece Abrir como app web, actívalo. Toca Añadir.',
    launch: 'Abre OnlyFachos desde el nuevo icono de tu pantalla de inicio.',
  },
  en: {
    button: 'Install on iPhone',
    title: 'Add OnlyFachos to your iPhone or iPad',
    safari: 'Open this link in Safari on your iPhone or iPad:',
    open: 'Open OnlyFachos',
    share: 'Tap Share: the square with an upward arrow.',
    home: 'Choose Add to Home Screen. If it is missing, look under Edit Actions.',
    add: 'If Open as Web App appears, turn it on. Tap Add.',
    launch: 'Open OnlyFachos using the new icon on your Home Screen.',
  },
  de: {
    button: 'Auf dem iPhone installieren',
    title: 'OnlyFachos zum iPhone oder iPad hinzufügen',
    safari: 'Öffne diesen Link in Safari auf deinem iPhone oder iPad:',
    open: 'OnlyFachos öffnen',
    share: 'Tippe auf Teilen: das Quadrat mit dem Pfeil nach oben.',
    home: 'Wähle Zum Home-Bildschirm. Fehlt die Option, suche unter Aktionen bearbeiten.',
    add: 'Aktiviere Als Web-App öffnen, falls die Option erscheint. Tippe auf Hinzufügen.',
    launch: 'Öffne OnlyFachos über das neue Symbol auf deinem Home-Bildschirm.',
  },
};

export default function IosInstallButton({ href = '/ios/' }) {
  const language = useLanguage();
  const c = copy[language] || copy.es;
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <div className="ios-install">
      <button
        type="button"
        className="ios-install-trigger"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((value) => !value)}
      >
        <Download size={20} aria-hidden="true" />
        {c.button}
      </button>
      <div id={id} className="ios-install-panel" hidden={!expanded}>
        <h2>{c.title}</h2>
        <ol>
          <li>
            {c.safari} <a href={href}>{c.open}</a>
          </li>
          <li>
            <Share size={18} aria-hidden="true" /> {c.share}
          </li>
          <li>{c.home}</li>
          <li>{c.add}</li>
        </ol>
        <p>{c.launch}</p>
      </div>
    </div>
  );
}

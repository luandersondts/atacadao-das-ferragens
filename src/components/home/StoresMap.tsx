/**
 * Unidades: as quatro lojas plotadas por coordenada sobre uma grade de levantamento,
 * com painel de detalhes da unidade selecionada. Funciona inteiro por teclado.
 */
import { useId, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Clock, MapPin, MessageSquare, Navigation, Phone } from 'lucide-react';
import type { StoreView } from './store-types';

// enquadramento do levantamento (graus)
const BOX = { lngMin: -38.62, lngMax: -38.1, latMin: -12.97, latMax: -12.6 };
const VW = 640;
const VH = Math.round((VW * (BOX.latMax - BOX.latMin)) / (BOX.lngMax - BOX.lngMin));

const px = (lng: number) => ((lng - BOX.lngMin) / (BOX.lngMax - BOX.lngMin)) * VW;
const py = (lat: number) => ((BOX.latMax - lat) / (BOX.latMax - BOX.latMin)) * VH;

/** distância em km (haversine) */
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const WhatsIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm4.52 11.99c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43s.17-.25.25-.41.04-.31-.02-.43-.56-1.34-.76-1.84c-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07s.89 2.4 1.01 2.56c.12.17 1.75 2.67 4.23 3.74 2.07.89 2.49.71 2.94.67.48-.05 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18s-.22-.16-.47-.28z" />
  </svg>
);

export default function StoresMap({ stores }: { stores: StoreView[] }) {
  const [sel, setSel] = useState(0);
  const uid = useId();
  const s = stores[sel];

  const gridLng = useMemo(() => {
    const out: number[] = [];
    for (let v = Math.ceil(BOX.lngMin * 10) / 10; v <= BOX.lngMax; v += 0.1) out.push(+v.toFixed(1));
    return out;
  }, []);
  const gridLat = useMemo(() => {
    const out: number[] = [];
    for (let v = Math.ceil(BOX.latMin * 10) / 10; v <= BOX.latMax; v += 0.1) out.push(+v.toFixed(1));
    return out;
  }, []);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = stores.length;
    let next = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % n;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + n) % n;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    if (next < 0) return;
    e.preventDefault();
    setSel(next);
    document.getElementById(`${uid}-tab-${next}`)?.focus();
  };

  if (!s) return null;
  const origin = s.coords;

  return (
    <MotionConfig reducedMotion="user">
      <div className="units">
        <div className="units__tabs" role="tablist" aria-label="Unidades" aria-orientation="vertical">
          {stores.map((st, i) => (
            <button
              key={st.id}
              id={`${uid}-tab-${i}`}
              role="tab"
              type="button"
              aria-selected={i === sel}
              aria-controls={`${uid}-panel`}
              tabIndex={i === sel ? 0 : -1}
              className="units__tab"
              onClick={() => setSel(i)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <span className="units__idx mono">{String(i + 1).padStart(2, '0')}</span>
              <span className="units__tab-name">{st.name}</span>
              <span className="units__tab-city mono">
                {st.city} · {st.state}
              </span>
            </button>
          ))}
        </div>

        <figure className="units__plot" aria-hidden="true">
          <svg viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="xMidYMid meet">
            <defs>
              <pattern id={`${uid}-minor`} width={VW / 26} height={VW / 26} patternUnits="userSpaceOnUse">
                <path d={`M ${VW / 26} 0 L 0 0 0 ${VW / 26}`} fill="none" stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width={VW} height={VH} fill={`url(#${uid}-minor)`} />
            {gridLng.map((v) => (
              <g key={`x${v}`}>
                <line x1={px(v)} x2={px(v)} y1={0} y2={VH} className="units__grid" />
                <text x={px(v) + 4} y={VH - 6} className="units__gridlabel">
                  {Math.abs(v).toFixed(1).replace('.', ',')}°O
                </text>
              </g>
            ))}
            {gridLat.map((v) => (
              <g key={`y${v}`}>
                <line x1={0} x2={VW} y1={py(v)} y2={py(v)} className="units__grid" />
                <text x={4} y={py(v) - 4} className="units__gridlabel">
                  {Math.abs(v).toFixed(1).replace('.', ',')}°S
                </text>
              </g>
            ))}
            <text x={VW - 10} y={VH * 0.62} textAnchor="end" className="units__sea">
              Oceano Atlântico →
            </text>
            <text x={px(-38.6)} y={VH - 30} className="units__sea">
              Baía de Todos os Santos
            </text>

            {/* ligações a partir da unidade selecionada */}
            {origin &&
              stores.map((st, i) =>
                i === sel || !st.coords ? null : (
                  <g key={`l${st.id}`}>
                    <motion.line
                      x1={px(origin.lng)}
                      y1={py(origin.lat)}
                      initial={{ x2: px(origin.lng), y2: py(origin.lat) }}
                      animate={{ x2: px(st.coords.lng), y2: py(st.coords.lat) }}
                      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                      className="units__link"
                    />
                    <text x={(px(origin.lng) + px(st.coords.lng)) / 2} y={(py(origin.lat) + py(st.coords.lat)) / 2 - 6} textAnchor="middle" className="units__km">
                      {Math.round(km(origin, st.coords))} km
                    </text>
                  </g>
                ),
              )}

            {stores.map((st, i) =>
              st.coords ? (
                <g
                  key={st.id}
                  transform={`translate(${px(st.coords.lng)} ${py(st.coords.lat)})`}
                  className="units__pin"
                  data-active={i === sel || undefined}
                  onClick={() => setSel(i)}
                >
                  <circle r="18" className="units__halo" />
                  <rect x="-6" y="-6" width="12" height="12" transform="rotate(45)" className="units__mark" />
                  <text x="14" y="-12" className="units__pinlabel">
                    {String(i + 1).padStart(2, '0')} {st.name}
                  </text>
                </g>
              ) : null,
            )}
          </svg>
          <figcaption className="mono">Posições aproximadas · grade de 0,1°</figcaption>
        </figure>

        <div className="units__panel" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${sel}`} aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28 }}>
              <p className="units__coord mono">{s.coordLabel ?? `${s.city} · ${s.state}`}</p>
              <h3 className="units__name">{s.name}</h3>
              <dl className="units__facts">
                <div>
                  <dt>
                    <MapPin size={16} aria-hidden="true" /> Endereço
                  </dt>
                  <dd>{s.address || `${s.neighborhood ? `${s.neighborhood}, ` : ''}${s.city} – ${s.state}. Endereço completo em breve.`}</dd>
                </div>
                <div>
                  <dt>
                    <Clock size={16} aria-hidden="true" /> Horário
                  </dt>
                  <dd>{s.hours || 'Consulte pelo telefone ou formulário.'}</dd>
                </div>
                {s.phone && (
                  <div>
                    <dt>
                      <Phone size={16} aria-hidden="true" /> Telefone
                    </dt>
                    <dd>{s.phone}</dd>
                  </div>
                )}
              </dl>
              <div className="units__actions">
                {s.wa && (
                  <a className="btn" href={`${s.wa}?text=${encodeURIComponent(`Olá! Vim pelo site e gostaria de falar com a unidade ${s.name}.`)}`} target="_blank" rel="noopener">
                    <WhatsIcon /> WhatsApp
                  </a>
                )}
                {s.tel && (
                  <a className="btn btn--outline-light" href={s.tel}>
                    <Phone size={18} aria-hidden="true" /> Ligar
                  </a>
                )}
                {s.maps && (
                  <a className="btn btn--outline-light" href={s.maps} target="_blank" rel="noopener">
                    <Navigation size={18} aria-hidden="true" /> Como chegar
                  </a>
                )}
                <a className={s.wa ? 'btn btn--outline-light' : 'btn'} href={`/contato?loja=${s.id}`}>
                  <MessageSquare size={18} aria-hidden="true" /> Enviar mensagem
                </a>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

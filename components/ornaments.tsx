// components/ornaments.tsx — sitenin süsleri. Hepsi CSS değişkenleriyle
// boyanır; koyu temada kendiliğinden açık tonlara geçer.
//
//   Arma     lale arması: çember içinde bir lale, iki saz yaprağı (Japon
//            arması "kamon" gibi tek renk; Osmanlı lalesi)
//   Tezhip   yazı başlığının üstünde ince bir tezhip: ortada gül, iki yanda
//            altın cetvel ve yaprak uçları
//   Durak    eski yazmalarda beyitleri ayıran altın gül
//   Hatime   yazının sonunu bildiren, ters üçgen dizili üç gül
//   Cetvel   iki yanı incelen altın çizgi, ortasında durak

export function Arma({ className = 'arma', title }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <circle cx="32" cy="32" r="29.6" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M32 36.7 C32.75 41.95 31.4 47.2 32 51.7" fill="none" stroke="currentColor" strokeWidth="1.72" strokeLinecap="round" />
      <path d="M31.85 49 C25.1 46.6 19.4 39.1 18.2 26.8 C22.4 34.3 26.6 40.6 31.85 44.8Z" fill="currentColor" />
      <path d="M32.15 49 C38.9 46.6 44.6 39.1 45.8 26.8 C41.6 34.3 37.4 40.6 32.15 44.8Z" fill="currentColor" />
      <path d="M32 12.7 C36.95 20.95 37.25 29.2 32 36.7 C26.75 29.2 27.05 20.95 32 12.7Z" fill="currentColor" />
      <path d="M30.95 36.7 C23.6 35.5 19.7 27.1 20.9 16.3 C23.6 23.2 26.9 28.9 30.5 32.8Z" fill="currentColor" />
      <path d="M33.05 36.7 C40.4 35.5 44.3 27.1 43.1 16.3 C40.4 23.2 37.1 28.9 33.5 32.8Z" fill="currentColor" />
    </svg>
  );
}

function TezhipYarim({ ayna = false }: { ayna?: boolean }) {
  return (
    <g fill="none" transform={ayna ? 'translate(260 0) scale(-1 1)' : undefined}>
      <path className="c-zer" d="M116 14 H22" strokeWidth="0.9" />
      <path className="c-lacivert" d="M114 10.6 H46" strokeWidth="0.6" />
      <path className="c-firuze" d="M114 17.4 H46" strokeWidth="0.6" />
      <path className="k-zer" d="M22 14 C17 11 12 11.8 6 14 C12 16.2 17 17 22 14Z" />
      <circle className="k-mercan" cx="34" cy="14" r="1.5" />
      <circle className="k-lacivert" cx="46" cy="10.6" r="0.9" />
      <circle className="k-firuze" cx="46" cy="17.4" r="0.9" />
    </g>
  );
}

export function Tezhip() {
  return (
    <svg className="tezhip" viewBox="0 0 260 28" aria-hidden="true">
      <TezhipYarim />
      <TezhipYarim ayna />
      <g className="k-lacivert">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <ellipse key={a} cx="130" cy="7.96" rx="2.49" ry="4.46" transform={`rotate(${a} 130 14)`} />
        ))}
      </g>
      <circle className="k-mercan" cx="130" cy="14" r="2.49" />
      <circle className="c-zer" cx="130" cy="14" r="10.5" fill="none" strokeWidth="0.79" />
    </svg>
  );
}

export function Durak() {
  return <span className="durak" aria-hidden="true" />;
}

export function Hatime() {
  return (
    <div className="son" aria-hidden="true">
      <span className="durak" />
      <span className="durak" />
      <span className="durak" />
    </div>
  );
}

export function Cetvel() {
  return (
    <div className="cetvel" aria-hidden="true">
      <span className="durak" />
    </div>
  );
}

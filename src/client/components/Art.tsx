import type { Dir } from '../../shared/puzzle';

/** Little spirit with eyes that look the way it last travelled. */
export const WispArt = ({ look }: { look: Dir | null }) => {
  const dx = look === 'L' ? -3 : look === 'R' ? 3 : 0;
  const dy = look === 'U' ? -3 : look === 'D' ? 3 : 0;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="art">
      <defs>
        <radialGradient id="wisp-body" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#b8f6ff" />
          <stop offset="100%" stopColor="#5ec9e6" />
        </radialGradient>
      </defs>
      <path
        d="M50 8 C58 22 66 26 66 36 C66 42 60 44 50 44 C40 44 34 42 34 36 C34 26 42 22 50 8Z"
        fill="#e8fdff"
        opacity=".9"
      />
      <circle cx="50" cy="60" r="30" fill="url(#wisp-body)" />
      <g fill="#10213a" transform={`translate(${dx} ${dy})`}>
        <ellipse cx="40" cy="58" rx="4.2" ry="5.4" />
        <ellipse cx="60" cy="58" rx="4.2" ry="5.4" />
      </g>
    </svg>
  );
};

export const FireflyArt = () => (
  <svg viewBox="0 0 100 100" aria-hidden="true" className="art">
    <circle cx="50" cy="50" r="30" fill="#ffc857" opacity=".18" />
    <ellipse
      cx="38"
      cy="38"
      rx="12"
      ry="7"
      fill="#fff4d1"
      opacity=".75"
      transform="rotate(-35 38 38)"
    />
    <ellipse
      cx="62"
      cy="38"
      rx="12"
      ry="7"
      fill="#fff4d1"
      opacity=".75"
      transform="rotate(35 62 38)"
    />
    <circle cx="50" cy="54" r="13" fill="#ffc857" />
    <circle cx="50" cy="54" r="6" fill="#fff8e0" />
  </svg>
);

export const ShrineArt = () => (
  <svg viewBox="0 0 100 100" aria-hidden="true" className="art">
    <circle
      cx="50"
      cy="52"
      r="40"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      opacity=".5"
    />
    <g fill="currentColor">
      <rect x="16" y="26" width="68" height="9" rx="4" />
      <rect x="24" y="42" width="52" height="6" rx="3" />
      <rect x="30" y="35" width="8" height="46" rx="2" />
      <rect x="62" y="35" width="8" height="46" rx="2" />
    </g>
  </svg>
);

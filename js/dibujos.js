// Dibujos propios (nada copiado de ninguna película): el gato del #1, el vaso sin foto y las colinas.

export const gatoSVG = () => `<svg class="gato" viewBox="0 0 60 50" aria-hidden="true">
  <path d="M10 50 Q6 34 14 25 L11 6 L21 16 Q30 13 39 16 L49 6 L46 25 Q54 34 50 50 Z M50 44 Q60 42 57 30" fill="#0b0810" stroke="#0b0810" stroke-width="2" stroke-linejoin="round"/>
  <ellipse cx="23" cy="27" rx="2.6" ry="3.2" fill="#9fd36a"/><ellipse cx="37" cy="27" rx="2.6" ry="3.2" fill="#9fd36a"/>
</svg>`;

export const vasoSVG = () => `<svg class="vaso" viewBox="0 0 100 120" aria-hidden="true">
  <rect width="100" height="120" fill="#221a2e"/>
  <path d="M58 6 L50 40" stroke="#f0a3bc" stroke-width="5" stroke-linecap="round"/>
  <path d="M28 34 H72 L66 106 Q50 112 34 106 Z" fill="#2c3a1f" stroke="#9fd36a" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M31 58 Q50 52 69 58 L66 106 Q50 112 34 106 Z" fill="#9fd36a" opacity=".85"/>
  <path d="M31 58 Q40 63 50 58 Q60 53 69 58" fill="none" stroke="#e8f5d0" stroke-width="3" stroke-linecap="round"/>
  <path d="M24 34 H76" stroke="#9fd36a" stroke-width="4" stroke-linecap="round"/>
</svg>`;

export const colinasSVG = () => `<svg class="colinas" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 80 Q70 20 140 70 Q190 105 250 55 Q300 15 360 60 V120 H0Z" fill="#2c2140"/>
  <path d="M262 52 q6 -34 30 -38 q22 -3 19 15 q-4 13 -15 8 q-8 -5 -2 -11" fill="none" stroke="#3f3058" stroke-width="5" stroke-linecap="round"/>
  <path d="M0 110 Q100 70 180 100 Q260 125 360 95 V120 H0Z" fill="#17121f"/>
</svg>`;

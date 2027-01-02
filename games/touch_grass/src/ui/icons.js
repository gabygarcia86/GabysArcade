// Small line icons, drawn on a 24 x 24 grid
const svg = (inner, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
export const ICON = {
  blade: svg('<path class="fill" d="M12 22C7.5 17.5 6.6 9 10.8 2c.6 5 1.4 8 1.7 11.5C13.6 10 15.6 7.6 19.4 6 17.4 10.6 16.6 17 12 22z"/>', 'point'), // the sign for points
  back: svg('<path d="M14.5 5.5L8 12l6.5 6.5"/>'), next: svg('<path d="M9.5 5.5L16 12l-6.5 6.5"/>'),
  lock: svg('<path d="M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z"/>'), tick: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  clock: svg('<circle cx="12" cy="13" r="8"/><path d="M12 8.5V13l3 2M9.5 2.5h5"/>'), leaf: svg('<path d="M5 19C4 10 9 4.5 20 4c.5 11-5.5 16-13.5 14.5M5 20c2-5 5-8 9-10"/>'),
  clear: svg('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"/>'),
  rain: svg('<path d="M7 14.5a4 4 0 0 1 .3-8 5.5 5.5 0 0 1 10.5 1.3A3.4 3.4 0 0 1 17.5 14.5zM8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"/>'),
  storm: svg('<path d="M7 13.5a4 4 0 0 1 .3-8 5.5 5.5 0 0 1 10.5 1.3 3.4 3.4 0 0 1-.3 6.7M13 11l-3 5h4l-2.5 5"/>'),
  snow: svg('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.8 4.5L12 6.5l2.2-2M9.8 19.5l2.2-2 2.2 2"/>'),
  sunrise: svg('<path d="M2.5 18.5h19M6.5 18.5a5.5 5.5 0 0 1 11 0M12 9.5v-6M9.5 6L12 3.5 14.5 6M4.6 11.2l1.5 1.4M19.4 11.2l-1.5 1.4"/>'),
  sunset: svg('<path d="M2.5 18.5h19M6.5 18.5a5.5 5.5 0 0 1 11 0M12 3.5v6M9.5 7L12 9.5 14.5 7M4.6 11.2l1.5 1.4M19.4 11.2l-1.5 1.4"/>'),
  night: svg('<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>'),
};
export const points = (n) => `<span class="pts">${ICON.blade}<b>${n}</b></span>`;

// Workspace icons: simple line icons (24x24, drawn with the current text color).
// A workspace stores the icon's name; older emoji icons are mapped to the closest one.
(() => {
  const P = {
    home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
    briefcase: 'M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12h18',
    school: 'M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6',
    book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7',
    pencil: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
    code: 'M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14',
    flask: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',
    calculator: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
    music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    game: 'M6 9h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.5 1.7L15 14H9l-1.5 1.7A3 3 0 0 1 2 14v-1a4 4 0 0 1 4-4zM7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01',
    film: 'M4 4h16v16H4zM8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4',
    camera: 'M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    palette: 'M12 3a9 9 0 1 0 0 18c1 0 1.6-.8 1.6-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2zM7.5 11h.01M10.5 7.5h.01M15 7.5h.01',
    cart: 'M3 4h2l2.5 11h10.5l2-8H6.5M9 20h.01M17 20h.01',
    trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M10 17h4',
    heart: 'M12 20s-7-4.4-9-9a4.5 4.5 0 0 1 9-2 4.5 4.5 0 0 1 9 2c-2 4.6-9 9-9 9z',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
    rocket: 'M5 15c-1 1-1.5 3.5-1.5 5.5 2 0 4.5-.5 5.5-1.5M9 19l-4-4M14.5 4.5c2.5-1 5-1.5 5-1.5s-.5 2.5-1.5 5l-7 7-3.5-3.5zM14.5 9.5h.01',
    plane: 'M10 14l-6-2 1.5-1.5 6 .5 4-5c1-1 2.5-1.5 3-1s0 2-1 3l-5 4 .5 6L11.5 20l-2-6z',
    coffee: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3',
    leaf: 'M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7',
    moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
    flame: 'M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-3 5-3 8a6 6 0 0 0 6 6z',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
    folder: 'M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
    layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    dumbbell: 'M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12',
  };
  const NAMES = Object.keys(P);
  // Old emoji icons -> the closest line icon.
  const FROM_EMOJI = {
    '🏠': 'home', '🏡': 'home', '💼': 'briefcase', '🎮': 'game', '👾': 'game', '🕹️': 'game', '📚': 'book', '📖': 'book', '📝': 'pencil', '✏️': 'pencil',
    '🎒': 'school', '🏫': 'school', '🎓': 'school', '🎵': 'music', '🎶': 'music', '🎸': 'music', '🎧': 'music', '🧪': 'flask', '🔬': 'flask',
    '✈️': 'plane', '🗺️': 'globe', '🌍': 'globe', '🌎': 'globe', '🪐': 'globe', '💻': 'code', '🤖': 'code', '🎨': 'palette', '🛒': 'cart', '🎁': 'cart',
    '📷': 'camera', '🍿': 'film', '🎬': 'film', '⚽': 'trophy', '🏀': 'trophy', '🏈': 'trophy', '🎾': 'trophy', '🏆': 'trophy', '🎯': 'trophy',
    '🌙': 'moon', '🔥': 'flame', '⭐': 'star', '✦': 'star', '💎': 'star', '🚀': 'rocket', '🧠': 'bulb', '🧩': 'bulb', '💬': 'chat', '📈': 'chart',
    '📐': 'calculator', '🧮': 'calculator', '🌱': 'leaf', '🌸': 'leaf', '🌵': 'leaf', '🍀': 'leaf', '☕': 'coffee', '🧃': 'coffee', '❤️': 'heart',
    '📁': 'folder', '⚡': 'flame', '☀️': 'star', '❄️': 'star', '🌈': 'palette', '🌊': 'globe', '🚲': 'dumbbell', '🛹': 'dumbbell', '🎲': 'game', '🪁': 'leaf',
  };
  const nameOf = (v) => (P[v] ? v : FROM_EMOJI[v] || 'layers');
  const svg = (v) => `<svg class="wsi" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[nameOf(v)]}"/></svg>`;
  const api = { NAMES, svg, nameOf, label: (v) => nameOf(v).replace(/^./, (c) => c.toUpperCase()) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; // the main process
  else window.WSICONS = api;
})();

/**
 * Original hand-crafted SVG icon library for Fortune Wok (福临门).
 * Zero OS/system emojis — cohesive warm woodblock & diorama palette
 * (espresso ink #3b281c, crimson #c44530, jade #498264, warm gold #e6a332, cream #fdf5e6).
 */

export type IconKey =
  // Bases
  | 'dumpling'
  | 'mapo'
  | 'kung_pao'
  | 'rice'
  | 'bao'
  | 'mantou'
  // Twists
  | 'cheese'
  | 'pineapple'
  | 'choco'
  | 'icecream'
  | 'bacon'
  // Methods
  | 'wok'
  | 'fry'
  | 'steam'
  // Stations & gameplay
  | 'sink'
  | 'fridge'
  | 'tea'
  | 'plate'
  | 'coin'
  | 'order'
  | 'bell'
  | 'scooter'
  | 'burn'
  | 'warn'
  | 'check'
  // HUD & Controls
  | 'lantern'
  | 'statue'
  | 'receipt'
  | 'crate'
  | 'lab'
  | 'shop'
  | 'menu'
  | 'sun'
  | 'moon'
  | 'sound_on'
  | 'sound_off'
  | 'pause'
  | 'play'
  | 'sparkle'
  | 'eye'
  | 'cook_mode'
  | 'auto_mode'
  | 'rain'
  | 'dish_auto'
  | 'bot_auto'
  | 'chair'
  | 'shock'
  | 'yum';

const INK = '#3b281c';

const SVG_BODIES: Record<IconKey, string> = {
  // === 6 BASES ===
  dumpling: `
    <path d="M4 15.5C4 9.5 8 6.5 12 6.5C16 6.5 20 9.5 20 15.5C20 17.8 17.5 19 12 19C6.5 19 4 17.8 4 15.5Z" fill="#f7e3bc" stroke="${INK}" stroke-width="1.6"/>
    <path d="M6.2 11.2C7.8 9.2 9.4 9.5 10.5 10.7C11.4 9.3 12.8 9.3 13.7 10.7C14.8 9.5 16.4 9.2 17.8 11.2" fill="none" stroke="${INK}" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M7.5 16.4C9.5 17.3 14.5 17.3 16.5 16.4" fill="none" stroke="#c8893a" stroke-width="1.6" stroke-linecap="round"/>`,

  mapo: `
    <path d="M3.5 12H20.5C20.2 17 16.8 20 12 20C7.2 20 3.8 17 3.5 12Z" fill="#f2eadc" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="12" cy="12" rx="8.4" ry="2.6" fill="#c93e28" stroke="${INK}" stroke-width="1.4"/>
    <rect x="7.4" y="9.4" width="3.4" height="3.1" rx="0.7" fill="#fff6e2" stroke="${INK}" stroke-width="1.15"/>
    <rect x="11.5" y="10.1" width="3.5" height="3.1" rx="0.7" fill="#fff6e2" stroke="${INK}" stroke-width="1.15"/>
    <path d="M16.5 8.8C17.8 7.1 19.3 6.2 19.6 5.2C18 5.2 16.2 6.4 15.4 8.2" fill="#d63b26" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="10.8" cy="11.4" r="0.7" fill="#468355"/>
    <circle cx="15.3" cy="11.8" r="0.7" fill="#468355"/>`,

  kung_pao: `
    <path d="M6.2 14.5C4.6 11.7 6.3 7.5 9.8 6.4C13.2 5.4 16.5 7.4 16.2 11.1C16 13.7 13.2 15.8 10.2 16.2C8.3 16.4 7 15.9 6.2 14.5Z" fill="#c96528" stroke="${INK}" stroke-width="1.6"/>
    <path d="M9.2 8.4C11 7.8 12.8 8.3 13.8 9.6" fill="none" stroke="#f6c478" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M14.4 13.8L18.2 17.5" stroke="#f7eedc" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M14.4 13.8L18.2 17.5" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="18.8" cy="16.9" r="1.4" fill="#f7eedc" stroke="${INK}" stroke-width="1.2"/>
    <circle cx="17.5" cy="18.3" r="1.4" fill="#f7eedc" stroke="${INK}" stroke-width="1.2"/>`,

  rice: `
    <path d="M5.2 11.5C5.6 7.5 8.5 5.4 12 5.4C15.5 5.4 18.4 7.5 18.8 11.5Z" fill="#fcf6e6" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="9.6" cy="8.9" r="0.95" fill="#eab23b"/>
    <circle cx="12.6" cy="7.9" r="0.9" fill="#52915c"/>
    <circle cx="14.9" cy="9.5" r="0.95" fill="#d4563d"/>
    <circle cx="11.2" cy="10.2" r="0.85" fill="#eab23b"/>
    <path d="M3.8 11.6H20.2C19.8 16.6 16.5 19.6 12 19.6C7.5 19.6 4.2 16.6 3.8 11.6Z" fill="#537fa3" stroke="${INK}" stroke-width="1.6"/>
    <path d="M6.4 14.2H17.6" stroke="#dce7f2" stroke-width="1.3" stroke-linecap="round"/>`,

  bao: `
    <path d="M4.2 15.2C4.2 10.6 7.6 7.4 12 6.8C16.4 7.4 19.8 10.6 19.8 15.2C19.8 18 16.6 19.4 12 19.4C7.4 19.4 4.2 18 4.2 15.2Z" fill="#fbf3e1" stroke="${INK}" stroke-width="1.6"/>
    <path d="M12 6.8C10.8 8.3 10.4 10.3 10.5 12" fill="none" stroke="#c8b393" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M12 6.8C13.2 8.3 13.6 10.3 13.5 12" fill="none" stroke="#c8b393" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M12 6.8C9.2 8.2 7.8 10.4 7.4 12.6" fill="none" stroke="#c8b393" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M12 6.8C14.8 8.2 16.2 10.4 16.6 12.6" fill="none" stroke="#c8b393" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="12" cy="6.6" r="1.5" fill="#f2e4c7" stroke="${INK}" stroke-width="1.3"/>`,

  mantou: `
    <path d="M4.5 14.8C4.5 9.6 7.6 6.8 12 6.8C16.4 6.8 19.5 9.6 19.5 14.8C19.5 17.4 17.4 18.8 12 18.8C6.6 18.8 4.5 17.4 4.5 14.8Z" fill="#f0c167" stroke="${INK}" stroke-width="1.6"/>
    <path d="M7.6 10.6C8.8 9.2 10.6 8.7 12.4 8.9" fill="none" stroke="#fff4d6" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M6.4 15.8C8.8 16.7 15.2 16.7 17.6 15.8" fill="none" stroke="#c4862d" stroke-width="1.4" stroke-linecap="round"/>`,

  // === 5 TWISTS ===
  cheese: `
    <path d="M4 17.2L19.5 17.2L19.5 10.2L4 12.2Z" fill="#f6c43e" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M4 12.2L14.5 6.4L19.5 10.2L4 12.2Z" fill="#ffe073" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="10.2" cy="14.5" r="1.45" fill="#d9941d"/>
    <circle cx="15.4" cy="13.4" r="1.15" fill="#d9941d"/>
    <circle cx="13.2" cy="16.2" r="0.85" fill="#d9941d"/>`,

  pineapple: `
    <circle cx="12" cy="12.5" r="7.5" fill="#f5c63d" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="12" cy="12.5" r="2.6" fill="#fff5d2" stroke="${INK}" stroke-width="1.3"/>
    <path d="M12 5.4V8.5M12 16.5V19.6M4.9 12.5H8M16 12.5H19.1M7 7.5L9.2 9.7M14.8 15.3L17 17.5M17 7.5L14.8 9.7M9.2 15.3L7 17.5" stroke="#d48e1a" stroke-width="1.2" stroke-linecap="round"/>`,

  choco: `
    <rect x="5.2" y="4.8" width="13.6" height="14.8" rx="2.2" fill="#5e3724" stroke="${INK}" stroke-width="1.6"/>
    <path d="M5.4 9.8H18.6M5.4 14.6H18.6M12 5V19.4" stroke="#3a2013" stroke-width="1.35"/>
    <path d="M7.2 7.2H10.2M13.8 7.2H16.6M7.2 12H10.2" stroke="#8c5a3e" stroke-width="1.2" stroke-linecap="round"/>`,

  icecream: `
    <path d="M7.5 12.8H16.5L14.8 19.6H9.2Z" fill="#e59a54" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M6.4 12.8C6.4 9.4 8.9 6.6 12 6.6C15.1 6.6 17.6 9.4 17.6 12.8Z" fill="#fff7e6" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="12" cy="6.1" r="1.8" fill="#c94132" stroke="${INK}" stroke-width="1.2"/>
    <path d="M9.3 10C10.1 8.8 11.4 8.5 12.5 8.8" fill="none" stroke="#e2ceb0" stroke-width="1.3" stroke-linecap="round"/>`,

  bacon: `
    <path d="M4.5 9.2C7 6.8 10 10.6 12.5 8.4C15 6.2 17.8 8.6 19.6 7.4L19.6 15.2C17.8 16.4 15 14 12.5 16.2C10 18.4 7 14.6 4.5 17Z" fill="#b84231" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M5.4 12.2C7.6 10.3 10.2 13.6 12.6 11.6C15 9.6 17.4 11.8 18.9 10.8" fill="none" stroke="#f7d6be" stroke-width="2.1" stroke-linecap="round"/>`,

  // === 3 METHODS ===
  wok: `
    <path d="M12.2 4.2C12.2 4.2 16.8 7.5 16.8 12.3C16.8 15.4 14.6 17.6 12 17.6C9.4 17.6 7.2 15.4 7.2 12.3C7.2 10.1 8.5 8.2 9.7 7.1C9.7 8.8 10.6 9.5 11.2 9.5C10.8 7.3 11.5 5.4 12.2 4.2Z" fill="#e6592e" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12 11.2C13.4 12.4 14 13.7 14 14.8C14 16 13.1 17 12 17C10.9 17 10 16 10 14.8C10 13.5 10.9 12.2 12 11.2Z" fill="#ffd25a"/>
    <path d="M5.2 19.5H18.8" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,

  fry: `
    <ellipse cx="10.8" cy="13.2" rx="6.8" ry="5.6" fill="#4f5459" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="10.8" cy="13.2" rx="4.7" ry="3.7" fill="#f7c852"/>
    <circle cx="9.6" cy="12.5" r="1.4" fill="#fff6d6"/>
    <path d="M17.2 13.2L21 13.2" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M8.5 5.4V7.2M12.2 4.5V6.6" stroke="#d97a28" stroke-width="1.5" stroke-linecap="round"/>`,

  steam: `
    <rect x="4.6" y="12.4" width="14.8" height="6.4" rx="1.6" fill="#ddb06c" stroke="${INK}" stroke-width="1.5"/>
    <path d="M4.8 15.6H19.2" stroke="${INK}" stroke-width="1.2"/>
    <path d="M8.5 10.2C7.8 8.7 9.4 7.4 8.6 5.8M12 9.8C11.3 8.3 12.9 7 12.1 5.4M15.5 10.2C14.8 8.7 16.4 7.4 15.6 5.8" fill="none" stroke="#6c8c7b" stroke-width="1.6" stroke-linecap="round"/>`,

  // === STATIONS & GAMEPLAY ===
  sink: `
    <circle cx="12" cy="13.2" r="6.4" fill="#f7f2e8" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="12" cy="13.2" r="3.7" fill="none" stroke="#6e9eb8" stroke-width="1.2"/>
    <circle cx="7.4" cy="7.6" r="2.2" fill="#b8e4f5" stroke="${INK}" stroke-width="1.2"/>
    <circle cx="16.4" cy="7.2" r="1.6" fill="#d8f2fc" stroke="${INK}" stroke-width="1.15"/>
    <circle cx="18.2" cy="10.6" r="1.1" fill="#b8e4f5" stroke="${INK}" stroke-width="1"/>`,

  fridge: `
    <rect x="6" y="3.8" width="12" height="16.4" rx="2" fill="#cfd9de" stroke="${INK}" stroke-width="1.6"/>
    <path d="M6.2 10.2H17.8" stroke="${INK}" stroke-width="1.4"/>
    <path d="M8.6 6.4V8.4M8.6 12.4V15.8" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M14.2 14.5L14.2 17.5M12.7 16H15.7" stroke="#4889a8" stroke-width="1.35" stroke-linecap="round"/>`,

  tea: `
    <path d="M5.2 11.4H16.4C16.2 16 14 18.8 10.8 18.8C7.6 18.8 5.4 16 5.2 11.4Z" fill="#77a88d" stroke="${INK}" stroke-width="1.5"/>
    <path d="M16.2 12.5H18C19 12.5 19.6 13.3 19.6 14.2C19.6 15.2 18.8 16 17.8 16H15.6" fill="none" stroke="${INK}" stroke-width="1.5"/>
    <path d="M8.6 8.8C8.2 7.5 9.4 6.6 8.9 5.3M12.4 8.8C12 7.5 13.2 6.6 12.7 5.3" fill="none" stroke="#4f8266" stroke-width="1.45" stroke-linecap="round"/>`,

  plate: `
    <circle cx="12" cy="12" r="8" fill="#fbf5ea" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="12" cy="12" r="4.8" fill="none" stroke="#537fa3" stroke-width="1.35"/>`,

  coin: `
    <circle cx="12" cy="12" r="7.8" fill="#efb438" stroke="${INK}" stroke-width="1.6"/>
    <rect x="9.6" y="9.6" width="4.8" height="4.8" rx="0.6" fill="#fcf3dc" stroke="${INK}" stroke-width="1.3"/>`,

  order: `
    <path d="M6.4 4.5H17.6V19.6L15.4 18.1L13.2 19.6L11 18.1L8.8 19.6L6.4 18.1Z" fill="#fff7e6" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M9 8.8H15M9 12H15M9 15.1H12.8" stroke="#b84231" stroke-width="1.5" stroke-linecap="round"/>`,

  bell: `
    <path d="M5.2 16.4C5.2 11.4 8 8.2 12 8.2C16 8.2 18.8 11.4 18.8 16.4Z" fill="#e6a938" stroke="${INK}" stroke-width="1.5"/>
    <path d="M3.8 17.2H20.2" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="12" cy="6.6" r="1.4" fill="#c44530" stroke="${INK}" stroke-width="1.2"/>`,

  scooter: `
    <rect x="6" y="7.5" width="12" height="11.2" rx="2" fill="#c94532" stroke="${INK}" stroke-width="1.5"/>
    <path d="M9.2 7.5V6.2C9.2 4.9 10.4 4 12 4C13.6 4 14.8 4.9 14.8 6.2V7.5" fill="none" stroke="${INK}" stroke-width="1.5"/>
    <path d="M9.2 12.8H14.8" stroke="#fce9c5" stroke-width="1.6" stroke-linecap="round"/>`,

  burn: `
    <path d="M6.2 16.6C4.4 16.4 3.5 14.6 4.4 13C4.8 12.1 5.7 11.7 6.5 11.7C6.8 9.2 9 7.6 11.5 8.1C12.9 6.5 15.6 6.8 16.8 8.6C18.8 8.9 20.1 10.8 19.6 12.8C19.2 14.8 17.6 16.6 15.4 16.6Z" fill="#5e5753" stroke="${INK}" stroke-width="1.5"/>
    <path d="M9.5 13L11.2 11.2L12.8 13L14.5 11.4" fill="none" stroke="#ff9d47" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,

  warn: `
    <path d="M12 4.5L20 18.6H4Z" fill="#f0b63a" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12 9.8V13.6" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="12" cy="16.2" r="1" fill="${INK}"/>`,

  check: `
    <path d="M5.5 12.6L10 17L18.8 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,

  // === HUD & CONTROLS ===
  lantern: `
    <path d="M9.5 4.8H14.5M9.5 18.2H14.5" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="12" cy="11.5" rx="6.2" ry="6.2" fill="#c93e2c" stroke="${INK}" stroke-width="1.5"/>
    <path d="M12 5.4V17.6M8.8 6.4C7.7 9 7.7 14 8.8 16.6M15.2 6.4C16.3 9 16.3 14 15.2 16.6" fill="none" stroke="#f2ba54" stroke-width="1.15"/>
    <path d="M12 18.4V20.6" stroke="#c93e2c" stroke-width="1.6" stroke-linecap="round"/>`,

  statue: `
    <path d="M7.8 19.2H16.2L15 12.2H9Z" fill="#5a9984" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M8.5 12.2L12 5.6L15.5 12.2" fill="#77b8a2" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M12 4V5.6M6.8 7.8L8.4 8.8M17.2 7.8L15.6 8.8" stroke="#e6a332" stroke-width="1.5" stroke-linecap="round"/>`,

  receipt: `
    <rect x="6.2" y="4.6" width="11.6" height="14.8" rx="1.6" fill="#fcf5e6" stroke="${INK}" stroke-width="1.5"/>
    <path d="M8.8 8.8H15.2M8.8 12H15.2M8.8 15.2H13" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`,

  crate: `
    <rect x="4.5" y="6.2" width="15" height="12.6" rx="1.8" fill="#d49a55" stroke="${INK}" stroke-width="1.5"/>
    <path d="M4.8 10.4H19.2M4.8 14.6H19.2M10.2 6.4V18.6M13.8 6.4V18.6" stroke="${INK}" stroke-width="1.2"/>`,

  lab: `
    <path d="M9.5 4.8H14.5M10.4 4.8V9.4L5.6 17.4C5.1 18.2 5.7 19.2 6.7 19.2H17.3C18.3 19.2 18.9 18.2 18.4 17.4L13.6 9.4V4.8" fill="#f7efe0" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M7.6 14.6H16.4L17.6 17.8H6.4Z" fill="#4f9670"/>
    <circle cx="11.2" cy="13.2" r="1.1" fill="#e6a332"/>`,

  shop: `
    <path d="M4.2 10.4L5.8 5.2H18.2L19.8 10.4Z" fill="#c44530" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <rect x="5.5" y="10.4" width="13" height="8.6" fill="#f8eedc" stroke="${INK}" stroke-width="1.5"/>
    <rect x="9.8" y="13" width="4.4" height="6" fill="#8b5a34" stroke="${INK}" stroke-width="1.25"/>`,

  menu: `
    <path d="M5 5.4H11.5V18.6H5C4.5 18.6 4.2 18.2 4.2 17.8V6.2C4.2 5.8 4.5 5.4 5 5.4Z" fill="#faf0dc" stroke="${INK}" stroke-width="1.5"/>
    <path d="M12.5 5.4H19C19.5 5.4 19.8 5.8 19.8 6.2V17.8C19.8 18.2 19.5 18.6 19 18.6H12.5V5.4Z" fill="#f2e2c4" stroke="${INK}" stroke-width="1.5"/>
    <path d="M6.8 9H9.8M6.8 12H9.8M14.2 9H17.2M14.2 12H17.2" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`,

  sun: `
    <circle cx="12" cy="12" r="4.3" fill="#f2b838" stroke="${INK}" stroke-width="1.4"/>
    <path d="M12 4.2V6M12 18V19.8M4.2 12H6M18 12H19.8M6.5 6.5L7.8 7.8M16.2 16.2L17.5 17.5M17.5 6.5L16.2 7.8M7.8 16.2L6.5 17.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,

  moon: `
    <path d="M15.8 14.8C12.2 14.8 9.2 11.8 9.2 8.2C9.2 6.8 9.7 5.5 10.5 4.5C7.1 5.1 4.6 8.1 4.6 11.7C4.6 15.8 7.9 19.1 12 19.1C15.4 19.1 18.3 16.8 19.1 13.7C18.1 14.4 17 14.8 15.8 14.8Z" fill="#f3c65f" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,

  sound_on: `
    <path d="M5.2 9.4H8.8L13.5 5.6V18.4L8.8 14.6H5.2Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M16.2 9.2C17.4 10.5 17.4 13.5 16.2 14.8M18.4 7.2C20.5 9.6 20.5 14.4 18.4 16.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,

  sound_off: `
    <path d="M5.2 9.4H8.8L13.5 5.6V18.4L8.8 14.6H5.2Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M16.2 9.5L20 14.5M20 9.5L16.2 14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,

  pause: `
    <rect x="7" y="5.8" width="3.5" height="12.4" rx="1" fill="currentColor"/>
    <rect x="13.5" y="5.8" width="3.5" height="12.4" rx="1" fill="currentColor"/>`,

  play: `
    <path d="M7.5 5.6L18.5 12L7.5 18.4Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>`,

  sparkle: `
    <path d="M12 4L14 10L20 12L14 14L12 20L10 14L4 12L10 10Z" fill="currentColor"/>`,

  eye: `
    <path d="M3.5 12C5.6 8.2 8.6 6.6 12 6.6C15.4 6.6 18.4 8.2 20.5 12C18.4 15.8 15.4 17.4 12 17.4C8.6 17.4 5.6 15.8 3.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/>
    <circle cx="12" cy="12" r="2.6" fill="currentColor"/>`,

  cook_mode: `
    <path d="M4.5 13.5H16.8C16.6 16.8 14 18.6 10.6 18.6C7.3 18.6 4.7 16.8 4.5 13.5Z" fill="#e8b86b" stroke="${INK}" stroke-width="1.4"/>
    <path d="M16.8 13.5L20.4 11.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M9.6 10.5C9.6 8.4 11.4 7.2 11.2 5.4C12.8 6.4 13.6 8 13.2 10.5" fill="#f0723a"/>`,

  auto_mode: `
    <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.7"/>
    <path d="M10 8.8L15.4 12L10 15.2Z" fill="currentColor"/>`,

  rain: `
    <path d="M6.8 13.6C5 13.6 3.8 12.3 3.8 10.8C3.8 9.3 5 8.1 6.5 8C7.2 5.9 9.2 4.6 11.5 4.8C13.8 5 15.5 6.6 15.8 8.7C17.4 8.9 18.6 10.1 18.6 11.4C18.6 12.7 17.5 13.6 16 13.6Z" fill="#9fb6c4" stroke="${INK}" stroke-width="1.4"/>
    <path d="M8.5 16L7.5 18.8M12 16L11 18.8M15.5 16L14.5 18.8" stroke="#4a82a6" stroke-width="1.6" stroke-linecap="round"/>`,

  dish_auto: `
    <rect x="4.8" y="4.8" width="14.4" height="14.4" rx="2" fill="#d7e4ea" stroke="${INK}" stroke-width="1.5"/>
    <path d="M5 8.8H19" stroke="${INK}" stroke-width="1.3"/>
    <circle cx="12" cy="13.8" r="3.4" fill="#fffaf0" stroke="#4c8fb0" stroke-width="1.4"/>
    <circle cx="8" cy="6.8" r="0.8" fill="#468355"/>`,

  bot_auto: `
    <rect x="5.5" y="7.2" width="13" height="10.4" rx="2.4" fill="#e6cfa8" stroke="${INK}" stroke-width="1.5"/>
    <path d="M12 4.2V7.2" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="12" cy="3.8" r="1.2" fill="#c44530"/>
    <circle cx="9.6" cy="12" r="1.3" fill="${INK}"/>
    <circle cx="14.4" cy="12" r="1.3" fill="${INK}"/>
    <path d="M9.8 15H14.2" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`,

  chair: `
    <path d="M7.5 5.4H16.5V12.2H7.5Z" fill="#9a643d" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M6.5 12.2H17.5V14.4H6.5Z" fill="#c48a54" stroke="${INK}" stroke-width="1.4"/>
    <path d="M8 14.4V19.2M16 14.4V19.2" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,

  shock: `
    <circle cx="12" cy="12" r="7.5" fill="#fde08d" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="9.4" cy="10.2" r="1.15" fill="${INK}"/>
    <circle cx="14.6" cy="10.2" r="1.15" fill="${INK}"/>
    <ellipse cx="12" cy="14.6" rx="1.6" ry="2" fill="#b84231"/>`,

  yum: `
    <path d="M12 4.2L14.2 9.4L19.8 10L15.6 13.7L16.8 19.2L12 16.3L7.2 19.2L8.4 13.7L4.2 10L9.8 9.4Z" fill="#f3b636" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,
};

export function renderIcon(key: IconKey, size = 16, cls = ''): string {
  const body = SVG_BODIES[key] ?? SVG_BODIES.plate;
  return `<span class="ico ${cls}" style="width:${size}px;height:${size}px" aria-hidden="true"><svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg></span>`;
}

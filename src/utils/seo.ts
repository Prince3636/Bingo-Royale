// Lightweight dynamic SEO metadata controller for SPA view transitions

export type SeoView = 'home' | 'online-auth' | 'local-lobby' | 'room-lobby' | 'match' | 'privacy';

interface SeoMeta {
  title: string;
  description: string;
}

const VIEW_META: Record<SeoView, SeoMeta> = {
  privacy: {
    title: 'Privacy Policy & Fair Play | Bingo Royale',
    description:
      'Bingo Royale Privacy Policy. Learn about player names, temporary room activity, optional analytics, and one-click local data deletion.',
  },
  home: {
    title: 'Bingo Royale — Free Online & Offline Multiplayer 5x5 Bingo Game',
    description:
      'Play Bingo Royale free online with friends, smart AI bots, or offline over Wi-Fi Hotspot. Real-time 5x5 arcade Bingo battle with custom themes and instant room codes.',
  },
  'online-auth': {
    title: 'Join or Create Online Room | Bingo Royale Multiplayer',
    description:
      'Create an instant 6-letter Bingo Royale room or join friends online in real time. Supports up to 5 players, smart bots, QR invites, and zero signup.',
  },
  'local-lobby': {
    title: 'Offline Wi-Fi & Hotspot Bingo | Bingo Royale Local Multiplayer',
    description:
      'Host or join a local offline Bingo Royale match over shared Wi-Fi or Mobile Hotspot without using mobile internet data.',
  },
  'room-lobby': {
    title: 'Match Lobby & 5x5 Board Setup | Bingo Royale',
    description:
      'Customize your 5x5 Bingo grid (1–25), invite friends via QR code or WhatsApp, add AI bots, and get ready to play.',
  },
  match: {
    title: 'Live 5x5 Bingo Battle | Bingo Royale',
    description:
      'Call numbers, complete 5 B-I-N-G-O lines before opponents, and win the Bingo Royale championship!',
  },
};

/**
 * Updates document title and meta description cleanly when active screen changes.
 */
export function updatePageSeo(view: SeoView, roomId?: string): void {
  if (typeof document === 'undefined') return;

  const meta = VIEW_META[view] || VIEW_META.home;
  const fullTitle =
    roomId && (view === 'room-lobby' || view === 'match')
      ? `Room ${roomId} — ${meta.title}`
      : meta.title;

  if (document.title !== fullTitle) {
    document.title = fullTitle;
  }

  const descEl = document.querySelector('meta[name="description"]');
  if (descEl && descEl.getAttribute('content') !== meta.description) {
    descEl.setAttribute('content', meta.description);
  }
}

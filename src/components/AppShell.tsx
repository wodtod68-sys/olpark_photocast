import type { ReactNode } from 'react';
import styles from './AppShell.module.css';

export type Tab = 'home' | 'image' | 'vr';

const TABS: { id: Tab; href: string; label: string; long: string; icon: ReactNode }[] = [
  {
    id: 'home',
    href: '#/',
    label: '오늘',
    long: '오늘',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
      </svg>
    ),
  },
  {
    id: 'image',
    href: '#/image',
    label: '이미지 만들기',
    long: '이미지 만들기',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden>
        <rect x="3" y="5" width="18" height="14" rx="1.5" />
        <circle cx="8.5" cy="10" r="1.8" />
        <path d="m4 17.5 5-5 3.5 3.5 2.5-2.5 5 4.5" />
      </svg>
    ),
  },
  {
    id: 'vr',
    href: '#/vr',
    label: 'VR 만들기',
    long: '360° VR 만들기',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden>
        <ellipse cx="12" cy="12" rx="9" ry="3.6" />
        <path d="M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18Z" />
        <path d="M12 3c2.3 2.4 3.4 5.4 3.4 9s-1.1 6.6-3.4 9c-2.3-2.4-3.4-5.4-3.4-9S9.7 5.4 12 3Z" />
      </svg>
    ),
  },
];

// 데스크톱: 왼쪽 메뉴. 폰: 위 제목 줄(목록 화면만) + 아래 탭.
export function AppShell({ active, masthead, children }: { active: Tab; masthead: boolean; children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.side}>
        <a className={styles.brand} href="#/">
          올팍 포토캐스트
          <span>올림픽공원 사진 예보</span>
        </a>
        <nav className={styles.sideNav} aria-label="메뉴">
          {TABS.map((t) => (
            <a key={t.id} href={t.href} className={styles.sideItem} aria-current={t.id === active ? 'page' : undefined}>
              {t.icon}
              {t.long}
            </a>
          ))}
        </nav>
      </aside>

      {masthead && (
        <header className={styles.masthead}>
          <a className={styles.mastTitle} href="#/">
            올팍 포토캐스트
          </a>
        </header>
      )}

      <div className={styles.content}>{children}</div>

      <nav className={styles.tabs} aria-label="메뉴">
        {TABS.map((t) => (
          <a key={t.id} href={t.href} className={styles.tab} aria-current={t.id === active ? 'page' : undefined}>
            {t.icon}
            {t.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

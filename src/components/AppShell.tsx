import type { ReactNode } from 'react';
import styles from './AppShell.module.css';

export type Tab = 'home' | 'map' | 'spots';

const TABS: { id: Tab; href: string; label: string; icon: ReactNode }[] = [
  {
    id: 'home',
    href: '#/',
    label: '오늘',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
      </svg>
    ),
  },
  {
    id: 'map',
    href: '#/map',
    label: '지도',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M12 21.5s-6.5-6.1-6.5-11.2a6.5 6.5 0 0 1 13 0c0 5.1-6.5 11.2-6.5 11.2Z" />
        <circle cx="12" cy="10.2" r="2.4" />
      </svg>
    ),
  },
  {
    id: 'spots',
    href: '#/spots',
    label: '9경',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden>
        <rect x="3" y="3" width="7.5" height="7.5" rx="1" />
        <rect x="13.5" y="3" width="7.5" height="7.5" rx="1" />
        <rect x="3" y="13.5" width="7.5" height="7.5" rx="1" />
        <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1" />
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
              {t.id === 'spots' ? '9경 스팟' : t.label}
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

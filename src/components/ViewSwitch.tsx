import type { Mode } from '../data/types';
import { browseHash } from '../route';
import styles from './ViewSwitch.module.css';

// 지도 / 목록 전환 (같은 만들기 종류 안에서). VR은 9경 + 실외투어 장소라 '장소 목록'
export const LIST_LABEL: Record<Mode, string> = { image: '9경 목록', vr: '장소 목록' };

export function ViewSwitch({ mode, view }: { mode: Mode; view: 'map' | 'list' }) {
  return (
    <nav className={styles.switch} aria-label="보기 방식">
      <a href={browseHash(mode, 'map')} aria-current={view === 'map' ? 'page' : undefined}>
        지도
      </a>
      <a href={browseHash(mode, 'list')} aria-current={view === 'list' ? 'page' : undefined}>
        {LIST_LABEL[mode]}
      </a>
    </nav>
  );
}

export const MODE_TEXT: Record<Mode, { title: string; lead: string; go: string }> = {
  image: {
    title: '이미지 만들기',
    lead: '장소를 고르고 날짜·시간을 정하면, 그때의 빛과 날씨를 입힌 AI 예상 사진을 만들어요.',
    go: 'AI 예상 이미지 만들기 →',
  },
  vr: {
    title: '360° VR 만들기',
    lead: '장소를 고르고 날짜·시간을 정하면, 그때의 하늘·빛·계절을 입힌 360° 파노라마를 만들어 사방을 둘러볼 수 있어요.',
    go: '360° VR 만들기 →',
  },
};

import type { Spot } from '../data/types';
import { SpotThumb } from './SpotThumb';
import styles from './SpotsScreen.module.css';

// 9경 목록 (1~9경 순서, 지도 번호와 같다)
export function SpotsScreen({ spots, pending }: { spots: Spot[]; pending: string | null }) {
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>올림픽공원 9경</h1>
        <p className={styles.lead}>
          {pending
            ? `${pending}에 볼 곳을 고르세요.`
            : '한국사진작가협회가 고른 올림픽공원 촬영 명소 아홉 곳이에요. 스팟을 골라 날짜·시간을 정하면 AI 예상 이미지를 볼 수 있어요.'}
        </p>
      </header>

      <ul className={styles.grid}>
        {spots.map((s) => (
          <li key={s.id}>
            <a href={`#/spot/${s.id}`} className={styles.card} data-ready={s.ready || undefined}>
              <SpotThumb spot={s} className={styles.thumb} />
              <div className={styles.body}>
                <h2 className={styles.name}>{s.name}</h2>
                <p className={styles.tags}>
                  <span className={styles.no}>{s.no}경</span>
                  {s.ready ? (
                    <span className={styles.ready}>AI 예상 이미지</span>
                  ) : (
                    <span className={styles.soon}>준비 중</span>
                  )}
                </p>
              </div>
            </a>
          </li>
        ))}
      </ul>
      <p className={styles.credit}>사진 출처: 한국관광재단 · 공공누리 제1유형, 4경은 직접 촬영</p>
    </main>
  );
}

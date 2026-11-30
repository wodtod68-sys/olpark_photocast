import type { Mode, Spot } from '../data/types';
import { spotTag } from '../data/spots';
import { pickHash } from '../route';
import { SpotThumb } from './SpotThumb';
import { MODE_TEXT, ViewSwitch } from './ViewSwitch';
import styles from './SpotsScreen.module.css';

// 9경 목록 (1~9경 순서, 지도 번호와 같다). vr이면 사진 대신 360° 원본 미리보기, 9경 + 실외투어 장소 모두 가능
export function SpotsScreen({ spots, mode, pending }: { spots: Spot[]; mode: Mode; pending: string | null }) {
  const ok = (s: Spot) => mode === 'vr' || s.ready;
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headRow}>
          <h1 className={styles.title}>{MODE_TEXT[mode].title}</h1>
          <ViewSwitch mode={mode} view="list" />
        </div>
        <p className={styles.lead}>{pending ? `${pending}에 볼 곳을 고르세요.` : MODE_TEXT[mode].lead}</p>
      </header>

      <ul className={styles.grid}>
        {spots.map((s) => (
          <li key={s.id}>
            <a href={pickHash(mode, s.id)} className={styles.card} data-ready={ok(s) || undefined}>
              {mode === 'vr' ? (
                <img className={styles.thumb} src={`${import.meta.env.BASE_URL}${s.pano.src}`} alt="" loading="lazy" />
              ) : (
                <SpotThumb spot={s} className={styles.thumb} />
              )}
              <div className={styles.body}>
                <h2 className={styles.name}>{s.name}</h2>
                <p className={styles.tags}>
                  <span className={styles.no}>{spotTag(s)}</span>
                  {mode === 'vr' ? (
                    <span className={styles.ready}>360° VR</span>
                  ) : s.ready ? (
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
      <p className={styles.credit}>
        {mode === 'vr'
          ? '360° 원본: 한국체육산업개발 올림픽공원 사이버 투어 (사용 허락)'
          : '사진 출처: 6·8·9경 한국관광재단 · 공공누리 제1유형, 나머지는 직접 촬영'}
      </p>
    </main>
  );
}

import type { Mode, Spot } from '../data/types';
import { spotTag, vrPreview } from '../data/spots';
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
              <span className={styles.thumbFrame}>
              {mode === 'vr' ? (
                <img
                  className={styles.thumb}
                  src={`${import.meta.env.BASE_URL}${vrPreview(s).src}`}
                  style={{ objectPosition: vrPreview(s).position }}
                  alt=""
                  loading="lazy"
                />
              ) : (
                <SpotThumb spot={s} className={styles.thumb} />
              )}
              </span>
              <div className={styles.body}>
                <h2 className={styles.name}>{s.name}</h2>
                <p className={styles.meta}>
                  {spotTag(s)} · {mode === 'vr' ? '360° VR' : s.ready ? '예상 사진' : '준비 중'}
                </p>
              </div>
            </a>
          </li>
        ))}
      </ul>
      <p className={styles.credit}>
        {mode === 'vr'
          ? '사진: 9경은 직접 촬영·한국관광재단(공공누리 제1유형), 평화의 광장·소마미술관·벨로드롬은 Wikimedia Commons(각 라이선스), 나머지는 한국체육산업개발 사이버 투어 360° 원본(사용 허락)'
          : '사진 출처: 6·8·9경 한국관광재단 · 공공누리 제1유형, 나머지는 직접 촬영'}
      </p>
    </main>
  );
}

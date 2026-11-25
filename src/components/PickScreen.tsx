import type { Spot } from '../data/types';
import { resultHash } from '../route';
import { SpotThumb } from './SpotThumb';
import { TopBar } from './TopBar';
import { WhenPicker } from './WhenPicker';
import styles from './PickScreen.module.css';

interface Props {
  spot: Spot;
  back: { href: string; label: string };
  today: Date;
  date: string | null;
  hour: number | null;
  onChange: (date: string | null, hour: number | null) => void;
}

export function PickScreen({ spot, back, today, date, hour, onChange }: Props) {
  const ready = date !== null && hour !== null;
  return (
    <>
      <TopBar back={back.href} backLabel={back.label} />
      <div className={styles.stage}>
        <figure className={styles.figure}>
          <SpotThumb spot={spot} className={`${styles.photo} ${spot.photo ? '' : styles.noPhoto}`} />
          {spot.photo && <figcaption className={styles.credit}>사진 출처: {spot.photo.credit}</figcaption>}
        </figure>
        <main className={styles.page}>
          <header className={styles.head}>
            <span className={styles.no}>{spot.no}경</span>
            <h1 className={styles.name}>{spot.name}</h1>
            <p className={styles.desc}>{spot.description}</p>
          </header>

          {spot.ready ? (
            <>
              <WhenPicker today={today} date={date} hour={hour} onChange={onChange} />

              {ready ? (
                <a className={styles.go} href={resultHash(spot.id, date, hour)}>
                  예상 이미지 보기 →
                </a>
              ) : (
                <p className={`${styles.go} ${styles.waiting}`}>
                  {date === null && hour === null ? '날짜와 시간을 고르세요' : date === null ? '날짜를 고르세요' : '시간을 고르세요'}
                </p>
              )}
            </>
          ) : (
            <div className={styles.notReady}>
              <p className={styles.notReadyTitle}>이 스팟은 예상 이미지를 준비하고 있어요</p>
              <p>
                AI 예상 이미지는 현장에서 직접 찍은 기준 사진 위에 그날의 빛과 날씨를 입혀 만들어요. 이곳의 기준 사진을 찍는
                대로 열어 드릴게요.
              </p>
              <a href="#/spots">지금 볼 수 있는 스팟 고르기 →</a>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

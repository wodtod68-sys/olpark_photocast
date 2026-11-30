import type { Mode, Spot } from '../data/types';
import { spotTag, vrPreview } from '../data/spots';
import { browseHash, pickHash, resultHash } from '../route';
import { MODE_TEXT } from './ViewSwitch';
import { SpotThumb } from './SpotThumb';
import { TopBar } from './TopBar';
import { WhenPicker } from './WhenPicker';
import styles from './PickScreen.module.css';

interface Props {
  spot: Spot;
  mode: Mode;
  back: { href: string; label: string };
  today: Date;
  date: string | null;
  hour: number | null;
  onChange: (date: string | null, hour: number | null) => void;
}

export function PickScreen({ spot, mode, back, today, date, hour, onChange }: Props) {
  const ready = date !== null && hour !== null;
  const canMake = mode === 'vr' || spot.ready;
  return (
    <>
      <TopBar back={back.href} backLabel={back.label} />
      <div className={styles.stage}>
        <figure className={styles.figure}>
          {mode === 'vr' ? (
            <>
              <img
                className={`${styles.photo} ${styles.pano}`}
                src={`${import.meta.env.BASE_URL}${vrPreview(spot).src}`}
                style={{ objectPosition: vrPreview(spot).position }}
                alt=""
              />
              <span className={styles.panoBadge}>만들면 360°로 사방을 둘러볼 수 있어요</span>
              <figcaption className={styles.credit}>사진: {vrPreview(spot).credit}</figcaption>
            </>
          ) : (
            <>
              <SpotThumb spot={spot} className={`${styles.photo} ${spot.photo ? '' : styles.noPhoto}`} />
              {spot.photo && <figcaption className={styles.credit}>사진 출처: {spot.photo.credit}</figcaption>}
            </>
          )}
        </figure>
        <main className={styles.page}>
          <header className={styles.head}>
            <span className={styles.no}>{spotTag(spot)}</span>
            <h1 className={styles.name}>{spot.name}</h1>
            <p className={styles.desc}>{spot.description}</p>
            {mode === 'vr' && spot.pano.note && <p className={styles.panoNote}>{spot.pano.note}</p>}
          </header>

          {canMake ? (
            <>
              <WhenPicker today={today} date={date} hour={hour} onChange={onChange} />

              {ready ? (
                <a className={styles.go} href={resultHash(spot.id, date, hour, mode)}>
                  {MODE_TEXT[mode].go}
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
              <p className={styles.links}>
                <a href={pickHash('vr', spot.id)}>이곳은 360° VR로 만들 수 있어요 →</a>
                <a href={browseHash('image', 'list')}>예상 이미지를 볼 수 있는 스팟 고르기 →</a>
              </p>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

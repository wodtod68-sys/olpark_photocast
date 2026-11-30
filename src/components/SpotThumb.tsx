import type { Spot } from '../data/types';
import { spotTag } from '../data/spots';
import styles from './SpotThumb.module.css';

// 스팟 사진. 아직 사진이 없는 곳은 '9경 번호 + 사진 준비 중' 자리표시
export function SpotThumb({ spot, className }: { spot: Spot; className?: string }) {
  if (spot.photo)
    return (
      <img
        className={`${styles.img} ${className ?? ''}`}
        src={`${import.meta.env.BASE_URL}${spot.photo.src}`}
        alt=""
        style={{ objectPosition: spot.photo.position }}
      />
    );
  return (
    <div className={`${styles.empty} ${className ?? ''}`} aria-hidden>
      <span className={styles.no}>{spotTag(spot)}</span>
      <span className={styles.soon}>사진 준비 중</span>
    </div>
  );
}

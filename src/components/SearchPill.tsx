import { useMemo, useState } from 'react';
import type { Mode } from '../data/types';
import { ALL_PLACES, SPOTS, spotTag } from '../data/spots';
import { resultHash } from '../route';
import styles from './SearchPill.module.css';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 06~21시

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// DESIGN.md search-bar-pill: 흰 알약(64px) 안을 가는 선으로 장소 | 날짜 | 시간 세 칸으로 나누고, 오른쪽 끝 강조색 원 버튼.
// 칸은 실제 select라 키보드·화면낭독기로도 고를 수 있다. 원 버튼 = 바로 결과 화면.
export function SearchPill({ today }: { today: Date }) {
  const [mode, setMode] = useState<Mode>('image');
  const places = mode === 'vr' ? ALL_PLACES : SPOTS;
  const [spotId, setSpotId] = useState('naholo');
  const days = useMemo(
    () => Array.from({ length: 14 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)),
    [today],
  );
  const [date, setDate] = useState(ymd(days[0]));
  const nextHour = Math.min(21, Math.max(6, today.getHours() + 1));
  const [hour, setHour] = useState(nextHour);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const id = places.some((p) => p.id === spotId) ? spotId : places[0].id;
    window.location.hash = resultHash(id, date, hour, mode);
  };

  return (
    <form className={styles.wrap} onSubmit={go} aria-label="예상 풍경 찾기">
      <div className={styles.modes} role="tablist" aria-label="만들기 종류">
        {(
          [
            ['image', '예상 사진'],
            ['vr', '360° VR'],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={styles.mode}
            onClick={() => setMode(m)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.pill}>
        <label className={styles.seg}>
          <span className={styles.segLabel}>장소</span>
          <select value={spotId} onChange={(e) => setSpotId(e.target.value)} className={styles.select}>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({spotTag(p)})
              </option>
            ))}
          </select>
        </label>
        <label className={styles.seg}>
          <span className={styles.segLabel}>날짜</span>
          <select value={date} onChange={(e) => setDate(e.target.value)} className={styles.select}>
            {days.map((d, i) => (
              <option key={ymd(d)} value={ymd(d)}>
                {i === 0 ? '오늘' : i === 1 ? '내일' : `${d.getMonth() + 1}월 ${d.getDate()}일`} ({WEEK[d.getDay()]})
              </option>
            ))}
          </select>
        </label>
        <label className={styles.seg}>
          <span className={styles.segLabel}>시간</span>
          <select value={hour} onChange={(e) => setHour(Number(e.target.value))} className={styles.select}>
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {h < 12 ? `오전 ${h}시` : h === 12 ? '낮 12시' : `오후 ${h - 12}시`}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={styles.orb} aria-label={mode === 'vr' ? '360° VR 만들기' : '예상 사진 만들기'}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 5 5" />
          </svg>
          <span className={styles.orbText}>{mode === 'vr' ? '360° 만들기' : '사진 만들기'}</span>
        </button>
      </div>
    </form>
  );
}

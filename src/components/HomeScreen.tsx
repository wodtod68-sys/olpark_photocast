import { useEffect, useState } from 'react';
import { getToday } from '../data/api';
import type { Spot, TodayHour, TodayWeather } from '../data/types';
import { SpotThumb } from './SpotThumb';
import styles from './HomeScreen.module.css';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function skyWord(h: TodayHour): string {
  if (h.precip === 'snow') return '눈';
  if (h.precip === 'sleet') return '진눈깨비';
  if (h.precip === 'rain') return '비';
  if (h.sky === 'fog') return '안개';
  const c = h.cloud ?? 0;
  if (h.sky === 'night' || h.sky === 'twilight') return c < 30 ? '맑음' : c < 70 ? '구름 조금' : '흐림';
  return { clear: '맑음', partly: '구름 조금', high: '높은 구름', low_many: '구름 많음', overcast: '흐림' }[h.sky] ?? '';
}

// 미세먼지(PM2.5) 환경부 예보 등급
function airWord(pm: number | null): string | null {
  if (pm === null) return null;
  return pm <= 15 ? '좋음' : pm <= 35 ? '보통' : pm <= 75 ? '나쁨' : '매우 나쁨';
}

const hh = (h: number) => `${String(h).padStart(2, '0')}시`;

function TodayCard({ onPickTime }: { onPickTime: (date: string, hour: number) => void }) {
  const [data, setData] = useState<TodayWeather | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getToday().then(setData, (e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error)
    return (
      <section className={styles.today}>
        <h2 className={styles.h2}>오늘 올림픽공원 사진 날씨</h2>
        <p className={styles.muted}>날씨를 불러오지 못했어요. {error}</p>
      </section>
    );
  if (!data)
    return (
      <section className={styles.today} aria-busy>
        <h2 className={styles.h2}>오늘 올림픽공원 사진 날씨</h2>
        <p className={styles.muted}>날씨를 불러오는 중…</p>
      </section>
    );

  const [y, m, d] = data.date.split('-').map(Number);
  const dayLabel = `${m}월 ${d}일 (${WEEKDAYS[new Date(y, m - 1, d).getDay()]})`;
  const nowMatch = data.is_today ? data.hours.find((h) => h.hour === data.now_hour) : undefined;
  const nowH = nowMatch ?? data.hours[0];
  const air = airWord(nowH.pm25);
  const { sun } = data;

  return (
    <section className={styles.today}>
      <h2 className={styles.h2}>
        {data.is_today ? '오늘' : '내일'} 올림픽공원 사진 날씨 <span className={styles.date}>{dayLabel}</span>
      </h2>

      <div className={styles.scoreRow}>
        <p className={styles.score} data-grade={data.grade}>
          <span className="num">{data.score}</span>
          <small>/100</small>
        </p>
        <div>
          <p className={styles.grade}>사진 찍기 {data.grade}</p>
          <p className={styles.best}>
            추천 시간 <strong className="num">{hh(data.best.hour)}</strong>
            {data.best.reasons.length > 0 && ` — ${data.best.reasons.join(' · ')}`}
          </p>
        </div>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>{nowMatch ? `지금(${hh(nowH.hour)})` : hh(nowH.hour)}</dt>
          <dd>
            {nowH.temp !== null && <span className="num">{Math.round(nowH.temp)}° </span>}
            {skyWord(nowH)}
          </dd>
        </div>
        {air && (
          <div>
            <dt>미세먼지</dt>
            <dd>{air}</dd>
          </div>
        )}
        {sun.sunrise && (
          <div>
            <dt>일출 · 일몰</dt>
            <dd className="num">
              {sun.sunrise} · {sun.sunset}
            </dd>
          </div>
        )}
        {sun.golden_start && sun.blue_end && (
          <div>
            <dt>노을 시간</dt>
            <dd className="num">
              {sun.golden_start}~{sun.blue_end}
            </dd>
          </div>
        )}
      </dl>

      <p className={styles.hint}>시간을 누르면 그 시각으로 스팟을 고를 수 있어요.</p>
      <ol className={styles.hours}>
        {data.hours.map((h) => {
          const past = data.is_today && h.hour < data.now_hour;
          return (
            <li key={h.hour}>
              <button
                type="button"
                className={styles.hour}
                data-best={h.hour === data.best.hour || undefined}
                data-past={past || undefined}
                onClick={() => onPickTime(data.date, h.hour)}
                aria-label={`${hh(h.hour)} 점수 ${h.score}, ${skyWord(h)}${h.reasons[0] ? `, ${h.reasons[0]}` : ''}`}
              >
                <span className={`num ${styles.hScore}`}>{h.score}</span>
                <span className={styles.barBox}>
                  <span className={styles.bar} style={{ height: `${Math.max(6, h.score)}%` }} />
                </span>
                <span className={`num ${styles.hLabel}`}>{h.hour}</span>
                <span className={styles.hSky}>{skyWord(h)}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className={styles.source}>
        점수는 해 높이(황금빛 시간 가산), 구름, 비·눈, 미세먼지로 매긴 참고값이에요. 자료: {data.source}
      </p>
    </section>
  );
}

interface Props {
  spots: Spot[];
  onPickTime: (date: string, hour: number) => void;
}

export function HomeScreen({ spots, onPickTime }: Props) {
  const ready = spots.filter((s) => s.ready);
  return (
    <main className={styles.page}>
      <section className={styles.intro}>
        <p className={styles.kicker}>올림픽공원 사진 예보</p>
        <h1 className={styles.h1}>가고 싶은 날, 그 시간의 풍경을 미리 봐요</h1>
        <p className={styles.lead}>
          올림픽공원 9경 중 한 곳과 날짜·시간을 고르면, 그때의 해 위치·날씨·미세먼지·꽃과 단풍 시기를 반영해 AI가 예상
          풍경을 그려 드려요. 언제 가야 원하는 사진을 찍을 수 있을지 미리 확인해 보세요.
        </p>
        <ol className={styles.steps}>
          <li>
            <b>1</b> 스팟 고르기
          </li>
          <li>
            <b>2</b> 날짜·시간 고르기
          </li>
          <li>
            <b>3</b> AI 예상 이미지 또는 360° VR 보기
          </li>
        </ol>
        <div className={styles.ctas}>
          <a href="#/image" className={styles.cta}>
            이미지 만들기
            <span>그 시간의 예상 사진 한 장</span>
          </a>
          <a href="#/vr" className={styles.cta}>
            360° VR 만들기
            <span>9경 모두, 끌어서 사방을 둘러보기</span>
          </a>
        </div>
      </section>

      <TodayCard onPickTime={onPickTime} />

      <section className={styles.spots}>
        <div className={styles.spotsHead}>
          <h2 className={styles.h2}>지금 예상 이미지를 볼 수 있는 곳</h2>
          <a href="#/image/list" className={styles.more}>
            9경 모두 보기 →
          </a>
        </div>
        <ul className={styles.spotList}>
          {ready.map((s) => (
            <li key={s.id}>
              <a href={`#/spot/${s.id}`} className={styles.spot}>
                <SpotThumb spot={s} className={styles.spotImg} />
                <span className={styles.spotName}>
                  <span className={styles.spotNo}>{s.no}경</span> {s.name}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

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
        <h2 className={styles.h2}>오늘의 사진 날씨</h2>
        <p className={styles.muted}>날씨를 불러오지 못했어요. {error}</p>
      </section>
    );
  if (!data)
    return (
      <section className={styles.today} aria-busy>
        <h2 className={styles.h2}>오늘의 사진 날씨</h2>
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
        {data.is_today ? '오늘' : '내일'}의 사진 날씨 <span className={styles.date}>{dayLabel}</span>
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

      <p className={styles.hint}>막대를 누르면 그 시각으로 장소를 고를 수 있어요.</p>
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

const BASE = import.meta.env.BASE_URL;

// 버전 3 (DESIGN.md apple): 화면 하나 = 판 하나. 흰 판(첫 화면) → 검은 판(360° VR) → 연회색 판(9경) → 흰 판(오늘 날씨).
// 판마다 가운데 큰 제목 + 한 줄 설명 + 파란 알약 버튼 두 개 + 큰 사진
export function HomeScreen({ spots, onPickTime }: Props) {
  const hero = spots.find((s) => s.id === 'naholo');
  return (
    <main className={styles.page}>
      <section className={styles.tile} aria-labelledby="hero-title">
        <h1 id="hero-title" className={styles.h1}>
          그날 그 시간의 올림픽공원
        </h1>
        <p className={styles.tagline}>9경과 날짜·시간을 고르면, 그때의 빛과 하늘을 입힌 풍경을 미리 보여 드려요.</p>
        <div className={styles.ctas}>
          <a href="#/image" className={styles.btn}>
            예상 사진 만들기
          </a>
          <a href="#/image/list" className={styles.btnGhost}>
            9경 둘러보기
          </a>
        </div>
        {hero?.photo && (
          <img
            className={styles.heroImg}
            src={`${BASE}${hero.photo.src}`}
            alt="몽촌토성 잔디 언덕에 홀로 선 나홀로나무"
            style={{ objectPosition: '50% 60%' }}
          />
        )}
      </section>

      <section className={`${styles.tile} ${styles.dark}`} aria-labelledby="vr-title">
        <h2 id="vr-title" className={styles.h2}>
          360° VR
        </h2>
        <p className={styles.tagline}>그날의 하늘과 계절을 입힌 파노라마를 사방으로 둘러봐요.</p>
        <div className={styles.ctas}>
          <a href="#/vr" className={styles.btn}>
            360° VR 만들기
          </a>
          <a href="#/vr/list" className={styles.linkOnDark}>
            장소 16곳 보기 ›
          </a>
        </div>
        <img className={styles.panoImg} src={`${BASE}pano/gate.jpg`} alt="세계평화의 문 360° 파노라마" />
      </section>

      <section className={`${styles.tile} ${styles.parchment}`} aria-labelledby="spots-title">
        <h2 id="spots-title" className={styles.h2}>
          올림픽공원 9경
        </h2>
        <p className={styles.tagline}>사진작가들이 꼽은 아홉 장면. 한 곳을 골라 그날의 모습을 만들어 보세요.</p>
        <ul className={styles.cards}>
          {spots.map((s) => (
            <li key={s.id}>
              <a href={`#/spot/${s.id}`} className={styles.card}>
                <span className={styles.cardImgBox}>
                  <SpotThumb spot={s} className={styles.cardImg} />
                </span>
                <span className={styles.cardNo}>{s.no}경</span>
                <span className={styles.cardName}>{s.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.todayWrap}>
        <TodayCard onPickTime={onPickTime} />
      </div>

      <footer className={styles.footer}>
        사진: 1·2·3·4·5·7경 직접 촬영, 6·8·9경 한국관광재단(공공누리 제1유형) · 360° 원본: 한국체육산업개발 올림픽공원
        사이버 투어(사용 허락) · 지도: OpenStreetMap
      </footer>
    </main>
  );
}

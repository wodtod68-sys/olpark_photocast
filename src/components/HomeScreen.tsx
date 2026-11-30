import { useEffect, useState } from 'react';
import { getToday, getUserPhotos, type UserPhoto } from '../data/api';
import { PhotoUpload } from './PhotoUpload';
import type { Spot, TodayHour, TodayWeather } from '../data/types';
import { ALL_PLACES, vrPreview } from '../data/spots';
import { PEOPLE } from '../data/people';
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

type Filter = 'all' | 'nine' | 'extra' | 'people';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'nine', label: '9경 · 예상 사진' },
  { id: 'extra', label: '실외투어 · 360° VR' },
  { id: 'people', label: '사람들이 찍은 사진' },
];

// 버전 4 (DESIGN.md pinterest): 크림색 첫 띠(큰 제목 + 빨간 버튼) → 고르기 칩 → 사진 벽(masonry).
// 사진은 원래 비율 그대로 칸을 채우고(세로 9경, 가로 실외 사진이 섞여 벽이 엇갈린다), 이름은 사진 아래 한 줄
const API = import.meta.env.VITE_API_BASE ?? '';
const spotName = (id: string) => ALL_PLACES.find((p) => p.id === id)?.name ?? '';

export function HomeScreen({ onPickTime }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [uploading, setUploading] = useState(false);
  const [userPhotos, setUserPhotos] = useState<UserPhoto[]>([]);
  useEffect(() => {
    if (filter === 'people') getUserPhotos().then(setUserPhotos);
  }, [filter]);
  const pins = filter === 'people' ? [] : ALL_PLACES.filter((s) => filter === 'all' || (filter === 'nine' ? s.no > 0 : s.no === 0));
  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-title">
        <h1 id="hero-title" className={styles.h1}>
          그날 그 시간의 올림픽공원
        </h1>
        <p className={styles.lead}>장소와 날짜·시간을 고르면 그때의 빛과 하늘, 계절을 입힌 풍경을 보여 드려요.</p>
        <div className={styles.ctas}>
          <a href="#/image" className={styles.btn}>
            예상 사진 만들기
          </a>
          <a href="#/vr" className={styles.btnSecondary}>
            360° VR 만들기
          </a>
        </div>
      </section>

      <div className={styles.chips} role="tablist" aria-label="장소 고르기">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={styles.chip}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filter === 'people' ? (
        <>
          <div className={styles.ctas}>
            <button type="button" className={styles.btn} onClick={() => setUploading((u) => !u)}>
              {uploading ? '올리기 닫기' : '내 사진 올리기'}
            </button>
          </div>
          <p className={styles.peopleLead}>
            공원에서 찍은 사진을 날짜·시각과 함께 올려 주세요. 올리면 바로 이 벽에 걸리고, 동의하면 예상 사진을 고치는 데도
            쓰여요.
          </p>
          {uploading && <PhotoUpload onClose={() => setUploading(false)} />}
          <ul className={styles.wall}>
            {userPhotos.map((p, i) => (
              <li key={`u${p.id}`} className={styles.pin} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
                <a href={`${API}${p.url}`} target="_blank" rel="noreferrer" className={styles.pinLink}>
                  <span className={styles.pinImgBox}>
                    <img
                      className={styles.pinImg}
                      src={`${API}${p.thumb_url}`}
                      alt={p.caption || '사람들이 찍은 올림픽공원 사진'}
                      loading="lazy"
                      width={p.w}
                      height={p.h}
                    />
                    {spotName(p.spot) && <span className={styles.pill}>{spotName(p.spot)}</span>}
                  </span>
                  {p.caption && <span className={styles.pinName}>{p.caption}</span>}
                  <span className={styles.pinCredit}>
                    {p.nickname}
                    {p.taken_at && ` · ${p.taken_at.slice(0, 10).replaceAll('-', '.')} ${p.taken_at.slice(11, 16)}`}
                  </span>
                </a>
              </li>
            ))}
            {PEOPLE.map((p, i) => (
              <li key={p.file} className={styles.pin} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
                <a href={p.page} target="_blank" rel="noreferrer" className={styles.pinLink}>
                  <span className={styles.pinImgBox}>
                    <img className={styles.pinImg} src={`${BASE}${p.src}`} alt={p.alt} loading="lazy" width={p.w} height={p.h} />
                  </span>
                  <span className={styles.pinCredit}>
                    {p.author} · {p.license}
                    {p.date && ` · ${p.date.slice(0, 4)}`}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <div className={styles.ctas}>
            <a
              className={styles.btnSecondary}
              href="https://www.instagram.com/explore/tags/%EC%98%AC%EB%A6%BC%ED%94%BD%EA%B3%B5%EC%9B%90/"
              target="_blank"
              rel="noreferrer"
            >
              인스타그램에서 #올림픽공원 실시간 사진 보기
            </a>
          </div>
        </>
      ) : (
        <ul className={styles.wall}>
          {pins.map((s, i) => {
            const pv = vrPreview(s);
            return (
              <li key={s.id} className={styles.pin} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
                <a href={s.no > 0 ? `#/spot/${s.id}` : `#/vr/${s.id}`} className={styles.pinLink}>
                  <span className={styles.pinImgBox}>
                    <img
                      className={styles.pinImg}
                      src={`${BASE}${pv.src}`}
                      alt=""
                      loading="lazy"
                      style={{ objectPosition: pv.position }}
                    />
                    <span className={styles.pill}>{s.no > 0 ? `${s.no}경` : '360°'}</span>
                  </span>
                  <span className={styles.pinName}>{s.name}</span>
                </a>
              </li>
            );
          })}
        </ul>
      )}

      <TodayCard onPickTime={onPickTime} />

      <footer className={styles.footer}>
        사진: 1·2·3·4·5·7경 직접 촬영, 6·8·9경 한국관광재단(공공누리 제1유형), 평화의 광장·소마미술관·벨로드롬 Wikimedia
        Commons(각 라이선스) · 360° 원본: 한국체육산업개발 올림픽공원 사이버 투어(사용 허락) · 지도: OpenStreetMap
      </footer>
    </main>
  );
}

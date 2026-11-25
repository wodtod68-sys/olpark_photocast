import { useEffect, useState } from 'react';
import { getForecast } from '../data/api';
import type { Forecast, Spot, WeatherBasis } from '../data/types';
import { CrowdReading } from './CrowdReading';
import { ForecastImage } from './ForecastImage';
import { TopBar } from './TopBar';
import { WhenPicker } from './WhenPicker';
import styles from './ResultScreen.module.css';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 이 이미지가 어떤 날씨 자료로 만들어졌는지 한 줄로
function basisText(b: WeatherBasis): string {
  if (b.kind === 'last_year' && b.date) {
    const [y, m, d] = b.date.split('-').map(Number);
    return `예보가 없는 먼 날짜라 ${y}년 ${m}월 ${d}일(작년 같은 날)의 실제 날씨로 계절 분위기를 보여 줘요. 해 위치와 나무·꽃은 고른 날짜 기준이에요.`;
  }
  if (b.kind === 'record') return '지난 시각이라 실제 날씨 기록으로 만들었어요.';
  return '기상 예보(해 위치·구름·비·미세먼지)로 만들었어요. 예보가 바뀌면 실제와 달라질 수 있어요.';
}

interface Props {
  spot: Spot;
  today: Date;
  date: string;
  hour: number;
  onChange: (date: string | null, hour: number | null) => void;
}

export function ResultScreen({ spot, today, date, hour, onChange }: Props) {
  const datetime = `${date}T${String(hour).padStart(2, '0')}:00`;
  const [forecast, setForecast] = useState<Forecast | null>(null);

  useEffect(() => {
    let cancelled = false;
    getForecast(spot.id, datetime).then((f) => {
      if (!cancelled) setForecast(f);
    });
    return () => {
      cancelled = true;
    };
  }, [spot.id, datetime]);

  // 이전 조건의 결과가 잠깐 보이지 않도록 지금 조건과 맞을 때만 쓴다
  const current = forecast && forecast.spotId === spot.id && forecast.datetime === datetime ? forecast : null;

  const [y, m, d] = date.split('-').map(Number);
  const when = `${m}.${d} (${WEEKDAYS[new Date(y, m - 1, d).getDay()]}) ${String(hour).padStart(2, '0')}:00`;

  return (
    <>
      <TopBar back={`#/spot/${spot.id}`} backLabel="날짜·시간">
        <p className={styles.title}>
          <span className={styles.spotName}>{spot.name}</span>
          <span className={`num ${styles.when}`}>{when}</span>
        </p>
      </TopBar>
      <main className={styles.stage}>
        <div className={styles.photo} key={datetime}>
          <ForecastImage
            src={current?.image.src ?? null}
            alt={current?.image.alt ?? ''}
            position={current?.status === 'ready' ? spot.photo.position : undefined}
            summary={current?.summary}
            baseSrc={current?.status === 'ready' ? current.baseImage : undefined}
          />
        </div>

        <div className={styles.side}>
          {current && (
            <div key={datetime} className={styles.fade}>
              <CrowdReading crowd={current.crowd} />
            </div>
          )}
          {current?.status === 'ready' && current.basis && <p className={styles.basis}>{basisText(current.basis)}</p>}
          <p className={styles.note}>AI 예상 이미지는 분위기를 보여주는 참고용이며, 실제 촬영 결과와 다를 수 있습니다.</p>
          {current?.status === 'fallback' && current.note && <p className={styles.note}>{current.note}</p>}
          <div className={styles.change}>
            <WhenPicker today={today} date={date} hour={hour} onChange={onChange} />
          </div>
        </div>
      </main>
    </>
  );
}

import { useEffect, useRef, useState } from 'react';
import 'pannellum/build/pannellum.css';
import 'pannellum/build/pannellum.js';
import { getVr } from '../data/api';
import type { Spot, VrForecast } from '../data/types';
import { basisText } from './ResultScreen';
import { TopBar } from './TopBar';
import { WhenPicker } from './WhenPicker';
import rs from './ResultScreen.module.css';
import styles from './VrScreen.module.css';

// pannellum.js가 window.pannellum을 만든다
interface PannellumViewer {
  getYaw(): number;
  getPitch(): number;
  getHfov(): number;
  destroy(): void;
}
declare global {
  interface Window {
    pannellum: { viewer(el: HTMLElement, cfg: Record<string, unknown>): PannellumViewer };
  }
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 360° 파노라마는 처음 만들 때 30초~1분
function Loading() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const step =
    sec < 3 ? '그날의 해 위치·날씨·계절을 확인하는 중' : sec < 50 ? 'AI가 360° 파노라마를 그리는 중' : '거의 다 됐어요. 조금만 더 기다려 주세요';
  return (
    <div className={styles.loading} role="status">
      <p className={styles.loadingTitle}>360° VR 만드는 중…</p>
      <p className={styles.loadingStep}>{step}</p>
      <p className={`num ${styles.loadingSec}`}>
        {sec}초 <span>· 처음 만드는 360°는 보통 30초~1분</span>
      </p>
    </div>
  );
}

// 끌어서 둘러보는 360° 보기. 예상/원본을 바꿔도 보던 방향은 유지한다
function Panorama({ src, heading }: { src: string; heading: number }) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef({ yaw: 0, pitch: 0, hfov: 100 });

  useEffect(() => {
    if (!box.current) return;
    const v = window.pannellum.viewer(box.current, {
      type: 'equirectangular',
      panorama: src,
      autoLoad: true,
      showZoomCtrl: false,
      compass: true,
      northOffset: heading,
      yaw: view.current.yaw,
      pitch: view.current.pitch,
      hfov: view.current.hfov,
      minHfov: 40,
      maxHfov: 120,
      strings: { loadingLabel: '불러오는 중…' },
    });
    return () => {
      try {
        view.current = { yaw: v.getYaw(), pitch: v.getPitch(), hfov: v.getHfov() };
      } catch {
        /* 다 불러오기 전에 바뀐 경우 */
      }
      v.destroy();
    };
  }, [src, heading]);

  return <div ref={box} className={styles.pano} role="img" aria-label="끌어서 둘러보는 360° 파노라마" />;
}

interface Props {
  spot: Spot;
  today: Date;
  date: string;
  hour: number;
  onChange: (date: string | null, hour: number | null) => void;
}

export function VrScreen({ spot, today, date, hour, onChange }: Props) {
  const datetime = `${date}T${String(hour).padStart(2, '0')}:00`;
  const [vr, setVr] = useState<VrForecast | null>(null);
  const [showBase, setShowBase] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setShowBase(false);
    getVr(spot.id, datetime).then((r) => {
      if (!cancelled) setVr(r);
    });
    return () => {
      cancelled = true;
    };
  }, [spot.id, datetime]);

  const current = vr && vr.spotId === spot.id && vr.datetime === datetime ? vr : null;
  const ready = current?.status === 'ready';

  const [y, m, d] = date.split('-').map(Number);
  const when = `${m}.${d} (${WEEKDAYS[new Date(y, m - 1, d).getDay()]}) ${String(hour).padStart(2, '0')}:00`;

  return (
    <>
      <TopBar back={`#/vr/${spot.id}`} backLabel="날짜·시간">
        <p className={rs.title}>
          <span className={rs.spotName}>{spot.name}</span>
          <span className={`num ${rs.when}`}>{when}</span>
        </p>
      </TopBar>
      <main className={rs.stage}>
        <div className={styles.frame}>
          {current ? (
            <Panorama src={ready && !showBase ? current.src : current.baseSrc} heading={current.heading} />
          ) : (
            <Loading />
          )}
          {current && (
            <span className={styles.tag}>{ready && !showBase ? 'AI 예상 360°' : '360° 원본 (2025년 10월 촬영)'}</span>
          )}
          {current?.status === 'fallback' && (
            <p className={styles.failed} role="alert">
              AI 예상 360°를 만들지 못해 원본을 보여 드려요.
              <span>{current.note?.replace('360° 예상 이미지를 만들지 못해 원본을 보여 줘요. ', '')}</span>
            </p>
          )}
          {ready && (
            <div className={styles.toggle} role="group" aria-label="보기 전환">
              <button type="button" aria-pressed={!showBase} onClick={() => setShowBase(false)}>
                예상
              </button>
              <button type="button" aria-pressed={showBase} onClick={() => setShowBase(true)}>
                원본
              </button>
            </div>
          )}
        </div>

        <div className={rs.side}>
          {current?.summary && <p className={styles.summary}>{current.summary}</p>}
          <p className={styles.howto}>화면을 끌어서 사방을 둘러보세요. 두 손가락이나 마우스 휠로 확대할 수 있어요.</p>
          {ready && current.basis && <p className={rs.basis}>{basisText(current.basis)}</p>}
          {current?.status === 'fallback' && current.note && <p className={rs.note}>{current.note}</p>}
          <p className={rs.note}>
            AI 예상 360°는 분위기를 보여주는 참고용이며, 실제와 다를 수 있습니다. 360° 원본: 한국체육산업개발 올림픽공원
            사이버 투어(사용 허락).
            {spot.pano.note ? ` ${spot.pano.note}.` : ''}
          </p>
          <div className={rs.change}>
            <WhenPicker today={today} date={date} hour={hour} onChange={onChange} />
          </div>
        </div>
      </main>
    </>
  );
}

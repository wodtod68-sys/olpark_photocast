import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Spot } from '../data/types';
import { PARK_CENTER } from '../data/spots';
import styles from './MapScreen.module.css';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// 실제 지도(OpenStreetMap) 위에 9경 번호 마커. 누르면 이름과 '보러 가기' 말풍선
export function MapScreen({ spots }: { spots: Spot[] }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!box.current || !spots.length) return;
    const map = L.map(box.current, { center: PARK_CENTER, zoom: 16, minZoom: 13, maxZoom: 19, zoomControl: false });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    for (const s of spots) {
      const icon = L.divIcon({
        className: '',
        html: `<span class="${styles.pin}" data-ready="${s.ready}">${s.no}</span>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -18],
      });
      L.marker(s.latlng, { icon, title: `${s.no}경 ${s.name}`, riseOnHover: true })
        .addTo(map)
        .bindPopup(
          `<div class="${styles.pop}">
             <span class="${styles.popNo}">${s.no}경</span>
             <strong>${esc(s.name)}</strong>
             <a href="#/spot/${s.id}">${s.ready ? 'AI 예상 이미지 보기 →' : '스팟 정보 보기 (사진 준비 중) →'}</a>
           </div>`,
          { closeButton: false },
        );
    }
    map.fitBounds(L.latLngBounds(spots.map((s) => s.latlng)).pad(0.12));
    return () => {
      map.remove();
    };
  }, [spots]);

  return (
    <main className={styles.wrap}>
      <div ref={box} className={styles.map} role="application" aria-label="올림픽공원 9경 지도" />
      <p className={styles.legend}>
        <span>
          <i className={styles.dotReady} /> AI 예상 이미지
        </span>
        <span>
          <i className={styles.dotSoon} /> 사진 준비 중
        </span>
      </p>
      {/* 지도를 못 쓰는 사람을 위한 같은 목록 */}
      <ul className="visually-hidden">
        {spots.map((s) => (
          <li key={s.id}>
            <a href={`#/spot/${s.id}`}>
              {s.no}경 {s.name}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}

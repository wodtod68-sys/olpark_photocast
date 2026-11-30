import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Mode, Spot } from '../data/types';
import { pickHash } from '../route';
import { MODE_TEXT, ViewSwitch } from './ViewSwitch';
import { PARK_CENTER, spotTag } from '../data/spots';
import styles from './MapScreen.module.css';

// 이름표를 점 왼쪽에 붙일 곳: 오른쪽 이웃과 겹치거나(88마당↔한얼광장) 폰 화면 오른쪽 끝에서 잘리는 곳(테니스경기장)
const LABEL_LEFT = new Set(['madang', 'tennis']);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// 실제 지도(OpenStreetMap) 위에 9경 번호 마커(VR이면 실외투어 장소는 번호 없는 작은 마커). 누르면 이름과 '만들기' 말풍선.
// mode: image = 기준 사진이 있는 곳만 진하게, vr = 9경·실외투어 모두 360° 원본이 있어 모두 진하게
export function MapScreen({ spots, mode }: { spots: Spot[]; mode: Mode }) {
  const box = useRef<HTMLDivElement>(null);

  const ok = (s: Spot) => mode === 'vr' || s.ready;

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
        // 실외투어 장소는 작은 점 옆에 이름표를 늘 붙여 둔다(이름표를 눌러도 열린다)
        html:
          s.no > 0
            ? `<span class="${styles.pin}" data-ready="${ok(s)}">${s.no}</span>`
            : `<span class="${styles.extra}"${LABEL_LEFT.has(s.id) ? ' data-left="true"' : ''}><span class="${styles.pin}" data-ready="${ok(s)}" data-extra="true"></span><span class="${styles.label}">${esc(s.name)}</span></span>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -18],
      });
      L.marker(s.latlng, { icon, title: `${spotTag(s)} ${s.name}`, riseOnHover: true })
        .addTo(map)
        .bindPopup(
          `<div class="${styles.pop}">
             <span class="${styles.popNo}">${spotTag(s)}</span>
             <strong>${esc(s.name)}</strong>
             <a href="${pickHash(mode, s.id)}">${ok(s) ? MODE_TEXT[mode].go : '스팟 정보 보기 (사진 준비 중) →'}</a>
           </div>`,
          { closeButton: false },
        );
    }
    // 위쪽 제목 상자에 마커가 가리지 않게 위를 더 띄운다
    map.fitBounds(L.latLngBounds(spots.map((s) => s.latlng)), { paddingTopLeft: [30, 110], paddingBottomRight: [30, 30] });
    return () => {
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots, mode]);

  return (
    <main className={styles.wrap}>
      <div ref={box} className={styles.map} role="application" aria-label="올림픽공원 9경 지도" />
      <div className={styles.head}>
        <div className={styles.headRow}>
          <h1 className={styles.title}>{MODE_TEXT[mode].title}</h1>
          <ViewSwitch mode={mode} view="map" />
        </div>
        <p className={styles.legend}>
          {mode === 'vr' ? (
            <>
              <span>
                <i className={styles.dotReady} /> 9경
              </span>
              <span>
                <i className={styles.dotExtra} /> 실외투어 장소 — 모두 360° VR을 만들 수 있어요
              </span>
            </>
          ) : (
            <>
              <span>
                <i className={styles.dotReady} /> AI 예상 이미지
              </span>
              <span>
                <i className={styles.dotSoon} /> 사진 준비 중
              </span>
            </>
          )}
        </p>
      </div>
      {/* 지도를 못 쓰는 사람을 위한 같은 목록 */}
      <ul className="visually-hidden">
        {spots.map((s) => (
          <li key={s.id}>
            <a href={pickHash(mode, s.id)}>
              {spotTag(s)} {s.name}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}

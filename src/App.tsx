import { lazy, Suspense, useEffect, useState } from 'react';
import { getSpots } from './data/api';
import type { Spot } from './data/types';
import { AppShell, type Tab } from './components/AppShell';
import { HomeScreen } from './components/HomeScreen';
import { MapScreen } from './components/MapScreen';
import { SpotsScreen } from './components/SpotsScreen';
import { PickScreen } from './components/PickScreen';
import { ResultScreen } from './components/ResultScreen';
import { resultHash } from './route';

// 프롬프트 실험실은 따로 불러온다(공개 화면 번들에 안 섞이게)
const LabApp = lazy(() => import('./lab/LabApp'));

// 주소
//   #/                               오늘 (서비스 소개 + 오늘 사진 날씨)
//   #/map                            지도 (9경 마커)
//   #/spots                          9경 목록
//   #/spot/<id>                      날짜·시간 고르기
//   #/spot/<id>/<YYYY-MM-DD>/<시>     예상 이미지
//   #/lab                            프롬프트 실험실 (비밀번호)
type Route =
  | { view: 'home' }
  | { view: 'map' }
  | { view: 'spots' }
  | { view: 'pick'; spotId: string }
  | { view: 'result'; spotId: string; date: string; hour: number }
  | { view: 'lab' };

function readRoute(): Route {
  const h = window.location.hash;
  if (h.startsWith('#/lab')) return { view: 'lab' };
  if (h.startsWith('#/map')) return { view: 'map' };
  if (h.startsWith('#/spots')) return { view: 'spots' };
  const m = h.match(/^#\/spot\/([\w-]+)(?:\/(\d{4}-\d{2}-\d{2})\/(\d{1,2}))?/);
  if (!m) return { view: 'home' };
  if (m[2]) return { view: 'result', spotId: m[1], date: m[2], hour: Number(m[3]) };
  return { view: 'pick', spotId: m[1] };
}

const BACK: Record<Tab, { href: string; label: string }> = {
  home: { href: '#/', label: '오늘' },
  map: { href: '#/map', label: '지도' },
  spots: { href: '#/spots', label: '9경' },
};

export function App() {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [route, setRoute] = useState(readRoute);
  const [today] = useState(() => new Date());
  // 고른 날짜·시간은 스팟을 바꿔도 유지한다
  const [date, setDate] = useState<string | null>(null);
  const [hour, setHour] = useState<number | null>(null);
  // 스팟 화면의 '뒤로'와 메뉴 표시는 마지막으로 본 목록(오늘·지도·9경)을 따른다
  const [lastTab, setLastTab] = useState<Tab>('spots');

  useEffect(() => {
    getSpots().then(setSpots);
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (route.view === 'result') {
      setDate(route.date);
      setHour(route.hour);
    }
    if (route.view === 'home' || route.view === 'map' || route.view === 'spots') setLastTab(route.view);
    window.scrollTo(0, 0);
  }, [route]);

  if (route.view === 'lab')
    return (
      <Suspense fallback={null}>
        <LabApp />
      </Suspense>
    );

  // 홈의 시간 막대를 누르면 그 날짜·시각을 골라 두고 9경 목록으로
  const pickTime = (d: string, h: number) => {
    setDate(d);
    setHour(h);
    window.location.hash = '#/spots';
  };

  if (route.view === 'home' || route.view === 'map' || route.view === 'spots') {
    const pending =
      date && hour !== null ? `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일 ${hour}시` : null;
    return (
      <AppShell active={route.view} masthead>
        {route.view === 'home' && <HomeScreen spots={spots} onPickTime={pickTime} />}
        {route.view === 'map' && <MapScreen spots={spots} />}
        {route.view === 'spots' && <SpotsScreen spots={spots} pending={pending} />}
      </AppShell>
    );
  }

  const spot = spots.find((s) => s.id === route.spotId);
  if (!spot)
    return (
      <AppShell active={lastTab} masthead>
        {null}
      </AppShell>
    );

  const choose = (d: string | null, h: number | null) => {
    setDate(d);
    setHour(h);
    // 결과 화면에서 바꾸면 바로 갱신. 뒤로가기 기록은 쌓지 않는다
    if (route.view === 'result') {
      if (d && h !== null) window.location.replace(resultHash(spot.id, d, h));
      else window.location.hash = `#/spot/${spot.id}`;
    }
  };

  return (
    <AppShell active={lastTab} masthead={false}>
      {route.view === 'pick' ? (
        <PickScreen spot={spot} back={BACK[lastTab]} today={today} date={date} hour={hour} onChange={choose} />
      ) : (
        <ResultScreen spot={spot} today={today} date={route.date} hour={route.hour} onChange={choose} />
      )}
    </AppShell>
  );
}

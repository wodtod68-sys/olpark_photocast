import { lazy, Suspense, useEffect, useState } from 'react';
import { getSpots } from './data/api';
import type { Mode, Spot } from './data/types';
import { AppShell } from './components/AppShell';
import { HomeScreen } from './components/HomeScreen';
import { MapScreen } from './components/MapScreen';
import { SpotsScreen } from './components/SpotsScreen';
import { PhotoReview } from './components/PhotoReview';
import { LIST_LABEL } from './components/ViewSwitch';
import { PickScreen } from './components/PickScreen';
import { ResultScreen } from './components/ResultScreen';
import { browseHash, pickHash, resultHash } from './route';

// 프롬프트 실험실·360° 보기는 따로 불러온다(첫 화면 번들에 안 섞이게)
const LabApp = lazy(() => import('./lab/LabApp'));
const VrScreen = lazy(() => import('./components/VrScreen').then((m) => ({ default: m.VrScreen })));

// 주소
//   #/                               오늘 (서비스 소개 + 오늘 사진 날씨)
//   #/image  #/image/list            이미지 만들기: 지도 / 9경 목록   (예전 #/map, #/spots도 여기로)
//   #/vr     #/vr/list               360° VR 만들기: 지도 / 9경 목록
//   #/spot/<id>  #/spot/<id>/<YYYY-MM-DD>/<시>   이미지: 날짜·시간 고르기 / 예상 이미지
//   #/vr/<id>    #/vr/<id>/<YYYY-MM-DD>/<시>     VR: 날짜·시간 고르기 / 360° 예상 파노라마
//   #/lab                            프롬프트 실험실 (비밀번호)
type Browse = { view: 'browse'; mode: Mode; list: boolean };
type Route =
  | { view: 'home' }
  | Browse
  | { view: 'pick'; mode: Mode; spotId: string }
  | { view: 'result'; mode: Mode; spotId: string; date: string; hour: number }
  | { view: 'lab' }
  | { view: 'review' };

function readRoute(): Route {
  const h = window.location.hash;
  if (h.startsWith('#/lab')) return { view: 'lab' };
  if (h.startsWith('#/photos-review')) return { view: 'review' };
  if (h.startsWith('#/map')) return { view: 'browse', mode: 'image', list: false };
  if (h.startsWith('#/spots')) return { view: 'browse', mode: 'image', list: true };
  const b = h.match(/^#\/(image|vr)(\/list)?\/?$/);
  if (b) return { view: 'browse', mode: b[1] as Mode, list: !!b[2] };
  const m = h.match(/^#\/(spot|vr)\/([\w-]+)(?:\/(\d{4}-\d{2}-\d{2})\/(\d{1,2}))?/);
  if (!m) return { view: 'home' };
  const mode: Mode = m[1] === 'vr' ? 'vr' : 'image';
  if (m[3]) return { view: 'result', mode, spotId: m[2], date: m[3], hour: Number(m[4]) };
  return { view: 'pick', mode, spotId: m[2] };
}

export function App() {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [route, setRoute] = useState(readRoute);
  const [today] = useState(() => new Date());
  // 고른 날짜·시간은 스팟·만들기 종류를 바꿔도 유지한다
  const [date, setDate] = useState<string | null>(null);
  const [hour, setHour] = useState<number | null>(null);
  // 스팟 화면의 '뒤로'는 그 종류에서 마지막으로 본 지도/목록(홈에서 왔으면 홈)
  const [lastBrowse, setLastBrowse] = useState<Record<Mode, boolean>>({ image: false, vr: false });
  const [fromHome, setFromHome] = useState(false);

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
    if (route.view === 'home') setFromHome(true);
    if (route.view === 'browse') {
      setFromHome(false);
      setLastBrowse((l) => ({ ...l, [route.mode]: route.list }));
    }
    window.scrollTo(0, 0);
  }, [route]);

  if (route.view === 'review')
    return (
      <AppShell active="home" masthead>
        <PhotoReview />
      </AppShell>
    );

  if (route.view === 'lab')
    return (
      <Suspense fallback={null}>
        <LabApp />
      </Suspense>
    );

  // 홈의 시간 막대를 누르면 그 날짜·시각을 골라 두고 이미지 만들기 목록으로
  const pickTime = (d: string, h: number) => {
    setDate(d);
    setHour(h);
    window.location.hash = browseHash('image', 'list');
  };

  // 이미지 만들기·홈은 9경만, VR 만들기는 9경 + 실외투어 장소
  const nine = spots.filter((s) => s.no > 0);

  if (route.view === 'home' || route.view === 'browse') {
    const pending =
      date && hour !== null ? `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일 ${hour}시` : null;
    return (
      <AppShell active={route.view === 'home' ? 'home' : route.mode} masthead>
        {route.view === 'home' && <HomeScreen spots={nine} onPickTime={pickTime} />}
        {route.view === 'browse' && !route.list && <MapScreen spots={route.mode === 'vr' ? spots : nine} mode={route.mode} />}
        {route.view === 'browse' && route.list && <SpotsScreen spots={route.mode === 'vr' ? spots : nine} mode={route.mode} pending={pending} />}
      </AppShell>
    );
  }

  const { mode } = route;
  const spot = spots.find((s) => s.id === route.spotId);
  if (!spot)
    return (
      <AppShell active={mode} masthead>
        {null}
      </AppShell>
    );

  const choose = (d: string | null, h: number | null) => {
    setDate(d);
    setHour(h);
    // 결과 화면에서 바꾸면 바로 갱신. 뒤로가기 기록은 쌓지 않는다
    if (route.view === 'result') {
      if (d && h !== null) window.location.replace(resultHash(spot.id, d, h, mode));
      else window.location.hash = pickHash(mode, spot.id);
    }
  };

  const back = fromHome
    ? { href: '#/', label: '오늘' }
    : { href: browseHash(mode, lastBrowse[mode] ? 'list' : 'map'), label: lastBrowse[mode] ? LIST_LABEL[mode] : '지도' };

  return (
    <AppShell active={mode} masthead={false}>
      {route.view === 'pick' ? (
        <PickScreen spot={spot} mode={mode} back={back} today={today} date={date} hour={hour} onChange={choose} />
      ) : mode === 'vr' ? (
        <Suspense fallback={null}>
          <VrScreen spot={spot} today={today} date={route.date} hour={route.hour} onChange={choose} />
        </Suspense>
      ) : (
        <ResultScreen spot={spot} today={today} date={route.date} hour={route.hour} onChange={choose} />
      )}
    </AppShell>
  );
}

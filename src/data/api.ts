// 화면은 이 세 함수만 부른다. 실제 모델 결과가 오면 이 파일의 구현만 바꾼다.
import type { CrowdLevel, Forecast, Spot, TodayWeather, VrForecast } from './types';
import { mockForecast } from './mock';
import { ALL_PLACES } from './spots';

// AI 예상 이미지 서버 주소. 설정돼 있으면 서버를 부른다.
// 개발: 빈 값(VITE_API_BASE=)이면 vite 프록시(/api → localhost:8000)를 탄다.
const API_BASE: string | undefined = import.meta.env.VITE_API_BASE;

export async function getSpots(): Promise<Spot[]> {
  return ALL_PLACES;
}

// 혼잡도 엔진(crowd/)이 만든 정적 JSON. public/crowd_forecast.json, 2026-12-01 ~ 2027-02-28 06~22시
// 공원 전체 점수 하나라서 모든 스팟이 같은 값을 쓴다.
interface CrowdRecord {
  datetime: string;
  crowd_score: number;
  crowd_level: CrowdLevel;
  reason: string;
}
let crowdTable: Promise<Map<string, CrowdRecord>> | undefined;

function loadCrowd(): Promise<Map<string, CrowdRecord>> {
  crowdTable ??= fetch(`${import.meta.env.BASE_URL}crowd_forecast.json`)
    .then((res) => (res.ok ? (res.json() as Promise<CrowdRecord[]>) : []))
    .then((rows) => new Map(rows.map((r) => [r.datetime, r])))
    .catch(() => new Map());
  return crowdTable;
}

// JSON에 있는 시각이면 엔진 값, 없으면(기간 밖) mock 값
async function crowdFor(datetime: string, fallback: Forecast['crowd']): Promise<Forecast['crowd']> {
  const r = (await loadCrowd()).get(datetime);
  return r ? { score: r.crowd_score, level: r.crowd_level, reason: r.reason } : fallback;
}

// datetime: 'YYYY-MM-DDTHH:00' (한국 시간)
// 이미지는 서버 결과, 혼잡도는 엔진 JSON(없으면 mock). 서버 실패·한도 초과면 자리표시 이미지와 사유를 넘긴다.
export async function getForecast(spotId: string, datetime: string): Promise<Forecast> {
  const base = mockForecast(spotId, datetime);
  const mock = { ...base, crowd: await crowdFor(datetime, base.crowd) };
  if (API_BASE === undefined) return mock;

  try {
    const query = new URLSearchParams({ spot: spotId, datetime });
    const res = await fetch(`${API_BASE}/api/forecast?${query}`);
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.detail ?? `서버 응답 ${res.status}`);
    const name = ALL_PLACES.find((s) => s.id === spotId)?.name ?? spotId;
    return {
      ...mock,
      image: { src: `${API_BASE}${body.image_url}`, alt: `${name} 예상 배경 (AI 생성 이미지)` },
      conditions: body.conditions,
      summary: body.summary_ko,
      basis: body.basis,
      status: 'ready',
    };
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    return { ...mock, status: 'fallback', note: `예상 이미지를 만들지 못해 자리표시 이미지를 보여줍니다. ${reason}` };
  }
}

// 홈 '오늘 사진 날씨'. 서버가 없거나 실패하면 오류 (화면은 안내 문구로 대신한다)
export async function getToday(): Promise<TodayWeather> {
  if (API_BASE === undefined) throw new Error('서버가 연결되지 않았어요');
  const res = await fetch(`${API_BASE}/api/today`);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.detail ?? `서버 응답 ${res.status}`);
  return body as TodayWeather;
}

// 360° VR 예상 파노라마. 만드는 데 30초~1분. 서버가 없거나 실패하면 원본 파노라마와 사유를 넘긴다
export async function getVr(spotId: string, datetime: string): Promise<VrForecast> {
  const spot = ALL_PLACES.find((s) => s.id === spotId);
  const preview = `${import.meta.env.BASE_URL}${spot?.pano.src ?? ''}`;
  const fallback = (note: string, baseSrc = preview): VrForecast => ({
    spotId, datetime, status: 'fallback', src: baseSrc, baseSrc, heading: 0, note,
  });
  if (API_BASE === undefined) return fallback('서버가 연결되지 않아 원본 360°를 보여 줘요.');
  const baseSrc = `${API_BASE}/api/vr/base/${spotId}.jpg`;
  try {
    const query = new URLSearchParams({ spot: spotId, datetime });
    const res = await fetch(`${API_BASE}/api/vr?${query}`);
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.detail ?? `서버 응답 ${res.status}`);
    return {
      spotId, datetime, status: 'ready',
      src: `${API_BASE}${body.image_url}`, baseSrc, heading: body.heading,
      summary: body.summary_ko, basis: body.basis,
    };
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    return fallback(`360° 예상 이미지를 만들지 못해 원본을 보여 줘요. ${reason}`, baseSrc);
  }
}

// ── 사람들이 찍은 사진 (server/photos.py) ──
export interface UserPhoto {
  id: number;
  url: string;
  thumb_url: string;
  w: number;
  h: number;
  spot: string;
  taken_at: string | null;
  caption: string;
  nickname: string;
  status?: string;
  taken_src?: string;
  consent_research?: boolean;
}

const base = () => API_BASE ?? '';

export async function getUserPhotos(): Promise<UserPhoto[]> {
  if (API_BASE === undefined) return [];
  const res = await fetch(`${base()}/api/photos`);
  return res.ok ? res.json() : [];
}

// 올리기: 성공하면 { id, status: 'pending' | 'approved', taken_at }
export async function uploadUserPhoto(form: FormData): Promise<{ id: number; status: string; taken_at: string | null }> {
  if (API_BASE === undefined) throw new Error('서버가 연결되지 않았어요');
  const res = await fetch(`${base()}/api/photos`, { method: 'POST', body: form });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.detail ?? `서버 응답 ${res.status}`);
  return body;
}

// 검토(실험실 로그인 쿠키 필요)
export async function reviewList(status = 'pending'): Promise<UserPhoto[]> {
  const res = await fetch(`${base()}/api/lab/user-photos?status=${status}`, { credentials: 'include' });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.detail ?? `서버 응답 ${res.status}`);
  return body;
}

export async function reviewSet(id: number, status: 'approved' | 'rejected' | 'pending') {
  const res = await fetch(`${base()}/api/lab/user-photos/${id}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(`서버 응답 ${res.status}`);
}

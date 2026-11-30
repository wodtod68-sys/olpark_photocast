// 화면은 이 세 함수만 부른다. 실제 모델 결과가 오면 이 파일의 구현만 바꾼다.
import type { Forecast, Spot, TodayWeather, VrForecast } from './types';
import { mockForecast } from './mock';
import { ALL_PLACES } from './spots';

// AI 예상 이미지 서버 주소. 설정돼 있으면 서버를 부른다.
// 개발: 빈 값(VITE_API_BASE=)이면 vite 프록시(/api → localhost:8000)를 탄다.
const API_BASE: string | undefined = import.meta.env.VITE_API_BASE;

export async function getSpots(): Promise<Spot[]> {
  return ALL_PLACES;
}

// datetime: 'YYYY-MM-DDTHH:00' (한국 시간)
// 이미지는 서버 결과, 혼잡도는 지금처럼 mock 계산. 서버 실패·한도 초과면 자리표시 이미지와 사유를 넘긴다.
export async function getForecast(spotId: string, datetime: string): Promise<Forecast> {
  const mock = mockForecast(spotId, datetime);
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

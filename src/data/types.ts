// 화면과 데이터 사이의 약속. 실제 모델 결과가 와도 이 모양을 유지한다.

export interface Spot {
  id: string;
  no: number; // 올림픽공원 9경 번호 (지도 마커·목록 번호)
  name: string;
  description: string;
  // 스팟 대표 사진 (public/ 기준 경로). 아직 사진이 없는 곳은 없음.
  // position은 사진을 잘라 보여줄 때의 중심점, credit은 출처 표기
  photo?: { src: string; position: string; credit: string };
  // 실제 지도 위치 [위도, 경도]
  latlng: [number, number];
  // true = 기준 사진이 있어 AI 예상 이미지를 만들 수 있는 곳 (server/base_photos/<id>.jpg)
  ready: boolean;
  // 360° VR 원본(한국체육산업개발 사이버 투어) 미리보기, public/ 기준. 9경 모두 있다.
  // panoNote: 9경 자리와 360° 촬영 자리가 다를 때 안내(예: '근처 장면')
  // view = 360° 원본에서 한 방향만 원근으로 잘라 낸 세로 미리보기(scripts/make_pano_views.py). 목록·날짜 화면용
  pano: { src: string; view: string; note?: string };
}

// 만들기 종류: 사진 한 장(이미지) / 360° 파노라마(VR)
export type Mode = 'image' | 'vr';

export type CrowdLevel = '여유' | '보통' | '약간 붐빔' | '붐빔';

// 점수 구간. 화면의 눈금도 이 값으로 그린다. 혼잡도 엔진(crowd/src/score.py BOUNDS)과 같은 값
export const CROWD_LEVELS: { level: CrowdLevel; min: number }[] = [
  { level: '여유', min: 0 },
  { level: '보통', min: 30 },
  { level: '약간 붐빔', min: 75 },
  { level: '붐빔', min: 85 },
];

// AI 예상 이미지 서버(server/)가 함께 돌려주는 조건값
export interface ForecastConditions {
  sun_elev: number; // 태양 고도(도)
  light_stage: string; // L0~L5
  direction: string; // front-lit | back-lit | side-left | side-right
  sky: string;
  haze: string; // H0~H4
  precip: string;
  trees: { name: string; stage: string }[];
  source: { weather: unknown; air: string };
}

// 예상 이미지에 쓴 날씨 자료의 근거
//   forecast  = 기상 예보 (오늘~2주)
//   record    = 지난 날짜의 실제 기록
//   last_year = 2주보다 먼 날짜라 작년 같은 날·같은 시각의 실제 날씨 (계절감용). date = 그 작년 날짜
export interface WeatherBasis {
  kind: 'forecast' | 'record' | 'last_year';
  date: string | null;
}

export interface Forecast {
  spotId: string;
  datetime: string; // 'YYYY-MM-DDTHH:00' (한국 시간)
  image: { src: string; alt: string };
  crowd: { score: number; level: CrowdLevel; reason: string };
  // 아래는 서버 연결 시에만 채워진다
  conditions?: ForecastConditions;
  summary?: string; // 화면에 보여줄 한 줄 조건 요약
  basis?: WeatherBasis;
  status?: 'ready' | 'fallback'; // fallback = 서버 실패·한도 초과로 자리표시 이미지
  note?: string; // fallback 사유
}

// 홈 '오늘 사진 날씨' (GET /api/today). 점수는 사진 관점의 경험 규칙(server/photo_score.py)
export interface TodayHour {
  hour: number;
  score: number;
  light: string; // L0~L5
  sky: string;
  precip: string;
  haze: number; // 0~4
  temp: number | null;
  cloud: number | null;
  pop: number | null; // 강수확률 (기상청 예보 시각만)
  pm25: number | null;
  reasons: string[];
}

export interface TodayWeather {
  date: string;
  is_today: boolean;
  now_hour: number;
  score: number;
  grade: string;
  best: { hour: number; score: number; reasons: string[] };
  sun: { sunrise: string | null; sunset: string | null; golden_start: string | null; blue_end: string | null };
  hours: TodayHour[];
  source: string;
}

// 360° VR 예상 파노라마 (GET /api/vr)
export interface VrForecast {
  spotId: string;
  datetime: string;
  status: 'ready' | 'fallback';
  src: string; // 예상 파노라마 (실패 시 원본)
  baseSrc: string; // 원본 파노라마
  heading: number; // 파노라마 가운데가 보는 방위(진북 기준) — 나침반
  summary?: string;
  basis?: WeatherBasis;
  note?: string;
}

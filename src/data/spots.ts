// 올림픽공원 9경 (한국사진작가협회 추천 촬영 명소). 번호 = 9경 번호.
// ready = 기준 사진이 있어 AI 예상 이미지를 만들 수 있는 곳. 나머지는 현장 사진을 찍은 뒤
//   server/base_photos/<id>.jpg + server/forecast/spots/<id>.yaml + public/images/<id>.jpg 를 넣고 ready: true 로 바꾼다.
// pano = 360° VR 원본 미리보기(public/pano/<id>.jpg). 원본은 server/pano_data/, 장면 표는 server/pano_data/scenes.json.
// 좌표: 기준 사진을 찍은 자리(스팟 설정 yaml, 1·2·3·5·7경은 2026-11-29 아이폰 나침반 실측).
// VR_PLACES = 9경은 아니지만 사이버 투어에 360°가 있는 실외 장소(VR 만들기에서만). 좌표는 공원 지도에 맞춘 값(오차 약 100m).
import type { Spot } from './types';

const KTO = '한국관광재단 · 공공누리 제1유형';

export const SPOTS: Spot[] = [
  {
    id: 'gate',
    no: 1,
    name: '세계평화의 문',
    description: '서울올림픽을 기념해 세운 거대한 문. 날개를 펼친 듯한 지붕과 그 아래 화려한 천장 그림이 평화의 광장을 내려다본다.',
    photo: { src: 'images/gate.jpg', position: '50% 55%', credit: '직접 촬영 (2026-11-29)' },
    latlng: [37.518611, 127.116389],
    ready: true,
    pano: { src: 'pano/gate.jpg', view: 'pano/gate_view.jpg' },
  },
  {
    id: 'thumb',
    no: 2,
    name: '엄지손가락',
    description: '프랑스 조각가 세자르가 만든 거대한 엄지손가락 조각. 사람과 함께 찍으면 크기가 실감 난다.',
    photo: { src: 'images/thumb.jpg', position: '50% 50%', credit: '직접 촬영 (2026-11-29)' },
    latlng: [37.517222, 127.129444],
    ready: true,
    pano: { src: 'pano/thumb.jpg', view: 'pano/thumb_view.jpg', note: '만남의 광장에서 엄지손가락 쪽을 보고 찍은 360°예요' },
  },
  {
    id: 'moat',
    no: 3,
    name: '몽촌해자 음악분수',
    description: '몽촌토성을 둘러싼 물길(해자). 잔잔한 물에 토성 언덕과 나무가 비치고, 계절에 따라 음악분수가 열린다.',
    photo: { src: 'images/moat.jpg', position: '50% 55%', credit: '직접 촬영 (2026-11-29)' },
    latlng: [37.520556, 127.117778],
    ready: true,
    pano: { src: 'pano/moat.jpg', view: 'pano/moat_view.jpg' },
  },
  {
    // 공식 4경은 '대화(조각)'. 지금 기준 사진의 조형물(콘크리트 기둥+녹슨 철판)이 그것과 같은지 현장 확인 필요
    id: 'gyeong4',
    no: 4,
    name: '4경 조형물',
    description: '잔디 광장 한가운데 콘크리트 기둥 두 개 위로 녹슨 금속판이 얹힌 조형물. 돌길이 조형물로 곧게 이어진다.',
    photo: { src: 'images/gyeong4.jpg', position: '50% 45%', credit: '직접 촬영 (2026-11-22)' },
    latlng: [37.516667, 127.12],
    ready: true,
    pano: { src: 'pano/gyeong4.jpg', view: 'pano/gyeong4_view.jpg' },
  },
  {
    id: 'toseong',
    no: 5,
    name: '몽촌토성 산책로',
    description: '백제 때 흙으로 쌓은 몽촌토성 위를 따라 걷는 길. 완만한 잔디 능선과 나무 사이로 길이 이어진다.',
    photo: { src: 'images/toseong.jpg', position: '50% 50%', credit: '직접 촬영 (2026-11-29)' },
    latlng: [37.521389, 127.118611],
    ready: true,
    pano: { src: 'pano/toseong.jpg', view: 'pano/toseong_view.jpg' },
  },
  {
    id: 'naholo',
    no: 6,
    name: '나홀로나무',
    description:
      '몽촌토성 잔디 언덕에 홀로 선 나무. 능선과 하늘만 들어와 구도가 단순하고, 영화·광고 배경으로 자주 쓰인다.',
    photo: { src: 'images/naholo.jpg', position: '50% 62%', credit: KTO },
    latlng: [37.52274, 127.12038],
    ready: true,
    pano: { src: 'pano/naholo.jpg', view: 'pano/naholo_view.jpg' },
  },
  {
    id: 'lake',
    no: 7,
    name: '88호수',
    description: '공원 북쪽의 호수와 물가 정자. 잔잔한 수면에 정자와 나무, 경기장 지붕이 비친다.',
    photo: { src: 'images/lake.jpg', position: '50% 55%', credit: '직접 촬영 (2026-11-29)' },
    latlng: [37.521667, 127.124722],
    ready: true,
    pano: { src: 'pano/lake.jpg', view: 'pano/lake_view.jpg' },
  },
  {
    id: 'wild',
    no: 8,
    name: '들꽃마루',
    description: '언덕 위 정자를 향해 오르는 길 양옆으로 들꽃이 이어진다. 꽃이 핀 계절에 촬영객이 몰린다.',
    photo: { src: 'images/wild.jpg', position: '50% 38%', credit: KTO },
    latlng: [37.513056, 127.126111],
    ready: true,
    pano: { src: 'pano/wild.jpg', view: 'pano/wild_view.jpg' },
  },
  {
    id: 'rose',
    no: 9,
    name: '장미광장',
    description:
      '흰 기둥의 원형 정자 앞으로 장미 화단이 펼쳐진다. 5~6월 개화기에 가장 붐비고, 그 밖의 계절에는 한산하다.',
    photo: { src: 'images/rose.jpg', position: '50% 45%', credit: KTO },
    latlng: [37.5129, 127.1276],
    ready: true,
    pano: { src: 'pano/rose.jpg', view: 'pano/rose_view.jpg' },
  },
];

// 9경이 아닌 실외투어 장소 (no = 0). 기준 사진이 없어 이미지 만들기는 안 되고 360° VR만 된다
const place = (
  id: string,
  name: string,
  description: string,
  latlng: [number, number],
  photo?: Spot['photo'],
): Spot => ({
  id, no: 0, name, description, latlng, ready: false, photo, pano: { src: `pano/${id}.jpg`, view: `pano/${id}_view.jpg` },
});

// 9경이 아닌 곳의 대표 사진: 위키미디어 공용(자유 이용 허락). 없는 곳은 360°에서 한 방향을 잘라 쓴다
const commons = (file: string, who: string, lic: string, position = '50% 50%') => ({
  src: `images/vr/${file}`,
  position,
  credit: `Wikimedia Commons · ${who} · ${lic}`,
});

export const VR_PLACES: Spot[] = [
  place('peace', '평화의 광장', '세계평화의 문 앞으로 펼쳐진 넓은 돌 광장. 만국기와 분수가 광장을 둘러싼다.', [37.5189, 127.1181],
    commons('peace.jpg', 'nagyman', 'CC BY-SA 2.0', '50% 60%')),
  place('soma', '소마미술관', '미술관 앞 잔디밭과 조각들, 어린 나무가 줄지어 선 산책길.', [37.5163, 127.1167],
    commons('soma.jpg', '주전자', '퍼블릭 도메인')),
  place('symbol', '상징가로', '둥근 유리 건물과 분수, 흰 돌기둥이 늘어선 공원 동쪽의 길.', [37.517, 127.125]),
  place('hanul', '한얼광장', 'KSPO DOME 앞 넓은 광장과 붉은 초승달 모양 조형물.', [37.5185, 127.1268]),
  place('madang', '88마당', '나무로 둘러싸인 넓은 잔디마당. 멀리 롯데월드타워가 보인다.', [37.51878, 127.12476]),
  place('velodrome', '벨로드롬', '지붕 덮인 관람석과 조명탑이 둘러싼 경기장 안 인조잔디 운동장.', [37.5157, 127.1213],
    commons('velodrome.jpg', '주전자', 'CC BY-SA 3.0')),
  place('tennis', '올림픽테니스경기장', '초록 관람석이 둘러싼 센터 코트. 경기장 너머로 아파트가 보인다.', [37.5148, 127.1277]),
];

export const ALL_PLACES: Spot[] = [...SPOTS, ...VR_PLACES];

// VR 미리보기 사진: 실제 사진이 있으면 그것, 없으면 360°에서 한 방향을 잘라 낸 것
export const vrPreview = (s: Spot) =>
  s.photo ?? { src: s.pano.view, position: '50% 50%', credit: '360° 원본: 한국체육산업개발 사이버 투어' };

// 목록·지도 꼬리표: 9경은 'N경', 나머지는 '실외투어'
export const spotTag = (s: Spot) => (s.no > 0 ? `${s.no}경` : '실외투어');

// 지도 첫 화면 가운데
export const PARK_CENTER: [number, number] = [37.5188, 127.1215];

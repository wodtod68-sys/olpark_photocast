// 올림픽공원 9경 (한국사진작가협회 추천 촬영 명소). 번호 = 9경 번호.
// ready = 기준 사진이 있어 AI 예상 이미지를 만들 수 있는 곳. 나머지는 현장 사진을 찍은 뒤
//   server/base_photos/<id>.jpg + server/forecast/spots/<id>.yaml + public/images/<id>.jpg 를 넣고 ready: true 로 바꾼다.
// pano = 360° VR 원본 미리보기(public/pano/<id>.jpg). 원본은 server/pano_data/, 장면 표는 server/pano_data/scenes.json.
// 좌표: 사진이 있는 곳은 스팟 설정(yaml)·OpenStreetMap, 나머지는 공원 안내 지도의 9경 핀을 실제 좌표에 맞춘 값(오차 약 50m).
import type { Spot } from './types';

const KTO = '한국관광재단 · 공공누리 제1유형';

export const SPOTS: Spot[] = [
  {
    id: 'gate',
    no: 1,
    name: '세계평화의 문',
    description: '서울올림픽을 기념해 세운 거대한 문. 날개를 펼친 듯한 지붕과 그 아래 화려한 천장 그림이 평화의 광장을 내려다본다.',
    latlng: [37.5176, 127.1152],
    ready: false,
    pano: { src: 'pano/gate.jpg' },
  },
  {
    id: 'thumb',
    no: 2,
    name: '엄지손가락',
    description: '프랑스 조각가 세자르가 만든 거대한 엄지손가락 조각. 사람과 함께 찍으면 크기가 실감 난다.',
    latlng: [37.5163, 127.1167],
    ready: false,
    pano: { src: 'pano/thumb.jpg', note: '엄지손가락 바로 옆 소마미술관 앞에서 찍은 360°예요' },
  },
  {
    id: 'moat',
    no: 3,
    name: '몽촌해자 음악분수',
    description: '몽촌토성을 둘러싼 물길(해자). 잔잔한 물에 토성 언덕과 나무가 비치고, 계절에 따라 음악분수가 열린다.',
    latlng: [37.5169, 127.1186],
    ready: false,
    pano: { src: 'pano/moat.jpg' },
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
    pano: { src: 'pano/gyeong4.jpg' },
  },
  {
    id: 'toseong',
    no: 5,
    name: '몽촌토성 산책로',
    description: '백제 때 흙으로 쌓은 몽촌토성 위를 따라 걷는 길. 완만한 잔디 능선과 나무 사이로 길이 이어진다.',
    latlng: [37.5183, 127.1196],
    ready: false,
    pano: { src: 'pano/toseong.jpg' },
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
    pano: { src: 'pano/naholo.jpg' },
  },
  {
    id: 'lake',
    no: 7,
    name: '88호수',
    description: '공원 북쪽의 호수와 물가 정자. 잔잔한 수면에 정자와 나무, 경기장 지붕이 비친다.',
    latlng: [37.5211, 127.1246],
    ready: false,
    pano: { src: 'pano/lake.jpg' },
  },
  {
    id: 'wild',
    no: 8,
    name: '들꽃마루',
    description: '언덕 위 정자를 향해 오르는 길 양옆으로 들꽃이 이어진다. 꽃이 핀 계절에 촬영객이 몰린다.',
    photo: { src: 'images/wild.jpg', position: '50% 38%', credit: KTO },
    latlng: [37.513056, 127.126111],
    ready: true,
    pano: { src: 'pano/wild.jpg' },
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
    pano: { src: 'pano/rose.jpg' },
  },
];

// 지도 첫 화면 가운데
export const PARK_CENTER: [number, number] = [37.5188, 127.1215];

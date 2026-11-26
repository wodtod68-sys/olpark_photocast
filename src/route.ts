import type { Mode } from './data/types';

// 주소 규칙
//   이미지: #/spot/<id> (날짜·시간)  #/spot/<id>/<YYYY-MM-DD>/<시> (예상 이미지)
//   VR:     #/vr/<id>               #/vr/<id>/<YYYY-MM-DD>/<시>   (360° 예상 파노라마)
//   목록:   #/image  #/image/list   #/vr  #/vr/list   (지도 / 9경 목록)
export const pickHash = (mode: Mode, spotId: string) => (mode === 'vr' ? `#/vr/${spotId}` : `#/spot/${spotId}`);
export const resultHash = (spotId: string, date: string, hour: number, mode: Mode = 'image') =>
  `${pickHash(mode, spotId)}/${date}/${hour}`;
export const browseHash = (mode: Mode, view: 'map' | 'list') => `#/${mode}${view === 'list' ? '/list' : ''}`;

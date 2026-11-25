import { useEffect, useState } from 'react';
import styles from './ForecastImage.module.css';

interface Props {
  src: string | null;
  alt: string;
  position?: string; // 사진을 잘라 보여줄 때의 중심점 (spot.photo.position)
  summary?: string; // 사진 아래 한 줄 조건 요약
  whole?: boolean; // true면 자르지 않고 사진 전체를 보여 준다(남는 곳은 같은 사진을 흐리게 깔아 채움)
}

// 처음 만드는 이미지는 15~20초 걸린다. 기다리는 동안 몇 초째인지와 지금 하는 일을 보여 준다
function Loading() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const step = sec < 3 ? '그날의 해 위치·날씨·계절을 확인하는 중' : sec < 25 ? 'AI가 예상 이미지를 그리는 중' : '조금만 더 기다려 주세요';
  return (
    <div className={styles.loading} role="status">
      <p className={styles.loadingTitle}>예상 이미지 만드는 중…</p>
      <p className={styles.loadingStep}>{step}</p>
      <p className={`num ${styles.loadingSec}`}>
        {sec}초 <span>· 처음 만드는 이미지는 보통 15~20초</span>
      </p>
    </div>
  );
}

// 사진은 테두리·모서리 없이 주어진 영역을 채운다. src가 아직 없으면 만드는 중 표시
export function ForecastImage({ src, alt, position, summary, whole }: Props) {
  return (
    <figure className={styles.frame}>
      {src && whole && <img className={styles.backdrop} src={src} alt="" aria-hidden />}
      {src ? (
        <img
          className={whole ? styles.whole : styles.img}
          src={src}
          alt={alt}
          style={!whole && position ? { objectPosition: position } : undefined}
        />
      ) : (
        <Loading />
      )}
      <span className={styles.tag}>AI 예상 이미지</span>
      {src && summary && <figcaption className={styles.summary}>{summary}</figcaption>}
    </figure>
  );
}

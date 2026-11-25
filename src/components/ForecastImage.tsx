import { useEffect, useState } from 'react';
import styles from './ForecastImage.module.css';

interface Props {
  src: string | null;
  alt: string;
  position?: string; // 사진을 잘라 보여줄 때의 중심점 (spot.photo.position)
  summary?: string; // 사진 아래 한 줄 조건 요약
  baseSrc?: string; // 비교용 기준 사진(실제 촬영). 있으면 "실제 사진과 비교" 버튼이 생긴다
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

// 사진은 테두리·모서리 없이 주어진 영역을 꽉 채운다. src가 아직 없으면 만드는 중 표시
export function ForecastImage({ src, alt, position, summary, baseSrc }: Props) {
  const [showBase, setShowBase] = useState(false);
  const base = showBase && baseSrc;
  return (
    <figure className={styles.frame}>
      {src ? (
        <img
          className={styles.img}
          src={base ? baseSrc : src}
          alt={base ? '같은 자리에서 실제로 찍은 기준 사진' : alt}
          style={position ? { objectPosition: position } : undefined}
        />
      ) : (
        <Loading />
      )}
      <span className={styles.tag}>{base ? '실제 사진 (기준)' : 'AI 예상 이미지'}</span>
      {src && baseSrc && (
        <button type="button" className={styles.compare} aria-pressed={showBase} onClick={() => setShowBase((v) => !v)}>
          {showBase ? '예상 이미지 보기' : '실제 사진과 비교'}
        </button>
      )}
      {src && summary && !base && <figcaption className={styles.summary}>{summary}</figcaption>}
    </figure>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { reviewList, reviewSet, type UserPhoto } from '../data/api';
import { ALL_PLACES } from '../data/spots';
import styles from './PhotoReview.module.css';

const API = import.meta.env.VITE_API_BASE ?? '';
const TABS = [
  ['pending', '검토 대기'],
  ['approved', '게시 중'],
  ['rejected', '거절'],
] as const;

// #/photos-review — 사람들이 올린 사진 검토. 실험실(#/lab)에 로그인한 사람만 (서버가 쿠키로 확인)
export function PhotoReview() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('pending');
  const [rows, setRows] = useState<UserPhoto[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    reviewList(tab).then(setRows, (e) => setError(e instanceof Error ? e.message : String(e)));
  }, [tab]);
  useEffect(load, [load]);

  const act = async (id: number, status: 'approved' | 'rejected' | 'pending') => {
    await reviewSet(id, status);
    setRows((r) => r?.filter((x) => x.id !== id) ?? null);
  };

  if (error)
    return (
      <main className={styles.page}>
        <h1 className={styles.h1}>사진 검토</h1>
        <p className={styles.note}>
          {error} — <a href="#/lab">실험실</a>에 먼저 로그인한 뒤 이 화면을 새로고침하세요.
        </p>
      </main>
    );

  return (
    <main className={styles.page}>
      <h1 className={styles.h1}>사진 검토</h1>
      <div className={styles.tabs}>
        {TABS.map(([id, label]) => (
          <button key={id} type="button" className={styles.tab} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {rows === null ? (
        <p className={styles.note}>불러오는 중…</p>
      ) : rows.length === 0 ? (
        <p className={styles.note}>없어요.</p>
      ) : (
        <ul className={styles.list}>
          {rows.map((r) => (
            <li key={r.id} className={styles.item}>
              <a href={`${API}${r.url}`} target="_blank" rel="noreferrer">
                <img src={`${API}${r.thumb_url}`} alt="" className={styles.img} />
              </a>
              <div className={styles.meta}>
                <b>{ALL_PLACES.find((p) => p.id === r.spot)?.name ?? '기타'}</b>
                <span>
                  {r.taken_at ? r.taken_at.replace('T', ' ') : '시각 모름'} ({r.taken_src})
                </span>
                <span>
                  {r.nickname} · 연구 동의 {r.consent_research ? 'O' : 'X'}
                </span>
                {r.caption && <span className={styles.caption}>{r.caption}</span>}
              </div>
              <div className={styles.actions}>
                {tab !== 'approved' && (
                  <button type="button" className={styles.ok} onClick={() => act(r.id, 'approved')}>
                    게시
                  </button>
                )}
                {tab !== 'rejected' && (
                  <button type="button" className={styles.no} onClick={() => act(r.id, 'rejected')}>
                    거절
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

import { useEffect, useState } from 'react';
import { ALL_PLACES, spotTag } from '../data/spots';
import { uploadUserPhoto } from '../data/api';
import styles from './PhotoUpload.module.css';

// 내 사진 올리기: 사진 + 장소 + 찍은 날짜·시각(비우면 사진 정보에서 읽음) + 설명 + 별명 + 동의 둘.
// 올린 사진은 검토 후 '사람들이 찍은 사진'에 걸린다. 위치(GPS) 정보는 서버에서 지운다
export function PhotoUpload({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [spot, setSpot] = useState('other');
  const [when, setWhen] = useState('');
  const [caption, setCaption] = useState('');
  const [nickname, setNickname] = useState('');
  const [okShow, setOkShow] = useState(false);
  const [okResearch, setOkResearch] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ status: string; taken_at: string | null } | null>(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return setError('사진을 골라 주세요');
    if (!okShow) return setError('사이트에 보여 줘도 된다는 동의가 필요해요');
    setError(null);
    setState('sending');
    const fd = new FormData();
    fd.append('file', file);
    fd.append('spot', spot);
    if (when) fd.append('taken_at', when);
    fd.append('caption', caption);
    fd.append('nickname', nickname);
    fd.append('consent_display', String(okShow));
    fd.append('consent_research', String(okResearch));
    try {
      setResult(await uploadUserPhoto(fd));
      setState('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setState('idle');
    }
  };

  if (state === 'done' && result)
    return (
      <div className={styles.panel} role="status">
        <p className={styles.doneTitle}>사진을 받았어요. 고마워요!</p>
        <p className={styles.note}>
          {result.status === 'approved'
            ? '사진 벽에 바로 걸렸어요.'
            : '운영자가 확인한 뒤 사진 벽에 걸려요. 보통 하루 안에 확인해요.'}
          {result.taken_at && ` 찍은 시각: ${result.taken_at.replace('T', ' ')}`}
        </p>
        <button type="button" className={styles.secondary} onClick={onClose}>
          닫기
        </button>
      </div>
    );

  return (
    <form className={styles.panel} onSubmit={send} aria-label="내 사진 올리기">
      <div className={styles.head}>
        <h3 className={styles.title}>내 사진 올리기</h3>
        <button type="button" className={styles.close} onClick={onClose} aria-label="닫기">
          ×
        </button>
      </div>

      <label className={styles.drop} data-has={preview ? '' : undefined}>
        {preview ? <img src={preview} alt="고른 사진 미리보기" /> : <span>사진 고르기 (JPG·PNG·HEIC, 25MB까지)</span>}
        <input type="file" accept="image/*,.heic,.heif" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>

      <div className={styles.grid}>
        <label className={styles.field}>
          <span>장소</span>
          <select value={spot} onChange={(e) => setSpot(e.target.value)}>
            <option value="other">기타 · 잘 모르겠어요</option>
            {ALL_PLACES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({spotTag(p)})
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>찍은 날짜·시각</span>
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          <small>비워 두면 사진 정보에서 읽어요</small>
        </label>
        <label className={`${styles.field} ${styles.wide}`}>
          <span>한 줄 설명</span>
          <textarea
            rows={2}
            maxLength={300}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="예: 해 지기 30분 전, 하늘이 분홍빛이었어요"
          />
        </label>
        <label className={styles.field}>
          <span>별명 (비우면 익명)</span>
          <input type="text" maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} />
        </label>
      </div>

      <label className={styles.check}>
        <input type="checkbox" checked={okShow} onChange={(e) => setOkShow(e.target.checked)} />
        <span>
          <b>(필수)</b> 직접 찍은 사진이고, 이 사이트의 사진 벽에 별명·설명과 함께 보여 줘도 괜찮아요. 다른 사람의 얼굴이
          알아볼 만큼 크게 나오지 않았어요.
        </span>
      </label>
      <label className={styles.check}>
        <input type="checkbox" checked={okResearch} onChange={(e) => setOkResearch(e.target.checked)} />
        <span>
          <b>(선택)</b> 예상 사진이 실제와 얼마나 맞는지 확인하고 고치는 데 이 사진과 날짜·시각을 써도 괜찮아요.
        </span>
      </label>
      <p className={styles.note}>사진의 위치(GPS) 정보는 저장하지 않아요. 지우고 싶으면 운영자에게 알려 주세요.</p>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={styles.primary} disabled={state === 'sending'}>
        {state === 'sending' ? '올리는 중…' : '사진 올리기'}
      </button>
    </form>
  );
}

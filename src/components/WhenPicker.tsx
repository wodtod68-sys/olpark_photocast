import styles from './WhenPicker.module.css';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 06~21시
// 오늘부터 2주는 기상 예보로 만든다(칸으로 고름). 그보다 먼 날은 작년 같은 날 날씨로 계절감을 보여 준다(달력으로 고름).
const DAYS_AHEAD = 13;
// 칸 밖의 날짜는 달력으로: 1년 전(실제 날씨 기록) ~ 1년 뒤(작년 같은 날 날씨)
const FAR_DAYS = 365;

function dateKey(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

interface Props {
  today: Date;
  date: string | null;
  hour: number | null;
  onChange: (date: string | null, hour: number | null) => void;
}

export function WhenPicker({ today, date, hour, onChange }: Props) {
  const days = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return { key: dateKey(d), day: d.getDate(), month: d.getMonth() + 1, dow: d.getDay(), isToday: i === 0 };
  });

  const pickDate = (key: string) => {
    onChange(key, hour);
  };

  const offset = (n: number) => dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
  const farMin = offset(-FAR_DAYS);
  const farMax = offset(FAR_DAYS);
  const todayKey = offset(0);
  const isPast = date !== null && date < todayKey;
  const isFar = date !== null && (isPast || date > offset(DAYS_AHEAD));

  return (
    <div className={styles.picker}>
      <fieldset>
        <legend className={`label ${styles.legend}`}>날짜</legend>
        <div className={`${styles.grid} ${styles.days}`}>
          {days.map((d) => (
            <button
              key={d.key}
              type="button"
              className={styles.cell}
              aria-pressed={date === d.key}
              aria-label={`${d.month}월 ${d.day}일 ${WEEKDAYS[d.dow]}요일`}
              onClick={() => pickDate(d.key)}
            >
              <span className={styles.sub}>{d.isToday ? '오늘' : WEEKDAYS[d.dow]}</span>
              <span className={`num ${styles.big}`}>{d.day}</span>
            </button>
          ))}
        </div>
        <label className={styles.far} data-active={isFar || undefined}>
          <span>
            <b>다른 날짜</b> · 1년 전 ~ 1년 뒤
          </span>
          <input
            type="date"
            min={farMin}
            max={farMax}
            value={isFar ? date! : ''}
            onChange={(e) => e.target.value && pickDate(e.target.value)}
          />
        </label>
        <p className={styles.hint}>
          {isPast
            ? '지난 날짜는 그날의 실제 날씨 기록으로 만들어요.'
            : isFar
              ? '2주보다 먼 날짜는 예보가 없어, 작년 같은 날의 실제 날씨로 계절 분위기를 보여 줘요.'
              : '2주 안은 기상 예보로 만들어요. 지난 날짜는 실제 날씨 기록, 2주보다 먼 날짜는 작년 같은 날 날씨로 만들어요.'}
        </p>
      </fieldset>

      <fieldset>
        <legend className={`label ${styles.legend}`}>시간</legend>
        <div className={styles.grid}>
          {HOURS.map((h) => {
            return (
              <button
                key={h}
                type="button"
                className={styles.cell}
                aria-pressed={hour === h}
                aria-label={`${h}시`}
                onClick={() => onChange(date, h)}
              >
                <span className={`num ${styles.big}`}>{String(h).padStart(2, '0')}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

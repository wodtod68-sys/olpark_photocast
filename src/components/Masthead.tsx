import styles from './Masthead.module.css';

export function Masthead() {
  return (
    <header className={styles.masthead}>
      <a className={styles.title} href="#/">
        올팍구경
      </a>
    </header>
  );
}

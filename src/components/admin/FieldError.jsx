import styles from './FieldError.module.css';

/** Inline message under a field (server validation, e.g. a banned marketing phrase). Renders nothing without a message. */
export default function FieldError({ message, id }) {
  if (!message) return null;
  return <p id={id} role="alert" className={styles.error}>{message}</p>;
}

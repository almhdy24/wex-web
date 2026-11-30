import { useState } from 'react';
import { Copy, Check, MessageCircle } from 'lucide-react';
import Dialog from './Dialog';
import Button from './Button';
import LatinText from './LatinText';
import { useAppConfig } from '../../hooks/useAppConfig';
import { buildWhatsAppLink } from '../../utils/shopSettings';
import { copyText } from '../../utils/apiToast';
import { t as copy } from '../../utils/strings';
import styles from './ErrorDetailsDialog.module.css';

/**
 * Opened by the 'التفاصيل' button of an error toast: the copyable request id and a WhatsApp link that
 * carries it. The id lives only here, never inside the toast text.
 */
export default function ErrorDetailsDialog({ requestId, onClose }) {
  const [copied, setCopied] = useState(false);
  const { config } = useAppConfig();
  if (!requestId) return null;
  const wa = buildWhatsAppLink(config.whatsapp_number, `${copy('err.sheet.title')}: ${requestId}`);

  const onCopy = async () => {
    if (await copyText(requestId)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Dialog isOpen onClose={onClose} title={copy('err.sheet.title')}>
      <div className={styles.body}>
        <p className={styles.hint}>{copy('err.sheet.hint')}</p>
        <div className={styles.idBox}>
          <LatinText className={styles.id}>{requestId}</LatinText>
        </div>
        <div className={styles.actions}>
          <Button variant="primary" icon={copied ? Check : Copy} onClick={onCopy}>{copied ? 'تم النسخ' : copy('err.copyRef')}</Button>
          {wa ? (
            <a className={styles.waLink} href={wa} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{copy('home.request.cta')}</span>
            </a>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}

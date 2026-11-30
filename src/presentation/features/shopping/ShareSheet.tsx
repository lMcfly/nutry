import { useEffect, useState } from 'react';
import type { ShoppingShare, ShoppingShareOptions } from '@application/usecases';
import { Button, ButtonAnchor } from '../../components/Button';
import { RadioGroup } from '../../components/Choice';
import { ShareIcon } from '../../components/icons';
import { ScrollArea } from '../../components/ScrollArea';
import { Sheet } from '../../components/Sheet';
import styles from './ShareSheet.module.css';

type CheckedChoice = 'leave' | 'keep';

interface ShareSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** Texte et liens du message (aucun envoi). */
  readonly prepare: (options: ShoppingShareOptions) => Promise<ShoppingShare>;
  /** Partage (ou copie) : appelé seulement sur appui du bouton. */
  readonly onShare: (options: ShoppingShareOptions) => void;
  readonly busy: boolean;
}

/**
 * Feuille « Partager ma liste » : un choix simple (laisser de côté ou garder, avec « ✓ », ce
 * qui est déjà dans le panier), l'aperçu exact du message, puis le bouton. Sans feuille de
 * partage système, le bouton copie la liste et on propose les liens SMS et courriel.
 */
export function ShareSheet({ open, onClose, prepare, onShare, busy }: ShareSheetProps) {
  const [choice, setChoice] = useState<CheckedChoice>('leave');
  const [share, setShare] = useState<ShoppingShare | undefined>();
  const includeChecked = choice === 'keep';

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    void prepare({ includeChecked }).then((result) => {
      if (active) setShare(result);
    });
    return () => {
      active = false;
    };
  }, [open, includeChecked, prepare]);

  const ready = share?.status === 'ready' ? share : undefined;
  const native = ready?.nativeShare ?? true;

  return (
    <Sheet
      open={open}
      title="Partager ma liste"
      description="Rien n’est envoyé avant que tu appuies sur un bouton."
      onClose={onClose}
      footer={
        <div className={styles.actions}>
          <Button
            icon={<ShareIcon size={20} />}
            disabled={!ready || busy}
            onClick={() => {
              onShare({ includeChecked });
            }}
          >
            {native ? 'Partager' : 'Copier la liste'}
          </Button>
          {ready && !native && (
            <>
              <ButtonAnchor variant="secondary" href={ready.smsHref}>
                Par SMS
              </ButtonAnchor>
              <ButtonAnchor variant="secondary" href={ready.mailtoHref}>
                Par courriel
              </ButtonAnchor>
            </>
          )}
        </div>
      }
    >
      <div className={styles.body}>
        <RadioGroup
          legend="Ce qui est déjà dans le panier"
          layout="segmented"
          value={choice}
          onChange={setChoice}
          options={[
            { value: 'leave', label: 'Le laisser de côté' },
            { value: 'keep', label: 'Le garder, avec ✓' },
          ]}
        />
        <ScrollArea label="Aperçu du message" className={styles.preview}>
          <pre className={styles.text} data-testid="share-preview">
            {ready?.text ?? ''}
          </pre>
        </ScrollArea>
      </div>
    </Sheet>
  );
}

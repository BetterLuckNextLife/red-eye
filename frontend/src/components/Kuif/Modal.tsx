import type { PropsWithChildren } from 'react';
import { Modal as HexaModal, type ModalProps } from '@kaspersky/hexa-ui/modal';

/** Compose existing form sections in UIF's accessible, focus-trapped modal. */
export function Modal({ children, ...props }: PropsWithChildren<ModalProps>) {
  return <HexaModal {...props} content={children} />;
}

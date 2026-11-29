import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PropsWithChildren } from 'react';
import { Modal as HexaModal, type ModalProps } from '@kaspersky/hexa-ui/modal';

type Props = PropsWithChildren<ModalProps> & { dismissOnBackdrop?: boolean };

export function Modal({ children, visible, header, closable = true, dismissOnBackdrop, wrapProps, ...props }: Props) {
  // These dialogs unmount on close. Capture the opener before UIF moves focus.
  const opener = useRef(typeof document !== 'undefined' ? document.activeElement : null);
  const heading = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!visible) return;
    const trigger = opener.current;
    // Focus once the portal is attached, before UIF's opening animation ends.
    const title = heading.current;
    if (title && !title.closest('[role="dialog"]')?.contains(document.activeElement)) {
      title.focus({ preventScroll: true });
    }
    return () => {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body && trigger instanceof HTMLElement && trigger.isConnected) {
          trigger.focus({ preventScroll: true });
        }
      });
    };
  }, [visible]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    wrapProps?.onKeyDownCapture?.(event);
    if (event.key !== 'Escape' || !closable || event.defaultPrevented) return;
    // A select gets the first Escape while its options are open.
    if (event.target instanceof Element && event.target.closest('.ant-select-open, .ant-select-dropdown')) return;
    event.currentTarget.querySelector<HTMLButtonElement>('button.ant-modal-close')?.click();
    event.stopPropagation();
  };

  return (
    <HexaModal {...props} visible={visible} closable={closable}
      header={<span className="kuif-modal-heading" ref={heading} tabIndex={-1}>{header}</span>}
      wrapProps={{
        ...wrapProps,
        'aria-modal': !props.dialog,
        onKeyDownCapture: handleKeyDown,
        ...(dismissOnBackdrop && { onClick: (event: MouseEvent<HTMLDivElement>) => {
          wrapProps?.onClick?.(event);
          if (event.target === event.currentTarget && !event.defaultPrevented) props.onCancel?.(event);
        } }),
      }}
      content={children}
    />
  );
}

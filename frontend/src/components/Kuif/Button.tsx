import type { ButtonHTMLAttributes } from 'react';
import { Button as HexaButton, type ButtonProps } from '@kaspersky/hexa-ui/button';

// UIF forwards native button attributes, but its public type omits title and mouse events.
export function Button(props: ButtonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof ButtonProps>) {
  const pressed = props.isPressed ?? /(^|\s)(active|selected|[\w-]+--active)(\s|$)/.test(props.className ?? '');
  return <HexaButton {...props} isPressed={pressed} aria-pressed={props['aria-pressed'] ?? props.isPressed ?? (pressed || undefined)} />;
}

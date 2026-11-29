import { forwardRef } from 'react';
import { Textbox, TextboxWithRef, type TextboxProps } from '@kaspersky/hexa-ui/input';

/** Keep DOM refs used by packet search and credential focus while using UIF's input. */
export const TextInput = forwardRef<HTMLInputElement, Omit<TextboxProps, 'value'> & {
  value?: string | number;
}>(({ value, ...props }, ref) => (
  <TextboxWithRef
    {...props}
    value={value == null ? undefined : String(value)}
    ref={instance => {
      const input = (instance as unknown as { input: HTMLInputElement } | null)?.input ?? null;
      if (typeof ref === 'function') ref(input);
      else if (ref) ref.current = input;
    }}
  />
));
TextInput.displayName = 'TextInput';
export const Textarea = Textbox.Textarea;

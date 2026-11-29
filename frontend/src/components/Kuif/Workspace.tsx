import type { ReactNode } from 'react';
import { Loader } from '@kaspersky/hexa-ui/loader';
import { StatusWarningOutline } from '@kaspersky/hexa-ui-icons/16';

interface PageMessage {
  title: string;
  description: string;
  action?: ReactNode;
}

export function PageHeading({ title, description, action }: PageMessage) {
  return (
    <header className="workspace-heading">
      <div><h1>{title}</h1><p>{description}</p></div>
      {action && <div className="page-heading-action">{action}</div>}
    </header>
  );
}

export function EmptyState({ title, description, action }: PageMessage) {
  return (
    <div className="workspace-empty">
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  );
}

export type LoadStatus = 'pending' | 'success' | 'error';

export function LoadNotice({ status, children }: { status: LoadStatus; children: ReactNode }) {
  if (status === 'success') return null;
  const failed = status === 'error';
  return (
    <div className={failed ? 'load-notice load-notice-error' : 'load-notice'} role={failed ? 'alert' : 'status'}>
      {failed ? <StatusWarningOutline aria-hidden /> : <Loader size="small" />}
      <span>{children}</span>
    </div>
  );
}

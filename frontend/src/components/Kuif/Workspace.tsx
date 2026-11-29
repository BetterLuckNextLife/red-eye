import type { ReactNode } from 'react';

export function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading workspace-heading"><div><h1>{title}</h1><p>{description}</p></div>{action && <div className="page-heading-action">{action}</div>}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="workspace-empty"><strong>{title}</strong><p>{description}</p>{action && <div className="workspace-empty-action">{action}</div>}</div>;
}

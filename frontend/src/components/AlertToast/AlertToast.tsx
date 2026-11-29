import { Cross, StatusWarningOutline } from '@kaspersky/hexa-ui-icons/16';
import { Button } from '../Kuif/Button';
import { useCallback, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { subscribeWs } from '../../lib/wsBus';
import { isAiVerdictEvent } from '../../lib/aiVerdict';
import { isSocTriageEvent } from '../../lib/socTriage';

interface AlertEvent {
    type: string;
    tag_name: string;
    packet_id: number;
    stream_id: number;
}

interface Toast {
    id: number;
    tag_name: string;
    detail: string;
    link: string;
    timestamp: number;
}

function ToastItem({ toast, onDismiss, restoreFocus }: { toast: Toast; onDismiss: () => void; restoreFocus: (row: HTMLElement) => void }) {
    const item = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const row = item.current;
        return () => {
            if (row?.contains(document.activeElement)) restoreFocus(row);
        };
    }, [restoreFocus]);

    return (
        <div className="alert-toast" ref={item}>
            <StatusWarningOutline aria-hidden />
            <a className="alert-toast-content" href={toast.link}>
                <strong className="alert-toast-tag">{toast.tag_name}</strong>
                <span className="alert-toast-detail">{toast.detail}</span>
            </a>
            <Button mode="tertiary" size="small" className="alert-toast-close" iconBefore={<Cross />}
                aria-label="Закрыть уведомление" onClick={onDismiss} />
        </div>
    );
}

export default function AlertToast() {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const nextId = useRef(0);
    const returnTo = useRef<HTMLElement | null>(null);
    const restoreFocus = useCallback((row: HTMLElement) => {
        const adjacent = row.nextElementSibling ?? row.previousElementSibling;
        const previous = returnTo.current;
        const pageTarget = previous?.isConnected ? previous : document.getElementById('main-content');
        const target = adjacent?.querySelector<HTMLButtonElement>('.alert-toast-close') ?? pageTarget;
        target?.focus({ preventScroll: !adjacent });
    }, []);

    const pushToast = (tag_name: string, detail: string, link: string) => {
        const toast: Toast = {
            id: nextId.current++,
            tag_name,
            detail,
            link,
            timestamp: Date.now(),
        };
        setToasts(prev => [...prev.slice(-9), toast]); // Keep max 10
        // Auto-remove after 6 seconds
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== toast.id));
        }, 6000);
    };

    useEffect(() => {
        // Reuse the shared per-tab /api/ws socket (wsBus) instead of opening a
        // second connection. Unsubscribing on unmount drops the refcount; the
        // old code's onclose → setTimeout(connect) kept reconnecting forever
        // after unmount (zombie socket).
        const unsubscribe = subscribeWs({
            onMessage: (data) => {
                const alert = data as AlertEvent;
                if (alert && alert.type === 'alert') {
                    pushToast(
                        alert.tag_name,
                        `стрим #${alert.stream_id}: пакет #${alert.packet_id}`,
                        `/packets?stream=${alert.stream_id}`
                    );
                    return;
                }
                // JEV attack verdicts reuse the toast; non-attack verdicts
                // stay badge-only (they never reach this branch). The link
                // pins the exact verdict revision in the URL.
                if (isAiVerdictEvent(data) && data.is_attack) {
                    pushToast(
                        data.attack_class,
                        `JEV: стрим #${data.stream_id}: ревизия до пакета #${data.last_packet_id}`,
                        `/packets?stream=${data.stream_id}&verdict=${data.verdict_id}`
                    );
                    return;
                }
                // SOC likely_attack above the operator threshold. The toast
                // links to the exact stream revision; the recommendation is
                // informational and nothing is executed automatically.
                if (isSocTriageEvent(data)) {
                    pushToast(
                        `SOC: ${data.verdict}`,
                        `стрим #${data.stream_id}: ревизия #${data.stream_revision}, conf ${Math.round(data.confidence * 100)}%`,
                        `/packets?stream=${data.stream_id}&result=${data.result_id}`
                    );
                }
            },
        });
        return unsubscribe;
    }, []);

    const removeToast = (id: number) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    };

    return (
        <div className="alert-toast-container" aria-live="polite" aria-relevant="additions"
            onFocusCapture={event => {
                const from = event.relatedTarget;
                if (!event.currentTarget.contains(from)) {
                    returnTo.current = from instanceof HTMLElement && from !== document.body ? from : null;
                }
            }}>
            {toasts.map(t => (
                <ToastItem key={t.id} toast={t} onDismiss={() => removeToast(t.id)} restoreFocus={restoreFocus} />
            ))}
        </div>
    );
}

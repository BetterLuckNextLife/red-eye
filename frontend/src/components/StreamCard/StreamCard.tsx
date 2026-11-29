import { Cross, FavoriteSolid, Star } from '@kaspersky/hexa-ui-icons/16';
import { Button } from '../Kuif/Button';
import { memo } from 'react';
import moment from 'moment';
import { StreamSign } from "../StreamSign"
import { formatBytes, retentionBadge } from '../../lib/favoriteRetention';

interface StreamCardProps {
    streamObj: any;
    selected?: boolean;
    onStreamClick: (_id: any, _event?: any) => void;
    onFavoriteToggle: (_id: any, _isFavorite: boolean) => void;
    onIpFilter?: (_ip: string) => void;
    onIpBan?: (_ip: string) => void;
    tagColors?: Record<string, number>;
}

export const StreamCard = memo(function StreamCard({ streamObj, selected, onStreamClick, onFavoriteToggle, onIpFilter, onIpBan, tagColors = {} }: StreamCardProps) {
    let containsFlag = streamObj.tags.includes("flag") || streamObj.tags.includes("Flag");
    const isFavorite = !!streamObj.favorite;
    const badge = retentionBadge(isFavorite, streamObj.retention_state, streamObj.archive_error);
    const segmentIndex = Number(streamObj.segment_index ?? 1);
    const continuationOf = streamObj.continuation_of ?? null;
    const clickHandler = (event) => onStreamClick(String(streamObj.id), event);

    const handleFavoriteClick = (event) => {
        event.stopPropagation();
        onFavoriteToggle(streamObj.id, isFavorite);
    }

    const jumpToSegment = (event, segmentId: number) => {
        event.stopPropagation();
        onStreamClick(String(segmentId), event);
    }

    const getTagColor = (tagName) => {
        const hue = tagColors[tagName];
        if (hue !== undefined) {
            return `hsl(${hue}, 100%, 65%)`; // Lighter version (65% instead of 50%)
        }
        return 'hsl(330, 100%, 65%)'; // Default pink color if not found
    };

    const getPacketWord = (count) => {
        const num = count || 0;
        const lastDigit = num % 10;
        const lastTwoDigits = num % 100;

        // 11-14 всегда "пакетов"
        if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
            return 'пакетов';
        }

        // 1, 21, 31, ... -> "пакет"
        if (lastDigit === 1) {
            return 'пакет';
        }

        // 2, 3, 4, 22, 23, 24, ... -> "пакета"
        if (lastDigit >= 2 && lastDigit <= 4) {
            return 'пакета';
        }

        // 5, 6, 7, 8, 9, 0, 25, 26, ... -> "пакетов"
        return 'пакетов';
    };

    return (
        <div className={`stream-card${selected ? ' stream-card--selected' : ''}`} onClick={clickHandler} data-streamid={streamObj.id}>
            <div className="stream-card-heading">
                <button type="button" className="stream-open" aria-pressed={!!selected} title={streamObj.service_name}>
                    {streamObj.service_name || 'Поток'} <span>#{streamObj.id}</span>
                </button>
                <Button mode="tertiary" size="small" className="favorite-btn" isPressed={isFavorite}
                    aria-pressed={isFavorite} aria-label={isFavorite ? 'Удалить из избранного' : 'В избранное'}
                    iconBefore={isFavorite ? <FavoriteSolid /> : <Star />} onClick={handleFavoriteClick} />
            </div>
            <div className="stream-tags">
                    <StreamSign incoming={streamObj.incoming} containsFlag={containsFlag} />
                    {(() => {
                        // Aggregate tag counts
                        const counts: Record<string, number> = {};
                        for (const t of streamObj.tags) counts[t] = (counts[t] || 0) + 1;
                        return Object.entries(counts).map(([tagName, count]) => {
                            const tagColor = getTagColor(tagName);
                            return (
                                <span
                                    key={tagName}
                                    className="tag noselect"
                                    style={{ borderInlineStartColor: tagColor }}
                                    title={tagName}
                                >
                                    {tagName}{count > 1 ? ` ×${count}` : ''}
                                </span>
                            );
                        });
                    })()}
            </div>
            <div className="stream-details">
                {streamObj.dst_ip && (
                    <span className="stream-ip-group">
                        <button type="button" className="stream-ip" onClick={(e) => { e.stopPropagation(); onIpFilter?.(streamObj.dst_ip); }}
                            title={`Фильтр по IP`}>
                            {streamObj.dst_ip}
                        </button>
                        {onIpBan && (
                            <Button mode="tertiary" size="small" className="ip-ban-btn" iconBefore={<Cross />} onClick={(e) => { e.stopPropagation(); onIpBan(streamObj.dst_ip); }}
                                aria-label={`Забанить ${streamObj.dst_ip}`} title={`Забанить ${streamObj.dst_ip}`} />
                        )}
                    </span>
                )}
                <span className="stream-time">{moment.unix(streamObj.first_packet_time).format("HH:mm:ss")}-{moment.unix(streamObj.last_packet_time).format("HH:mm:ss")}</span>
                <span className="stream-meta-row">
                    {streamObj.l7_protocol && streamObj.l7_protocol !== 'unknown' && (
                        <span className={`protocol-badge protocol-${streamObj.l7_protocol}`}>
                            {streamObj.l7_protocol === 'http1' ? 'HTTP' : streamObj.l7_protocol.toUpperCase()}
                        </span>
                    )}
                    <span className="stream-packet-count">{streamObj.packet_count || 0} {getPacketWord(streamObj.packet_count)}</span>
                    {isFavorite && Number(streamObj.retention_bytes ?? 0) > 0 && (
                        <span className="retention-size" title="Сохранено байт полезной нагрузки (оценка)">
                            {formatBytes(streamObj.retention_bytes)}
                        </span>
                    )}
                    {segmentIndex > 1 && (
                        <span className="retention-segment" title="Номер сегмента после ротации по лимиту размера">
                            сегмент {segmentIndex}
                        </span>
                    )}
                    {continuationOf != null && (
                        <Button mode="secondary"
                            className="retention-continuation"
                            onClick={(e) => jumpToSegment(e, Number(continuationOf))}
                            title={`Предыдущий сегмент #${continuationOf}`}
                        >
                            ← #{continuationOf}
                        </Button>
                    )}
                    {Number(streamObj.next_segment_id ?? 0) > 0 && (
                        <Button mode="secondary"
                            className="retention-continuation"
                            onClick={(e) => jumpToSegment(e, Number(streamObj.next_segment_id))}
                            title={`Продолжение #${streamObj.next_segment_id}`}
                        >
                            #{streamObj.next_segment_id} &gt;
                        </Button>
                    )}
                    {badge && (
                        <span className={`retention-badge retention-badge--${badge.tone}`} title={`Состояние хранения: ${streamObj.retention_state ?? 'live'}`}>
                            {badge.label}
                        </span>
                    )}
                </span>
            </div>
        </div>
    );
});

import { Flag } from '@kaspersky/hexa-ui-icons/16';

interface StreamSignProps {
    containsFlag: boolean;
    incoming?: boolean;
}

export const StreamSign = ({ containsFlag }: StreamSignProps) =>
    containsFlag ? <Flag className="stream-flag" xmlns={undefined} role="img" aria-label="Stream contains flag" /> : null;

import { PageHeading } from '../../components/Kuif/Workspace';
import './AiPage.css';
import { NotImplemented } from '../../components/NotImplemented';
import { AiColumn } from './AiColumn';
import { McpColumn } from './McpColumn';

export function AiPage() {
    return (
        <div className="AiPage"><PageHeading title="AI & integrations" description="Manage access for external tools. Features marked unavailable cannot be configured yet." />
            <div className="ai-columns">
                <McpColumn />
                <AiColumn title="JEV" disabled>
                    <NotImplemented />
                </AiColumn>
                <AiColumn title="Авто-триаж" disabled>
                    <NotImplemented />
                </AiColumn>
            </div>
        </div>
    );
}

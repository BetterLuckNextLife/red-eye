import { MouseEventHandler, ReactElement } from "react";
import {ILinkProps} from "./interfaces";
import { usePages } from "./PagesProvider";
// import "./styles.css";

export function Transit({ children, to }: ILinkProps): ReactElement {
    const { name, navigate } = usePages();

    const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(to);
    };

    return (
        <a className="link" href={to} aria-current={name === to ? "page" : undefined} onClick={handleClick}>
            {children}
        </a>
    );
}

import React, { useEffect, useId, useRef } from 'react';
import { UI_LAYERS } from '../../../constants';

type MenuPanelProps = {
    testId: string;
    title: string;
    kicker: string;
    accent?: 'gold' | 'mint' | 'rose' | 'violet';
    subtitle?: string;
    decoration?: React.ReactNode;
    children: React.ReactNode;
};

export function RunMenuPanel({ testId, title, kicker, subtitle, accent = 'gold', decoration, children }: MenuPanelProps) {
    const label = useId();
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
    return (
        <div data-testid={testId} className="run-menu-shell" style={{ zIndex: UI_LAYERS.MODAL_CONTENT }}>
            {decoration}
            <section className="run-menu-panel" data-accent={accent} aria-labelledby={label} role="dialog" aria-modal="true" onKeyDown={event => {
                if (event.key !== 'Tab') return;
                const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)'));
                const first = controls[0];
                const last = controls.at(-1);
                if (!first || !last) return;
                if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
                    event.preventDefault(); last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault(); first.focus();
                }
            }}>
                <div className="run-menu-heading">
                    <p>{kicker}</p>
                    <h2 id={label} tabIndex={-1} ref={heading}>{title}</h2>
                    {subtitle && <span>{subtitle}</span>}
                </div>
                <div className="run-menu-inner">{children}</div>
            </section>
        </div>
    );
}

export function RunMenuStats({ items }: { items: ReadonlyArray<readonly [string, number, string?]> }) {
    return <dl className="run-menu-stats">{items.map(([label, value, suffix]) =>
        <div key={label}><dt>{label}</dt><dd>{Math.floor(value).toLocaleString('uk-UA')}{suffix}</dd></div>
    )}</dl>;
}

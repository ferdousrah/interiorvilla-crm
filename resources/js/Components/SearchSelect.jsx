import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { CheckIcon, ChevronDownIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';

const PANEL_MIN_WIDTH = 224;
const PANEL_MAX_HEIGHT = 320;

function textOf(node) {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    return isValidElement(node) ? textOf(node.props.children) : '';
}

function readOptions(children) {
    return Children.toArray(children).flatMap(child => {
        if (!isValidElement(child)) return [];
        if (child.type !== 'option') return readOptions(child.props.children);
        const label = textOf(child.props.children).replace(/\s+/g, ' ').trim();
        return [{
            value: String(child.props.value ?? label),
            label,
            className: child.props.className ?? '',
            disabled: !!child.props.disabled,
        }];
    });
}

/**
 * Drop-in replacement for <select> with a search box. Takes the same <option>
 * children and props, and onChange receives the same `e.target.value` string.
 *
 * The list is a native popover, so it is never clipped by tables or modals, yet
 * stays inside the dialog's DOM and so works with its focus trap.
 */
export default function SearchSelect({
    value, defaultValue = '', onChange, children, className = 'form-input', disabled, required, name, id, ...rest
}) {
    const [inner, setInner] = useState(defaultValue);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const [position, setPosition] = useState({});
    const buttonRef = useRef(null);
    const panelRef = useRef(null);
    const inputRef = useRef(null);
    const listId = useId();

    const current = String((value === undefined ? inner : value) ?? '');
    const options = readOptions(children);
    const selected = options.find(o => o.value === current) ?? options.find(o => o.value === '');

    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const visible = options.filter(o => words.every(w => o.label.toLowerCase().includes(w)));

    function openPanel(initialQuery = '') {
        if (disabled) return;
        setQuery(initialQuery);
        setActive(initialQuery ? 0 : Math.max(0, options.findIndex(o => o.value === current)));
        setOpen(true);
    }

    function close(refocus = true) {
        setOpen(false);
        if (refocus) buttonRef.current?.focus();
    }

    function pick(option) {
        if (!option || option.disabled) return;
        close();
        if (option.value === current) return;
        setInner(option.value);
        const target = { value: option.value, name, id };
        onChange?.({ target, currentTarget: target });
    }

    useLayoutEffect(() => {
        if (!open) return;

        function place() {
            const rect = buttonRef.current.getBoundingClientRect();
            const viewHeight = window.visualViewport?.height ?? window.innerHeight;
            const width = Math.min(Math.max(rect.width, PANEL_MIN_WIDTH), window.innerWidth - 16);
            const below = viewHeight - rect.bottom - 12;
            const above = rect.top - 12;
            const upwards = below < PANEL_MAX_HEIGHT && above > below;
            setPosition({
                width,
                left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
                top: upwards ? 'auto' : rect.bottom + 4,
                bottom: upwards ? window.innerHeight - rect.top + 4 : 'auto',
                maxHeight: Math.max(140, Math.min(PANEL_MAX_HEIGHT, upwards ? above : below)),
            });
        }
        function onOutside(e) {
            if (!panelRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) close(false);
        }

        place();
        panelRef.current.showPopover?.();
        inputRef.current.focus({ preventScroll: true });
        window.addEventListener('scroll', place, true);
        window.addEventListener('resize', place);
        window.visualViewport?.addEventListener('resize', place);
        document.addEventListener('pointerdown', onOutside, true);
        return () => {
            window.removeEventListener('scroll', place, true);
            window.removeEventListener('resize', place);
            window.visualViewport?.removeEventListener('resize', place);
            document.removeEventListener('pointerdown', onOutside, true);
        };
    }, [open]);

    useEffect(() => {
        if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
    }, [open, active, listId]);

    function onButtonKeyDown(e) {
        if (open) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            openPanel();
        } else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            openPanel(e.key);
        }
    }

    function onPanelKeyDown(e) {
        // Keep Escape and Enter from also closing the modal or submitting the form.
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, visible.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
        else if (e.key === 'Enter') { e.preventDefault(); pick(visible[active]); }
        else if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'Tab') close();
    }

    return (
        <>
            <button {...rest} ref={buttonRef} id={id} type="button" disabled={disabled}
                aria-haspopup="listbox" aria-expanded={open}
                onClick={() => (open ? close() : openPanel())} onKeyDown={onButtonKeyDown}
                className={`${className} inline-flex items-center gap-2 overflow-hidden text-left`}>
                <span className={`flex-1 min-w-0 truncate ${selected?.className ?? ''}`}>{selected?.label || 'Select…'}</span>
                <ChevronDownIcon className="w-4 h-4 text-gray-400 flex-shrink-0" />
            </button>

            {required && (
                <input className="sr-only" tabIndex={-1} aria-hidden="true" required value={current}
                    onChange={() => {}} onFocus={() => buttonRef.current?.focus()} />
            )}

            {open && (
                <div ref={panelRef} popover="manual" style={{ position: 'fixed', margin: 0, zIndex: 100, ...position }}
                    onKeyDown={onPanelKeyDown}
                    onPointerDown={e => e.stopPropagation()}
                    onClick={e => { e.preventDefault(); e.stopPropagation(); }}
                    className="flex flex-col p-0 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg text-sm text-left font-normal normal-case tracking-normal whitespace-normal text-gray-700">
                    <div className="relative border-b border-gray-100 p-2 flex-shrink-0">
                        <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input ref={inputRef} type="text" value={query} placeholder="Search…" autoComplete="off"
                            role="combobox" aria-expanded="true" aria-controls={listId} aria-label="Search options"
                            aria-activedescendant={visible[active] ? `${listId}-${active}` : undefined}
                            onChange={e => { setQuery(e.target.value); setActive(0); }}
                            className="form-input py-1.5 pl-8 text-sm" />
                    </div>
                    <ul id={listId} role="listbox" className="overflow-y-auto py-1 min-h-0">
                        {visible.map((o, i) => (
                            <li key={`${o.value}-${i}`} id={`${listId}-${i}`} role="option"
                                aria-selected={o.value === current} aria-disabled={o.disabled || undefined}
                                onMouseMove={() => { if (i !== active) setActive(i); }} onClick={() => pick(o)}
                                className={`flex items-center gap-2 px-3 py-1.5 break-words ${o.disabled ? 'text-gray-300' : 'cursor-pointer'} ${i === active ? 'bg-primary-50 text-primary-700' : ''} ${o.className}`}>
                                <span className={`flex-1 min-w-0 ${o.value === '' ? 'text-gray-400' : ''} ${o.value === current ? 'font-medium' : ''}`}>{o.label}</span>
                                {o.value === current && <CheckIcon className="w-4 h-4 text-primary-600 flex-shrink-0" />}
                            </li>
                        ))}
                        {visible.length === 0 && <li className="px-3 py-2 text-gray-400">No matches found.</li>}
                    </ul>
                </div>
            )}
        </>
    );
}

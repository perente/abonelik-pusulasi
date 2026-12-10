import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';

const menuGap = 4;
const maxMenuHeight = 248;

function positionMenu(trigger: HTMLElement, menu: HTMLElement, container: HTMLElement, alignEnd: boolean) {
  const anchor = trigger.getBoundingClientRect();
  const bounds = container.getBoundingClientRect();
  const viewport = window.visualViewport;
  const left = Math.max(bounds.left, viewport?.offsetLeft ?? 0) + menuGap;
  const right = Math.min(bounds.right, (viewport?.offsetLeft ?? 0) + (viewport?.width ?? window.innerWidth)) - menuGap;
  const top = Math.max(bounds.top, viewport?.offsetTop ?? 0) + menuGap;
  const bottom = Math.min(bounds.bottom, (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight)) - menuGap;

  if (anchor.bottom <= top || anchor.top >= bottom || right <= left) return false;
  const width = Math.min(Math.max(anchor.width, 160), right - left);
  const x = Math.max(left, Math.min(alignEnd ? anchor.right - width : anchor.left, right - width));
  menu.style.width = width + 'px';
  menu.style.left = x + 'px';

  const below = bottom - anchor.bottom - menuGap;
  const above = anchor.top - top - menuGap;
  const preferredHeight = Math.min(menu.scrollHeight + 2, maxMenuHeight);
  const opensBelow = below >= preferredHeight || below >= above;
  const height = Math.min(opensBelow ? below : above, maxMenuHeight);
  if (height <= 0) return false;
  menu.style.maxHeight = height + 'px';
  menu.style.top = (opensBelow ? anchor.bottom + menuGap : anchor.top - menuGap - menu.offsetHeight) + 'px';
  menu.style.visibility = 'visible';
  return true;
}

export function Select({ label, value, options, onChange, placeholder, className = '', displayValue }: {
  label: string; value: string; options: readonly (string | { value: string; label: string })[];
  onChange: (value: string) => void; placeholder?: string; className?: string; displayValue?: ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const entries = options.map(option => typeof option === 'string' ? { value: option, label: option } : option);
  const selected = value !== '' || !placeholder ? entries.findIndex(entry => entry.value === value) : -1;
  const selectedLabel = entries[selected]?.label ?? placeholder ?? '';
  const container = isOpen ? trigger.current?.closest<HTMLElement>('.sheet, .dialog, .content') : undefined;
  const alignEnd = className.split(' ').includes('bare');

  useLayoutEffect(() => {
    const button = trigger.current;
    const menu = popup.current;
    if (!container || !button || !menu) return;
    const update = () => {
      if (!positionMenu(button, menu, container, alignEnd)) setOpen(false);
    };
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !button.contains(event.target) && !menu.contains(event.target)) setOpen(false);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(button);
    observer.observe(container);
    container.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    document.addEventListener('pointerdown', dismissOutside, true);
    return () => {
      observer.disconnect();
      container.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      document.removeEventListener('pointerdown', dismissOutside, true);
    };
  }, [container, alignEnd, entries.length]);

  useLayoutEffect(() => {
    const menu = popup.current;
    const option = menu?.children.item(active) as HTMLElement | null;
    if (!menu || !option) return;
    if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop;
    const bottom = option.offsetTop + option.offsetHeight;
    if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
  }, [isOpen, active]);

  const open = (fromEnd = false) => {
    if (!entries.length) return;
    setActive(selected >= 0 ? selected : fromEnd ? entries.length - 1 : 0);
    setOpen(true);
  };
  const choose = (entry: typeof entries[number]) => {
    setOpen(false);
    onChange(entry.value);
  };

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        open(event.key === 'ArrowUp');
      }
      return;
    }
    switch (event.key) {
      case 'Tab': setOpen(false); return;
      case 'Escape': event.stopPropagation(); setOpen(false); break;
      case 'ArrowDown': setActive(Math.min(active + 1, entries.length - 1)); break;
      case 'ArrowUp': setActive(Math.max(active - 1, 0)); break;
      case 'Home': setActive(0); break;
      case 'End': setActive(entries.length - 1); break;
      case 'Enter':
      case ' ':
        if (entries[active]) choose(entries[active]);
        break;
      default: {
        if (event.key.length !== 1 || event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.key.toLowerCase();
        const matches = (entry: typeof entries[number]) => entry.label.toLowerCase().startsWith(key);
        const next = entries.findIndex((entry, index) => index > active && matches(entry));
        const match = next >= 0 ? next : entries.findIndex(matches);
        if (match >= 0) setActive(match);
        return;
      }
    }
    event.preventDefault();
  }

  return <span className={'select ' + className}>
    <button ref={trigger} type="button" role="combobox" aria-label={label} aria-expanded={isOpen}
      aria-controls={isOpen ? id : undefined} aria-activedescendant={isOpen ? id + '-' + active : undefined}
      className={'select-trigger' + (!value ? ' placeholder' : '')}
      onClick={() => {
        trigger.current?.focus({ preventScroll: true });
        if (isOpen) setOpen(false);
        else open();
      }}
      onBlur={event => { if (event.relatedTarget) setOpen(false); }} onKeyDown={handleKey}>
      <span className="select-trigger-label">{displayValue ?? selectedLabel}</span>
      {!displayValue && <span className="select-size" aria-hidden="true">
        {placeholder && <span>{placeholder}</span>}
        {entries.map(entry => <span key={entry.value}>{entry.label}</span>)}
      </span>}
      <ChevronDown size={19} aria-hidden="true" />
    </button>
    {container && createPortal(
      <div id={id} ref={popup} className="select-options" role="listbox" aria-label={label}>
        {entries.map((entry, index) => <div key={entry.value} id={id + '-' + index} role="option"
          aria-selected={index === selected} data-active={index === active}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(entry)}>
          {entry.label}
        </div>)}
      </div>, container)}
  </span>;
}

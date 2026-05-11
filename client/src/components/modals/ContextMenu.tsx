import { useEffect, useRef } from 'react';
import Icon from '../ui/Icon';
import type { ContextMenuItem } from '../../types';

interface ContextMenuProps {
  menu: { x: number; y: number; items: ContextMenuItem[] } | null;
  onClose: () => void;
}

export default function ContextMenu({ menu, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menu, onClose]);

  // Clamp position after mount so menu doesn't overflow screen edges
  useEffect(() => {
    if (!menu || !ref.current) return;
    const el = ref.current;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    if (rect.right > vw - 8)  el.style.left = `${menu.x - rect.width}px`;
    if (rect.bottom > vh - 8) el.style.top  = `${menu.y - rect.height}px`;
  }, [menu]);

  if (!menu) return null;

  return (
    <div ref={ref} className="context-menu" style={{ left: menu.x, top: menu.y }}>
      {menu.items.map((item, i) => {
        if (item.sep) return <div key={i} className="ctx-sep"/>;
        return (
          <div
            key={i}
            className={`ctx-item ${item.danger ? 'danger' : ''} ${item.disabled ? 'disabled' : ''}`}
            onClick={() => { if (!item.disabled) { item.onClick?.(); onClose(); } }}
          >
            {item.icon && <div className="ctx-icon"><Icon name={item.icon} size={13}/></div>}
            <span className="ctx-label">{item.label}</span>
            {item.shortcut && <span className="ctx-shortcut">{item.shortcut}</span>}
          </div>
        );
      })}
    </div>
  );
}

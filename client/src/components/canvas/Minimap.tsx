import { useMemo } from 'react';
import type { Card, Viewport } from '../../types';

interface MinimapProps {
  cards: Card[];
  viewport: Viewport;
  onJump: (wx: number, wy: number) => void;
}

const MAP_W = 168, MAP_H = 112;

const CARD_COLOR: Record<string, string> = {
  image:  '#9aa9b6',
  link:   '#c8a878',
  board:  '#e0a292',
  todo:   '#cbd9b8',
  column: '#b8c8d0',
};

export default function Minimap({ cards, viewport, onJump }: MinimapProps) {
  const bounds = useMemo(() => {
    if (!cards.length) return { x: 0, y: 0, w: 1200, h: 800 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    cards.forEach(c => {
      minX = Math.min(minX, c.x); minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + c.w); maxY = Math.max(maxY, c.y + c.h);
    });
    const pad = 200;
    return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
  }, [cards]);

  const scale = Math.min(MAP_W / bounds.w, MAP_H / bounds.h);
  const offX = (MAP_W - bounds.w * scale) / 2 - bounds.x * scale;
  const offY = (MAP_H - bounds.h * scale) / 2 - bounds.y * scale;

  const vp = useMemo(() => {
    const cv = document.querySelector('.canvas-viewport');
    if (!cv) return { x: 0, y: 0, w: 0, h: 0 };
    const rect = cv.getBoundingClientRect();
    const wx = -viewport.tx / viewport.scale;
    const wy = -viewport.ty / viewport.scale;
    return {
      x: wx * scale + offX,
      y: wy * scale + offY,
      w: (rect.width / viewport.scale) * scale,
      h: (rect.height / viewport.scale) * scale,
    };
  }, [viewport, scale, offX, offY]);

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = (e.clientX - rect.left - offX) / scale;
    const wy = (e.clientY - rect.top - offY) / scale;
    onJump(wx, wy);
  };

  return (
    <div className="minimap" onClick={onClick} title="Minimap — click to jump">
      <div className="minimap-label">Map</div>
      <svg width={MAP_W} height={MAP_H} className="minimap-svg">
        {cards.map(c => (
          <rect
            key={c.id}
            x={c.x * scale + offX} y={c.y * scale + offY}
            width={Math.max(2, c.w * scale)} height={Math.max(2, c.h * scale)}
            fill={CARD_COLOR[c.type] ?? '#fbf8ef'}
            stroke="rgba(0,0,0,0.15)" strokeWidth="0.5" rx="1"
          />
        ))}
        <rect className="minimap-vp" x={vp.x} y={vp.y} width={Math.max(0, vp.w)} height={Math.max(0, vp.h)}/>
      </svg>
    </div>
  );
}

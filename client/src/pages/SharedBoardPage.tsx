import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { shareApi } from '../api/share.api';
import type { Board, Card, Connection, Viewport } from '../types';
import Icon from '../components/ui/Icon';

// ---- geometry (copy of Canvas helpers) ----
function pointOn(card: Card, side: string) {
  const { x, y, w, h } = card;
  switch (side) {
    case 'top':    return { x: x + w / 2, y };
    case 'bottom': return { x: x + w / 2, y: y + h };
    case 'left':   return { x, y: y + h / 2 };
    case 'right':  return { x: x + w, y: y + h / 2 };
    default:       return { x: x + w / 2, y: y + h / 2 };
  }
}

function connPath(c: Connection, cards: Card[]) {
  const from = cards.find(k => k.id === c.from);
  const to   = cards.find(k => k.id === c.to);
  if (!from || !to) return '';
  const p1 = pointOn(from, c.fromSide);
  const p2 = pointOn(to, c.toSide);
  const dist = Math.max(40, Math.min(160, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.4));
  const c1 = { ...p1 }, c2 = { ...p2 };
  if (c.fromSide === 'right') c1.x += dist; if (c.fromSide === 'left') c1.x -= dist;
  if (c.fromSide === 'bottom') c1.y += dist; if (c.fromSide === 'top') c1.y -= dist;
  if (c.toSide === 'right') c2.x += dist; if (c.toSide === 'left') c2.x -= dist;
  if (c.toSide === 'bottom') c2.y += dist; if (c.toSide === 'top') c2.y -= dist;
  return `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
}

// ---- read-only card renderer ----
function ReadonlyCard({ card, scale }: { card: Card; scale: number }) {
  const style: React.CSSProperties = {
    position: 'absolute',
    left: card.x, top: card.y,
    width: card.w, height: card.h,
    pointerEvents: 'none',
    userSelect: 'none',
  };

  const inner = () => {
    switch (card.type) {
      case 'note':
        return (
          <div className="card-note card-content" data-color={(card.color as string) || 'paper'} data-size={(card.size as string) || 'md'}>
            <div className="note-title">{card.title as string}</div>
            <div className="note-body">{card.body as string}</div>
          </div>
        );
      case 'image':
        return (
          <div className="card-image card-content" style={{ padding: 0 }}>
            {card.url ? (
              <img src={card.url as string} alt={card.label as string || ''} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}/>
            ) : (
              <div style={{ width: '100%', height: '100%', background: '#ccc' }}/>
            )}
          </div>
        );
      case 'todo':
        return (
          <div className="card-todo card-content">
            <div className="todo-title">{card.title as string}</div>
          </div>
        );
      case 'link':
        return (
          <div className="card-link card-content">
            <div className="link-meta">
              <div className="link-title">{card.title as string}</div>
              <div className="link-domain"><span>{card.domain as string}</span></div>
            </div>
          </div>
        );
      case 'column':
        return (
          <div className="card-column card-content" data-color={(card.color as string) || 'paper'}>
            <div className="col-title">{card.title as string}</div>
            <div className="col-divider"/>
          </div>
        );
      case 'board':
        return (
          <div className="card-board card-content" data-color={(card.color as string) || 'paper'}>
            <div className="board-meta">
              <div className="board-icon"><Icon name="board" size={12}/></div>
              <div className="board-name">{card.name as string}</div>
            </div>
          </div>
        );
      default: return null;
    }
  };

  return (
    <div className={`card card-${card.type}`} style={style}>
      {inner()}
    </div>
  );
}

export default function SharedBoardPage() {
  const { token } = useParams<{ token: string }>();
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewport, setViewport] = useState<Viewport>({ tx: 0, ty: 0, scale: 1 });

  const isPanning = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token) return;
    shareApi.getPublic(token)
      .then(b => {
        setBoard(b);
        setViewport({ tx: b.viewportTx ?? 0, ty: b.viewportTy ?? 0, scale: b.viewportScale ?? 1 });
      })
      .catch(() => setError('This board is not shared or the link has expired.'))
      .finally(() => setLoading(false));
  }, [token]);

  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const delta = -e.deltaY * 0.001;
      setViewport(v => ({ ...v, scale: Math.max(0.25, Math.min(2.5, v.scale * (1 + delta))) }));
    } else {
      setViewport(v => ({ ...v, tx: v.tx - e.deltaX, ty: v.ty - e.deltaY }));
    }
  }, []);

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    isPanning.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!isPanning.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    setViewport(v => ({ ...v, tx: v.tx + dx, ty: v.ty + dy }));
  };
  const onMouseUp = () => { isPanning.current = false; };

  if (loading) return (
    <div className="shared-loading">
      <div className="auth-loading">Loading board…</div>
    </div>
  );

  if (error || !board) return (
    <div className="shared-error">
      <Icon name="lock" size={40}/>
      <h2>Board not available</h2>
      <p>{error ?? 'Unknown error'}</p>
    </div>
  );

  const cards: Card[] = board.cards ?? [];
  const conns: Connection[] = board.connections ?? [];

  return (
    <div className="shared-page">
      <div className="shared-topbar">
        <div className="shared-logo">D</div>
        <div className="shared-name">{board.name}</div>
        <div className="shared-badge"><Icon name="eye" size={12}/>Read-only</div>
      </div>

      <div
        ref={containerRef}
        className="canvas-wrap"
        style={{ cursor: isPanning.current ? 'grabbing' : 'grab', overflow: 'hidden', flex: 1 }}
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      >
        <div
          className="canvas-inner"
          style={{ transform: `translate(${viewport.tx}px,${viewport.ty}px) scale(${viewport.scale})`, transformOrigin: '0 0' }}
        >
          {/* connections */}
          <svg className="canvas-svg" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
            {conns.map(c => (
              <path
                key={c.id}
                d={connPath(c, cards)}
                fill="none"
                stroke="var(--dotty-accent)"
                strokeWidth={1.5 / viewport.scale}
                strokeLinecap="round"
              />
            ))}
          </svg>
          {/* cards */}
          {cards.map(c => (
            <ReadonlyCard key={c.id} card={c} scale={viewport.scale}/>
          ))}
        </div>
      </div>

      <div className="zoom-control" style={{ position: 'fixed', bottom: 16, right: 16 }}>
        <button onClick={() => setViewport(v => ({ ...v, scale: Math.max(0.25, v.scale - 0.1) }))}>
          <Icon name="minus" size={14}/>
        </button>
        <div className="zoom-level">{Math.round(viewport.scale * 100)}%</div>
        <button onClick={() => setViewport(v => ({ ...v, scale: Math.min(2.5, v.scale + 0.1) }))}>
          <Icon name="plus" size={14}/>
        </button>
      </div>
    </div>
  );
}

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { Card, Connection, Viewport } from '../../types';
import { CardComponent } from '../cards/Cards';

// ---- geometry helpers ----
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

function bezierPath(p1: {x:number;y:number}, p2: {x:number;y:number}, s1: string, s2: string) {
  const dist = Math.max(40, Math.min(160, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.4));
  const c1 = { ...p1 }, c2 = { ...p2 };
  if (s1 === 'right') c1.x += dist; if (s1 === 'left') c1.x -= dist;
  if (s1 === 'bottom') c1.y += dist; if (s1 === 'top') c1.y -= dist;
  if (s2 === 'right') c2.x += dist; if (s2 === 'left') c2.x -= dist;
  if (s2 === 'bottom') c2.y += dist; if (s2 === 'top') c2.y -= dist;
  return `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
}

function straightPath(p1: {x:number;y:number}, p2: {x:number;y:number}) {
  return `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
}

function handPath(p1: {x:number;y:number}, p2: {x:number;y:number}, s1: string, s2: string) {
  const dist = Math.max(40, Math.min(160, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.4));
  const c1 = { ...p1 }, c2 = { ...p2 };
  if (s1 === 'right') c1.x += dist; if (s1 === 'left') c1.x -= dist;
  if (s1 === 'bottom') c1.y += dist; if (s1 === 'top') c1.y -= dist;
  if (s2 === 'right') c2.x += dist; if (s2 === 'left') c2.x -= dist;
  if (s2 === 'bottom') c2.y += dist; if (s2 === 'top') c2.y -= dist;
  const steps = 14;
  const pts: {x:number;y:number}[] = [];
  const seed = Math.abs(Math.round(p1.x + p2.y * 17 + p2.x * 31));
  const rng = (i: number) => { const v = Math.sin(seed * 9301 + i * 49297) * 1000; return (v - Math.floor(v)) * 2 - 1; };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, it = 1 - t;
    const bx = it*it*it*p1.x + 3*it*it*t*c1.x + 3*it*t*t*c2.x + t*t*t*p2.x;
    const by = it*it*it*p1.y + 3*it*it*t*c1.y + 3*it*t*t*c2.y + t*t*t*p2.y;
    const tx = 3*it*it*(c1.x-p1.x) + 6*it*t*(c2.x-c1.x) + 3*t*t*(p2.x-c2.x);
    const ty = 3*it*it*(c1.y-p1.y) + 6*it*t*(c2.y-c1.y) + 3*t*t*(p2.y-c2.y);
    const tlen = Math.hypot(tx, ty) || 1;
    const nx = -ty / tlen, ny = tx / tlen;
    const damp = Math.sin(t * Math.PI);
    const j = rng(i) * 2.5 * damp;
    pts.push({ x: bx + nx * j, y: by + ny * j });
  }
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], pp = pts[i - 1];
    const mx = (pp.x + p.x) / 2, my = (pp.y + p.y) / 2;
    d += ` Q ${pp.x} ${pp.y}, ${mx} ${my}`;
  }
  d += ` T ${pts[pts.length - 1].x} ${pts[pts.length - 1].y}`;
  return d;
}

function buildPath(p1: {x:number;y:number}, p2: {x:number;y:number}, s1: string, s2: string, style: string) {
  if (style === 'straight') return straightPath(p1, p2);
  if (style === 'hand') return handPath(p1, p2, s1, s2);
  return bezierPath(p1, p2, s1, s2);
}

function arrowPoints(p: {x:number;y:number}, side: string, size = 8) {
  let angle = side === 'right' ? 0 : side === 'left' ? Math.PI : side === 'top' ? -Math.PI/2 : Math.PI/2;
  angle += Math.PI;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const a = p;
  const b = { x: p.x - size * cos + size/2 * sin, y: p.y - size * sin - size/2 * cos };
  const c = { x: p.x - size * cos - size/2 * sin, y: p.y - size * sin + size/2 * cos };
  return `${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y}`;
}

// ---- snap ----
const SNAP_THRESHOLD = 6;

function computeSnap(staticCards: Card[], draggedCards: Card[], dx: number, dy: number) {
  if (!draggedCards.length || !staticCards.length) return { snappedDx: dx, snappedDy: dy, guides: [] as Guide[] };
  const guides: Guide[] = [];
  const dragXs = draggedCards.map(c => ({ id: c.id, vals: [c.x+dx, c.x+dx+c.w/2, c.x+dx+c.w] }));
  const dragYs = draggedCards.map(c => ({ id: c.id, vals: [c.y+dy, c.y+dy+c.h/2, c.y+dy+c.h] }));
  const staticXs: {x:number;c:Card}[] = [], staticYs: {y:number;c:Card}[] = [];
  staticCards.forEach(c => {
    staticXs.push({x:c.x,c},{x:c.x+c.w/2,c},{x:c.x+c.w,c});
    staticYs.push({y:c.y,c},{y:c.y+c.h/2,c},{y:c.y+c.h,c});
  });
  let bestX: {diff:number;line:number} | null = null;
  for (const dxs of dragXs) for (const v of dxs.vals) for (const sx of staticXs) {
    const diff = sx.x - v;
    if (Math.abs(diff) < SNAP_THRESHOLD && (!bestX || Math.abs(diff) < Math.abs(bestX.diff))) bestX = {diff,line:sx.x};
  }
  let bestY: {diff:number;line:number} | null = null;
  for (const dys of dragYs) for (const v of dys.vals) for (const sy of staticYs) {
    const diff = sy.y - v;
    if (Math.abs(diff) < SNAP_THRESHOLD && (!bestY || Math.abs(diff) < Math.abs(bestY.diff))) bestY = {diff,line:sy.y};
  }
  let snappedDx = dx, snappedDy = dy;
  if (bestX) {
    snappedDx = dx + bestX.diff;
    const ys = [...staticCards.filter(c=>Math.abs(c.x-bestX!.line)<.5||Math.abs(c.x+c.w/2-bestX!.line)<.5||Math.abs(c.x+c.w-bestX!.line)<.5).map(c=>c.y),...draggedCards.map(c=>c.y+dy)];
    const ye = [...staticCards.filter(c=>Math.abs(c.x-bestX!.line)<.5||Math.abs(c.x+c.w/2-bestX!.line)<.5||Math.abs(c.x+c.w-bestX!.line)<.5).map(c=>c.y+c.h),...draggedCards.map(c=>c.y+dy+c.h)];
    guides.push({type:'v',pos:bestX.line,from:Math.min(...ys),to:Math.max(...ye)});
  }
  if (bestY) {
    snappedDy = dy + bestY.diff;
    const xs = [...staticCards.filter(c=>Math.abs(c.y-bestY!.line)<.5||Math.abs(c.y+c.h/2-bestY!.line)<.5||Math.abs(c.y+c.h-bestY!.line)<.5).map(c=>c.x),...draggedCards.map(c=>c.x+dx)];
    const xe = [...staticCards.filter(c=>Math.abs(c.y-bestY!.line)<.5||Math.abs(c.y+c.h/2-bestY!.line)<.5||Math.abs(c.y+c.h-bestY!.line)<.5).map(c=>c.x+c.w),...draggedCards.map(c=>c.x+dx+c.w)];
    guides.push({type:'h',pos:bestY.line,from:Math.min(...xs),to:Math.max(...xe)});
  }
  return {snappedDx,snappedDy,guides};
}

type Guide = {type:'v'|'h';pos:number;from:number;to:number};

// ---- interaction state ----
type Interaction =
  | {kind:'pan';startX:number;startY:number;startTx:number;startTy:number}
  | {kind:'marquee';startWX:number;startWY:number;startX:number;startY:number}
  | {kind:'drag';cardIds:string[];origPositions:Record<string,{x:number;y:number}>;startX:number;startY:number;committed:boolean}
  | {kind:'resize';cardId:string;axis:string;startX:number;startY:number;origW:number;origH:number;committed:boolean}
  | {kind:'connector';fromCardId:string;fromSide:string;startX:number;startY:number};

interface TempConnector {
  fromCardId: string; fromSide: string; currentX: number; currentY: number;
  target: string | null; toSide: string;
}

interface CanvasProps {
  cards: Card[];
  connections: Connection[];
  viewport: Viewport;
  selectedIds: string[];
  selectedConnId: string | null;
  lineStyle: string;
  onViewportChange: (vp: Viewport) => void;
  onCardUpdate: (updates: Record<string, Partial<Card>>, opts?: {skipHistory?: boolean}) => void;
  onCardSelect: (id: string, e: React.MouseEvent) => void;
  onSelectMany: (ids: string[]) => void;
  onCardDelete: (id: string) => void;
  onCardDuplicate: (id: string) => void;
  onAddCard: (type: string, x: number, y: number) => void;
  onAddConnector: (cn: {from:string;to:string;fromSide:string;toSide:string}) => void;
  onConnectorDelete: (id: string, justSelect?: boolean) => void;
  onConnectorUpdate: (id: string, updates: {label?: string}) => void;
  onOpenBoard?: (cardId: string) => void;
  onMoveToColumn?: (cardId: string, columnId: string | null, containerOrder: number) => void;
  onClearSelection: () => void;
  onContextMenu?: (e: React.MouseEvent, cardId: string | null) => void;
  autoEditCardId?: string | null;
}

export default function Canvas({
  cards, connections, viewport, selectedIds, selectedConnId, lineStyle,
  onViewportChange, onCardUpdate, onCardSelect, onSelectMany,
  onCardDelete, onCardDuplicate, onAddCard, onAddConnector,
  onConnectorDelete, onConnectorUpdate, onOpenBoard, onMoveToColumn, onClearSelection, onContextMenu,
  autoEditCardId,
}: CanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const [panning, setPanning] = useState(false);
  const [draggingIds, setDraggingIds] = useState<string[]>([]);
  const [tempConnector, setTempConnector] = useState<TempConnector | null>(null);
  const [marquee, setMarquee] = useState<{x:number;y:number;w:number;h:number} | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const interaction = useRef<Interaction | null>(null);
  const spaceDown = useRef(false);

  // Cards without a parent column are rendered on the canvas
  const topLevelCards = useMemo(() => cards.filter(c => !c.parentCardId), [cards]);

  // Group child cards by their parent column id
  const childCardsByColumn = useMemo(() => {
    const map: Record<string, Card[]> = {};
    cards.forEach(c => {
      if (c.parentCardId) {
        if (!map[c.parentCardId]) map[c.parentCardId] = [];
        map[c.parentCardId].push(c);
      }
    });
    Object.values(map).forEach(arr => arr.sort((a, b) => (a.containerOrder ?? 0) - (b.containerOrder ?? 0)));
    return map;
  }, [cards]);

  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target as HTMLElement).closest('[contenteditable="true"]') && !(e.target as HTMLElement).matches('input, textarea'))
        spaceDown.current = true;
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') spaceDown.current = false; };
    window.addEventListener('keydown', dn);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up); };
  }, []);

  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const rect = viewportRef.current!.getBoundingClientRect();
      const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
      const wx = (cx - viewport.tx) / viewport.scale, wy = (cy - viewport.ty) / viewport.scale;
      const newScale = Math.max(0.25, Math.min(2.5, viewport.scale * (1 + -e.deltaY * 0.005)));
      onViewportChange({ scale: newScale, tx: cx - wx * newScale, ty: cy - wy * newScale });
    } else {
      onViewportChange({ ...viewport, tx: viewport.tx - e.deltaX, ty: viewport.ty - e.deltaY });
    }
  };

  const onCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (e.target !== viewportRef.current && e.target !== worldRef.current) return;
    const rect = viewportRef.current!.getBoundingClientRect();
    const wx = (e.clientX - rect.left - viewport.tx) / viewport.scale;
    const wy = (e.clientY - rect.top - viewport.ty) / viewport.scale;
    onClearSelection();
    interaction.current = { kind:'marquee', startWX:wx, startWY:wy, startX:e.clientX, startY:e.clientY };
    setMarquee({ x:wx, y:wy, w:0, h:0 });
  };

  const onMouseDownSmart = (e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && spaceDown.current)) {
      if (e.target !== viewportRef.current && e.target !== worldRef.current) return;
      e.preventDefault();
      interaction.current = { kind:'pan', startX:e.clientX, startY:e.clientY, startTx:viewport.tx, startTy:viewport.ty };
      setPanning(true);
      return;
    }
    onCanvasMouseDown(e);
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const it = interaction.current;
      if (!it) return;
      if (it.kind === 'pan') {
        onViewportChange({ ...viewport, tx: it.startTx + (e.clientX - it.startX), ty: it.startTy + (e.clientY - it.startY) });
      } else if (it.kind === 'marquee') {
        const rect = viewportRef.current!.getBoundingClientRect();
        const wx = (e.clientX - rect.left - viewport.tx) / viewport.scale;
        const wy = (e.clientY - rect.top - viewport.ty) / viewport.scale;
        const x = Math.min(it.startWX, wx), y = Math.min(it.startWY, wy);
        const w = Math.abs(wx - it.startWX), h = Math.abs(wy - it.startWY);
        setMarquee({ x, y, w, h });
        const hits = topLevelCards.filter(c => c.x+c.w>=x && c.x<=x+w && c.y+c.h>=y && c.y<=y+h).map(c=>c.id);
        onSelectMany(hits);
      } else if (it.kind === 'drag') {
        if (!it.committed) setDraggingIds(it.cardIds);
        let dx = (e.clientX - it.startX) / viewport.scale;
        let dy = (e.clientY - it.startY) / viewport.scale;
        const dragged = it.cardIds.map(id=>cards.find(c=>c.id===id)).filter(Boolean) as Card[];
        const stationary = cards.filter(c=>!it.cardIds.includes(c.id));
        const draggedAtOrigin = dragged.map(c=>({...c, x:it.origPositions[c.id].x, y:it.origPositions[c.id].y}));
        const snap = computeSnap(stationary, draggedAtOrigin, dx, dy);
        dx = snap.snappedDx; dy = snap.snappedDy;
        setGuides(snap.guides);
        const updates: Record<string, Partial<Card>> = {};
        it.cardIds.forEach(id => {
          const orig = it.origPositions[id];
          updates[id] = { x: orig.x + dx, y: orig.y + dy };
        });
        onCardUpdate(updates, { skipHistory: !it.committed });
        it.committed = true;
      } else if (it.kind === 'resize') {
        const dx = (e.clientX - it.startX) / viewport.scale;
        const dy = (e.clientY - it.startY) / viewport.scale;
        const upd: Partial<Card> = { w: Math.max(80, it.origW + dx) };
        if (it.axis !== 'w') upd.h = Math.max(60, it.origH + dy);
        onCardUpdate({ [it.cardId]: upd }, { skipHistory: !it.committed });
        it.committed = true;
      } else if (it.kind === 'connector') {
        const rect = viewportRef.current!.getBoundingClientRect();
        const wx = (e.clientX - rect.left - viewport.tx) / viewport.scale;
        const wy = (e.clientY - rect.top - viewport.ty) / viewport.scale;
        let target: string | null = null;
        for (const c of cards) {
          if (wx>=c.x && wx<=c.x+c.w && wy>=c.y && wy<=c.y+c.h && c.id!==it.fromCardId) { target=c.id; break; }
        }
        let toSide = 'left';
        if (target) {
          const tc = cards.find(c=>c.id===target)!;
          const ax = wx - (tc.x+tc.w/2), ay = wy - (tc.y+tc.h/2);
          toSide = Math.abs(ax)>Math.abs(ay) ? (ax>0?'right':'left') : (ay>0?'bottom':'top');
        }
        setTempConnector({ fromCardId:it.fromCardId, fromSide:it.fromSide, currentX:wx, currentY:wy, target, toSide });
      }
    };
    const onUp = () => {
      const it = interaction.current;
      if (!it) return;
      if (it.kind === 'pan') setPanning(false);
      if (it.kind === 'marquee') setMarquee(null);
      if (it.kind === 'drag') {
        setGuides([]); setDraggingIds([]);
        // Detect if any dragged note/todo landed inside a column
        if (it.committed && onMoveToColumn) {
          const COLUMN_TYPES = new Set(['note', 'todo']);
          it.cardIds.forEach(id => {
            const card = cards.find(c => c.id === id);
            if (!card || !COLUMN_TYPES.has(card.type)) return;
            const cx = card.x + card.w / 2, cy = card.y + card.h / 2;
            const hitCol = cards.find(c =>
              c.type === 'column' && c.id !== id &&
              cx >= c.x && cx <= c.x + c.w &&
              cy >= c.y && cy <= c.y + c.h
            );
            if (hitCol) {
              const siblings = cards.filter(c => c.parentCardId === hitCol.id && c.id !== id);
              const maxOrder = siblings.reduce((m, c) => Math.max(m, c.containerOrder ?? 0), 0);
              onMoveToColumn(id, hitCol.id, maxOrder + 1);
            }
          });
        }
      }
      if (it.kind === 'resize') setGuides([]);
      if (it.kind === 'connector') {
        if (tempConnector?.target) {
          onAddConnector({ from:it.fromCardId, to:tempConnector.target, fromSide:it.fromSide, toSide:tempConnector.toSide });
        }
        setTempConnector(null);
      }
      interaction.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [viewport, cards, topLevelCards, onViewportChange, onCardUpdate, onAddConnector, onSelectMany, onMoveToColumn, tempConnector]);

  const startDrag = useCallback((cardId: string, e: React.MouseEvent) => {
    const idsToDrag = selectedIds.includes(cardId) && selectedIds.length > 0 ? selectedIds : [cardId];
    const origPositions: Record<string, {x:number;y:number}> = {};
    idsToDrag.forEach(id => { const c=cards.find(c=>c.id===id); if(c) origPositions[id]={x:c.x,y:c.y}; });
    interaction.current = { kind:'drag', cardIds:idsToDrag, origPositions, startX:e.clientX, startY:e.clientY, committed:false };
  }, [cards, selectedIds]);

  const startResize = useCallback((cardId: string, e: React.MouseEvent, axis = '') => {
    const c = cards.find(c=>c.id===cardId)!;
    interaction.current = { kind:'resize', cardId, axis, startX:e.clientX, startY:e.clientY, origW:c.w, origH:c.h, committed:false };
  }, [cards]);

  const startConnector = useCallback((cardId: string, side: string) => {
    const c = cards.find(c=>c.id===cardId)!;
    const p = pointOn(c, side);
    interaction.current = { kind:'connector', fromCardId:cardId, fromSide:side, startX:p.x, startY:p.y };
    setTempConnector({ fromCardId:cardId, fromSide:side, currentX:p.x, currentY:p.y, target:null, toSide:'left' });
  }, [cards]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('text/card-type');
    if (!type) return;
    const rect = viewportRef.current!.getBoundingClientRect();
    const wx = (e.clientX - rect.left - viewport.tx) / viewport.scale;
    const wy = (e.clientY - rect.top - viewport.ty) / viewport.scale;
    onAddCard(type, wx, wy);
  };

  const cardMap = useMemo(() => {
    const m: Record<string, Card> = {};
    cards.forEach(c => { m[c.id] = c; });
    return m;
  }, [cards]);

  const transformStyle = { transform: `translate(${viewport.tx}px,${viewport.ty}px) scale(${viewport.scale})` };

  return (
    <div
      ref={viewportRef}
      className={`canvas-viewport ${panning ? 'panning' : ''}`}
      onMouseDown={onMouseDownSmart}
      onWheel={onWheel}
      onDragOver={e=>e.preventDefault()}
      onDrop={onDrop}
      onContextMenu={e => onContextMenu?.(e, null)}
    >
      <div ref={worldRef} className="canvas-world" style={transformStyle}>
        <svg className="connector-layer" style={{ width: 40000, height: 30000 }}>
          {connections.map(cn => {
            const a = cardMap[cn.from], b = cardMap[cn.to];
            if (!a || !b) return null;
            const p1 = pointOn(a, cn.fromSide), p2 = pointOn(b, cn.toSide);
            const path = buildPath(p1, p2, cn.fromSide, cn.toSide, lineStyle);
            const isSel = selectedConnId === cn.id;
            const midX = (p1.x + p2.x) / 2, midY = (p1.y + p2.y) / 2;
            return (
              <g key={cn.id}>
                <path className="connector-hit" d={path}
                  onClick={e=>{ e.stopPropagation(); onConnectorDelete(cn.id, true); }}
                />
                <path className={`connector-path ${isSel?'selected':''} line-${lineStyle}`} d={path} pointerEvents="none"/>
                <polygon className="connector-arrow" points={arrowPoints(p2, cn.toSide)} pointerEvents="none"/>
                {(cn.label || isSel) && (
                  <foreignObject x={midX-70} y={midY-14} width={140} height={28} className="connector-label-fo">
                    <div className="connector-label-wrap">
                      <div
                        className="connector-label"
                        contentEditable suppressContentEditableWarning
                        onMouseDown={e=>e.stopPropagation()}
                        onClick={e=>e.stopPropagation()}
                        onBlur={e=>onConnectorUpdate(cn.id,{label:e.currentTarget.textContent?.trim()||''})}
                        onPaste={e=>{e.preventDefault();const s=window.getSelection();if(!s?.rangeCount)return;const r=s.getRangeAt(0);r.deleteContents();r.insertNode(document.createTextNode(e.clipboardData.getData('text/plain')));r.collapse(false);s.removeAllRanges();s.addRange(r);}}
                      >{cn.label || undefined}</div>
                    </div>
                  </foreignObject>
                )}
              </g>
            );
          })}

          {tempConnector && (() => {
            const from = cardMap[tempConnector.fromCardId];
            if (!from) return null;
            const p1 = pointOn(from, tempConnector.fromSide);
            const p2 = tempConnector.target
              ? pointOn(cardMap[tempConnector.target], tempConnector.toSide)
              : { x: tempConnector.currentX, y: tempConnector.currentY };
            return <path className={`connector-temp line-${lineStyle}`} d={buildPath(p1,p2,tempConnector.fromSide,tempConnector.toSide,lineStyle)}/>;
          })()}

          {guides.map((g,i) => g.type==='v'
            ? <line key={i} className="align-guide" x1={g.pos} x2={g.pos} y1={g.from-40} y2={g.to+40}/>
            : <line key={i} className="align-guide" x1={g.from-40} x2={g.to+40} y1={g.pos} y2={g.pos}/>
          )}
          {marquee && <rect className="marquee" x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h}/>}
        </svg>

        {topLevelCards.map(card => (
          <CardComponent
            key={card.id}
            card={card}
            selected={selectedIds.includes(card.id)}
            dragging={draggingIds.includes(card.id)}
            autoEdit={card.id === autoEditCardId}
            onSelect={onCardSelect}
            onUpdate={(updates, opts) => onCardUpdate({[card.id]: updates}, opts)}
            onDelete={() => onCardDelete(card.id)}
            onDuplicate={() => onCardDuplicate(card.id)}
            onStartDrag={startDrag}
            onStartResize={startResize}
            onStartConnector={startConnector}
            onOpenBoard={() => onOpenBoard?.(card.id)}
            onContextMenu={e => onContextMenu?.(e, card.id)}
            childCards={card.type === 'column' ? (childCardsByColumn[card.id] ?? []) : undefined}
            onUpdateChild={(childId, updates) => onCardUpdate({ [childId]: updates })}
            onDeleteChild={(childId) => onCardDelete(childId)}
            onRemoveFromColumn={(childId) => onMoveToColumn?.(childId, null, 0)}
          />
        ))}
      </div>

      {topLevelCards.length === 0 && cards.length === 0 && (
        <div className="canvas-empty-hint">
          <div className="canvas-empty-icon">✦</div>
          <div className="canvas-empty-text">Your board is empty</div>
          <div className="canvas-empty-sub">Drag cards from the toolbar, right-click, or use shortcuts</div>
          <div className="canvas-empty-shortcuts">
            {[['N','Note'],['T','To-do'],['I','Image'],['L','Link'],['C','Column'],['B','Board']].map(([k,v])=>(
              <span key={k} className="canvas-empty-key" title={v}>{k}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

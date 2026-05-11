import { useState, useRef, useEffect } from 'react';
import Icon from '../ui/Icon';

interface Crumb { id: string; name: string; onClick?: () => void; }

interface TopbarProps {
  crumbs: Crumb[];
  onCrumb?: (id: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  boardName: string;
  onRenameBoard?: (name: string) => void;
  onShare?: () => void;
  onShortcuts?: () => void;
}

function EditableCrumb({ name, onSave }: { name: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setVal(name); }, [name]);
  useEffect(() => { if (editing) inputRef.current?.select(); }, [editing]);

  const commit = () => {
    setEditing(false);
    if (val.trim() && val.trim() !== name) onSave(val.trim());
    else setVal(name);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        className="crumb-input"
        value={val}
        spellCheck={false}
        onChange={e => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setEditing(false); setVal(name); } }}
      />
    );
  }

  return (
    <span className="crumb current" onClick={() => setEditing(true)} title="Click to rename">
      {name}
    </span>
  );
}

export default function Topbar({ crumbs, onCrumb, onUndo, onRedo, boardName, onRenameBoard, onShare, onShortcuts }: TopbarProps) {
  return (
    <div className="topbar">
      <div className="crumbs">
        {crumbs.map((c, i) => {
          const isLast = i === crumbs.length - 1;
          return (
            <span key={c.id + i}>
              {i > 0 && <span className="crumb-sep">/</span>}
              {isLast && onRenameBoard ? (
                <EditableCrumb name={boardName} onSave={onRenameBoard}/>
              ) : (
                <span
                  className={`crumb ${isLast ? 'current' : 'clickable'}`}
                  onClick={() => { if (c.onClick) c.onClick(); else if (onCrumb) onCrumb(c.id); }}
                >{c.name}</span>
              )}
            </span>
          );
        })}
      </div>
      <div className="topbar-actions">
        <button className="icon-btn" onClick={onUndo} title="Undo (⌘Z)"><Icon name="undo" size={15}/></button>
        <button className="icon-btn" onClick={onRedo} title="Redo (⌘⇧Z)"><Icon name="redo" size={15}/></button>
        {onShortcuts && (
          <button className="icon-btn" onClick={onShortcuts} title="Keyboard shortcuts (?)">
            <Icon name="help" size={15}/>
          </button>
        )}
        <div className="topbar-sep"/>
        <button className="share-btn" onClick={onShare}><Icon name="share" size={13}/>Share</button>
      </div>
    </div>
  );
}

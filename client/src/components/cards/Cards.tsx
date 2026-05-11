import { useState, useRef, useLayoutEffect, useEffect, useCallback } from 'react';
import Icon from '../ui/Icon';
import type { Card } from '../../types';
import { useUpload } from '../../hooks/useUpload';
import { ogApi } from '../../api/og.api';

const AUTO_FIT_TYPES = ['note', 'todo', 'column'];

// ---- image stubs ----
function ImageStub({ tone }: { tone?: string }) {
  const scenes: Record<string, React.ReactNode> = {
    storm: (
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="g-storm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a4554"/><stop offset="0.55" stopColor="#5a6878"/><stop offset="1" stopColor="#7d8c9c"/>
        </linearGradient></defs>
        <rect width="100" height="100" fill="url(#g-storm)"/>
        <path d="M0,72 Q10,68 20,72 T40,72 T60,72 T80,72 T100,72 L100,100 L0,100 Z" fill="#2a3441" opacity="0.7"/>
        <path d="M0,80 Q15,76 30,80 T60,80 T100,80 L100,100 L0,100 Z" fill="#1d2731"/>
        <circle cx="78" cy="22" r="3" fill="#f5e6c8" opacity="0.6"/>
        <rect x="42" y="40" width="6" height="38" fill="#1a2129"/>
        <polygon points="40,40 50,40 45,30" fill="#e07a57"/>
      </svg>
    ),
    fog: (
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="g-fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9eaab4"/><stop offset="1" stopColor="#cdd5dc"/>
        </linearGradient></defs>
        <rect width="100" height="100" fill="url(#g-fog)"/>
        <ellipse cx="50" cy="62" rx="60" ry="6" fill="#fff" opacity="0.5"/>
        <ellipse cx="30" cy="70" rx="50" ry="8" fill="#fff" opacity="0.4"/>
        <rect x="46" y="20" width="8" height="50" fill="#5d6770" opacity="0.85"/>
        <polygon points="44,20 56,20 50,8" fill="#3e4750"/>
        <circle cx="50" cy="32" r="3.5" fill="#ffe39a"/>
        <circle cx="50" cy="32" r="8" fill="#ffe39a" opacity="0.3"/>
      </svg>
    ),
    lamp: (
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <defs><radialGradient id="g-lamp" cx="0.5" cy="0.5" r="0.7">
          <stop offset="0" stopColor="#fbe4a8"/><stop offset="0.5" stopColor="#c8a878"/><stop offset="1" stopColor="#5e3f1f"/>
        </radialGradient></defs>
        <rect width="100" height="100" fill="#3a2a18"/>
        <circle cx="50" cy="55" r="32" fill="url(#g-lamp)"/>
      </svg>
    ),
    rope: (
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <rect width="100" height="100" fill="#5e6e6a"/>
        {[...Array(8)].map((_,i) => (
          <ellipse key={i} cx={20+i*10} cy={50} rx="6" ry="14"
            fill={i%2?'#a8927a':'#8e7860'} stroke="#5a4838" strokeWidth="0.5"
            transform={`rotate(${i%2?15:-15} ${20+i*10} 50)`}/>
        ))}
      </svg>
    ),
    night: (
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="g-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1825"/><stop offset="0.6" stopColor="#1d2e3f"/><stop offset="1" stopColor="#0a1218"/>
        </linearGradient></defs>
        <rect width="100" height="100" fill="url(#g-night)"/>
        {[...Array(20)].map((_,i)=>(<circle key={i} cx={(i*37+13)%97} cy={(i*53+7)%55} r={(i%3)*0.4+0.3} fill="#fff" opacity={((i%5)+3)/10}/>))}
        <path d="M0,70 Q25,67 50,70 T100,70 L100,100 L0,100 Z" fill="#0a1218"/>
        <circle cx="20" cy="30" r="8" fill="#f0e4cc" opacity="0.85"/>
      </svg>
    ),
  };
  return <>{scenes[tone ?? 'fog'] ?? <div className="img-stub" style={{background:'#888'}}/>}</>;
}

// ---- connector handles ----
function ConnectorHandles({ onStart }: { onStart: (side: string) => void }) {
  return (
    <div className="card-connector-handles">
      {['top','bottom','left','right'].map(side => (
        <div key={side} className={`connector-handle ${side}`}
          onMouseDown={e=>{ e.stopPropagation(); e.preventDefault(); onStart(side); }}
        />
      ))}
    </div>
  );
}

// ---- card toolbar ----
interface ToolbarProps {
  card: Card;
  onColor: (c: string) => void;
  onChange: (updates: Partial<Card>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onOpenBoard?: () => void;
}

function CardToolbar({ card, onColor, onChange, onDelete, onDuplicate, onOpenBoard }: ToolbarProps) {
  const [popover, setPopover] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const colors = ['paper','yellow','pink','green','blue','dark'];
  const swatchColors: Record<string,string> = {
    paper:'#fbf8ef',yellow:'#faecae',pink:'#f6d3c8',green:'#d6e2c4',blue:'#c7d8de',dark:'#3a4554'
  };
  const colorable = ['note','todo','column','board'].includes(card.type);
  const tones = ['storm','fog','lamp','rope','night'];
  const palettes = ['a','b','c'];
  const toggle = (k: string) => setPopover(p => p===k ? null : k);

  // Clamp popover to viewport — flip left/up if it overflows
  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.classList.toggle('flip-left', rect.right > window.innerWidth - 8);
    el.classList.toggle('flip-up', rect.bottom > window.innerHeight - 8);
  }, [popover]);

  return (
    <div className="card-toolbar" onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
      {colorable && (
        <button className={popover==='color'?'active':''} onClick={()=>toggle('color')} title="Color">
          <span className="tool-swatch" style={{background: swatchColors[(card.color as string)||'paper']}}/>
        </button>
      )}
      {popover==='color' && (
        <div className="tool-popover" ref={popoverRef}>
          <div className="popover-label">Background</div>
          <div className="swatch-grid">
            {colors.map(c=>(
              <div key={c} className={`swatch ${((card.color as string)||'paper')===c?'on':''}`}
                style={{background:swatchColors[c]}}
                onClick={()=>{ onColor(c); setPopover(null); }}/>
            ))}
          </div>
        </div>
      )}

      {card.type==='note' && (
        <button className={popover==='align'?'active':''} onClick={()=>toggle('align')} title="Text size">
          <Icon name="text" size={14}/>
        </button>
      )}
      {popover==='align' && (
        <div className="tool-popover" ref={popoverRef}>
          <div className="popover-label">Text size</div>
          <div className="row">
            {['sm','md','lg'].map(s=>(
              <button key={s} className={`size-pill ${((card.size as string)||'md')===s?'on':''}`}
                onClick={()=>{ onChange({size:s}); setPopover(null); }}>{s.toUpperCase()}</button>
            ))}
          </div>
        </div>
      )}

      {card.type==='image' && (
        <button className={popover==='tone'?'active':''} onClick={()=>toggle('tone')} title="Replace image">
          <Icon name="image" size={14}/>
        </button>
      )}
      {popover==='tone' && (
        <div className="tool-popover" ref={popoverRef}>
          <div className="popover-label">Replace</div>
          <div className="row">
            {tones.map(t=>(
              <button key={t} className={`tone-thumb ${card.tone===t?'on':''}`}
                onClick={()=>{ onChange({tone:t}); setPopover(null); }} title={t}>
                <ImageStub tone={t}/>
              </button>
            ))}
          </div>
        </div>
      )}

      {card.type==='board' && (
        <button onClick={onOpenBoard} title="Open board"><Icon name="folderOpen" size={14}/></button>
      )}
      {card.type==='board' && (
        <button className={popover==='palette'?'active':''} onClick={()=>toggle('palette')} title="Cover">
          <Icon name="paint" size={14}/>
        </button>
      )}
      {popover==='palette' && (
        <div className="tool-popover" ref={popoverRef}>
          <div className="popover-label">Cover</div>
          <div className="row">
            {palettes.map(p=>{
              const bg = p==='b' ? 'linear-gradient(135deg,#b8cdd4,#c8d6b9)' : p==='c' ? 'linear-gradient(135deg,#f3d77c,#f0c4b8)' : 'linear-gradient(135deg,#f0c4b8,#b8cdd4)';
              return (
                <button key={p} className={`palette-thumb ${card.palette===p?'on':''}`}
                  style={{background:bg}}
                  onClick={()=>{ onChange({palette:p}); setPopover(null); }}/>
              );
            })}
          </div>
        </div>
      )}

      {colorable && <div className="sep"/>}
      <button onClick={onDuplicate} title="Duplicate"><Icon name="duplicate" size={14}/></button>
      <button onClick={onDelete} className="danger" title="Delete"><Icon name="trash" size={14}/></button>
    </div>
  );
}

// ---- card type components ----
const insertTextAtCursor = (text: string) => {
  const sel = window.getSelection();
  if (!sel?.rangeCount) return;
  const range = sel.getRangeAt(0);
  range.deleteContents();
  range.insertNode(document.createTextNode(text));
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
};

function NoteCard({ card, onUpdate }: { card: Card; onUpdate: (u: Partial<Card>) => void }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  return (
    <div className="card-note card-content" data-color={(card.color as string)||'paper'} data-size={(card.size as string)||'md'}>
      <div className="note-title" contentEditable suppressContentEditableWarning
        onMouseDown={e=>e.stopPropagation()}
        onBlur={e=>onUpdate({title:e.currentTarget.textContent||''})}
        onPaste={e=>{e.preventDefault();insertTextAtCursor(e.clipboardData.getData('text/plain'));}}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            bodyRef.current?.focus();
            const range = document.createRange();
            range.selectNodeContents(bodyRef.current!);
            range.collapse(false);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
          }
        }}
      >{(card.title as string) || undefined}</div>
      <div ref={bodyRef} className="note-body" contentEditable suppressContentEditableWarning
        onMouseDown={e=>e.stopPropagation()}
        onBlur={e=>onUpdate({body:e.currentTarget.innerText||''})}
        onPaste={e=>{
          e.preventDefault();
          const text = e.clipboardData.getData('text/plain');
          insertTextAtCursor(text);
        }}
      >{(card.body as string) || undefined}</div>
    </div>
  );
}

function ImageCard({ card, onUpdate }: { card: Card; onUpdate: (u: Partial<Card>) => void }) {
  const { upload, uploading } = useUpload();
  const fileRef = useRef<HTMLInputElement>(null);
  const imgUrl = card.url as string | undefined;

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const url = await upload(file);
    if (url) onUpdate({ url });
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  return (
    <div className="card-image card-content"
      onDragOver={e=>e.preventDefault()} onDrop={onDrop}>
      <input ref={fileRef} type="file" accept="image/*" style={{display:'none'}}
        onChange={e=>{ const f=e.target.files?.[0]; if(f) handleFile(f); e.target.value=''; }}/>
      <div className="image-area" onClick={()=>{ if(!imgUrl) fileRef.current?.click(); }}>
        {uploading ? (
          <div className="img-uploading"><Icon name="upload" size={20}/><span>Uploading…</span></div>
        ) : imgUrl ? (
          <>
            <img src={imgUrl} alt={card.label as string || ''} style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}/>
            <button className="img-replace-btn" onMouseDown={e=>e.stopPropagation()}
              onClick={e=>{e.stopPropagation(); fileRef.current?.click();}}>
              <Icon name="upload" size={12}/> Replace
            </button>
          </>
        ) : (
          <div className="img-placeholder" onClick={()=>fileRef.current?.click()}>
            <ImageStub tone={card.tone as string}/>
            <div className="img-upload-hint">
              <Icon name="upload" size={16}/>
              <span>Click or drop image</span>
            </div>
          </div>
        )}
      </div>
      {/* caption 只在有内容或 focus 时显示 */}
      <div
        className={`caption ${!(card.label as string) ? 'caption-empty' : ''}`}
        contentEditable suppressContentEditableWarning
        onMouseDown={e=>e.stopPropagation()}
        onBlur={e=>onUpdate({label:e.currentTarget.textContent||''})}
        onPaste={e=>{e.preventDefault();insertTextAtCursor(e.clipboardData.getData('text/plain'));}}
      >{(card.label as string) || undefined}</div>
    </div>
  );
}

const LINK_DEFAULT_TITLE = 'New link reference';

function LinkCard({ card, onUpdate }: { card: Card; onUpdate: (u: Partial<Card>) => void }) {
  const [urlInput, setUrlInput] = useState('');
  const [fetching, setFetching] = useState(false);
  const [editingUrl, setEditingUrl] = useState(!(card.url as string));
  const fetchedUrlRef = useRef<string>('');

  const cardUrl   = (card.url    as string) || '';
  const cardTitle = (card.title  as string) || '';
  const hasUrl    = cardUrl !== '';
  const hasTitle  = cardTitle !== '' && cardTitle !== LINK_DEFAULT_TITLE;

  useEffect(() => {
    if (!cardUrl || cardUrl === fetchedUrlRef.current) return;
    if (hasTitle) { fetchedUrlRef.current = cardUrl; return; }
    fetchedUrlRef.current = cardUrl;
    setFetching(true);
    ogApi.fetch(cardUrl)
      .then(meta => {
        onUpdate({
          title:  meta.title  || cardUrl,
          domain: meta.domain || new URL(cardUrl).hostname,
          favicon: meta.favicon || '',
          image:  meta.image  || '',
        });
      })
      .catch(() => {
        try { onUpdate({ title: new URL(cardUrl).hostname, domain: new URL(cardUrl).hostname }); } catch { /* */ }
      })
      .finally(() => setFetching(false));
  }, [cardUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setEditingUrl(!cardUrl);
  }, [cardUrl]);

  const submitUrl = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const url = /^https?:\/\//.test(trimmed) ? trimmed : 'https://' + trimmed;
    onUpdate({ url, title: '', domain: '', favicon: '', image: '' });
    setUrlInput('');
    setEditingUrl(false);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    if (text && (text.startsWith('http://') || text.startsWith('https://') || text.includes('.'))) {
      e.preventDefault();
      submitUrl(text);
    }
  };

  // ---- empty / editing-url state ----
  if (!hasUrl || editingUrl) {
    return (
      <div className="card-link card-content">
        <div className="link-url-input-wrap" onMouseDown={e => e.stopPropagation()}>
          <Icon name="link" size={14}/>
          <input
            className="link-url-input"
            placeholder="Paste a URL…"
            value={urlInput}
            onChange={e => setUrlInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') submitUrl(urlInput);
              if (e.key === 'Escape') { setEditingUrl(false); setUrlInput(''); }
            }}
            onPaste={handlePaste}
            autoFocus
          />
          {urlInput && (
            <button className="link-url-go" onClick={() => submitUrl(urlInput)}>Go</button>
          )}
        </div>
      </div>
    );
  }

  // ---- filled state ----
  const coverImg   = (card.image  as string) || '';
  const faviconUrl = (card.favicon as string) || '';
  const displayTitle  = cardTitle && cardTitle !== LINK_DEFAULT_TITLE ? cardTitle : cardUrl;
  const displayDomain = (card.domain as string) || '';

  return (
    <div className="card-link card-content">
      <div className="link-thumb">
        {fetching ? (
          <div className="link-fetching"><Icon name="search" size={16}/><span>Fetching…</span></div>
        ) : coverImg ? (
          <img src={coverImg} alt="" style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}/>
        ) : (
          <div className="link-thumb-placeholder"><Icon name="link" size={22}/></div>
        )}
      </div>
      <div className="link-meta">
        <div
          className="link-title"
          contentEditable suppressContentEditableWarning
          onMouseDown={e => e.stopPropagation()}
          onBlur={e => onUpdate({ title: e.currentTarget.textContent || '' })}
          onPaste={e=>{e.preventDefault();insertTextAtCursor(e.clipboardData.getData('text/plain'));}}
        >{displayTitle}</div>
        <div className="link-domain">
          {faviconUrl && (
            <img className="link-favicon-img" src={faviconUrl} alt=""
              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}/>
          )}
          <span>{displayDomain}</span>
        </div>
        <div className="link-actions">
          <a className="link-open" href={cardUrl} target="_blank" rel="noopener noreferrer"
            onMouseDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
            <Icon name="arrow" size={11}/> Open
          </a>
          <button className="link-edit-url" onMouseDown={e=>e.stopPropagation()}
            onClick={e=>{ e.stopPropagation(); setEditingUrl(true); setUrlInput(cardUrl); }}
            title="Change URL">
            <Icon name="edit" size={10}/>
          </button>
        </div>
      </div>
    </div>
  );
}

interface TodoItem { id: string; text: string; done: boolean; }

function TodoCard({ card, onUpdate }: { card: Card; onUpdate: (u: Partial<Card>) => void }) {
  const items = (card.items as TodoItem[]) || [];
  const containerRef = useRef<HTMLDivElement>(null);

  const toggle = (id: string) =>
    onUpdate({ items: items.map(it => it.id===id ? {...it, done:!it.done} : it) });

  const editText = (id: string, text: string) =>
    onUpdate({ items: items.map(it => it.id===id ? {...it, text} : it) });

  const addAfter = (afterId?: string) => {
    const newItem: TodoItem = { id: crypto.randomUUID(), text: '', done: false };
    let focusIdx: number;
    if (!afterId) {
      onUpdate({ items: [...items, newItem] });
      focusIdx = items.length; // last position after append
    } else {
      const idx = items.findIndex(it => it.id === afterId);
      const next = [...items];
      next.splice(idx + 1, 0, newItem);
      onUpdate({ items: next });
      focusIdx = idx + 1; // newly inserted position
    }
    setTimeout(() => {
      const all = containerRef.current?.querySelectorAll('.todo-text[contenteditable="true"]');
      (all?.[focusIdx] as HTMLElement)?.focus();
    }, 30);
  };

  const deleteItem = (id: string, focusPrev = false) => {
    const idx = items.findIndex(it => it.id === id);
    onUpdate({ items: items.filter(it => it.id !== id) });
    if (focusPrev) {
      setTimeout(() => {
        const all = containerRef.current?.querySelectorAll<HTMLElement>('.todo-text[contenteditable="true"]');
        const target = all?.[Math.max(0, idx - 1)];
        if (target) {
          target.focus();
          const range = document.createRange();
          range.selectNodeContents(target);
          range.collapse(false);
          window.getSelection()?.removeAllRanges();
          window.getSelection()?.addRange(range);
        }
      }, 30);
    }
  };

  return (
    <div ref={containerRef} className="card-todo card-content" data-color={(card.color as string)||'paper'}>
      <div className="todo-header">
        <div className="todo-title" contentEditable suppressContentEditableWarning
          onMouseDown={e=>e.stopPropagation()}
          onBlur={e=>onUpdate({title:e.currentTarget.textContent||''})}
          onPaste={e=>{e.preventDefault();insertTextAtCursor(e.clipboardData.getData('text/plain'));}}
          onKeyDown={e=>{
            if (e.key === 'Enter') {
              e.preventDefault();
              const first = containerRef.current?.querySelector<HTMLElement>('.todo-text[contenteditable="true"]');
              if (first) first.focus();
              else addAfter();
            }
            if (e.key === 'Tab') {
              e.preventDefault();
              const first = containerRef.current?.querySelector<HTMLElement>('.todo-text[contenteditable="true"]');
              if (first) first.focus();
              else addAfter();
            }
          }}
        >{(card.title as string) || undefined}</div>
        {items.length > 0 && (
          <div className="todo-progress">
            <span className={`todo-progress-count ${items.every(i=>i.done)?'all-done':''}`}>
              {items.filter(i=>i.done).length}/{items.length}
            </span>
          </div>
        )}
      </div>
      {items.length > 0 && (
        <div className="todo-progress-bar">
          <div className="todo-progress-bar-fill"
            style={{
              width: `${Math.round(items.filter(i=>i.done).length / items.length * 100)}%`,
              background: items.every(i=>i.done) ? '#2f7d5b' : undefined,
            }}
          />
        </div>
      )}
      <div className="todo-list">
        {items.map(it => (
          <div key={it.id} className={`todo-row ${it.done?'done':''}`}>
            <div className={`todo-check ${it.done?'done':''}`}
              onMouseDown={e=>e.stopPropagation()} onClick={()=>toggle(it.id)}>
              {it.done && <Icon name="check" size={11} strokeWidth={3} color="#fff"/>}
            </div>
            <div
              className="todo-text"
              contentEditable suppressContentEditableWarning
              onMouseDown={e=>e.stopPropagation()}
              onBlur={e => editText(it.id, e.currentTarget.textContent || '')}
              onPaste={e => { e.preventDefault(); insertTextAtCursor(e.clipboardData.getData('text/plain')); }}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addAfter(it.id);
                }
                if (e.key === 'Backspace' && (e.currentTarget.textContent || '') === '') {
                  e.preventDefault();
                  deleteItem(it.id, true);
                }
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const all = containerRef.current?.querySelectorAll<HTMLElement>('.todo-text[contenteditable="true"]');
                  if (!all) return;
                  const idx = Array.from(all).indexOf(e.currentTarget as HTMLElement);
                  const next = all[e.shiftKey ? idx - 1 : idx + 1];
                  if (next) next.focus();
                  else if (!e.shiftKey) addAfter(it.id);
                }
              }}
            >{it.text || undefined}</div>
            <button className="todo-delete" onMouseDown={e=>e.stopPropagation()} onClick={()=>deleteItem(it.id, true)} title="Delete item">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        ))}
      </div>
      <div className="todo-add" onMouseDown={e=>e.stopPropagation()} onClick={() => addAfter()}>
        <Icon name="plus" size={11} strokeWidth={2.5}/> Add item
      </div>
    </div>
  );
}

function ColumnChildCard({ child, onUpdate, onRemove, onDelete }: {
  child: Card;
  onUpdate: (u: Partial<Card>) => void;
  onRemove: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="col-child-card" data-type={child.type}>
      <div className="col-child-content">
        {child.type === 'note' && (
          <>
            <div className="col-child-title" contentEditable suppressContentEditableWarning
              onMouseDown={e => e.stopPropagation()}
              onBlur={e => onUpdate({ title: e.currentTarget.textContent || '' })}
              onPaste={e => { e.preventDefault(); insertTextAtCursor(e.clipboardData.getData('text/plain')); }}
            >{(child.title as string) || undefined}</div>
            <div className="col-child-body" contentEditable suppressContentEditableWarning
              onMouseDown={e => e.stopPropagation()}
              onBlur={e => onUpdate({ body: e.currentTarget.textContent || '' })}
              onPaste={e => { e.preventDefault(); insertTextAtCursor(e.clipboardData.getData('text/plain')); }}
            >{(child.body as string) || undefined}</div>
          </>
        )}
        {child.type === 'todo' && (
          <div className="col-child-title">{(child.title as string) || 'To-do'}</div>
        )}
      </div>
      <div className="col-child-actions">
        <button className="col-child-btn" title="Remove from column" onMouseDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); onRemove(); }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 14l-4-4 4-4"/><path d="M5 10h11a4 4 0 0 1 0 8h-1"/></svg>
        </button>
        <button className="col-child-btn danger" title="Delete" onMouseDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); onDelete(); }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </div>
  );
}

function ColumnCard({ card, onUpdate, childCards, onUpdateChild, onDeleteChild, onRemoveFromColumn }: {
  card: Card;
  onUpdate: (u: Partial<Card>) => void;
  childCards?: Card[];
  onUpdateChild?: (childId: string, u: Partial<Card>) => void;
  onDeleteChild?: (childId: string) => void;
  onRemoveFromColumn?: (childId: string) => void;
}) {
  const [dropOver, setDropOver] = useState(false);
  const children = childCards ?? [];

  return (
    <div
      className={`card-column card-content ${dropOver ? 'col-drop-active' : ''}`}
      data-color={(card.color as string) || 'paper'}
    >
      <div className="col-title" contentEditable suppressContentEditableWarning
        onMouseDown={e => e.stopPropagation()}
        onBlur={e => onUpdate({ title: e.currentTarget.textContent || '' })}
        onPaste={e => { e.preventDefault(); insertTextAtCursor(e.clipboardData.getData('text/plain')); }}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.currentTarget as HTMLElement).blur(); } }}
      >{(card.title as string) || undefined}</div>
      <div className="col-divider"/>
      <div
        className="col-children"
        onDragOver={e => { e.preventDefault(); e.stopPropagation(); setDropOver(true); }}
        onDragLeave={() => setDropOver(false)}
        onDrop={e => { e.stopPropagation(); setDropOver(false); }}
      >
        {children.map(child => (
          <ColumnChildCard
            key={child.id}
            child={child}
            onUpdate={u => onUpdateChild?.(child.id, u)}
            onRemove={() => onRemoveFromColumn?.(child.id)}
            onDelete={() => onDeleteChild?.(child.id)}
          />
        ))}
        {children.length === 0 && (
          <div className="col-empty-hint">Drag notes or to-dos here</div>
        )}
      </div>
    </div>
  );
}

function BoardCard({ card, onOpen, onUpdate }: { card: Card; onOpen?: ()=>void; onUpdate: (u: Partial<Card>) => void }) {
  const palette = card.palette==='b' ? 'linear-gradient(135deg,#b8cdd4,#c8d6b9)'
    : card.palette==='c' ? 'linear-gradient(135deg,#f3d77c,#f0c4b8)'
    : 'linear-gradient(135deg,#f0c4b8,#b8cdd4)';
  return (
    <div className="card-board card-content" data-color={(card.color as string)||'paper'} onDoubleClick={onOpen}>
      <div className="board-cover" style={{background:palette}}>
        <div className="mini" style={{left:8,top:8,width:30,height:18}}/>
        <div className="mini" style={{left:42,top:8,width:18,height:18}}/>
        <div className="mini" style={{left:8,top:30,width:50,height:10}}/>
        <div className="mini" style={{right:8,bottom:8,width:24,height:14}}/>
        {card.linkedBoardId && (
          <div className="board-linked-badge" title="Linked board">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          </div>
        )}
      </div>
      <div className="board-meta">
        <div className="board-icon"><Icon name="board" size={12}/></div>
        <div className="board-name" contentEditable suppressContentEditableWarning
          onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}
          onBlur={e=>onUpdate({name:e.currentTarget.textContent||''})}
          onPaste={e=>{e.preventDefault();insertTextAtCursor(e.clipboardData.getData('text/plain'));}}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();(e.currentTarget as HTMLElement).blur();}}}
        >{(card.name as string) || undefined}</div>
        {(card.count as number) > 0 && <div className="board-count">{card.count as number} items</div>}
        <button
          className="board-open-hint"
          onMouseDown={e => e.stopPropagation()}
          onClick={e => { e.stopPropagation(); onOpen?.(); }}
          title="Open board"
        ><Icon name="folderOpen" size={11}/> Open</button>
      </div>
    </div>
  );
}

// ---- main card wrapper ----
interface CardProps {
  card: Card;
  selected: boolean;
  dragging?: boolean;
  autoEdit?: boolean;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onUpdate: (updates: Partial<Card>, opts?: {skipHistory?: boolean}) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onStartDrag: (id: string, e: React.MouseEvent) => void;
  onStartResize: (id: string, e: React.MouseEvent, axis?: string) => void;
  onStartConnector: (id: string, side: string) => void;
  onOpenBoard?: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  // Column container props
  childCards?: Card[];
  onUpdateChild?: (childId: string, updates: Partial<Card>) => void;
  onDeleteChild?: (childId: string) => void;
  onRemoveFromColumn?: (childId: string) => void;
}

// Types that need the "editing shield" (text editing on double-click)
const EDITABLE_TYPES = ['note', 'todo', 'column'];

export function CardComponent({
  card, selected, dragging, autoEdit, onSelect, onUpdate, onDelete, onDuplicate,
  onStartDrag, onStartResize, onStartConnector, onOpenBoard, onContextMenu,
  childCards, onUpdateChild, onDeleteChild, onRemoveFromColumn,
}: CardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const autoFit = AUTO_FIT_TYPES.includes(card.type);
  const needsShield = EDITABLE_TYPES.includes(card.type);
  const [editing, setEditing] = useState(false);

  // 失去选中时退出编辑态
  useEffect(() => {
    if (!selected) setEditing(false);
  }, [selected]);

  // 新建卡片时自动进入编辑态
  useEffect(() => {
    if (!autoEdit || !needsShield) return;
    setEditing(true);
    setTimeout(() => {
      const el = cardRef.current?.querySelector<HTMLElement>('[contenteditable="true"]');
      if (el) {
        el.focus();
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }, 30);
  }, [autoEdit]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!autoFit || !cardRef.current) return;
    const sync = () => {
      const h = Math.ceil(cardRef.current!.offsetHeight);
      if (Math.abs(h - card.h) > 1) onUpdate({ h }, { skipHistory: true });
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(cardRef.current);
    return () => ro.disconnect();
  }, [autoFit, card.h, card.w, card.type]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.connector-handle')) return;
    if ((e.target as HTMLElement).closest('.card-toolbar')) return;
    if ((e.target as HTMLElement).closest('.card-resize')) return;
    if ((e.target as HTMLElement).closest('.todo-check')) return;
    if ((e.target as HTMLElement).closest('.link-actions')) return;
    if ((e.target as HTMLElement).closest('.img-placeholder')) return;
    const isContentEditable = !!(e.target as HTMLElement).closest('[contenteditable="true"]');
    // shield 类型：只有在 editing 状态才放行 contenteditable
    // 非 shield 类型（link/image/board）：始终放行 contenteditable
    if (isContentEditable && (!needsShield || editing)) return;
    onSelect(card.id, e);
    onStartDrag(card.id, e);
  };

  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.card-toolbar')) return;
    if ((e.target as HTMLElement).closest('.card-resize')) return;
    if (needsShield) {
      setEditing(true);
      // 找第一个可编辑区域并 focus
      setTimeout(() => {
        const el = cardRef.current?.querySelector<HTMLElement>('[contenteditable="true"]');
        if (el) { el.focus(); const range = document.createRange(); range.selectNodeContents(el); range.collapse(false); const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range); }
      }, 10);
    }
  }, [needsShield]);

  const renderContent = () => {
    switch (card.type) {
      case 'note':   return <NoteCard card={card} onUpdate={onUpdate}/>;
      case 'image':  return <ImageCard card={card} onUpdate={onUpdate}/>;
      case 'link':   return <LinkCard card={card} onUpdate={onUpdate}/>;
      case 'todo':   return <TodoCard card={card} onUpdate={onUpdate}/>;
      case 'column': return <ColumnCard card={card} onUpdate={onUpdate} childCards={childCards} onUpdateChild={onUpdateChild} onDeleteChild={onDeleteChild} onRemoveFromColumn={onRemoveFromColumn}/>;
      case 'board':  return <BoardCard card={card} onOpen={onOpenBoard} onUpdate={onUpdate}/>;
      default: return null;
    }
  };

  const style: React.CSSProperties = { left: card.x, top: card.y, width: card.w };
  if (!autoFit) style.height = card.h;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && editing) {
      setEditing(false);
      cardRef.current?.focus();
    }
  };

  return (
    <div
      ref={cardRef}
      className={`card card-${card.type} ${selected?'selected':''} ${dragging?'dragging':''} ${autoFit?'autofit':''} ${editing?'editing':''}`}
      style={style}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      onContextMenu={onContextMenu}
      onClick={e=>e.stopPropagation()}
    >
      {selected && (
        <CardToolbar
          card={card}
          onColor={c=>onUpdate({color:c})}
          onChange={onUpdate}
          onDelete={onDelete}
          onDuplicate={onDuplicate}
          onOpenBoard={onOpenBoard}
        />
      )}
      {renderContent()}
      {/* Shield: 阻止点击进入编辑，等待双击 */}
      {needsShield && !editing && (
        <div className="card-edit-shield" onDoubleClick={handleDoubleClick}/>
      )}
      <ConnectorHandles onStart={side=>{ if (!editing) onStartConnector(card.id, side); }}/>
      {!autoFit && <div className="card-resize" onMouseDown={e=>{ e.stopPropagation(); onStartResize(card.id, e); }}/>}
      {autoFit && <div className="card-resize horiz" onMouseDown={e=>{ e.stopPropagation(); onStartResize(card.id, e, 'w'); }}/>}
    </div>
  );
}

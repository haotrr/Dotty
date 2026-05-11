import Icon from '../ui/Icon';

const items = [
  { type: 'note',   icon: 'note',   label: 'Note',   key: 'N' },
  { type: 'todo',   icon: 'todo',   label: 'To-do',  key: 'T' },
  { type: 'image',  icon: 'image',  label: 'Image',  key: 'I' },
  { type: 'link',   icon: 'link',   label: 'Link',   key: 'L' },
  { type: 'column', icon: 'column', label: 'Column', key: 'C' },
  { type: 'board',  icon: 'board',  label: 'Board',  key: 'B' },
];

export default function AddToolbar({ onAdd }: { onAdd: (type: string) => void }) {
  return (
    <div className="add-toolbar">
      {items.map((it, i) => (
        <span key={it.type}>
          {i === 4 && <div className="sep"/>}
          <div
            className="item"
            draggable
            onDragStart={e => { e.dataTransfer.setData('text/card-type', it.type); e.dataTransfer.effectAllowed='copy'; }}
            onClick={() => onAdd(it.type)}
            title={`Add ${it.label.toLowerCase()} — press ${it.key} or drag to position`}
          >
            <div className="icon"><Icon name={it.icon} size={18}/></div>
            <div>{it.label}</div>
          </div>
        </span>
      ))}
    </div>
  );
}

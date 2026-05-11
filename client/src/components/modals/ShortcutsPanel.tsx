import Icon from '../ui/Icon';

interface ShortcutsPanelProps {
  open: boolean;
  onClose: () => void;
}

const sections = [
  { title: 'Canvas', items: [
    ['Space + Drag  /  Middle-click drag', 'Pan'],
    ['⌘ / Ctrl + Wheel', 'Zoom'],
    ['F', 'Fit all cards to screen'],
    ['Drag empty area', 'Marquee select'],
    ['⌘ / Ctrl + A', 'Select all'],
    ['Right-click', 'Context menu'],
  ]},
  { title: 'Add cards', items: [
    ['N', 'New note'],
    ['T', 'New to-do list'],
    ['I', 'New image'],
    ['L', 'New link'],
    ['C', 'New column'],
    ['B', 'New board'],
    ['Drag from toolbar', 'Place at position'],
  ]},
  { title: 'Cards', items: [
    ['Click', 'Select'],
    ['Shift / ⌘ + Click', 'Multi-select'],
    ['Double-click', 'Enter edit mode'],
    ['Esc (while editing)', 'Exit edit mode'],
    ['Enter (in note/title)', 'Move to body / next item'],
    ['Tab / Shift+Tab (in to-do)', 'Navigate items'],
    ['Drag corner', 'Resize'],
    ['Hover edge → drag dot', 'Connect cards'],
    ['Double-click board card', 'Open board'],
  ]},
  { title: 'Actions', items: [
    ['⌘ / Ctrl + Z', 'Undo'],
    ['⌘ / Ctrl + Shift + Z', 'Redo'],
    ['⌘ / Ctrl + D', 'Duplicate'],
    ['⌘ / Ctrl + K', 'Focus search'],
    ['Backspace / Delete', 'Delete'],
    ['Esc', 'Clear selection / close panel'],
    ['?', 'Toggle this panel'],
  ]},
];

export default function ShortcutsPanel({ open, onClose }: ShortcutsPanelProps) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal shortcuts-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Keyboard shortcuts</h2>
          <button className="modal-close" onClick={onClose}><Icon name="x" size={16}/></button>
        </div>
        <div className="modal-body">
          {sections.map(s => (
            <div key={s.title} className="kb-section">
              <div className="kb-section-title">{s.title}</div>
              <div className="kb-rows">
                {s.items.map(([k, v]) => (
                  <div key={k} className="kb-row">
                    <kbd>{k}</kbd>
                    <span>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

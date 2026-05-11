import { useState } from 'react';
import Icon from '../ui/Icon';
import type { Viewport } from '../../types';

const styles = [
  { value: 'hand',     label: 'Hand-drawn', icon: 'lineHand'     },
  { value: 'curve',    label: 'Curve',      icon: 'lineCurve'    },
  { value: 'straight', label: 'Straight',   icon: 'lineStraight' },
  { value: 'dashed',   label: 'Dashed',     icon: 'lineDashed'   },
];

interface ZoomControlProps {
  viewport: Viewport;
  setZoom: (scale: number) => void;
  lineStyle: string;
  setLineStyle: (style: string) => void;
  onFitToContent?: () => void;
  onShortcuts?: () => void;
}

export default function ZoomControl({ viewport, setZoom, lineStyle, setLineStyle, onFitToContent, onShortcuts }: ZoomControlProps) {
  const [stylesOpen, setStylesOpen] = useState(false);
  const current = styles.find(s => s.value === lineStyle) ?? styles[0];

  return (
    <div className="zoom-control">
      <div className="zoom-style" onMouseLeave={() => setStylesOpen(false)}>
        <button onClick={() => setStylesOpen(o => !o)} title="Connector style">
          <Icon name={current.icon} size={14}/>
        </button>
        {stylesOpen && (
          <div className="zoom-style-popover">
            <div className="popover-label">Connector style</div>
            {styles.map(s => (
              <div key={s.value} className={`style-row ${lineStyle===s.value?'on':''}`}
                onClick={() => { setLineStyle(s.value); setStylesOpen(false); }}>
                <Icon name={s.icon} size={14}/><span>{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ width: 1, height: 18, background: 'var(--dotty-card-border)', margin: '0 2px' }}/>
      <button onClick={() => setZoom(Math.max(0.25, viewport.scale - 0.1))} title="Zoom out (−)"><Icon name="minus" size={14}/></button>
      <div className="zoom-level" onClick={() => setZoom(1)} title="Reset to 100%" style={{cursor:'pointer'}}>
        {Math.round(viewport.scale * 100)}%
      </div>
      <button onClick={() => setZoom(Math.min(2.5, viewport.scale + 0.1))} title="Zoom in (+)"><Icon name="plus" size={14}/></button>
      {onFitToContent && (
        <>
          <div style={{ width: 1, height: 18, background: 'var(--dotty-card-border)', margin: '0 2px' }}/>
          <button onClick={onFitToContent} title="Fit all cards (F)"><Icon name="maximize" size={14}/></button>
        </>
      )}
      {onShortcuts && (
        <>
          <div style={{ width: 1, height: 18, background: 'var(--dotty-card-border)', margin: '0 2px' }}/>
          <button onClick={onShortcuts} title="Keyboard shortcuts (?)"><Icon name="help" size={14}/></button>
        </>
      )}
    </div>
  );
}

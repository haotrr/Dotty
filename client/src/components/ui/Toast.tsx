import { useState, useCallback, useEffect } from 'react';

interface ToastItem {
  id: number;
  message: string;
  type: 'default' | 'error';
}

let _counter = 0;
type ShowToastFn = (message: string, type?: 'default' | 'error') => void;
let _globalShow: ShowToastFn | null = null;

export function showToast(message: string, type: 'default' | 'error' = 'default') {
  _globalShow?.(message, type);
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const show = useCallback((message: string, type: 'default' | 'error' = 'default') => {
    const id = ++_counter;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  }, []);

  useEffect(() => {
    _globalShow = show;
    return () => { _globalShow = null; };
  }, [show]);

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}

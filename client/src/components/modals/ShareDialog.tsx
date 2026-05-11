import { useState, useEffect } from 'react';
import Icon from '../ui/Icon';
import { shareApi } from '../../api/share.api';

interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  boardName: string;
  boardId: string;
}

export default function ShareDialog({ open, onClose, boardName, boardId }: ShareDialogProps) {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setToken(null);
  }, [open, boardId]);

  const enable = async () => {
    setLoading(true);
    try {
      const res = await shareApi.enable(boardId);
      setToken(res.token);
    } finally {
      setLoading(false);
    }
  };

  const disable = async () => {
    setLoading(true);
    try {
      await shareApi.disable(boardId);
      setToken(null);
    } finally {
      setLoading(false);
    }
  };

  const shareLink = token ? `${window.location.origin}/share/${token}` : null;

  const copy = () => {
    if (!shareLink) return;
    navigator.clipboard.writeText(shareLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  };

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal share-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Share "{boardName}"</h2>
          <button className="modal-close" onClick={onClose}><Icon name="x" size={16}/></button>
        </div>
        <div className="modal-body">
          <div className="share-section-label">Share by link</div>

          {!token ? (
            <div className="share-disabled">
              <Icon name="lock" size={32}/>
              <p>This board is private. Enable link sharing to let anyone view it.</p>
              <button className="share-enable-btn" onClick={enable} disabled={loading}>
                {loading ? 'Enabling…' : 'Enable link sharing'}
              </button>
            </div>
          ) : (
            <>
              <div className="share-link-row">
                <div className="share-link"><Icon name="link" size={14}/><span>{shareLink}</span></div>
                <button className="share-copy" onClick={copy}>
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <div className="share-link-note">Anyone with the link can view this board (read-only).</div>
              <button className="share-disable-btn" onClick={disable} disabled={loading}>
                {loading ? 'Revoking…' : 'Revoke link'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

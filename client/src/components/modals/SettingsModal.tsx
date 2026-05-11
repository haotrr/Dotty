import { useState } from 'react';
import Icon from '../ui/Icon';
import type { Workspace, User } from '../../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  workspace: Workspace;
  user: User;
  onRenameWorkspace: (name: string) => Promise<void>;
  onLogout: () => void;
  theme: string;
  onThemeChange: (theme: string) => void;
}

const THEMES = [
  { value: '',      label: 'Cream',  swatch: '#f5f1e8' },
  { value: 'dark',  label: 'Dark',   swatch: '#1f2429' },
  { value: 'white', label: 'White',  swatch: '#ffffff' },
];

export default function SettingsModal({
  open, onClose, workspace, user, onRenameWorkspace, onLogout, theme, onThemeChange,
}: SettingsModalProps) {
  const [wsName, setWsName] = useState(workspace.name);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<'workspace' | 'account'>('workspace');

  if (!open) return null;

  const saveWorkspace = async () => {
    if (!wsName.trim() || wsName === workspace.name) return;
    setSaving(true);
    try {
      await onRenameWorkspace(wsName.trim());
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal settings-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Settings</h2>
          <button className="modal-close" onClick={onClose}><Icon name="x" size={16}/></button>
        </div>

        <div className="settings-layout">
          {/* sidebar nav */}
          <div className="settings-nav">
            <button
              className={`settings-nav-item ${tab === 'workspace' ? 'active' : ''}`}
              onClick={() => setTab('workspace')}
            >
              <Icon name="settings" size={14}/> Workspace
            </button>
            <button
              className={`settings-nav-item ${tab === 'account' ? 'active' : ''}`}
              onClick={() => setTab('account')}
            >
              <Icon name="user" size={14}/> Account
            </button>
          </div>

          {/* content */}
          <div className="settings-content">
            {tab === 'workspace' && (
              <div className="settings-section">
                <div className="settings-section-title">Workspace</div>

                <div className="settings-field">
                  <label>Workspace name</label>
                  <div className="settings-input-row">
                    <input
                      className="settings-input"
                      value={wsName}
                      onChange={e => setWsName(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') saveWorkspace(); }}
                      placeholder="My Workspace"
                    />
                    <button
                      className="settings-save-btn"
                      onClick={saveWorkspace}
                      disabled={saving || !wsName.trim() || wsName === workspace.name}
                    >
                      {saving ? 'Saving…' : saved ? '✓ Saved' : 'Save'}
                    </button>
                  </div>
                </div>

                <div className="settings-field">
                  <label>Plan</label>
                  <div className="settings-plan-badge">{workspace.plan}</div>
                </div>

                <div className="settings-divider"/>
                <div className="settings-section-title">Appearance</div>

                <div className="settings-field">
                  <label>Canvas theme</label>
                  <div className="settings-theme-row">
                    {THEMES.map(t => (
                      <button
                        key={t.value}
                        className={`settings-theme-btn ${theme === t.value ? 'active' : ''}`}
                        onClick={() => onThemeChange(t.value)}
                      >
                        <span className="settings-theme-swatch" style={{ background: t.swatch }}/>
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'account' && (
              <div className="settings-section">
                <div className="settings-section-title">Account</div>

                <div className="settings-field">
                  <label>Name</label>
                  <div className="settings-value">{user.name}</div>
                </div>

                <div className="settings-field">
                  <label>Email</label>
                  <div className="settings-value">{user.email}</div>
                </div>

                <div className="settings-divider"/>

                <button className="settings-logout-btn" onClick={() => { onLogout(); onClose(); }}>
                  <Icon name="logout" size={14}/> Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

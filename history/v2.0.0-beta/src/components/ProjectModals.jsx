import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, HelpCircle, FolderPlus, FolderOpen, Check, Loader2, X,
} from 'lucide-react';
import { Modal } from './ui';

export function ConfirmModal({ modal, onClose }) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (!modal.onConfirm) { onClose(); return; }
    setBusy(true);
    try {
      await modal.onConfirm();
      onClose();
    } catch (e) {
      setBusy(false);
    }
  };
  const Icon = modal.icon || (modal.danger ? AlertTriangle : HelpCircle);
  return (
    <Modal
      title={modal.title || '请确认'}
      icon={Icon}
      danger={modal.danger}
      size="sm"
      onClose={busy ? undefined : onClose}
      closeDisabled={busy}
      footer={(
        <>
          <button className="btn" onClick={onClose} disabled={busy}>{modal.cancelText || '取消'}</button>
          <button className={`btn ${modal.danger ? 'danger' : 'primary'}`} onClick={confirm} disabled={busy}>
            {busy && <span className="btn-spin" />} {modal.confirmText || '确定'}
          </button>
        </>
      )}
    >
      <div className="confirm-msg">{modal.message}</div>
    </Modal>
  );
}

export function PromptModal({ modal, onClose }) {
  const [value, setValue] = useState(modal.defaultValue || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!inputRef.current) return;
      inputRef.current.focus();
      const dot = String(modal.defaultValue || '').lastIndexOf('.');
      if (dot > 0) inputRef.current.setSelectionRange(0, dot);
      else inputRef.current.select();
    }, 30);
    return () => clearTimeout(t);
  }, []);

  const submit = async () => {
    const v = value.trim();
    if (!v) { setError('内容不能为空'); return; }
    if (modal.validate) {
      const err = modal.validate(v);
      if (err) { setError(err); return; }
    }
    setBusy(true);
    try {
      await modal.onSubmit(v);
      onClose();
    } catch (e) {
      setError(e.message || String(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={modal.title || '输入'}
      icon={modal.icon || FolderPlus}
      size="sm"
      onClose={busy ? undefined : onClose}
      closeDisabled={busy}
      footer={(
        <>
          <button className="btn" onClick={onClose} disabled={busy}>取消</button>
          <button className="btn primary" onClick={submit} disabled={busy}>
            {busy && <span className="btn-spin" />} {modal.confirmText || '确定'}
          </button>
        </>
      )}
    >
      {modal.label && <div className="field-label">{modal.label}</div>}
      <input
        ref={inputRef}
        className="input"
        value={value}
        placeholder={modal.placeholder || ''}
        onChange={(e) => { setValue(e.target.value); setError(''); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }}
        spellCheck={false}
      />
      {error && <div className="form-error">{error}</div>}
      {modal.hint && <div className="field-hint">{modal.hint}</div>}
    </Modal>
  );
}

export function UnsavedModal({ modal, onClose }) {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const ok = await modal.onSave();
      if (ok !== false) onClose();
      else setBusy(false);
    } catch (e) {
      setBusy(false);
    }
  };
  return (
    <Modal
      title="有未保存的更改"
      icon={AlertTriangle}
      size="sm"
      onClose={busy ? undefined : onClose}
      closeDisabled={busy}
      footer={(
        <>
          <button className="btn" onClick={onClose} disabled={busy}>取消</button>
          <button className="btn danger" onClick={() => { onClose(); modal.onDiscard && modal.onDiscard(); }} disabled={busy}>不保存</button>
          <button className="btn primary" onClick={save} disabled={busy}>{busy && <span className="btn-spin" />} 保存</button>
        </>
      )}
    >
      <div className="confirm-msg">
        文件 <b>{modal.name}</b> 已被修改，关闭前是否保存？
      </div>
    </Modal>
  );
}

export function ExitConfirmModal({ count, onCancel, onExitNoSave, onSaveExit }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title="退出 MicroPilot"
      icon={AlertTriangle}
      danger
      size="sm"
      onClose={busy ? undefined : onCancel}
      closeDisabled={busy}
      footer={(
        <>
          <button className="btn" onClick={onCancel} disabled={busy}>取消</button>
          <button className="btn danger" onClick={onExitNoSave} disabled={busy}>不保存直接退出</button>
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await onSaveExit();
              if (!ok) setBusy(false);
            }}
          >
            {busy && <span className="btn-spin" />} 保存全部并退出
          </button>
        </>
      )}
    >
      <div className="confirm-msg">
        还有 <b>{count}</b> 个文件未保存，直接退出将丢失这些更改。
      </div>
    </Modal>
  );
}

export function NewProjectModal({ templates, defaultParent, initialTemplate, onPickParent, onCreate, onClose }) {
  const [templateId, setTemplateId] = useState(initialTemplate || (templates[0] && templates[0].id) || 'blink');
  const [name, setName] = useState('');
  const [parentDir, setParentDir] = useState(defaultParent || '');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const nameRef = useRef(null);

  useEffect(() => {
    if (initialTemplate) setTemplateId(initialTemplate);
  }, [initialTemplate]);

  useEffect(() => {
    if (!name) setName(`${templateId}_project`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]);

  useEffect(() => {
    const t = setTimeout(() => { if (nameRef.current) { nameRef.current.focus(); nameRef.current.select(); } }, 40);
    return () => clearTimeout(t);
  }, []);

  const pick = async () => {
    const dir = await onPickParent();
    if (dir) setParentDir(dir);
  };

  const create = async () => {
    const n = name.trim();
    if (!n) { setError('请输入项目名称'); return; }
    if (/[\\/:*?"<>|]/.test(n)) { setError('项目名称不能包含 \\ / : * ? " < > | 等字符'); return; }
    setError('');
    setCreating(true);
    try {
      await onCreate({ templateId, name: n, parentDir: parentDir.trim() || undefined });
      onClose();
    } catch (e) {
      setError(e.message || String(e));
      setCreating(false);
    }
  };

  const tpl = templates.find((t) => t.id === templateId);

  return (
    <Modal
      title="新建项目"
      icon={FolderPlus}
      size="lg"
      onClose={creating ? undefined : onClose}
      closeDisabled={creating}
      footer={(
        <>
          <span className="foot-left">{parentDir ? `将创建于 ${parentDir}\\${name.trim() || '…'}` : `将创建于 文档\\MicroPilotProjects\\${name.trim() || '…'}`}</span>
          <button className="btn" onClick={onClose} disabled={creating}>取消</button>
          <button className="btn primary" onClick={create} disabled={creating}>
            {creating ? <span className="btn-spin" /> : <Check size={14} />} {creating ? '正在创建…' : '创建项目'}
          </button>
        </>
      )}
    >
      <div className="field-label">选择模板</div>
      <div className="tpl-grid">
        {templates.map((t) => (
          <button
            key={t.id}
            className={`tpl-card ${templateId === t.id ? 'active' : ''}`}
            style={{ '--tpl-color': t.color }}
            onClick={() => setTemplateId(t.id)}
            disabled={creating}
          >
            <div className="tpl-card-top">
              <span className="tpl-dot" />
              <b>{t.name}</b>
              {templateId === t.id && <Check size={14} className="tpl-check" />}
            </div>
            <div className="tpl-tag">{t.tagline}</div>
            <div className="tpl-desc">{t.description}</div>
            <div className="tpl-files">{t.files.map((f) => <span key={f}>{f}</span>)}</div>
          </button>
        ))}
      </div>
      <div className="form-row" style={{ marginTop: 16 }}>
        <div>
          <div className="field-label">项目名称</div>
          <input
            ref={nameRef}
            className="input"
            value={name}
            onChange={(e) => { setName(e.target.value); setError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') create(); }}
            placeholder="例如 my_first_project"
            disabled={creating}
            spellCheck={false}
          />
        </div>
        <div>
          <div className="field-label">保存位置</div>
          <div className="row-gap">
            <input className="input mono" value={parentDir} placeholder="默认：文档\\MicroPilotProjects" onChange={(e) => setParentDir(e.target.value)} disabled={creating} spellCheck={false} />
            <button className="btn" onClick={pick} disabled={creating}><FolderOpen size={13} /> 选择</button>
          </div>
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}
      {tpl && (
        <div className="callout" style={{ marginTop: 14 }}>
          <Check size={15} />
          <div>
            将创建模板 <b>{tpl.name}</b>，包含 {tpl.files.join('、')}，创建完成后自动打开入口文件 <code>{tpl.entry}</code>。
          </div>
        </div>
      )}
      {creating && (
        <div className="creating-row"><Loader2 size={14} className="spin" /> 正在创建项目目录并写入模板文件…</div>
      )}
    </Modal>
  );
}

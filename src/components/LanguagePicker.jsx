import React, { useState } from 'react';
import { BookOpen, Check, ChevronRight } from '../lib/icons';
import { LOCALES, t, setLocale } from '../i18n';

// First-run language chooser. Shown before the main workbench until a language is picked.
export default function LanguagePicker({ onPick }) {
  const [selected, setSelected] = useState('zh-CN');
  const choose = (id) => {
    setSelected(id);
    setLocale(id);
  };
  const confirm = () => {
    setLocale(selected);
    if (onPick) onPick(selected);
  };
  return (
    <div className="lang-picker" role="dialog" aria-label="language">
      <div className="lp-card">
        <div className="lp-head">
          <div className="lp-icon"><BookOpen size={22} /></div>
          <div>
            <h1>{t('选择界面语言')}</h1>
            <p>{t('选择界面语言，之后可随时在设置中更改')}</p>
          </div>
        </div>
        <div className="lp-grid">
          {LOCALES.map((l) => (
            <button
              key={l.id}
              className={`lp-item ${selected === l.id ? 'active' : ''}`}
              onClick={() => choose(l.id)}
              onDoubleClick={confirm}
              data-lang={l.id}
            >
              <span className="lp-short">{l.short}</span>
              <span className="lp-name">{l.name}</span>
              {selected === l.id && <Check size={14} className="lp-check" />}
            </button>
          ))}
        </div>
        <div className="lp-foot">
          <span className="lp-hint">{t('启动闪屏与所有界面都会使用所选语言')}</span>
          <button className="btn primary" onClick={confirm} data-lang-confirm>
            {t('继续')} <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

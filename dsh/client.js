// DSH browser-side settings panel for AI HitRate Booster.
window.__ModuleLoader__.load({
  id: '@sususgh/dsh-ai-hitrate-booster',
  factory: (require) => {
    const React = require('react');
    const h = React.createElement;
    const KEY = 'dsh.ai-hitrate-booster.settings.v1';
    const LOG_KEY = 'dsh.ai-hitrate-booster.diagnostics.v1';
    const LIMIT = 200;

    const defaults = { enabled: true, mode: 'balanced', showHints: true, language: 'zh' };
    const redact = value => String(value ?? '')
      .replace(/(api[_-]?key|token|authorization|password|secret)(\\s*[:=]\\s*)[^\\s,;]+/ig, '$1$2[REDACTED]')
      .replace(/([?&](?:token|key|secret|code)=)[^&\\s]+/ig, '$1[REDACTED]')
      .slice(0, 3000);
    function readSettings() {
      try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
      catch { return { ...defaults }; }
    }
    function readLogs() {
      try { const x = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(x) ? x.slice(-LIMIT) : []; }
      catch { return []; }
    }
    function log(level, code, message, detail = '') {
      const rows = readLogs();
      rows.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2), time: new Date().toISOString(), level, code, message: redact(message), detail: redact(detail) });
      try { localStorage.setItem(LOG_KEY, JSON.stringify(rows.slice(-LIMIT))); } catch {}
      try { window.dispatchEvent(new Event('dsh:hitrate:logs')); } catch {}
    }
    function Panel() {
      const [settings, setSettings] = React.useState(readSettings);
      const [logs, setLogs] = React.useState(readLogs);
      const [notice, setNotice] = React.useState('');
      const labels = settings.language === 'zh'
        ? { title: 'AI 命中率增强器', sub: '意图分析 · 深度复杂任务规划 · 模型建议 · 检索规划 · 答案预检', enabled: '启用增强工具提示', mode: '策略模式', balanced: '均衡', precision: '精确', hints: '显示功能边界提示', save: '保存设置', saved: '设置已保存在本机', diagnostics: '错误记录器', export: '导出日志 JSON', clear: '清空日志', empty: '暂无错误记录', note: '重要说明', noteText: '当前版本通过 DSH 工具提供请求准备、模型目录、答案预检和计数功能。它不会自动拦截所有聊天请求，也不会擅自切换模型。深度任务工具提供分阶段计划和质量门禁，不保证准确率百分比；3D 建模仍需连接实际建模引擎。RAG 需要你配置检索后端；答案预检不是事实核查。', count: '条记录', lang: '界面语言' }
        : { title: 'AI HitRate Booster', sub: 'Intent analysis · deep task planning · model suggestions · retrieval planning · answer pre-check', enabled: 'Enable enhancement tool guidance', mode: 'Strategy', balanced: 'Balanced', precision: 'Precision', hints: 'Show capability boundary notices', save: 'Save settings', saved: 'Settings saved locally', diagnostics: 'Diagnostics', export: 'Export logs JSON', clear: 'Clear logs', empty: 'No error records', note: 'Important', noteText: 'This release exposes request preparation, model inventory, answer pre-check and counters as DSH tools. It does not intercept every chat request or switch models automatically. Deep-task planning adds checkpoints and quality gates but does not guarantee accuracy or create geometry; connect a modeling engine for actual 3D work. RAG requires a configured retrieval backend; answer pre-check is not fact-checking.', count: ' records', lang: 'Language' };
      const update = patch => setSettings(current => ({ ...current, ...patch }));
      const save = () => {
        try { localStorage.setItem(KEY, JSON.stringify(settings)); setNotice(labels.saved); }
        catch (e) { log('error', 'SETTINGS_SAVE_FAILED', e.message || String(e)); setNotice('Save failed: ' + (e.message || String(e))); }
      };
      const exportLogs = () => {
        try {
          const blob = new Blob([JSON.stringify(readLogs(), null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a'); a.href = url; a.download = 'dsh-ai-hitrate-diagnostics.json'; a.click(); URL.revokeObjectURL(url);
        } catch (e) { log('error', 'LOG_EXPORT_FAILED', e.message || String(e)); }
      };
      const clear = () => { try { localStorage.removeItem(LOG_KEY); setLogs([]); } catch (e) { log('error', 'LOG_CLEAR_FAILED', e.message || String(e)); } };
      React.useEffect(() => {
        const refresh = () => setLogs(readLogs());
        const onError = e => log('error', 'UI_UNCAUGHT_ERROR', e.message || 'Uncaught UI error', e.error?.stack || '');
        const onReject = e => log('error', 'UI_UNHANDLED_REJECTION', e.reason?.message || String(e.reason || 'Unhandled rejection'), e.reason?.stack || '');
        window.addEventListener('dsh:hitrate:logs', refresh);
        window.addEventListener('error', onError);
        window.addEventListener('unhandledrejection', onReject);
        return () => {
          window.removeEventListener('dsh:hitrate:logs', refresh);
          window.removeEventListener('error', onError);
          window.removeEventListener('unhandledrejection', onReject);
        };
      }, []);
      const card = { border: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.2))', borderRadius: 12, padding: 14 };
      const button = { borderRadius: 8, padding: '8px 12px', cursor: 'pointer' };
      return h('section', { style: { display: 'flex', flexDirection: 'column', gap: 14, color: 'var(--dsw-alias-label-primary, inherit)', width: '100%' } },
        h('header', { style: { display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 } },
          h('div', null, h('div', { style: { fontWeight: 750, fontSize: 18 } }, labels.title), h('div', { style: { fontSize: 12, opacity: .7, marginTop: 4 } }, labels.sub), h('div', { style: { fontSize: 11, opacity: .6, marginTop: 4 } }, 'v1.1.0')),
          h('label', { style: { fontSize: 12 } }, labels.lang + ' ', h('select', { value: settings.language, onChange: e => update({ language: e.target.value }) }, h('option', { value: 'zh' }, '简体中文'), h('option', { value: 'en' }, 'English')))
        ),
        h('div', { style: card },
          h('label', { style: { display: 'flex', gap: 9, alignItems: 'center', marginBottom: 13 } }, h('input', { type: 'checkbox', checked: settings.enabled, onChange: e => update({ enabled: e.target.checked }) }), labels.enabled),
          h('div', { style: { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' } },
            h('span', { style: { fontSize: 13 } }, labels.mode),
            h('select', { value: settings.mode, onChange: e => update({ mode: e.target.value }) }, h('option', { value: 'balanced' }, labels.balanced), h('option', { value: 'precision' }, labels.precision))
          ),
          h('label', { style: { display: 'flex', gap: 9, alignItems: 'center', marginTop: 13, fontSize: 13 } }, h('input', { type: 'checkbox', checked: settings.showHints, onChange: e => update({ showHints: e.target.checked }) }), labels.hints),
          h('div', { style: { marginTop: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' } }, h('button', { type: 'button', style: button, onClick: save }, labels.save), notice ? h('span', { role: 'status', style: { fontSize: 12, opacity: .75 } }, notice) : null)
        ),
        settings.showHints ? h('div', { style: { ...card, background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,.05))' } }, h('div', { style: { fontWeight: 700, fontSize: 13, marginBottom: 6 } }, labels.note), h('div', { style: { fontSize: 12, lineHeight: 1.7, opacity: .8 } }, labels.noteText)) : null,
        h('div', { style: card },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' } },
            h('strong', { style: { fontSize: 14 } }, labels.diagnostics + ' · ' + logs.length + labels.count),
            h('div', { style: { display: 'flex', gap: 7, flexWrap: 'wrap' } }, h('button', { type: 'button', style: button, onClick: exportLogs }, labels.export), h('button', { type: 'button', style: button, onClick: clear, disabled: logs.length === 0 }, labels.clear))
          ),
          h('p', { style: { fontSize: 11, opacity: .7, lineHeight: 1.6 } }, 'Logs are stored locally in this DSH browser profile. Up to 200 entries. API keys and common token fields are redacted before storage. Review the exported file before sharing.'),
          logs.length ? h('div', { style: { maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7 } }, ...logs.slice().reverse().slice(0, 30).map(row => h('div', { key: row.id, style: { padding: 9, borderRadius: 8, background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,.06))', fontSize: 11, overflowWrap: 'anywhere' } }, h('strong', null, '[' + row.level + '] ' + row.code + ' · ' + row.time), h('div', null, row.message), row.detail ? h('pre', { style: { whiteSpace: 'pre-wrap' } }, row.detail) : null))) : h('div', { style: { fontSize: 12, opacity: .65 } }, labels.empty)
        ),
        h('a', { href: 'https://github.com/sususgh/DSH-AI-HitRate-Booster', target: '_blank', rel: 'noreferrer', style: { fontSize: 12, color: 'var(--dsw-alias-label-link, #4b91d1)', textDecoration: 'none' } }, 'GitHub · DSH-AI-HitRate-Booster ↗')
      );
    }
    function apply(ctx) {
      ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config',
        key: '@sususgh/dsh-ai-hitrate-booster'
      }, ({ view }) => view === 'summary'
        ? h('span', null, 'AI HitRate Booster · request guidance and diagnostics')
        : h(Panel)
      ));
    }
    return { inject: ['slots'], apply };
  }
});

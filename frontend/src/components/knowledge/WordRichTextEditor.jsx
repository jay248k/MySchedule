import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Indent,
  Outdent,
  Highlighter,
  Link2,
  Table as TableIcon,
  Quote,
  Code2,
  Minus,
  RemoveFormatting,
  Subscript,
  Superscript,
} from 'lucide-react';
import '../../styles/components/word-editor.css';

const TEXT_COLORS = [
  '#F8FAFC', '#CBD5E1', '#94A3B8', '#0F172A',
  '#EF4444', '#F97316', '#F59E0B', '#EAB308',
  '#10B981', '#14B8A6', '#06B6D4', '#3B82F6',
  '#6366F1', '#8B5CF6', '#EC4899', '#F43F5E',
];

const HIGHLIGHT_COLORS = [
  'transparent', '#FEF08A', '#FDE047', '#FDBA74',
  '#FCA5A5', '#F9A8D4', '#D8B4FE', '#93C5FD',
  '#67E8F9', '#6EE7B7', '#BEF264', '#334155',
  '#1E3A8A', '#064E3B', '#7C2D12', '#701A75',
];

const FONT_FAMILIES = [
  { label: 'Default (Sans)', value: 'inherit' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
  { label: 'Courier / Mono', value: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
];

const FONT_SIZES = [
  { label: '12px', cmdValue: '2' },
  { label: '14px', cmdValue: '3' },
  { label: '16px', cmdValue: '4' },
  { label: '18px', cmdValue: '5' },
  { label: '24px', cmdValue: '6' },
  { label: '32px', cmdValue: '7' },
];

export function isHtmlContent(text) {
  if (!text || typeof text !== 'string') return false;
  return /<\/?[a-z][\s\S]*>/i.test(text);
}

export function stripHtmlToText(html) {
  if (!html || typeof html !== 'string') return '';
  if (!isHtmlContent(html)) return html;
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeLessonHtml(html) {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');
}

function plainTextToInitialHtml(text) {
  if (!text) return '';
  if (isHtmlContent(text)) return text;
  return text
    .split('\n')
    .map((line) => {
      const escaped = line
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      return `<p>${escaped || '<br>'}</p>`;
    })
    .join('');
}

export function WordRichTextEditor({
  value,
  onChange,
  placeholder = 'Start writing your lesson notes, guides, formatted lists, tables, and highlights...',
}) {
  const editorRef = useRef(null);
  const savedRangeRef = useRef(null);
  const isInternalChangeRef = useRef(false);

  const [textColor, setTextColor] = useState('#3B82F6');
  const [highlightColor, setHighlightColor] = useState('#FEF08A');
  const [openPopover, setOpenPopover] = useState(null); // 'textColor' | 'bgColor' | 'link' | 'table' | null
  const [linkUrl, setLinkUrl] = useState('https://');
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [activeFormats, setActiveFormats] = useState({});

  // Sync external initial value when switching lessons
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (isInternalChangeRef.current) {
      isInternalChangeRef.current = false;
      return;
    }
    const nextHtml = plainTextToInitialHtml(value || '');
    if (el.innerHTML !== nextHtml) {
      el.innerHTML = nextHtml;
    }
  }, [value]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }
  };

  const restoreSelection = () => {
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const refreshActiveFormats = useCallback(() => {
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
        subscript: document.queryCommandState('subscript'),
        superscript: document.queryCommandState('superscript'),
        justifyLeft: document.queryCommandState('justifyLeft'),
        justifyCenter: document.queryCommandState('justifyCenter'),
        justifyRight: document.queryCommandState('justifyRight'),
        justifyFull: document.queryCommandState('justifyFull'),
        insertUnorderedList: document.queryCommandState('insertUnorderedList'),
        insertOrderedList: document.queryCommandState('insertOrderedList'),
      });
    } catch {
      // Ignore queryCommandState errors in detached DOM
    }
  }, []);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    isInternalChangeRef.current = true;
    onChange(el.innerHTML);
    refreshActiveFormats();
  };

  const execCmd = (command, arg = null) => {
    editorRef.current?.focus();
    restoreSelection();
    try {
      document.execCommand('styleWithCSS', false, true);
    } catch {
      // Ignore if unsupported
    }
    document.execCommand(command, false, arg);
    saveSelection();
    emitChange();
  };

  const handleApplyTextColor = (color) => {
    setTextColor(color);
    execCmd('foreColor', color);
    setOpenPopover(null);
  };

  const handleApplyHighlight = (color) => {
    setHighlightColor(color);
    execCmd('hiliteColor', color);
    setOpenPopover(null);
  };

  const handleInsertLink = () => {
    if (!linkUrl.trim()) return;
    execCmd('createLink', linkUrl.trim());
    setOpenPopover(null);
    setLinkUrl('https://');
  };

  const handleInsertTable = () => {
    const rows = Math.max(1, Math.min(12, Number(tableRows) || 3));
    const cols = Math.max(1, Math.min(8, Number(tableCols) || 3));
    let html = '<table><thead><tr>';
    for (let c = 0; c < cols; c++) {
      html += `<th>Header ${c + 1}</th>`;
    }
    html += '</tr></thead><tbody>';
    for (let r = 0; r < rows - 1; r++) {
      html += '<tr>';
      for (let c = 0; c < cols; c++) {
        html += '<td>Cell</td>';
      }
      html += '</tr>';
    }
    html += '</tbody></table><p><br></p>';
    execCmd('insertHTML', html);
    setOpenPopover(null);
  };

  const handleInsertCallout = () => {
    execCmd(
      'insertHTML',
      '<blockquote><strong>Note:</strong> Write key takeaway or protocol here.</blockquote><p><br></p>'
    );
  };

  const plainText = stripHtmlToText(value || '');
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const charCount = plainText.length;
  const readMins = Math.max(1, Math.ceil(wordCount / 200));

  return (
    <div className="word-editor-shell">
      {/* Microsoft Word-style Ribbon Toolbar */}
      <div className="word-toolbar" onMouseDown={(e) => {
        if (e.target.tagName !== 'SELECT' && e.target.tagName !== 'INPUT') {
          saveSelection();
        }
      }}>
        {/* Undo / Redo */}
        <div className="word-toolbar-group">
          <button type="button" className="word-tool-btn" onClick={() => execCmd('undo')} title="Undo (Ctrl+Z)">
            <Undo2 size={15} />
          </button>
          <button type="button" className="word-tool-btn" onClick={() => execCmd('redo')} title="Redo (Ctrl+Y)">
            <Redo2 size={15} />
          </button>
        </div>

        {/* Heading, Font Family, Font Size */}
        <div className="word-toolbar-group">
          <select
            className="word-select"
            defaultValue="P"
            onChange={(e) => execCmd('formatBlock', e.target.value)}
            title="Paragraph Style"
          >
            <option value="P">Normal Text</option>
            <option value="H1">Heading 1</option>
            <option value="H2">Heading 2</option>
            <option value="H3">Heading 3</option>
            <option value="PRE">Code Block</option>
          </select>

          <select
            className="word-select"
            defaultValue="inherit"
            onChange={(e) => execCmd('fontName', e.target.value)}
            title="Font Family"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.label} value={f.value}>{f.label}</option>
            ))}
          </select>

          <select
            className="word-select"
            defaultValue="3"
            onChange={(e) => execCmd('fontSize', e.target.value)}
            title="Font Size"
          >
            {FONT_SIZES.map((s) => (
              <option key={s.label} value={s.cmdValue}>{s.label}</option>
            ))}
          </select>
        </div>

        {/* Bold, Italic, Underline, Strike, Sub/Sup */}
        <div className="word-toolbar-group">
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.bold ? 'is-active' : ''}`}
            onClick={() => execCmd('bold')}
            title="Bold (Ctrl+B)"
          >
            <Bold size={15} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.italic ? 'is-active' : ''}`}
            onClick={() => execCmd('italic')}
            title="Italic (Ctrl+I)"
          >
            <Italic size={15} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.underline ? 'is-active' : ''}`}
            onClick={() => execCmd('underline')}
            title="Underline (Ctrl+U)"
          >
            <Underline size={15} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.strikeThrough ? 'is-active' : ''}`}
            onClick={() => execCmd('strikeThrough')}
            title="Strikethrough"
          >
            <Strikethrough size={15} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.subscript ? 'is-active' : ''}`}
            onClick={() => execCmd('subscript')}
            title="Subscript"
          >
            <Subscript size={14} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.superscript ? 'is-active' : ''}`}
            onClick={() => execCmd('superscript')}
            title="Superscript"
          >
            <Superscript size={14} />
          </button>
        </div>

        {/* Font Color & Highlight Color */}
        <div className="word-toolbar-group">
          <div className="word-color-btn-wrap">
            <button
              type="button"
              className="word-tool-btn"
              onClick={() => setOpenPopover((p) => (p === 'textColor' ? null : 'textColor'))}
              title="Font Color"
            >
              <div className="word-color-indicator">
                <span style={{ fontSize: '0.82rem', fontWeight: 900 }}>A</span>
                <span className="word-color-bar" style={{ background: textColor }} />
              </div>
            </button>

            {openPopover === 'textColor' && (
              <div className="word-popover" onMouseDown={(e) => e.stopPropagation()}>
                <div className="word-popover-title">
                  <span>Font Color</span>
                </div>
                <div className="word-swatch-grid">
                  {TEXT_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      className="word-swatch"
                      style={{ background: col }}
                      onClick={() => handleApplyTextColor(col)}
                      title={col}
                    />
                  ))}
                </div>
                <div className="word-popover-footer">
                  <label className="word-custom-color-label">
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => handleApplyTextColor(e.target.value)}
                      className="word-custom-color-input"
                    />
                    <span>Custom</span>
                  </label>
                  <button
                    type="button"
                    className="word-clear-color-btn"
                    onClick={() => handleApplyTextColor('inherit')}
                  >
                    Default
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="word-color-btn-wrap">
            <button
              type="button"
              className="word-tool-btn"
              onClick={() => setOpenPopover((p) => (p === 'bgColor' ? null : 'bgColor'))}
              title="Text Highlight / Background Color"
            >
              <div className="word-color-indicator">
                <Highlighter size={13} />
                <span
                  className="word-color-bar"
                  style={{ background: highlightColor === 'transparent' ? '#64748B' : highlightColor }}
                />
              </div>
            </button>

            {openPopover === 'bgColor' && (
              <div className="word-popover" onMouseDown={(e) => e.stopPropagation()}>
                <div className="word-popover-title">
                  <span>Highlight / Background</span>
                </div>
                <div className="word-swatch-grid">
                  {HIGHLIGHT_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      className="word-swatch"
                      style={{
                        background: col === 'transparent' ? 'linear-gradient(135deg, #1e293b 45%, #ef4444 50%, #1e293b 55%)' : col,
                      }}
                      onClick={() => handleApplyHighlight(col)}
                      title={col === 'transparent' ? 'No highlight' : col}
                    />
                  ))}
                </div>
                <div className="word-popover-footer">
                  <label className="word-custom-color-label">
                    <input
                      type="color"
                      value={highlightColor === 'transparent' ? '#FEF08A' : highlightColor}
                      onChange={(e) => handleApplyHighlight(e.target.value)}
                      className="word-custom-color-input"
                    />
                    <span>Custom</span>
                  </label>
                  <button
                    type="button"
                    className="word-clear-color-btn"
                    onClick={() => handleApplyHighlight('transparent')}
                  >
                    No Color
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Alignment */}
        <div className="word-toolbar-group">
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.justifyLeft ? 'is-active' : ''}`}
            onClick={() => execCmd('justifyLeft')}
            title="Align Left"
          >
            <AlignLeft size={15} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.justifyCenter ? 'is-active' : ''}`}
            onClick={() => execCmd('justifyCenter')}
            title="Align Center"
          >
            <AlignCenter size={15} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.justifyRight ? 'is-active' : ''}`}
            onClick={() => execCmd('justifyRight')}
            title="Align Right"
          >
            <AlignRight size={15} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.justifyFull ? 'is-active' : ''}`}
            onClick={() => execCmd('justifyFull')}
            title="Justify"
          >
            <AlignJustify size={15} />
          </button>
        </div>

        {/* Lists & Indentation */}
        <div className="word-toolbar-group">
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.insertUnorderedList ? 'is-active' : ''}`}
            onClick={() => execCmd('insertUnorderedList')}
            title="Bullet List"
          >
            <List size={15} />
          </button>
          <button
            type="button"
            className={`word-tool-btn ${activeFormats.insertOrderedList ? 'is-active' : ''}`}
            onClick={() => execCmd('insertOrderedList')}
            title="Numbered List"
          >
            <ListOrdered size={15} />
          </button>
          <button type="button" className="word-tool-btn" onClick={() => execCmd('outdent')} title="Decrease Indent">
            <Outdent size={15} />
          </button>
          <button type="button" className="word-tool-btn" onClick={() => execCmd('indent')} title="Increase Indent">
            <Indent size={15} />
          </button>
        </div>

        {/* Insert: Link, Table, Quote, Code, HR, Clear Formatting */}
        <div className="word-toolbar-group">
          <div className="word-color-btn-wrap">
            <button
              type="button"
              className="word-tool-btn"
              onClick={() => setOpenPopover((p) => (p === 'link' ? null : 'link'))}
              title="Insert Link"
            >
              <Link2 size={15} />
            </button>
            {openPopover === 'link' && (
              <div className="word-popover" onMouseDown={(e) => e.stopPropagation()}>
                <div className="word-popover-title"><span>Insert Hyperlink</span></div>
                <input
                  type="url"
                  className="form-input"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                  style={{ marginBottom: 8, fontSize: '0.78rem' }}
                />
                <div className="word-popover-footer">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenPopover(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleInsertLink}>
                    Insert Link
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="word-color-btn-wrap">
            <button
              type="button"
              className="word-tool-btn"
              onClick={() => setOpenPopover((p) => (p === 'table' ? null : 'table'))}
              title="Insert Table"
            >
              <TableIcon size={15} />
            </button>
            {openPopover === 'table' && (
              <div className="word-popover" onMouseDown={(e) => e.stopPropagation()}>
                <div className="word-popover-title"><span>Insert Table</span></div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <div style={{ flex: 1 }}>
                    <label className="kb-editor-field-label">Rows</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={tableRows}
                      onChange={(e) => setTableRows(e.target.value)}
                      className="form-input"
                      style={{ fontSize: '0.78rem' }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="kb-editor-field-label">Cols</label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={tableCols}
                      onChange={(e) => setTableCols(e.target.value)}
                      className="form-input"
                      style={{ fontSize: '0.78rem' }}
                    />
                  </div>
                </div>
                <div className="word-popover-footer">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenPopover(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleInsertTable}>
                    Insert Table
                  </button>
                </div>
              </div>
            )}
          </div>

          <button type="button" className="word-tool-btn" onClick={handleInsertCallout} title="Insert Callout / Quote">
            <Quote size={14} />
          </button>
          <button type="button" className="word-tool-btn" onClick={() => execCmd('formatBlock', 'PRE')} title="Code Block">
            <Code2 size={15} />
          </button>
          <button type="button" className="word-tool-btn" onClick={() => execCmd('insertHorizontalRule')} title="Insert Divider Line">
            <Minus size={15} />
          </button>
          <button type="button" className="word-tool-btn" onClick={() => execCmd('removeFormat')} title="Clear Formatting">
            <RemoveFormatting size={15} />
          </button>
        </div>
      </div>

      {/* Paper / Document Canvas */}
      <div className="word-canvas-wrap" onClick={() => setOpenPopover(null)}>
        <div
          ref={editorRef}
          className="word-canvas"
          contentEditable
          suppressContentEditableWarning
          data-placeholder={placeholder}
          onInput={emitChange}
          onKeyUp={() => {
            saveSelection();
            refreshActiveFormats();
          }}
          onMouseUp={() => {
            saveSelection();
            refreshActiveFormats();
          }}
        />
      </div>

      {/* Word-style Status Bar */}
      <div className="word-statusbar">
        <div className="word-statusbar-group">
          <span><strong>{wordCount}</strong> words</span>
          <span><strong>{charCount}</strong> characters</span>
          <span>~{readMins} min read</span>
        </div>
        <div>Rich Text Document Mode</div>
      </div>
    </div>
  );
}


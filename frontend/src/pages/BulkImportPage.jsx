import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  UploadCloud,
  FileSpreadsheet,
  FileText,
  FileJson,
  CheckCircle2,
  AlertTriangle,
  Download,
  Layers,
  Target,
  ListTodo,
  BookOpen,
  RotateCcw,
  History,
  Trash2,
  ArrowLeft,
  Info,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  parseImportText,
  downloadTemplate,
  validateAndPrepareImport,
  TEMPLATES,
} from '../utils/csvImporter';
import { exportTableToExcel } from '../utils/reportExporter';
import { api } from '../services/api';
import '../styles/pages/bulk-import-page.css';

const COLUMN_GUIDE = {
  tasks: [
    { name: 'title', required: true, desc: 'Task title or summary', example: 'Code Review & Planning' },
    { name: 'date', required: false, desc: 'Date formatted YYYY-MM-DD', example: '2026-11-30' },
    { name: 'startTime', required: false, desc: 'Start time formatted HH:mm', example: '09:00' },
    { name: 'endTime', required: false, desc: 'End time formatted HH:mm', example: '10:30' },
    { name: 'category', required: false, desc: 'Category name or ID', example: 'Deep Work' },
    { name: 'goal', required: false, desc: 'Goal milestone title or ID', example: 'Launch Web App' },
    { name: 'priority', required: false, desc: 'High, Medium, or Low', example: 'High' },
    { name: 'status', required: false, desc: 'pending, in-progress, completed', example: 'pending' },
    { name: 'description', required: false, desc: 'Task notes and details', example: 'Review PRs' },
  ],
  goals: [
    { name: 'title', required: true, desc: 'Goal milestone title', example: 'Launch Web Platform' },
    { name: 'targetDate', required: false, desc: 'Deadline YYYY-MM-DD', example: '2026-12-31' },
    { name: 'progress', required: false, desc: 'Progress 0 to 100', example: '45' },
    { name: 'status', required: false, desc: 'in-progress, completed, behind', example: 'in-progress' },
    { name: 'category', required: false, desc: 'Category name', example: 'Deep Work' },
    { name: 'description', required: false, desc: 'Objectives and scope', example: 'Deliver v1 release' },
  ],
  categories: [
    { name: 'name', required: true, desc: 'Category name', example: 'Deep Work' },
    { name: 'color', required: false, desc: 'Hex color (#RRGGBB)', example: '#1769FF' },
    { name: 'icon', required: false, desc: 'Lucide icon name', example: 'Code' },
    { name: 'description', required: false, desc: 'Category purpose', example: 'Focused coding' },
  ],
  curriculum: [
    { name: 'Lesson Title', required: true, desc: 'Title of the lesson or exercise', example: 'What Is a PN Junction?' },
    { name: 'Category', required: false, desc: 'Category name (carries forward)', example: 'Semiconductor Study' },
    { name: 'Goal', required: false, desc: 'Goal title (carries forward)', example: 'Master Semiconductor Fundamentals' },
    { name: 'Plan', required: false, desc: 'Plan title (carries forward)', example: 'Semiconductor Engineering Roadmap' },
    { name: 'Section', required: false, desc: 'Section + SectionOrder', example: 'Fundamentals' },
    { name: 'Subsection', required: false, desc: 'Subsection + SubsectionOrder', example: 'Electronic Devices' },
    { name: 'Topic', required: false, desc: 'Topic + TopicOrder', example: 'PN Junction Diode' },
    { name: 'Subtopic', required: false, desc: 'Subtopic + SubtopicOrder', example: 'Junction Formation' },
    { name: 'Lesson Order', required: false, desc: 'Positive integer per Subtopic', example: '1' },
    { name: 'Lesson Type', required: false, desc: 'lesson, exercise, revision', example: 'lesson' },
    { name: 'Lesson Content', required: false, desc: 'Lesson body / markdown', example: 'A PN junction is formed...' },
    { name: 'Lesson Tags', required: false, desc: 'Comma-separated tags', example: 'semiconductor,diode' },
  ],
};

export function BulkImportPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    categories,
    goals,
    bulkImportCategories,
    bulkImportGoals,
    bulkImportTasks,
    importHistory = [],
    addImportHistoryEntry,
    deleteImportBatch,
  } = useApp();

  const initialType = searchParams.get('type');
  const [importType, setImportType] = useState(
    ['tasks', 'goals', 'categories', 'curriculum'].includes(initialType) ? initialType : 'tasks'
  );
  const [inputMode, setInputMode] = useState('file'); // 'file' | 'paste' | 'history'
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [parsedData, setParsedData] = useState(null);
  const [editableRows, setEditableRows] = useState([]);
  const [isValidating, setIsValidating] = useState(false);
  const validationTimerRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [parseError, setParseError] = useState('');
  const [showSchemaModal, setShowSchemaModal] = useState(false);
  const [showSampleModal, setShowSampleModal] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [importProgress, setImportProgress] = useState({
    active: false,
    current: 0,
    total: 0,
    percent: 0,
    statusText: '',
  });
  const fileInputRef = useRef(null);

  useEffect(() => {
    const paramType = searchParams.get('type');
    if (['tasks', 'goals', 'categories', 'curriculum'].includes(paramType) && paramType !== importType) {
      setImportType(paramType);
    }
  }, [searchParams]);

  const handleSelectType = (type) => {
    setImportType(type);
    setSearchParams({ type });
    setImportResult(null);
    if (rawText.trim()) {
      handleParseContent(rawText, type);
    } else {
      setParsedData(null);
      setParseError('');
    }
  };

  const handleParseContent = (text, typeToUse = importType) => {
    setParseError('');
    try {
      const rows = parseImportText(text);
      if (!rows || rows.length === 0) {
        setParseError('No records could be parsed. Check your CSV, Excel, or JSON formatting.');
        setEditableRows([]);
        setParsedData(null);
        return;
      }
      setEditableRows(rows);
      const validated = validateAndPrepareImport(typeToUse, rows, { categories, goals });
      setParsedData(validated);
    } catch (err) {
      setParseError(err.message || 'Error parsing imported content.');
      setEditableRows([]);
      setParsedData(null);
    }
  };

  // Inline cell edit with 450ms debounce validation after user stops typing
  const handleCellChange = (rowIndex, fieldKey, newValue) => {
    setEditableRows((prev) => {
      const next = prev.map((r, i) => {
        if (i !== rowIndex) return r;
        return { ...r, [fieldKey]: newValue };
      });

      if (validationTimerRef.current) {
        clearTimeout(validationTimerRef.current);
      }
      setIsValidating(true);
      validationTimerRef.current = setTimeout(() => {
        const validated = validateAndPrepareImport(importType, next, { categories, goals });
        setParsedData(validated);
        setIsValidating(false);
      }, 450);

      return next;
    });
  };

  const processFile = (file) => {
    setFileName(file.name);
    setFileSize(`${(file.size / 1024).toFixed(1)} KB`);
    setImportResult(null);

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
          const firstSheet = wb.Sheets[wb.SheetNames[0]];
          const csv = XLSX.utils.sheet_to_csv(firstSheet);
          setRawText(csv);
          handleParseContent(csv, importType);
        } catch (err) {
          setParseError('Failed to read Excel workbook.');
        }
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        setRawText(content);
        handleParseContent(content, importType);
      }
    };
    reader.onerror = () => setParseError('Failed to read file.');
    reader.readAsText(file);
  };

  const handleDownloadExcelTemplate = async () => {
    if (importType === 'curriculum') {
      try {
        const res = await api.downloadImportTemplate();
        const url = window.URL.createObjectURL(new Blob([res]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', 'MySchedule_Curriculum_Template.xlsx');
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return;
      } catch (err) {
        // Fallback to client-side Excel generation if backend download fails
      }
    }
    const config = TEMPLATES?.[importType];
    if (!config?.headers) return;
    const parsedRows = parseImportText(config.csv || '');
    const rowArrays = parsedRows.map((row) =>
      config.headers.map((h) => (row[h] !== undefined && row[h] !== null ? row[h] : ''))
    );
    await exportTableToExcel({
      headers: config.headers,
      rows: rowArrays,
      filename: `MySchedule_${importType}_Template.xlsx`,
      sheetName: importType.toUpperCase(),
    });
  };

  const handleReset = () => {
    if (validationTimerRef.current) clearTimeout(validationTimerRef.current);
    setRawText('');
    setFileName('');
    setFileSize('');
    setEditableRows([]);
    setParsedData(null);
    setIsValidating(false);
    setParseError('');
    setImportResult(null);
    setImportProgress({ active: false, current: 0, total: 0, percent: 0, statusText: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExecuteImport = async () => {
    if (!parsedData || parsedData.validCount === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setParseError('');

    const itemsToImport = parsedData.validItems;
    const totalItems = itemsToImport.length;

    try {
      let successCount = 0;
      let createdItems = itemsToImport;

      if (importType === 'curriculum') {
        setImportProgress({
          active: true,
          current: 0,
          total: totalItems,
          percent: 25,
          statusText: `Importing ${totalItems} curriculum lessons & rebuilding hierarchy...`,
        });

        const res = await api.importCurriculumRows(
          itemsToImport,
          fileName || 'Bulk Curriculum Import'
        );

        const stats = res?.stats || {};
        successCount = (stats.lessons?.created || 0) + (stats.lessons?.updated || 0) || totalItems;

        setImportProgress({
          active: true,
          current: totalItems,
          total: totalItems,
          percent: 100,
          statusText: `Completed ${totalItems} curriculum lessons...`,
        });
      } else {
        const BATCH_SIZE = importType === 'tasks' ? 50 : 30;
        const totalBatches = Math.ceil(totalItems / BATCH_SIZE);

        let insertedAccumulator = [];
        for (let b = 0; b < totalBatches; b++) {
          const start = b * BATCH_SIZE;
          const end = Math.min(start + BATCH_SIZE, totalItems);
          const chunk = itemsToImport.slice(start, end);

          setImportProgress({
            active: true,
            current: start,
            total: totalItems,
            percent: Math.round((start / totalItems) * 100),
            statusText: `Importing batch ${b + 1} of ${totalBatches} (${start + 1}–${end} of ${totalItems})...`,
          });

          let res;
          if (importType === 'categories') res = await bulkImportCategories(chunk, { silent: true });
          else if (importType === 'goals') res = await bulkImportGoals(chunk, { silent: true });
          else res = await bulkImportTasks(chunk, { silent: true });

          if (res?.data) insertedAccumulator = insertedAccumulator.concat(res.data);

          setImportProgress({
            active: true,
            current: end,
            total: totalItems,
            percent: Math.round((end / totalItems) * 100),
            statusText: `Completed ${end} of ${totalItems} records...`,
          });
        }

        successCount = insertedAccumulator.length || totalItems;
        createdItems = insertedAccumulator.length ? insertedAccumulator : itemsToImport;
      }

      const failedItems = (parsedData.invalidItems || []).map((inv) => ({
        rowNum: inv.rowNum,
        name: inv.raw?.name || inv.raw?.title || inv.raw?.['Lesson Title'] || inv.raw?.lessontitle || `Row ${inv.rowNum}`,
        reason: inv.errors?.join('; ') || 'Invalid fields',
      }));

      if (addImportHistoryEntry && successCount > 0) {
        addImportHistoryEntry({
          fileName: fileName || `Pasted_${importType.toUpperCase()}_${new Date().toLocaleDateString()}`,
          fileType: importType,
          count: successCount,
          itemIds: createdItems.map((it) => it.id).filter(Boolean),
        });
      }

      setImportResult({
        type: importType,
        total: parsedData.total,
        successCount,
        failedCount: failedItems.length,
        failedItems,
      });
    } catch (err) {
      setParseError(err.message || 'Import failed. Please try again.');
    } finally {
      setIsSubmitting(false);
      setImportProgress((prev) => ({ ...prev, active: false }));
    }
  };

  const schemaFields = COLUMN_GUIDE[importType] || [];

  return (
    <div className="bi-page">
      {/* Compact Hero Header */}
      <div className="bi-hero">
        <div className="bi-hero-left">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => navigate(-1)}
            title="Go Back"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <div className="bi-hero-icon">
            <UploadCloud size={18} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h1 className="bi-hero-title">Bulk Data Import</h1>
            <button
              type="button"
              className="bi-info-icon-btn"
              onClick={() => setShowSchemaModal(true)}
              title="View supported columns for Tasks, Goals & Categories"
              aria-label="View column schema"
            >
              <Info size={15} />
            </button>
          </div>
        </div>

        <div className="bi-hero-right">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowSampleModal(true)}
            title="Download Sample CSV, Excel, or JSON Templates"
          >
            <Download size={14} />
            <span>Sample Files</span>
          </button>

          <div className="bi-entity-tabs" role="tablist">
            {[
              { id: 'tasks', label: 'Tasks', icon: ListTodo },
              { id: 'goals', label: 'Goals', icon: Target },
              { id: 'categories', label: 'Categories', icon: Layers },
              { id: 'curriculum', label: 'Curriculum', icon: BookOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`bi-entity-tab ${importType === tab.id ? 'active' : ''}`}
                  onClick={() => handleSelectType(tab.id)}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full-Width Main Workspace */}
      <div className="bi-workspace bi-workspace--single">
        {/* Left Main Card */}
        <div className="bi-card">
          {importResult ? (
            <div>
              <div className="bi-result-kpis">
                <div className="bi-result-kpi">
                  <div className="bi-result-kpi-label">Total Processed</div>
                  <div className="bi-result-kpi-val">{importResult.total}</div>
                </div>
                <div className="bi-result-kpi">
                  <div className="bi-result-kpi-label" style={{ color: '#10B981' }}>Inserted</div>
                  <div className="bi-result-kpi-val" style={{ color: '#10B981' }}>{importResult.successCount}</div>
                </div>
                <div className="bi-result-kpi">
                  <div className="bi-result-kpi-label" style={{ color: importResult.failedCount > 0 ? '#EF4444' : undefined }}>
                    Skipped / Failed
                  </div>
                  <div className="bi-result-kpi-val" style={{ color: importResult.failedCount > 0 ? '#EF4444' : undefined }}>
                    {importResult.failedCount}
                  </div>
                </div>
              </div>

              {importResult.failedItems?.length > 0 && (
                <div className="bi-error-banner" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                  <strong>Skipped Rows:</strong>
                  {importResult.failedItems.map((f, i) => (
                    <span key={i}>Row {f.rowNum} ({f.name}): {f.reason}</span>
                  ))}
                </div>
              )}

              <div className="bi-action-footer">
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset}>
                  <RotateCcw size={14} /> Import Another File
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    navigate(
                      importResult.type === 'categories'
                        ? '/categories'
                        : importResult.type === 'goals'
                        ? '/goals'
                        : importResult.type === 'curriculum'
                        ? '/curriculum'
                        : '/today'
                    )
                  }
                >
                  <CheckCircle2 size={14} /> View Imported {importResult.type}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="bi-mode-tabs">
                <button
                  type="button"
                  className={`bi-mode-btn ${inputMode === 'file' ? 'active' : ''}`}
                  onClick={() => setInputMode('file')}
                >
                  <UploadCloud size={14} /> Upload File (.xlsx, .csv, .json)
                </button>
                <button
                  type="button"
                  className={`bi-mode-btn ${inputMode === 'paste' ? 'active' : ''}`}
                  onClick={() => setInputMode('paste')}
                >
                  <FileText size={14} /> Paste Raw Data
                </button>
                <button
                  type="button"
                  className={`bi-mode-btn ${inputMode === 'history' ? 'active' : ''}`}
                  onClick={() => setInputMode('history')}
                >
                  <History size={14} /> Upload History ({importHistory.length})
                </button>
              </div>

              {inputMode === 'file' && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.json,.xlsx,.xls,.tsv"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) processFile(file);
                    }}
                  />

                  {fileName ? (
                    <div className="bi-uploaded-bar">
                      <div className="bi-file-chip">
                        <CheckCircle2 size={14} />
                        <span>{fileName} ({fileSize})</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <UploadCloud size={14} /> Change File
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`bi-dropzone ${isDragging ? 'is-dragging' : ''}`}
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file) processFile(file);
                      }}
                    >
                      <div className="bi-dropzone-icon">
                        <UploadCloud size={26} />
                      </div>
                      <div className="bi-dropzone-title">
                        Drag &amp; drop your file here, or click to browse
                      </div>
                      <div className="bi-dropzone-sub">
                        Supports Microsoft Excel (.xlsx, .xls), CSV, TSV, and JSON files
                      </div>
                    </div>
                  )}
                </>
              )}

              {inputMode === 'paste' && (
                <div>
                  <textarea
                    className="bi-paste-area"
                    placeholder={`Paste CSV, TSV, or JSON array for ${importType}...`}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleParseContent(rawText, importType)}
                      disabled={!rawText.trim()}
                    >
                      <Sparkles size={14} /> Parse &amp; Preview Data
                    </button>
                  </div>
                </div>
              )}

              {inputMode === 'history' && (
                <div className="bi-history-list">
                  {importHistory.length === 0 ? (
                    <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      No bulk import batches recorded yet.
                    </div>
                  ) : (
                    importHistory.map((batch) => (
                      <div key={batch.id} className="bi-history-row">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                            {batch.fileName}
                          </div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                            {batch.count} {batch.fileType} · {new Date(batch.timestamp || Date.now()).toLocaleString()}
                          </div>
                        </div>
                        {deleteImportBatch && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => deleteImportBatch(batch.id)}
                            title="Delete batch"
                          >
                            <Trash2 size={14} color="#EF4444" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {parseError && (
                <div className="bi-error-banner">
                  <AlertTriangle size={16} />
                  <span>{parseError}</span>
                </div>
              )}

              {parsedData && inputMode !== 'history' && (
                <div className="bi-preview-section">
                  <datalist id="bi-categories-list">
                    {categories.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                  <datalist id="bi-goals-list">
                    {goals.map((g) => (
                      <option key={g.id} value={g.title} />
                    ))}
                  </datalist>

                  <div className="bi-preview-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                        Validation Preview ({parsedData.total} rows)
                      </strong>
                      {isValidating && (
                        <span style={{ fontSize: '0.72rem', color: '#60A5FA', fontWeight: 600 }}>
                          Validating...
                        </span>
                      )}
                    </div>
                    <div className="bi-preview-counts">
                      <span className="bi-count-pill bi-count-pill--valid">
                        ✓ {parsedData.validCount} Valid
                      </span>
                      {parsedData.invalidCount > 0 && (
                        <span className="bi-count-pill bi-count-pill--invalid">
                          ✕ {parsedData.invalidCount} Invalid
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="bi-preview-table-wrap">
                    <table className="bi-preview-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          {importType === 'tasks' && (
                            <>
                              <th>Title</th>
                              <th>Date</th>
                              <th>Time</th>
                              <th>Category</th>
                              <th>Goal</th>
                              <th>Priority</th>
                            </>
                          )}
                          {importType === 'goals' && (
                            <>
                              <th>Title</th>
                              <th>Target Date</th>
                              <th>Progress</th>
                              <th>Category</th>
                              <th>Status</th>
                            </>
                          )}
                          {importType === 'categories' && (
                            <>
                              <th>Name</th>
                              <th>Color</th>
                              <th>Icon</th>
                              <th>Description</th>
                            </>
                          )}
                          {importType === 'curriculum' && (
                            <>
                              <th>Plan</th>
                              <th>Section</th>
                              <th>Topic</th>
                              <th>Subtopic</th>
                              <th>Lesson Title</th>
                              <th>Order</th>
                              <th>Type</th>
                              <th>Tags</th>
                            </>
                          )}
                          <th>Validation / Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(parsedData.previewRows || []).map((row, idx) => {
                          const fe = row.fieldErrors || {};
                          const rec = row.record || {};
                          const rawRow = editableRows[idx] || row.raw || {};
                          const rowCls = row.valid ? 'bi-row-valid' : 'bi-row-invalid';
                          const cellCls = (field) =>
                            fe[field]
                              ? 'bi-cell-invalid'
                              : row.valid
                              ? 'bi-cell-valid'
                              : '';

                          const getVal = (keys, fallback = '') => {
                            for (const k of keys) {
                              if (rawRow[k] !== undefined) return String(rawRow[k]);
                            }
                            return fallback;
                          };

                          return (
                            <tr key={row.rowNum} className={rowCls}>
                              <td>{row.rowNum}</td>

                              {importType === 'tasks' && (
                                <>
                                  <td className={cellCls('title')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input bi-cell-input--bold"
                                      value={getVal(['title', 'taskName', 'name'], rec.title || '')}
                                      onChange={(e) => handleCellChange(idx, 'title', e.target.value)}
                                      placeholder="Task title"
                                    />
                                  </td>
                                  <td className={cellCls('date')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input bi-cell-input--sm"
                                      value={getVal(['date', 'taskDate', 'dueDate'], rec.date || '')}
                                      onChange={(e) => handleCellChange(idx, 'date', e.target.value)}
                                      placeholder="YYYY-MM-DD"
                                    />
                                  </td>
                                  <td className={fe.startTime || fe.endTime ? 'bi-cell-invalid' : row.valid ? 'bi-cell-valid' : ''}>
                                    <div className="bi-cell-time-pair">
                                      <input
                                        type="text"
                                        className="bi-cell-input bi-cell-input--xs"
                                        value={getVal(['startTime', 'start'], rec.startTime || '')}
                                        onChange={(e) => handleCellChange(idx, 'startTime', e.target.value)}
                                        placeholder="09:00"
                                      />
                                      <span>–</span>
                                      <input
                                        type="text"
                                        className="bi-cell-input bi-cell-input--xs"
                                        value={getVal(['endTime', 'end'], rec.endTime || '')}
                                        onChange={(e) => handleCellChange(idx, 'endTime', e.target.value)}
                                        placeholder="10:00"
                                      />
                                    </div>
                                  </td>
                                  <td className={cellCls('category')}>
                                    <input
                                      type="text"
                                      list="bi-categories-list"
                                      className="bi-cell-input"
                                      value={getVal(['category', 'categoryName'], rec.categoryDisplay || '')}
                                      onChange={(e) => handleCellChange(idx, 'category', e.target.value)}
                                      placeholder="Category"
                                    />
                                  </td>
                                  <td className={cellCls('goal')}>
                                    <input
                                      type="text"
                                      list="bi-goals-list"
                                      className="bi-cell-input"
                                      value={getVal(['goal', 'goalTitle'], rec.goalDisplay === '—' ? '' : rec.goalDisplay || '')}
                                      onChange={(e) => handleCellChange(idx, 'goal', e.target.value)}
                                      placeholder="Optional goal"
                                    />
                                  </td>
                                  <td className={row.valid ? 'bi-cell-valid' : ''}>
                                    <select
                                      className="bi-cell-select"
                                      value={rec.priority || 'Medium'}
                                      onChange={(e) => handleCellChange(idx, 'priority', e.target.value)}
                                    >
                                      <option value="High">High</option>
                                      <option value="Medium">Medium</option>
                                      <option value="Low">Low</option>
                                    </select>
                                  </td>
                                </>
                              )}

                              {importType === 'goals' && (
                                <>
                                  <td className={cellCls('title')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input bi-cell-input--bold"
                                      value={getVal(['title', 'name', 'goalTitle'], rec.title || '')}
                                      onChange={(e) => handleCellChange(idx, 'title', e.target.value)}
                                      placeholder="Goal title"
                                    />
                                  </td>
                                  <td className={cellCls('targetDate')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input bi-cell-input--sm"
                                      value={getVal(['targetDate', 'date', 'dueDate'], rec.targetDate || '')}
                                      onChange={(e) => handleCellChange(idx, 'targetDate', e.target.value)}
                                      placeholder="YYYY-MM-DD"
                                    />
                                  </td>
                                  <td className={cellCls('progress')}>
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      className="bi-cell-input bi-cell-input--xs"
                                      value={getVal(['progress'], String(rec.progress ?? 0))}
                                      onChange={(e) => handleCellChange(idx, 'progress', e.target.value)}
                                    />
                                  </td>
                                  <td className={cellCls('category')}>
                                    <input
                                      type="text"
                                      list="bi-categories-list"
                                      className="bi-cell-input"
                                      value={getVal(['category', 'categoryName'], rec.category || '')}
                                      onChange={(e) => handleCellChange(idx, 'category', e.target.value)}
                                      placeholder="Category"
                                    />
                                  </td>
                                  <td className={row.valid ? 'bi-cell-valid' : ''}>
                                    <select
                                      className="bi-cell-select"
                                      value={rec.status || 'in-progress'}
                                      onChange={(e) => handleCellChange(idx, 'status', e.target.value)}
                                    >
                                      <option value="in-progress">in-progress</option>
                                      <option value="completed">completed</option>
                                      <option value="behind">behind</option>
                                    </select>
                                  </td>
                                </>
                              )}

                              {importType === 'categories' && (
                                <>
                                  <td className={cellCls('name')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input bi-cell-input--bold"
                                      value={getVal(['name', 'title', 'categoryName'], rec.name || '')}
                                      onChange={(e) => handleCellChange(idx, 'name', e.target.value)}
                                      placeholder="Category name"
                                    />
                                  </td>
                                  <td className={cellCls('color')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input bi-cell-input--sm"
                                      value={getVal(['color', 'colour'], rec.color || '#1769FF')}
                                      onChange={(e) => handleCellChange(idx, 'color', e.target.value)}
                                    />
                                  </td>
                                  <td className={row.valid ? 'bi-cell-valid' : ''}>
                                    <input
                                      type="text"
                                      className="bi-cell-input bi-cell-input--sm"
                                      value={getVal(['icon'], rec.icon || 'Tag')}
                                      onChange={(e) => handleCellChange(idx, 'icon', e.target.value)}
                                    />
                                  </td>
                                  <td className={row.valid ? 'bi-cell-valid' : ''}>
                                    <input
                                      type="text"
                                      className="bi-cell-input"
                                      value={getVal(['description', 'desc'], rec.description || '')}
                                      onChange={(e) => handleCellChange(idx, 'description', e.target.value)}
                                      placeholder="Description"
                                    />
                                  </td>
                                </>
                              )}

                              {importType === 'curriculum' && (
                                <>
                                  <td className={cellCls('plan')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input"
                                      value={getVal(['Plan', 'plan'], rec._displayPlan === '—' ? '' : rec._displayPlan || '')}
                                      onChange={(e) => handleCellChange(idx, 'Plan', e.target.value)}
                                      placeholder="Plan (carries forward)"
                                    />
                                  </td>
                                  <td className={row.valid ? 'bi-cell-valid' : ''}>
                                    <input
                                      type="text"
                                      className="bi-cell-input"
                                      value={getVal(['Section', 'section'], rec._displaySection === '—' ? '' : rec._displaySection || '')}
                                      onChange={(e) => handleCellChange(idx, 'Section', e.target.value)}
                                      placeholder="Section"
                                    />
                                  </td>
                                  <td className={cellCls('topic')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input"
                                      value={getVal(['Topic', 'topic'], rec._displayTopic === '—' ? '' : rec._displayTopic || '')}
                                      onChange={(e) => handleCellChange(idx, 'Topic', e.target.value)}
                                      placeholder="Topic"
                                    />
                                  </td>
                                  <td className={cellCls('subtopic')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input"
                                      value={getVal(['Subtopic', 'subtopic'], rec._displaySubtopic === '—' ? '' : rec._displaySubtopic || '')}
                                      onChange={(e) => handleCellChange(idx, 'Subtopic', e.target.value)}
                                      placeholder="Subtopic"
                                    />
                                  </td>
                                  <td className={cellCls('lessonTitle')}>
                                    <input
                                      type="text"
                                      className="bi-cell-input bi-cell-input--bold"
                                      value={getVal(['Lesson Title', 'lessontitle', 'lessonTitle', 'title'], rec['Lesson Title'] || '')}
                                      onChange={(e) => handleCellChange(idx, 'Lesson Title', e.target.value)}
                                      placeholder="Lesson title"
                                    />
                                  </td>
                                  <td className={cellCls('lessonOrder')}>
                                    <input
                                      type="number"
                                      min={1}
                                      className="bi-cell-input bi-cell-input--xs"
                                      value={getVal(['Lesson Order', 'lessonorder', 'lessonOrder', 'order'], String(rec['Lesson Order'] ?? 1))}
                                      onChange={(e) => handleCellChange(idx, 'Lesson Order', e.target.value)}
                                    />
                                  </td>
                                  <td className={row.valid ? 'bi-cell-valid' : ''}>
                                    <select
                                      className="bi-cell-select"
                                      value={rec['Lesson Type'] || 'lesson'}
                                      onChange={(e) => handleCellChange(idx, 'Lesson Type', e.target.value)}
                                    >
                                      <option value="lesson">lesson</option>
                                      <option value="exercise">exercise</option>
                                      <option value="revision">revision</option>
                                      <option value="video">video</option>
                                      <option value="reading">reading</option>
                                    </select>
                                  </td>
                                  <td className={row.valid ? 'bi-cell-valid' : ''}>
                                    <input
                                      type="text"
                                      className="bi-cell-input"
                                      value={getVal(['Lesson Tags', 'lessontags', 'lessonTags', 'tags'], rec['Lesson Tags'] || '')}
                                      onChange={(e) => handleCellChange(idx, 'Lesson Tags', e.target.value)}
                                      placeholder="tag1,tag2"
                                    />
                                  </td>
                                </>
                              )}

                              <td className={row.valid ? 'bi-cell-valid' : 'bi-cell-invalid'}>
                                {row.valid ? (
                                  <span className="bi-count-pill bi-count-pill--valid">✓ Valid</span>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                    <span className="bi-count-pill bi-count-pill--invalid" style={{ alignSelf: 'flex-start' }}>
                                      ✕ Invalid
                                    </span>
                                    <span className="bi-reason-text">{row.errors?.join(' • ')}</span>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {importProgress.active && (
                <div className="bi-progress-wrap">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700 }}>
                    <span>{importProgress.statusText}</span>
                    <span>{importProgress.percent}%</span>
                  </div>
                  <div className="bi-progress-track">
                    <div className="bi-progress-fill" style={{ width: `${importProgress.percent}%` }} />
                  </div>
                </div>
              )}

              {inputMode !== 'history' && (
                <div className="bi-action-footer">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
                    <RotateCcw size={14} /> Reset
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!parsedData || parsedData.validCount === 0 || isSubmitting}
                    onClick={handleExecuteImport}
                  >
                    <UploadCloud size={15} />
                    <span>
                      {isSubmitting
                        ? 'Importing...'
                        : `Import ${parsedData?.validCount || 0} ${importType.charAt(0).toUpperCase() + importType.slice(1)}`}
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Sample Files Download Modal */}
      {showSampleModal && (
        <div className="modal-backdrop" onClick={() => setShowSampleModal(false)}>
          <div
            className="modal-card bi-sample-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="bi-hero-icon" style={{ width: 34, height: 34, background: 'rgba(16, 185, 129, 0.14)', borderColor: 'rgba(16, 185, 129, 0.3)', color: '#10B981' }}>
                  <Download size={17} />
                </div>
                <div>
                  <h3 className="modal-title" style={{ margin: 0 }}>
                    Download Sample Files
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Ready-to-fill templates for <strong>{importType}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowSampleModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <div className="bi-download-grid">
                <button
                  type="button"
                  className="bi-download-btn"
                  onClick={() => downloadTemplate(importType, 'csv')}
                >
                  <FileText size={20} color="#38BDF8" />
                  <span>CSV Template</span>
                </button>
                <button
                  type="button"
                  className="bi-download-btn"
                  onClick={handleDownloadExcelTemplate}
                >
                  <FileSpreadsheet size={20} color="#10B981" />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  className="bi-download-btn"
                  onClick={() => downloadTemplate(importType, 'json')}
                >
                  <FileJson size={20} color="#A78BFA" />
                  <span>JSON Template</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3-Module Column Schema Info Modal */}
      {showSchemaModal && (
        <div className="modal-backdrop" onClick={() => setShowSchemaModal(false)}>
          <div
            className="modal-card bi-schema-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="bi-hero-icon" style={{ width: 34, height: 34 }}>
                  <Info size={17} />
                </div>
                <div>
                  <h3 className="modal-title" style={{ margin: 0 }}>
                    Supported Bulk Import Columns
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Column headers supported for Tasks, Goals, and Categories
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowSchemaModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <div className="bi-schema-modal-grid">
                {[
                  { id: 'tasks', title: 'Tasks', icon: ListTodo, color: '#3B82F6' },
                  { id: 'goals', title: 'Goals', icon: Target, color: '#8B5CF6' },
                  { id: 'categories', title: 'Categories', icon: Layers, color: '#10B981' },
                  { id: 'curriculum', title: 'Curriculum', icon: BookOpen, color: '#F59E0B' },
                ].map((mod) => {
                  const ModIcon = mod.icon;
                  const cols = COLUMN_GUIDE[mod.id] || [];
                  return (
                    <div key={mod.id} className="bi-schema-col-card">
                      <div className="bi-schema-col-header">
                        <ModIcon size={15} color={mod.color} />
                        <span>{mod.title}</span>
                      </div>
                      <div className="bi-schema-list">
                        {cols.map((col) => (
                          <div key={col.name} className="bi-schema-item">
                            <div className="bi-schema-top">
                              <span className="bi-schema-name">{col.name}</span>
                              <span className={`bi-schema-badge ${col.required ? 'req' : 'opt'}`}>
                                {col.required ? 'Required' : 'Optional'}
                              </span>
                            </div>
                            <div className="bi-schema-desc">
                              {col.desc} · <em>{col.example}</em>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BulkImportPage;

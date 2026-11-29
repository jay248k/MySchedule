import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Download,
  FileType,
  Sparkles,
  Layers,
  Target,
  ListTodo,
  RefreshCw,
  Info,
  XCircle,
  ArrowRight,
  RotateCcw,
  History,
  Trash2,
  Clock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import {
  parseImportText,
  downloadTemplate,
  validateAndPrepareImport,
  TEMPLATES,
} from '../../utils/csvImporter';
import '../../styles/components/bulk-import-modal.css';

const COLUMN_GUIDE = {
  tasks: [
    { name: 'title', required: true, desc: 'Task title or summary', example: 'Code Review & Planning' },
    { name: 'date', required: false, desc: 'Date formatted YYYY-MM-DD', example: '2026-10-27 (default: Today)' },
    { name: 'startTime', required: false, desc: 'Start time formatted HH:mm', example: '09:00' },
    { name: 'endTime', required: false, desc: 'End time formatted HH:mm', example: '10:30' },
    { name: 'category', required: false, desc: 'Category name or ID', example: 'Deep Work' },
    { name: 'goal', required: false, desc: 'Goal milestone title or ID', example: 'Launch Full-Stack Web App' },
    { name: 'priority', required: false, desc: 'High, Medium, or Low', example: 'High' },
    { name: 'status', required: false, desc: 'pending, in-progress, completed', example: 'pending' },
    { name: 'description', required: false, desc: 'Task notes and details', example: 'Review PRs and schemas' },
  ],
  goals: [
    { name: 'title', required: true, desc: 'Goal milestone title', example: 'Launch Web Platform' },
    { name: 'targetDate', required: false, desc: 'Deadline YYYY-MM-DD', example: '2026-11-30 (+30d default)' },
    { name: 'progress', required: false, desc: 'Progress 0 to 100', example: '45' },
    { name: 'status', required: false, desc: 'in-progress, completed, behind', example: 'in-progress' },
    { name: 'category', required: false, desc: 'Category name', example: 'Deep Work' },
    { name: 'description', required: false, desc: 'Objectives and scope', example: 'Deliver v1 release' },
  ],
  categories: [
    { name: 'name', required: true, desc: 'Category name', example: 'Deep Work' },
    { name: 'color', required: false, desc: 'Hex color (#RRGGBB)', example: '#1769FF' },
    { name: 'icon', required: false, desc: 'Lucide icon name', example: 'Code, Heart, BookOpen, Tag' },
    { name: 'description', required: false, desc: 'Category purpose and tags', example: 'Focused programming' },
  ],
};

export function BulkImportModal() {
  const {
    activeModal,
    closeModal,
    categories,
    goals,
    bulkImportCategories,
    bulkImportGoals,
    bulkImportTasks,
    importHistory = [],
    addImportHistoryEntry,
    deleteImportBatch,
  } = useApp();

  const navigate = useNavigate();
  const isOpen = activeModal?.type === 'bulk-import';

  const [importType, setImportType] = useState('tasks');
  const [inputMode, setInputMode] = useState('file'); // 'file' or 'paste'
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [parsedData, setParsedData] = useState(null); // { validItems, invalidItems, total, validCount, invalidCount }
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [parseError, setParseError] = useState('');
  const [importResult, setImportResult] = useState(null); // { type, total, successCount, failedCount, insertedItems, failedItems }
  const [importProgress, setImportProgress] = useState({
    active: false,
    current: 0,
    total: 0,
    percent: 0,
    batchNum: 0,
    totalBatches: 0,
    statusText: '',
  });
  const fileInputRef = useRef(null);

  // Synchronize initial type when modal opens
  useEffect(() => {
    if (isOpen) {
      const type = activeModal?.data?.type || 'tasks';
      setImportType(type);
      setInputMode('file');
      setRawText('');
      setFileName('');
      setFileSize('');
      setParsedData(null);
      setParseError('');
      setImportResult(null);
      setIsSubmitting(false);
      setImportProgress({
        active: false,
        current: 0,
        total: 0,
        percent: 0,
        batchNum: 0,
        totalBatches: 0,
        statusText: '',
      });
    }
  }, [isOpen, activeModal]);

  // Re-run validation if importType changes while data is present
  useEffect(() => {
    if (rawText.trim()) {
      handleParseContent(rawText, importType);
    } else {
      setParsedData(null);
      setParseError('');
    }
  }, [importType]);

  if (!isOpen) return null;

  const handleParseContent = (text, typeToUse = importType) => {
    setParseError('');
    try {
      const rows = parseImportText(text);
      if (!rows || rows.length === 0) {
        setParseError('No records could be parsed. Please check your CSV/JSON formatting.');
        setParsedData(null);
        return;
      }

      const validated = validateAndPrepareImport(typeToUse, rows, {
        categories,
        goals,
      });

      setParsedData(validated);
    } catch (err) {
      setParseError(err.message || 'Error parsing imported content.');
      setParsedData(null);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const processFile = (file) => {
    setFileName(file.name);
    setFileSize((file.size / 1024).toFixed(1) + ' KB');

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        setRawText(content);
        handleParseContent(content);
      }
    };
    reader.onerror = () => {
      setParseError('Failed to read file.');
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleReset = () => {
    setRawText('');
    setFileName('');
    setFileSize('');
    setParsedData(null);
    setParseError('');
    setImportResult(null);
    setImportProgress({
      active: false,
      current: 0,
      total: 0,
      percent: 0,
      batchNum: 0,
      totalBatches: 0,
      statusText: '',
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExecuteImport = async () => {
    if (!parsedData || parsedData.validCount === 0 || isSubmitting) return;

    setIsSubmitting(true);
    setParseError('');

    const itemsToImport = parsedData.validItems;
    const totalItems = itemsToImport.length;
    // Chunk large files in batches of 50 for tasks, 30 for goals/categories to prevent database timeouts
    const BATCH_SIZE = importType === 'tasks' ? 50 : 30;
    const totalBatches = Math.ceil(totalItems / BATCH_SIZE);

    setImportProgress({
      active: true,
      current: 0,
      total: totalItems,
      percent: 0,
      batchNum: 1,
      totalBatches,
      statusText: `Preparing to import ${totalItems} records in ${totalBatches} batch${totalBatches > 1 ? 'es' : ''}...`,
    });

    try {
      let insertedAccumulator = [];

      for (let b = 0; b < totalBatches; b++) {
        const start = b * BATCH_SIZE;
        const end = Math.min(start + BATCH_SIZE, totalItems);
        const chunk = itemsToImport.slice(start, end);

        const currentPct = Math.round((start / totalItems) * 100);
        setImportProgress({
          active: true,
          current: start,
          total: totalItems,
          percent: currentPct,
          batchNum: b + 1,
          totalBatches,
          statusText: `Inserting batch ${b + 1} of ${totalBatches} (${start + 1}–${end} of ${totalItems} records)...`,
        });

        let res;
        if (importType === 'categories') {
          res = await bulkImportCategories(chunk, { silent: true });
        } else if (importType === 'goals') {
          res = await bulkImportGoals(chunk, { silent: true });
        } else if (importType === 'tasks') {
          res = await bulkImportTasks(chunk, { silent: true });
        }

        if (res?.data) {
          insertedAccumulator = insertedAccumulator.concat(res.data);
        }

        const endPct = Math.round((end / totalItems) * 100);
        setImportProgress({
          active: true,
          current: end,
          total: totalItems,
          percent: endPct,
          batchNum: b + 1,
          totalBatches,
          statusText: end === totalItems
            ? `Finalizing ${totalItems} imported records...`
            : `Completed ${end} of ${totalItems} records (${endPct}%)...`,
        });

        // Small yield so the browser can paint the progress line animation smoothly
        await new Promise((resolve) => setTimeout(resolve, 60));
      }

      const successCount = insertedAccumulator.length || totalItems;
      const createdItems = insertedAccumulator.length ? insertedAccumulator : itemsToImport;
      const failedItems = (parsedData.invalidItems || []).map((inv) => ({
        rowNum: inv.rowNum,
        name: inv.raw?.name || inv.raw?.title || `Row ${inv.rowNum}`,
        reason: inv.errors?.join('; ') || 'Missing or invalid required fields',
        raw: inv.raw,
      }));

      if (addImportHistoryEntry && successCount > 0) {
        addImportHistoryEntry({
          fileName: fileName || `Raw_Pasted_${importType.toUpperCase()}_${new Date().toLocaleDateString()}`,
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
        insertedItems: createdItems,
        failedItems,
      });
    } catch (err) {
      setParseError(err.message || 'Import failed. Please try again.');
    } finally {
      setIsSubmitting(false);
      setImportProgress((prev) => ({ ...prev, active: false }));
    }
  };

  return (
    <div className="modal-backdrop bulk-import-backdrop" onClick={closeModal}>
      <div
        className="modal-card bulk-import-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Progress Line across the entire modal width */}
        {importProgress.active && (
          <div className="bulk-import-top-progress">
            <div
              className="bulk-import-top-progress-fill"
              style={{ width: `${importProgress.percent}%` }}
            />
          </div>
        )}
        {/* Modal Header */}
        <div className="bulk-import-header">
          <div className="bulk-import-header-left">
            <div
              className={`bulk-import-header-icon ${
                importResult
                  ? importResult.failedCount > 0
                    ? 'bulk-import-header-icon--partial'
                    : 'bulk-import-header-icon--success'
                  : ''
              }`}
            >
              {importResult ? <CheckCircle2 size={24} /> : <UploadCloud size={22} />}
            </div>
            <div>
              <h3 className="bulk-import-title">
                {importResult ? 'Import Results & Audit Report' : 'Bulk Data Import'}
              </h3>
              <p className="bulk-import-subtitle">
                {importResult
                  ? `Detailed breakdown of successfully inserted records and failure reasons for ${importResult.type}.`
                  : 'Quickly upload or paste multiple Categories, Goals, or Tasks in CSV or JSON format.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-icon bulk-import-close-btn"
            onClick={closeModal}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="bulk-import-body">
          {/* ===================== POST-IMPORT RESULTS VIEW ===================== */}
          {importResult ? (
            <div className="bulk-import-results">
              {/* Summary Metric KPI Cards */}
              <div className="bulk-import-kpi-grid">
                {/* Total Processed */}
                <div className="bulk-import-kpi-card">
                  <div className="bulk-import-kpi-icon bulk-import-kpi-icon--total">
                    <Layers size={20} />
                  </div>
                  <div>
                    <div className="bulk-import-kpi-label">Total Processed</div>
                    <div className="bulk-import-kpi-value">{importResult.total}</div>
                  </div>
                </div>

                {/* Successful Records */}
                <div className="bulk-import-kpi-card bulk-import-kpi-card--success">
                  <div className="bulk-import-kpi-icon bulk-import-kpi-icon--success">
                    <CheckCircle2 size={20} />
                  </div>
                  <div>
                    <div className="bulk-import-kpi-label bulk-import-kpi-label--success">Inserted Successfully</div>
                    <div className="bulk-import-kpi-value bulk-import-kpi-value--success">{importResult.successCount}</div>
                  </div>
                </div>

                {/* Failed / Skipped Records */}
                <div
                  className={`bulk-import-kpi-card ${
                    importResult.failedCount > 0 ? 'bulk-import-kpi-card--danger' : ''
                  }`}
                >
                  <div
                    className={`bulk-import-kpi-icon ${
                      importResult.failedCount > 0
                        ? 'bulk-import-kpi-icon--danger'
                        : 'bulk-import-kpi-icon--muted'
                    }`}
                  >
                    {importResult.failedCount > 0 ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
                  </div>
                  <div>
                    <div
                      className={`bulk-import-kpi-label ${
                        importResult.failedCount > 0
                          ? 'bulk-import-kpi-label--danger'
                          : 'bulk-import-kpi-label--muted'
                      }`}
                    >
                      Failed / Skipped
                    </div>
                    <div
                      className={`bulk-import-kpi-value ${
                        importResult.failedCount > 0
                          ? 'bulk-import-kpi-value--danger'
                          : 'bulk-import-kpi-value--muted'
                      }`}
                    >
                      {importResult.failedCount}
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION: FAILED RECORDS & WHY THEY FAILED */}
              {importResult.failedCount > 0 && (
                <div className="bulk-import-failed-box">
                  <div className="bulk-import-failed-header">
                    <AlertTriangle size={18} color="#EF4444" />
                    <h4 className="bulk-import-failed-title">
                      Why {importResult.failedCount} record(s) failed or were skipped:
                    </h4>
                  </div>

                  <div className="bulk-import-failed-table-wrap">
                    <table className="bulk-import-table bulk-import-table--compact">
                      <thead>
                        <tr className="bulk-import-failed-thead-row">
                          <th className="bulk-import-failed-th bulk-import-failed-th--row">Line / Row</th>
                          <th className="bulk-import-failed-th">Item Content / Identifier</th>
                          <th className="bulk-import-failed-th">Exact Failure Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importResult.failedItems.map((fail, idx) => (
                          <tr key={`fail-${idx}`} className="bulk-import-row">
                            <td className="bulk-import-td bulk-import-td--row-num">
                              Row {fail.rowNum}
                            </td>
                            <td className="bulk-import-td bulk-import-td--mono">
                              {fail.name || JSON.stringify(fail.raw) || 'Empty entry'}
                            </td>
                            <td className="bulk-import-td">
                              <span className="bulk-import-reason-pill">
                                {fail.reason}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SECTION: SUCCESSFULLY INSERTED RECORDS */}
              {importResult.successCount > 0 && (
                <div className="bulk-import-inserted-section">
                  <div className="bulk-import-inserted-header">
                    <div className="bulk-import-inserted-title-group">
                      <CheckCircle2 size={16} color="#10B981" />
                      <h4 className="bulk-import-inserted-title">
                        Successfully Inserted {importResult.type.charAt(0).toUpperCase() + importResult.type.slice(1)} ({importResult.successCount}):
                      </h4>
                    </div>
                    <span className="bulk-import-inserted-hint">
                      Available immediately in your app
                    </span>
                  </div>

                  <div className="bulk-import-inserted-table-wrap">
                    <table className="bulk-import-table bulk-import-table--compact">
                      <thead>
                        <tr className="bulk-import-inserted-thead-row">
                          <th className="bulk-import-inserted-th bulk-import-inserted-th--num">#</th>
                          <th className="bulk-import-inserted-th">Name / Title</th>
                          {importResult.type === 'categories' && (
                            <>
                              <th className="bulk-import-inserted-th">Color</th>
                              <th className="bulk-import-inserted-th">Description</th>
                            </>
                          )}
                          {importResult.type === 'goals' && (
                            <>
                              <th className="bulk-import-inserted-th">Target Date</th>
                              <th className="bulk-import-inserted-th">Progress</th>
                            </>
                          )}
                          {importResult.type === 'tasks' && (
                            <>
                              <th className="bulk-import-inserted-th">Date</th>
                              <th className="bulk-import-inserted-th">Priority</th>
                            </>
                          )}
                          <th className="bulk-import-inserted-th bulk-import-th--right">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importResult.insertedItems.map((item, idx) => (
                          <tr key={`ins-${idx}`} className="bulk-import-row">
                            <td className="bulk-import-td bulk-import-td--muted">{idx + 1}</td>
                            <td className="bulk-import-td bulk-import-td--strong">
                              {item.title || item.name}
                            </td>
                            {importResult.type === 'categories' && (
                              <>
                                <td className="bulk-import-td">
                                  <div className="bulk-import-color-cell">
                                    <div className="bulk-import-color-swatch" style={{ background: item.color }} />
                                    <span>{item.color}</span>
                                  </div>
                                </td>
                                <td className="bulk-import-td bulk-import-td--muted">{item.description || '—'}</td>
                              </>
                            )}
                            {importResult.type === 'goals' && (
                              <>
                                <td className="bulk-import-td bulk-import-td--muted">{item.targetDate}</td>
                                <td className="bulk-import-td bulk-import-td--primary">{item.progress}%</td>
                              </>
                            )}
                            {importResult.type === 'tasks' && (
                              <>
                                <td className="bulk-import-td bulk-import-td--muted">{item.date}</td>
                                <td className="bulk-import-td">
                                  <span className="badge badge-primary bulk-import-badge-xs">
                                    {item.priority}
                                  </span>
                                </td>
                              </>
                            )}
                            <td className="bulk-import-td bulk-import-td--right">
                              <span className="badge badge-success bulk-import-badge-sm">
                                Inserted
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ===================== STANDARD IMPORT INPUT FORM ===================== */
            <>
              {/* 1. Target Entity Type Selection */}
              <div className="bulk-import-toolbar">
                <div className="bulk-import-type-tabs">
                  <button
                    type="button"
                    className={`btn btn-sm bulk-import-type-btn ${importType === 'tasks' ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setImportType('tasks')}
                  >
                    <ListTodo size={15} />
                    <span>Tasks</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm bulk-import-type-btn ${importType === 'goals' ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setImportType('goals')}
                  >
                    <Target size={15} />
                    <span>Goals</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm bulk-import-type-btn ${importType === 'categories' ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setImportType('categories')}
                  >
                    <Layers size={15} />
                    <span>Categories</span>
                  </button>
                </div>

                {/* Template Download Shortcuts */}
                <div className="bulk-import-templates">
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary bulk-import-template-btn"
                    onClick={() => downloadTemplate(importType, 'csv')}
                    title="Download CSV format template"
                  >
                    <Download size={13} />
                    <span>CSV Template</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary bulk-import-template-btn"
                    onClick={() => downloadTemplate(importType, 'json')}
                    title="Download JSON format template"
                  >
                    <FileType size={13} />
                    <span>JSON Template</span>
                  </button>
                </div>
              </div>

              {/* Column Names Reference Banner */}
              {inputMode !== 'history' && (
                <div className="bulk-import-columns-banner">
                  <div className="bulk-import-columns-header">
                    <div className="bulk-import-columns-title">
                      <Info size={15} />
                      <span>Supported Column Headers for {importType.toUpperCase()}:</span>
                    </div>
                    <span className="bulk-import-columns-legend">
                      * = Required Column
                    </span>
                  </div>

                  <div className="bulk-import-columns-list">
                    {COLUMN_GUIDE[importType].map((col) => (
                      <div
                        key={col.name}
                        title={`${col.desc} (e.g. ${col.example})`}
                        className={`bulk-import-col-chip ${col.required ? 'bulk-import-col-chip--required' : ''}`}
                      >
                        <span>{col.name}</span>
                        {col.required && <span className="required-star">*</span>}
                        <span className={`bulk-import-col-tag ${col.required ? 'bulk-import-col-tag--required' : ''}`}>
                          ({col.required ? 'required' : 'optional'})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. Input Mode Toggle: File Upload vs Direct Paste vs Upload History */}
              <div className="bulk-import-mode-tabs">
                <button
                  type="button"
                  className={`bulk-import-mode-tab ${inputMode === 'file' ? 'bulk-import-mode-tab--active' : ''}`}
                  onClick={() => setInputMode('file')}
                >
                  Upload File (.csv, .json)
                </button>
                <button
                  type="button"
                  className={`bulk-import-mode-tab ${inputMode === 'paste' ? 'bulk-import-mode-tab--active' : ''}`}
                  onClick={() => setInputMode('paste')}
                >
                  Paste Raw Data
                </button>
                <button
                  type="button"
                  className={`bulk-import-mode-tab bulk-import-mode-tab--with-icon ${inputMode === 'history' ? 'bulk-import-mode-tab--active' : ''}`}
                  onClick={() => setInputMode('history')}
                >
                  <History size={14} />
                  <span>Upload History</span>
                  {importHistory.length > 0 && (
                    <span
                      className={`bulk-import-history-count ${
                        inputMode === 'history' ? 'bulk-import-history-count--active' : ''
                      }`}
                    >
                      {importHistory.length}
                    </span>
                  )}
                </button>
              </div>

              {/* 3. Input Areas or Upload History */}
              {inputMode === 'history' ? (
                <div className="bulk-import-history">
                  {importHistory.length === 0 ? (
                    <div className="bulk-import-history-empty">
                      <History size={36} className="bulk-import-history-empty-icon" />
                      <div className="bulk-import-history-empty-title">
                        No Uploaded Files in History
                      </div>
                      <p className="bulk-import-history-empty-desc">
                        Whenever you import CSV or JSON files for Tasks, Goals, or Categories, they will appear here with a single-click button to delete all imported data.
                      </p>
                    </div>
                  ) : (
                    <div className="bulk-import-history-list">
                      <div className="bulk-import-history-hint">
                        Manage previously imported files. Click <strong>Delete File Data</strong> to immediately remove all records uploaded from that file:
                      </div>
                      {importHistory.map((batch) => (
                        <div
                          key={batch.id}
                          className="bulk-import-history-item"
                        >
                          <div className="bulk-import-history-item-left">
                            <div className="bulk-import-history-icon">
                              <FileText size={20} />
                            </div>
                            <div>
                              <div className="bulk-import-history-filename">
                                {batch.fileName}
                              </div>
                              <div className="bulk-import-history-meta">
                                <span className="bulk-import-history-type">
                                  {batch.fileType}
                                </span>
                                <span>•</span>
                                <span>{batch.count} records imported</span>
                                <span>•</span>
                                <span className="bulk-import-history-date">
                                  <Clock size={12} />
                                  {new Date(batch.importedAt).toLocaleString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            className="btn btn-danger btn-sm bulk-import-delete-btn"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Are you sure you want to delete all ${batch.count} ${batch.fileType} imported from "${batch.fileName}"? This will delete all these records immediately.`
                                )
                              ) {
                                deleteImportBatch(batch.id);
                              }
                            }}
                          >
                            <Trash2 size={14} />
                            <span>Delete File Data</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : inputMode === 'file' ? (
                <div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".csv, application/json, text/csv, text/plain"
                    className="bulk-import-file-input"
                    onChange={handleFileChange}
                  />
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`bulk-import-dropzone ${isDragging ? 'bulk-import-dropzone--dragging' : ''}`}
                  >
                    <div className="bulk-import-dropzone-icon">
                      <UploadCloud size={24} />
                    </div>
                    <div>
                      <div className="bulk-import-dropzone-title">
                        {fileName ? fileName : 'Choose a CSV or JSON file, or drag & drop here'}
                      </div>
                      <div className="bulk-import-dropzone-sub">
                        {fileSize ? `File size: ${fileSize}` : 'Supports standard .csv and .json exports'}
                      </div>
                    </div>
                    {fileName && (
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost bulk-import-remove-file-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReset();
                        }}
                      >
                        Remove File
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bulk-import-paste-wrap">
                  <textarea
                    className="form-input bulk-import-textarea"
                    placeholder="Paste your CSV lines or JSON array here..."
                    value={rawText}
                    onChange={(e) => {
                      setRawText(e.target.value);
                      handleParseContent(e.target.value);
                    }}
                  />
                  <div className="bulk-import-paste-footer">
                    <span className="bulk-import-paste-tip">
                      Tip: Copy directly from Microsoft Excel or Google Sheets.
                    </span>
                    <div className="bulk-import-paste-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary bulk-import-sample-btn"
                        onClick={() => {
                          const sample = TEMPLATES[importType]?.csv || '';
                          setRawText(sample);
                          handleParseContent(sample);
                        }}
                      >
                        <Sparkles size={13} />
                        <span>Load Sample {importType.charAt(0).toUpperCase() + importType.slice(1)} Data</span>
                      </button>
                      {rawText && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost bulk-import-clear-btn"
                          onClick={handleReset}
                        >
                          Clear Text
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 4. Parse Error Alert */}
              {parseError && (
                <div className="bulk-import-error-alert">
                  <AlertTriangle size={18} className="bulk-import-error-icon" />
                  <div>{parseError}</div>
                </div>
              )}

              {/* 5. Live Preview, In-Grid Editing & Validation Results */}
              {parsedData && (
                <div className="bulk-import-preview">
                  {/* Validation Summary & Action Bar */}
                  <div className="bulk-import-validation-bar">
                    <div className="bulk-import-validation-stats">
                      <span className="bulk-import-records-count">
                        Records: {parsedData.total}
                      </span>
                      <span className="bulk-import-stat-pill bulk-import-stat-pill--valid">
                        <CheckCircle2 size={12} /> {parsedData.validCount} Valid
                      </span>
                      {parsedData.invalidCount > 0 && (
                        <span className="bulk-import-stat-pill bulk-import-stat-pill--invalid">
                          <AlertTriangle size={12} /> {parsedData.invalidCount} Invalid
                        </span>
                      )}
                    </div>

                    <div className="bulk-import-validation-actions">
                      <button
                        type="button"
                        onClick={() => handleParseContent(rawText, importType)}
                        className="btn btn-sm bulk-import-validate-btn"
                      >
                        <RefreshCw size={13} /> Validate All Rows
                      </button>
                    </div>
                  </div>

                  {/* Interactive Table Preview with Soft Green / Red Row Highlighting */}
                  <div className="bulk-import-preview-table-wrap">
                    <table className="bulk-import-table bulk-import-table--preview">
                      <thead>
                        <tr className="bulk-import-preview-thead-row">
                          <th className="bulk-import-preview-th bulk-import-preview-th--num">#</th>
                          <th className="bulk-import-preview-th">Title / Name</th>
                          {importType === 'tasks' && (
                            <>
                              <th className="bulk-import-preview-th">Date</th>
                              <th className="bulk-import-preview-th">Time</th>
                              <th className="bulk-import-preview-th">Priority</th>
                            </>
                          )}
                          {importType === 'goals' && (
                            <>
                              <th className="bulk-import-preview-th">Target Date</th>
                              <th className="bulk-import-preview-th">Progress</th>
                            </>
                          )}
                          {importType === 'categories' && (
                            <>
                              <th className="bulk-import-preview-th">Color</th>
                              <th className="bulk-import-preview-th">Description</th>
                            </>
                          )}
                          <th className="bulk-import-preview-th bulk-import-th--right">Validation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* 1. Valid Rows: Slightly Green */}
                        {parsedData.validItems.map((item, idx) => (
                          <tr
                            key={`val-${idx}`}
                            className="bulk-import-preview-row--valid"
                          >
                            <td className="bulk-import-preview-td bulk-import-preview-td--valid-num">{idx + 1}</td>
                            <td className="bulk-import-preview-td bulk-import-td--strong">
                              {item.title || item.name}
                            </td>
                            {importType === 'tasks' && (
                              <>
                                <td className="bulk-import-preview-td bulk-import-td--muted">{item.date}</td>
                                <td className="bulk-import-preview-td bulk-import-td--muted">
                                  {item.startTime ? `${item.startTime} - ${item.endTime || ''}` : 'Anytime'}
                                </td>
                                <td className="bulk-import-preview-td">
                                  <span className="badge badge-primary bulk-import-badge-sm">
                                    {item.priority}
                                  </span>
                                </td>
                              </>
                            )}
                            {importType === 'goals' && (
                              <>
                                <td className="bulk-import-preview-td bulk-import-td--muted">{item.targetDate}</td>
                                <td className="bulk-import-preview-td bulk-import-td--primary">{item.progress}%</td>
                              </>
                            )}
                            {importType === 'categories' && (
                              <>
                                <td className="bulk-import-preview-td">
                                  <div className="bulk-import-color-cell">
                                    <div className="bulk-import-color-swatch" style={{ background: item.color }} />
                                    <span>{item.color}</span>
                                  </div>
                                </td>
                                <td className="bulk-import-preview-td bulk-import-td--muted">{item.description || '—'}</td>
                              </>
                            )}
                            <td className="bulk-import-preview-td bulk-import-td--right">
                              <span className="bulk-import-status-badge bulk-import-status-badge--valid">
                                ✓ VALID
                              </span>
                            </td>
                          </tr>
                        ))}

                        {/* 2. Invalid Rows: Slightly Red with exact error message */}
                        {parsedData.invalidItems.map((inv, idx) => (
                          <tr
                            key={`inv-${idx}`}
                            className="bulk-import-preview-row--invalid"
                          >
                            <td className="bulk-import-preview-td bulk-import-preview-td--invalid-num">{inv.rowNum}</td>
                            <td className="bulk-import-preview-td bulk-import-td--strong">
                              <div>{inv.raw?.title || inv.raw?.name || 'Untitled / Empty'}</div>
                              <div className="bulk-import-row-error-text">
                                ⚠️ Error: {inv.errors.join('; ')}
                              </div>
                            </td>
                            {importType === 'tasks' && (
                              <>
                                <td className="bulk-import-preview-td bulk-import-td--muted">{inv.raw?.date || '—'}</td>
                                <td className="bulk-import-preview-td bulk-import-td--muted">
                                  {inv.raw?.startTime || '—'}
                                </td>
                                <td className="bulk-import-preview-td bulk-import-td--muted">
                                  {inv.raw?.priority || '—'}
                                </td>
                              </>
                            )}
                            {importType === 'goals' && (
                              <>
                                <td className="bulk-import-preview-td bulk-import-td--muted">{inv.raw?.targetDate || '—'}</td>
                                <td className="bulk-import-preview-td bulk-import-td--muted">{inv.raw?.progress || '0'}%</td>
                              </>
                            )}
                            {importType === 'categories' && (
                              <>
                                <td className="bulk-import-preview-td bulk-import-td--muted">{inv.raw?.color || '—'}</td>
                                <td className="bulk-import-preview-td bulk-import-td--muted">{inv.raw?.description || '—'}</td>
                              </>
                            )}
                            <td className="bulk-import-preview-td bulk-import-td--right">
                              <span className="bulk-import-status-badge bulk-import-status-badge--invalid">
                                ✕ INVALID
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Real-Time Bulk Import Progress Line Banner */}
        {importProgress.active && (
          <div className="bulk-import-progress-banner">
            <div className="bulk-import-progress-top">
              <div className="bulk-import-progress-info">
                <div className="bulk-import-progress-spinner-wrap">
                  <RefreshCw size={15} className="spin" color="#0284C7" />
                </div>
                <div>
                  <span className="bulk-import-progress-status">
                    {importProgress.statusText}
                  </span>
                  <p className="bulk-import-progress-sub">
                    Safely inserting in optimized cloud database batches...
                  </p>
                </div>
              </div>
              <div className="bulk-import-progress-pct-wrap">
                <span className="bulk-import-progress-pct">
                  {importProgress.percent}%
                </span>
              </div>
            </div>

            {/* Glowing Animated Progress Line */}
            <div className="bulk-import-progress-track">
              <div
                className="bulk-import-progress-fill"
                style={{ width: `${importProgress.percent}%` }}
              />
            </div>

            <div className="bulk-import-progress-meta">
              <span>
                Inserted: <strong>{importProgress.current}</strong> of <strong>{importProgress.total}</strong> records
              </span>
              <span>
                Batch <strong>{importProgress.batchNum}</strong> of <strong>{importProgress.totalBatches}</strong>
              </span>
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="bulk-import-footer">
          {importResult ? (
            <>
              <button
                type="button"
                className="btn btn-secondary bulk-import-footer-btn"
                onClick={handleReset}
              >
                <RotateCcw size={15} />
                <span>Import Another Batch</span>
              </button>
              <div className="bulk-import-footer-group">
                <button
                  type="button"
                  className="btn btn-secondary bulk-import-footer-btn"
                  onClick={closeModal}
                >
                  <CheckCircle2 size={16} />
                  <span>Done & Close</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary bulk-import-footer-btn"
                  onClick={() => {
                    closeModal();
                    if (importResult.type === 'categories') navigate('/categories');
                    else if (importResult.type === 'goals') navigate('/goals');
                    else if (importResult.type === 'tasks') navigate('/today');
                  }}
                >
                  <ArrowRight size={16} />
                  <span>
                    View{' '}
                    {importResult.type === 'tasks'
                      ? "Today's Tasks"
                      : importResult.type.charAt(0).toUpperCase() + importResult.type.slice(1)}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="bulk-import-footer-group">
                {parsedData && (
                  <button
                    type="button"
                    className="btn btn-ghost bulk-import-reset-btn"
                    onClick={handleReset}
                    disabled={isSubmitting}
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="bulk-import-footer-group bulk-import-footer-group--lg">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeModal}
                  disabled={isSubmitting}
                >
                  {inputMode === 'history' ? 'Close' : 'Cancel'}
                </button>
                {inputMode !== 'history' && (
                  <button
                    type="button"
                    className="btn btn-primary bulk-import-footer-btn"
                    disabled={!parsedData || parsedData.validCount === 0 || isSubmitting}
                    onClick={handleExecuteImport}
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw size={15} className="spin" />
                        <span>
                          Importing {importProgress.percent > 0 ? `(${importProgress.percent}%)` : '...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <UploadCloud size={15} />
                        <span>
                          Import {parsedData ? `${parsedData.validCount} ` : ''}
                          {importType.charAt(0).toUpperCase() + importType.slice(1)}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
export default BulkImportModal;

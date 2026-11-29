import React, { useState, useEffect, useMemo } from 'react';
import {
  HelpCircle,
  Search,
  Plus,
  Edit2,
  Trash2,
  ChevronRight,
  MapPin,
  MousePointerClick,
  X,
  BookOpen,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import '../styles/pages/help-page.css';

export function HelpPage() {
  const { showToast } = useApp();
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedGuide, setSelectedGuide] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Create / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGuide, setEditingGuide] = useState(null);
  const [form, setForm] = useState({
    moduleName: '',
    category: 'Core',
    color: '#3B82F6',
    summary: '',
    steps: [{ stepNumber: 1, title: '', buttonName: '', buttonPosition: '', description: '' }],
  });
  const [saving, setSaving] = useState(false);

  const fetchGuides = async (keepId = null) => {
    setLoading(true);
    try {
      const res = await api.getHelpGuides();
      const list = Array.isArray(res?.data) ? res.data : [];
      setGuides(list);
      if (keepId) {
        const found = list.find((g) => g.id === keepId);
        if (found) setSelectedGuide(found);
      } else if (list.length > 0 && !selectedGuide) {
        setSelectedGuide(list[0]);
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Load Failed', message: err.message || 'Could not load help guides.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGuides();
  }, []);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return guides;
    return guides.filter(
      (g) =>
        (g.moduleName || '').toLowerCase().includes(q) ||
        (g.summary || '').toLowerCase().includes(q) ||
        (g.category || '').toLowerCase().includes(q)
    );
  }, [guides, searchQuery]);

  const openModal = (guide = null) => {
    if (guide) {
      setEditingGuide(guide);
      setForm({
        moduleName: guide.moduleName || '',
        category: guide.category || 'Core',
        color: guide.color || '#3B82F6',
        summary: guide.summary || '',
        steps:
          Array.isArray(guide.steps) && guide.steps.length > 0
            ? guide.steps.map((s, idx) => ({
                stepNumber: s.stepNumber || idx + 1,
                title: s.title || '',
                buttonName: s.buttonName || '',
                buttonPosition: s.buttonPosition || '',
                description: s.description || '',
              }))
            : [{ stepNumber: 1, title: '', buttonName: '', buttonPosition: '', description: '' }],
      });
    } else {
      setEditingGuide(null);
      setForm({
        moduleName: '',
        category: 'Core',
        color: '#3B82F6',
        summary: '',
        steps: [{ stepNumber: 1, title: '', buttonName: '', buttonPosition: '', description: '' }],
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.moduleName.trim()) return;
    setSaving(true);
    const cleanedSteps = form.steps
      .filter((s) => s.title.trim() || s.description.trim())
      .map((s, idx) => ({ ...s, stepNumber: idx + 1 }));
    const payload = { ...form, moduleName: form.moduleName.trim(), steps: cleanedSteps };

    try {
      if (editingGuide) {
        const res = await api.updateHelpGuide(editingGuide.id, payload);
        showToast({ type: 'success', title: 'Updated', message: 'Help guide updated.' });
        setIsModalOpen(false);
        await fetchGuides(res?.data?.id || editingGuide.id);
      } else {
        const res = await api.createHelpGuide(payload);
        showToast({ type: 'success', title: 'Created', message: 'Help guide added.' });
        setIsModalOpen(false);
        await fetchGuides(res?.data?.id);
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Save Failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (guide) => {
    if (!window.confirm(`Delete help guide for "${guide.moduleName}"?`)) return;
    try {
      await api.deleteHelpGuide(guide.id);
      showToast({ type: 'info', title: 'Deleted', message: 'Help guide removed.' });
      if (selectedGuide?.id === guide.id) setSelectedGuide(null);
      await fetchGuides();
    } catch (err) {
      showToast({ type: 'error', title: 'Delete Failed', message: err.message });
    }
  };

  const updateStepField = (idx, field, value) => {
    setForm((prev) => {
      const next = [...prev.steps];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, steps: next };
    });
  };

  return (
    <div className="help-page">
      {/* Header Banner */}
      <div className="help-header-banner">
        <div className="help-header-left">
          <div className="help-header-icon">
            <HelpCircle size={18} />
          </div>
          <div>
            <h1 className="help-header-title">
              Help &amp; Module Process Guide
            </h1>
            <p className="help-header-subtitle">
              Select any module to view step-by-step instructions, button names, and exact UI positions.
            </p>
          </div>
        </div>

        <div className="help-header-actions">
          <div className="help-search-wrap">
            <Search size={14} className="help-search-icon" />
            <input
              type="text"
              placeholder="Search modules..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="help-search-input"
            />
          </div>
          <button
            type="button"
            onClick={() => openModal(null)}
            className="help-add-btn"
          >
            <Plus size={14} /> Add Guide
          </button>
        </div>
      </div>

      {/* 2-Column Layout: Module List + Step-by-Step Guide */}
      <div className="help-layout">
        {/* Left: Module Names */}
        <div className="card help-sidebar">
          <div className="help-sidebar-label">
            Modules ({filteredGuides.length})
          </div>
          {loading ? (
            <div className="help-sidebar-loading">Loading...</div>
          ) : (
            filteredGuides.map((g) => {
              const active = selectedGuide?.id === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGuide(g)}
                  className={`help-module-btn ${active ? 'help-module-btn--active' : ''}`}
                  style={
                    active
                      ? {
                          borderColor: `${g.color || '#3B82F6'}55`,
                          background: `${g.color || '#3B82F6'}18`,
                        }
                      : undefined
                  }
                >
                  <div className="help-module-btn-left">
                    <span className="help-module-dot" style={{ background: g.color || '#3B82F6' }} />
                    <span className="help-module-name">{g.moduleName}</span>
                  </div>
                  <ChevronRight size={14} className="help-module-chevron" />
                </button>
              );
            })
          )}
        </div>

        {/* Right: Step-by-Step Process */}
        <div className="card help-detail-card">
          {!selectedGuide ? (
            <div className="help-empty-state">
              <BookOpen size={36} className="help-empty-icon" />
              <p>Select a module on the left to view its step-by-step process.</p>
            </div>
          ) : (
            <div className="help-detail-content">
              <div className="help-detail-header">
                <div>
                  <span
                    className="help-guide-category"
                    style={{
                      background: `${selectedGuide.color || '#3B82F6'}1A`,
                      color: selectedGuide.color || '#3B82F6',
                    }}
                  >
                    {selectedGuide.category || 'Module'}
                  </span>
                  <h2 className="help-guide-title">
                    {selectedGuide.moduleName}
                  </h2>
                  {selectedGuide.summary && (
                    <p className="help-guide-summary">{selectedGuide.summary}</p>
                  )}
                </div>
                <div className="help-detail-actions">
                  <button type="button" onClick={() => openModal(selectedGuide)} className="btn btn-secondary btn-sm">
                    <Edit2 size={13} /> Edit
                  </button>
                  <button type="button" onClick={() => handleDelete(selectedGuide)} className="btn btn-secondary btn-sm help-delete-btn">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div className="help-steps-list">
                {(selectedGuide.steps || []).map((step, idx) => (
                  <div key={idx} className="help-step-card">
                    <div
                      className="help-step-number"
                      style={{
                        background: `${selectedGuide.color || '#3B82F6'}20`,
                        color: selectedGuide.color || '#3B82F6',
                      }}
                    >
                      {step.stepNumber || idx + 1}
                    </div>
                    <div className="help-step-body">
                      <div className="help-step-title">
                        {step.title}
                      </div>
                      <div className="help-step-badges">
                        {step.buttonName && (
                          <span className="help-step-badge-btn">
                            <MousePointerClick size={12} /> Button: {step.buttonName}
                          </span>
                        )}
                        {step.buttonPosition && (
                          <span className="help-step-badge-pos">
                            <MapPin size={12} /> Position: {step.buttonPosition}
                          </span>
                        )}
                      </div>
                      {step.description && (
                        <p className="help-step-desc">
                          {step.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div
          className="help-modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
        >
          <div className="card help-modal-card">
            <div className="help-modal-header">
              <h3 className="help-modal-title">
                {editingGuide ? `Edit ${editingGuide.moduleName}` : 'Add Module Help Guide'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="help-modal-close">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="help-modal-form">
              <div className="help-modal-row">
                <input
                  type="text"
                  required
                  placeholder="Module Name"
                  value={form.moduleName}
                  onChange={(e) => setForm({ ...form, moduleName: e.target.value })}
                  className="help-modal-input"
                />
                <input
                  type="text"
                  placeholder="Category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="help-modal-input"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Module summary..."
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                className="help-modal-input"
              />

              <div className="help-modal-steps-header">
                <span className="help-modal-steps-label">Step-by-Step Process</span>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      steps: [...prev.steps, { stepNumber: prev.steps.length + 1, title: '', buttonName: '', buttonPosition: '', description: '' }],
                    }))
                  }
                  className="btn btn-secondary btn-sm"
                >
                  <Plus size={13} /> Add Step
                </button>
              </div>

              {form.steps.map((st, idx) => (
                <div key={idx} className="help-modal-step-card">
                  <div className="help-modal-step-top">
                    <span className="help-modal-step-num">Step {idx + 1}</span>
                    {form.steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, steps: prev.steps.filter((_, i) => i !== idx) }))}
                        className="help-modal-step-remove"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Step Title"
                    value={st.title}
                    onChange={(e) => updateStepField(idx, 'title', e.target.value)}
                    className="help-modal-step-input"
                  />
                  <div className="help-modal-step-grid">
                    <input
                      type="text"
                      placeholder="Button Name (e.g. + Add Task)"
                      value={st.buttonName}
                      onChange={(e) => updateStepField(idx, 'buttonName', e.target.value)}
                      className="help-modal-step-input"
                    />
                    <input
                      type="text"
                      placeholder="Button Position (e.g. Top-Right)"
                      value={st.buttonPosition}
                      onChange={(e) => updateStepField(idx, 'buttonPosition', e.target.value)}
                      className="help-modal-step-input"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Step instructions..."
                    value={st.description}
                    onChange={(e) => updateStepField(idx, 'description', e.target.value)}
                    className="help-modal-step-input"
                  />
                </div>
              ))}

              <div className="help-modal-footer">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary btn-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
                  {saving ? 'Saving...' : 'Save Guide'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default HelpPage;


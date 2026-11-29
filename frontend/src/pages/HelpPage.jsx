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
    <div style={{ padding: '16px 20px', maxWidth: '1440px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Header Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '12px 16px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.12) 0%, rgba(139, 92, 246, 0.08) 100%)',
          border: '1px solid rgba(59, 130, 246, 0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'rgba(59, 130, 246, 0.18)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#3B82F6',
            }}
          >
            <HelpCircle size={18} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Help &amp; Module Process Guide
            </h1>
            <p style={{ margin: '1px 0 0', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
              Select any module to view step-by-step instructions, button names, and exact UI positions.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search modules..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '7px 10px 7px 30px',
                borderRadius: '8px',
                background: 'var(--card-bg)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-primary)',
                fontSize: '0.78rem',
                width: '190px',
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => openModal(null)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '8px',
              background: '#3B82F6',
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: '0.8rem',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <Plus size={14} /> Add Guide
          </button>
        </div>
      </div>

      {/* 2-Column Layout: Module List + Step-by-Step Guide */}
      <div style={{ display: 'grid', gridTemplateColumns: '280px minmax(0, 1fr)', gap: '14px', alignItems: 'start' }}>
        {/* Left: Module Names */}
        <div className="card" style={{ padding: '10px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', padding: '4px 8px' }}>
            Modules ({filteredGuides.length})
          </div>
          {loading ? (
            <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>Loading...</div>
          ) : (
            filteredGuides.map((g) => {
              const active = selectedGuide?.id === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGuide(g)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    width: '100%',
                    textAlign: 'left',
                    padding: '9px 10px',
                    borderRadius: '8px',
                    border: active ? `1px solid ${g.color || '#3B82F6'}55` : '1px solid transparent',
                    background: active ? `${g.color || '#3B82F6'}18` : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: active ? 700 : 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: g.color || '#3B82F6', flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.moduleName}</span>
                  </div>
                  <ChevronRight size={14} style={{ opacity: active ? 1 : 0.4, flexShrink: 0 }} />
                </button>
              );
            })
          )}
        </div>

        {/* Right: Step-by-Step Process */}
        <div className="card" style={{ padding: '18px 20px', borderRadius: '12px', minHeight: '420px' }}>
          {!selectedGuide ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
              <BookOpen size={36} style={{ opacity: 0.4, margin: '0 auto 10px' }} />
              <p>Select a module on the left to view its step-by-step process.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
                <div>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      padding: '2px 8px',
                      borderRadius: '5px',
                      background: `${selectedGuide.color || '#3B82F6'}1A`,
                      color: selectedGuide.color || '#3B82F6',
                    }}
                  >
                    {selectedGuide.category || 'Module'}
                  </span>
                  <h2 style={{ margin: '6px 0 4px', fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {selectedGuide.moduleName}
                  </h2>
                  {selectedGuide.summary && (
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{selectedGuide.summary}</p>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                  <button type="button" onClick={() => openModal(selectedGuide)} className="btn btn-secondary btn-sm">
                    <Edit2 size={13} /> Edit
                  </button>
                  <button type="button" onClick={() => handleDelete(selectedGuide)} className="btn btn-secondary btn-sm" style={{ color: '#EF4444' }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {(selectedGuide.steps || []).map((step, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '14px 16px',
                      borderRadius: '10px',
                      background: 'var(--surface-bg)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      gap: '12px',
                      alignItems: 'flex-start',
                    }}
                  >
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '8px',
                        background: `${selectedGuide.color || '#3B82F6'}20`,
                        color: selectedGuide.color || '#3B82F6',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {step.stepNumber || idx + 1}
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                        {step.title}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {step.buttonName && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              padding: '3px 9px',
                              borderRadius: '6px',
                              background: 'rgba(16, 185, 129, 0.14)',
                              color: '#10B981',
                            }}
                          >
                            <MousePointerClick size={12} /> Button: {step.buttonName}
                          </span>
                        )}
                        {step.buttonPosition && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              padding: '3px 9px',
                              borderRadius: '6px',
                              background: 'rgba(139, 92, 246, 0.14)',
                              color: '#A78BFA',
                            }}
                          >
                            <MapPin size={12} /> Position: {step.buttonPosition}
                          </span>
                        )}
                      </div>
                      {step.description && (
                        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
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
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(0,0,0,0.7)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
        >
          <div className="card" style={{ width: '100%', maxWidth: '620px', maxHeight: '88vh', overflowY: 'auto', padding: '20px', borderRadius: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                {editingGuide ? `Edit ${editingGuide.moduleName}` : 'Add Module Help Guide'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                <input
                  type="text"
                  required
                  placeholder="Module Name"
                  value={form.moduleName}
                  onChange={(e) => setForm({ ...form, moduleName: e.target.value })}
                  style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                />
                <input
                  type="text"
                  placeholder="Category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                />
              </div>
              <textarea
                rows={2}
                placeholder="Module summary..."
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 800 }}>Step-by-Step Process</span>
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
                <div key={idx} style={{ padding: '10px', borderRadius: '10px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#3B82F6' }}>Step {idx + 1}</span>
                    {form.steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, steps: prev.steps.filter((_, i) => i !== idx) }))}
                        style={{ background: 'transparent', border: 'none', color: '#EF4444', cursor: 'pointer' }}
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
                    style={{ padding: '7px 10px', borderRadius: '7px', background: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <input
                      type="text"
                      placeholder="Button Name (e.g. + Add Task)"
                      value={st.buttonName}
                      onChange={(e) => updateStepField(idx, 'buttonName', e.target.value)}
                      style={{ padding: '7px 10px', borderRadius: '7px', background: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                    />
                    <input
                      type="text"
                      placeholder="Button Position (e.g. Top-Right)"
                      value={st.buttonPosition}
                      onChange={(e) => updateStepField(idx, 'buttonPosition', e.target.value)}
                      style={{ padding: '7px 10px', borderRadius: '7px', background: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Step instructions..."
                    value={st.description}
                    onChange={(e) => updateStepField(idx, 'description', e.target.value)}
                    style={{ padding: '7px 10px', borderRadius: '7px', background: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                  />
                </div>
              ))}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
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


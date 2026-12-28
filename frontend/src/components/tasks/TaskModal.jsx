import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Calendar,
  Clock,
  Tag,
  Flag,
  Target,
  AlertTriangle,
  Palette,
  Check,
  Save,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayDateString } from '../../utils/dateUtils';
import { findScheduleConflict, timeToMinutes } from '../../utils/taskUtils';
import { CustomSelect } from '../common/CustomSelect';
import '../../styles/components/task-modal.css';
import '../../styles/pages/task-editor-page.css';

const PRESET_COLORS = [
  { name: 'Category Default', value: '', label: 'Default' },
  { name: 'Emerald Green', value: '#10B981' },
  { name: 'Sapphire Blue', value: '#1769FF' },
  { name: 'Sky Blue', value: '#0284C7' },
  { name: 'Violet', value: '#8B5CF6' },
  { name: 'Purple', value: '#7C3AED' },
  { name: 'Rose Red', value: '#F43F5E' },
  { name: 'Crimson Red', value: '#EF4444' },
  { name: 'Amber Orange', value: '#F59E0B' },
  { name: 'Teal Cyan', value: '#0D9488' },
  { name: 'Indigo', value: '#4F46E5' },
  { name: 'Slate Gray', value: '#64748B' },
];

export function TaskModal() {
  const {
    activeModal,
    closeModal,
    addTask,
    updateTask,
    categories,
    goals,
    selectedDate,
    tasks,
  } = useApp();

  const isOpen = activeModal?.type === 'task';
  const existingTask = activeModal?.data || null;
  const isEditing = Boolean(existingTask?.id);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(selectedDate || getTodayDateString());
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [color, setColor] = useState('');
  const [priority, setPriority] = useState('');
  const [goalId, setGoalId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (existingTask && existingTask.id) {
      setTitle(existingTask.title || '');
      setDescription(existingTask.description || '');
      setDate(existingTask.date || selectedDate || getTodayDateString());
      setStartTime(existingTask.startTime || '');
      setEndTime(existingTask.endTime || '');
      setCategoryId(existingTask.categoryId || '');
      setColor(existingTask.color || '');
      setPriority(existingTask.priority || '');
      setGoalId(existingTask.goalId || '');
    } else {
      setTitle(existingTask?.title || '');
      setDescription(existingTask?.description || '');
      setDate(existingTask?.date || selectedDate || getTodayDateString());
      setStartTime(existingTask?.startTime || '');
      setEndTime(existingTask?.endTime || '');
      setCategoryId(existingTask?.categoryId || '');
      setColor(existingTask?.color || '');
      setPriority(existingTask?.priority || '');
      setGoalId(existingTask?.goalId || '');
    }
    setError('');
  }, [isOpen, existingTask, selectedDate]);

  const liveConflict = useMemo(() => {
    if (!date || !startTime || !endTime) return null;
    return findScheduleConflict({
      date,
      startTime,
      endTime,
      tasks,
      excludeTaskId: isEditing ? existingTask?.id : null,
    });
  }, [date, startTime, endTime, tasks, isEditing, existingTask?.id]);

  if (!isOpen) return null;

  const currentCategory = categories.find((c) => c.id === categoryId);
  const currentGoal = goals.find((g) => g.id === goalId);
  const goalCategory = currentGoal
    ? categories.find(
        (c) =>
          (currentGoal.categoryId && c.id === currentGoal.categoryId) ||
          (currentGoal.category && c.name?.toLowerCase() === currentGoal.category?.toLowerCase())
      )
    : null;
  const PRIORITY_COLORS = { High: '#EF4444', Medium: '#F59E0B', Low: '#10B981' };
  const hasAutoColorSource = Boolean(categoryId || goalId || priority);
  const autoColor =
    currentCategory?.color ||
    currentGoal?.color ||
    goalCategory?.color ||
    (priority ? PRIORITY_COLORS[priority] : null);
  const effectiveColor = autoColor || color || '#1769FF';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }

    if (startTime && endTime && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setError('End time must be after start time.');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      date,
      startTime: startTime || null,
      endTime: endTime || null,
      categoryId: categoryId || null,
      color: hasAutoColorSource ? (autoColor || null) : (color || null),
      priority: priority || 'Medium',
      goalId: goalId || null,
    };

    if (isEditing) {
      updateTask(existingTask.id, payload);
    } else {
      addTask(payload);
    }

    closeModal();
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="te-unified-card te-modal-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="te-card-header">
          <div className="te-topbar-left">
            <span
              className="te-accent-dot"
              style={{ background: effectiveColor, boxShadow: `0 0 10px ${effectiveColor}` }}
            />
            <h2 className="te-title">{isEditing ? 'Edit Task' : 'Create New Task'}</h2>
          </div>

          <button
            type="button"
            className="btn-icon"
            onClick={closeModal}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {error && <div className="task-modal-error">{error}</div>}

        {/* 2-Column Body */}
        <div className="te-grid">
          {/* Left Column: Core Details & Accent Color */}
          <div className="te-col">
            <h3 className="te-section-title">Task Details</h3>

            <div className="form-group task-modal-group">
              <label className="form-label">Task Title<span className="required-star">*</span></label>
              <input
                type="text"
                className="form-input"
                placeholder="Enter task title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-group task-modal-group">
              <label className="form-label">Description</label>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="Enter context, subtasks, or deliverables"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Color Accent Selector (only shown when Category, Goal & Priority are not selected) */}
            {!categoryId && !goalId && !priority && (
              <div className="task-modal-color-box">
                <div className="task-modal-color-header">
                  <span className="task-modal-color-title">
                    <Palette size={14} color={effectiveColor} />
                    Task Color Accent
                  </span>

                  <div className="task-modal-color-preview">
                    <span className="task-modal-color-name">
                      {color ? 'Custom Color' : 'Default'}
                    </span>
                    <div
                      className="task-modal-color-dot"
                      style={{ background: effectiveColor }}
                      title={`Current color: ${effectiveColor}`}
                    />
                  </div>
                </div>

                <div className="task-modal-swatches">
                  {PRESET_COLORS.map((p) => {
                    const isSelected = p.value === '' ? color === '' : color.toLowerCase() === p.value.toLowerCase();
                    const swatchBg = p.value || '#3B82F6';

                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setColor(p.value)}
                        title={p.name}
                        className={`task-modal-swatch ${isSelected ? 'task-modal-swatch--selected' : ''}`}
                        style={{
                          background: swatchBg,
                          ...(isSelected
                            ? {
                                boxShadow: `0 0 10px ${swatchBg}`,
                                outlineColor: swatchBg,
                              }
                            : undefined),
                        }}
                      >
                        {isSelected && <Check size={13} strokeWidth={3.5} />}
                      </button>
                    );
                  })}

                  <label title="Pick custom color" className="task-modal-custom-picker">
                    <input
                      type="color"
                      value={color || '#1769FF'}
                      onChange={(e) => setColor(e.target.value)}
                      className="task-modal-custom-picker-input"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Schedule, Category, Priority & Goal */}
          <div className="te-col">
            <h3 className="te-section-title">Schedule &amp; Organization</h3>

            <div className="te-row-2">
              <div className="form-group task-modal-group">
                <label className="form-label">
                  <Calendar size={14} className="task-modal-label-icon" />
                  Date
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              <div className="form-group task-modal-group">
                <label className="form-label">
                  <Tag size={14} className="task-modal-label-icon" />
                  Category
                </label>
                <CustomSelect
                  value={categoryId}
                  onChange={(val) => setCategoryId(val || '')}
                  options={categories.map((c) => ({
                    value: c.id,
                    label: c.name,
                    color: c.color,
                  }))}
                  placeholder="Select category"
                  searchPlaceholder="Search categories..."
                  showSearch={categories.length > 5}
                  isClearable={true}
                />
              </div>
            </div>

            <div className="te-row-2">
              <div className="form-group task-modal-group">
                <label className="form-label">
                  <Clock size={14} className="task-modal-label-icon" />
                  Start Time
                </label>
                <input
                  type="time"
                  className="form-input"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>

              <div className="form-group task-modal-group">
                <label className="form-label">
                  <Clock size={14} className="task-modal-label-icon" />
                  End Time
                </label>
                <input
                  type="time"
                  className="form-input"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>

            <div className="te-row-2">
              <div className="form-group task-modal-group">
                <label className="form-label">
                  <Flag size={14} className="task-modal-label-icon" />
                  Priority
                </label>
                <CustomSelect
                  value={priority}
                  onChange={(val) => setPriority(val || '')}
                  options={[
                    { value: 'High', label: 'High Priority', color: '#EF4444' },
                    { value: 'Medium', label: 'Medium Priority', color: '#F59E0B' },
                    { value: 'Low', label: 'Low Priority', color: '#10B981' },
                  ]}
                  placeholder="Select priority"
                  showSearch={false}
                  isClearable={true}
                />
              </div>

              <div className="form-group task-modal-group">
                <label className="form-label">
                  <Target size={14} className="task-modal-label-icon--primary" />
                  Linked Goal (Optional)
                </label>
                <CustomSelect
                  value={goalId}
                  onChange={(val) => setGoalId(val || '')}
                  options={goals.map((g) => ({
                    value: g.id,
                    label: g.title,
                    description: g.category || 'General',
                  }))}
                  placeholder="Select goal"
                  searchPlaceholder="Search goals..."
                  showSearch={goals.length > 4}
                  isClearable={true}
                />
              </div>
            </div>

            {liveConflict && (
              <div className="task-modal-conflict">
                <AlertTriangle size={16} className="task-modal-conflict-icon" />
                <span>
                  <strong>Time Conflict:</strong> &quot;{liveConflict.title}&quot; is already scheduled from{' '}
                  {liveConflict.startTime} to {liveConflict.endTime}.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="te-card-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={closeModal}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm">
            <Save size={14} /> {isEditing ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </div>
  );
}

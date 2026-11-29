import React, { useState, useEffect, useMemo } from 'react';
import { X, Calendar, Clock, Tag, Flag, Target, AlertTriangle, Palette, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayDateString } from '../../utils/dateUtils';
import { findScheduleConflict, timeToMinutes } from '../../utils/taskUtils';
import { CustomSelect } from '../common/CustomSelect';
import '../../styles/components/task-modal.css';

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
  const { activeModal, closeModal, addTask, updateTask, categories, goals, selectedDate, tasks } = useApp();

  const isEditing = activeModal?.type === 'task' && activeModal?.data?.id;
  const initialData = activeModal?.data || {};

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(selectedDate || getTodayDateString());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [categoryId, setCategoryId] = useState('');
  const [color, setColor] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [goalId, setGoalId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (activeModal?.type === 'task') {
      setTitle(initialData.title || '');
      setDescription(initialData.description || '');
      setDate(initialData.date || selectedDate || getTodayDateString());
      setStartTime(initialData.startTime || '09:00');
      setEndTime(initialData.endTime || '10:00');
      setCategoryId(initialData.categoryId || categories[0]?.id || 'cat-work');
      setColor(initialData.color || '');
      setPriority(initialData.priority || 'Medium');
      setGoalId(initialData.goalId || '');
      setError('');
    }
  }, [activeModal, categories, initialData.color, initialData.id]);

  // Live conflict detection
  const liveConflict = useMemo(() => {
    if (!date || !startTime || !endTime) return null;
    return findScheduleConflict({
      date,
      startTime,
      endTime,
      tasks,
      excludeTaskId: isEditing ? initialData.id : null,
    });
  }, [date, startTime, endTime, tasks, isEditing, initialData.id]);

  if (activeModal?.type !== 'task') return null;

  const currentCategory = categories.find((c) => c.id === categoryId) || categories[0];
  const effectiveColor = color || currentCategory?.color || '#1769FF';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }

    if (!startTime || !endTime) {
      setError('Please provide both start time and end time.');
      return;
    }

    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setError('End time must be after start time.');
      return;
    }

    const conflict = findScheduleConflict({
      date,
      startTime,
      endTime,
      tasks,
      excludeTaskId: isEditing ? initialData.id : null,
    });

    if (conflict) {
      setError(
        `Time slot conflict: "${conflict.title}" is already scheduled from ${conflict.startTime} to ${conflict.endTime}. Other tasks cannot be scheduled in this slot.`
      );
      return;
    }

    const taskPayload = {
      title: title.trim(),
      description: description.trim(),
      date,
      startTime,
      endTime,
      categoryId,
      color: color || null,
      priority,
      goalId: goalId || null,
    };

    if (isEditing) {
      updateTask(initialData.id, taskPayload);
    } else {
      addTask(taskPayload);
    }

    closeModal();
  };

  return (
    <div className="modal-backdrop" onClick={closeModal}>
      <div className="modal-card task-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="task-modal-header-left">
            <span
              className="task-modal-header-dot"
              style={{
                background: effectiveColor,
                boxShadow: `0 0 10px ${effectiveColor}80`,
              }}
            />
            <h3 className="modal-title">{isEditing ? 'Edit Task' : 'Create New Task'}</h3>
          </div>
          <button type="button" className="btn-icon" onClick={closeModal} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body task-modal-body">
            {error && (
              <div className="task-modal-error">
                {error}
              </div>
            )}

            {/* Task Title */}
            <div className="form-group task-modal-group">
              <label className="form-label">
                Task Title*
              </label>
              <input
                type="text"
                className="form-input"
                placeholder="Enter task title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
            </div>

            {/* Description */}
            <div className="form-group task-modal-group">
              <label className="form-label">Description</label>
              <textarea
                className="form-textarea"
                rows={2}
                placeholder="Enter context, subtasks, or deliverables"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Date & Category Row */}
            <div className="form-row task-modal-row">
              <div className="form-group task-modal-group--flex">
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

              <div className="form-group task-modal-group--flex">
                <label className="form-label">
                  <Tag size={14} className="task-modal-label-icon" />
                  Category
                </label>
                <CustomSelect
                  value={categoryId}
                  onChange={(val) => setCategoryId(val)}
                  options={categories.map((c) => ({
                    value: c.id,
                    label: c.name,
                    color: c.color,
                  }))}
                  placeholder="Select category"
                  searchPlaceholder="Search categories..."
                  showSearch={categories.length > 5}
                />
              </div>
            </div>

            {/* Color Option Selector */}
            <div className="task-modal-color-box">
              <div className="task-modal-color-header">
                <span className="task-modal-color-title">
                  <Palette size={14} color="var(--primary-color)" />
                  Task Color Accent
                </span>

                <div className="task-modal-color-preview">
                  <span className="task-modal-color-name">
                    {color ? 'Custom Color' : `Category (${currentCategory?.name || 'Default'})`}
                  </span>
                  <div
                    className="task-modal-color-dot"
                    style={{ background: effectiveColor }}
                    title={`Current color: ${effectiveColor}`}
                  />
                </div>
              </div>

              {/* Swatches Grid */}
              <div className="task-modal-swatches">
                {PRESET_COLORS.map((p) => {
                  const isSelected = p.value === '' ? color === '' : color.toLowerCase() === p.value.toLowerCase();
                  const swatchBg = p.value || currentCategory?.color || '#3B82F6';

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

                {/* Custom Color Native Picker Button */}
                <label
                  title="Pick custom color"
                  className="task-modal-custom-picker"
                >
                  <input
                    type="color"
                    value={color || currentCategory?.color || '#1769FF'}
                    onChange={(e) => setColor(e.target.value)}
                    className="task-modal-custom-picker-input"
                  />
                </label>
              </div>
            </div>

            {/* Start Time & End Time */}
            <div className="form-row task-modal-row">
              <div className="form-group task-modal-group--flex">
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

              <div className="form-group task-modal-group--flex">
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

            {/* Conflict Warning */}
            {liveConflict && (
              <div className="task-modal-conflict">
                <AlertTriangle size={16} className="task-modal-conflict-icon" />
                <span>
                  <strong>Time Conflict:</strong> "{liveConflict.title}" is already scheduled from{' '}
                  {liveConflict.startTime} to {liveConflict.endTime}.
                </span>
              </div>
            )}

            {/* Priority & Associated Goal */}
            <div className="form-row task-modal-row">
              <div className="form-group task-modal-group--flex">
                <label className="form-label">
                  <Flag size={14} className="task-modal-label-icon" />
                  Priority
                </label>
                <CustomSelect
                  value={priority}
                  onChange={(val) => setPriority(val)}
                  options={[
                    { value: 'High', label: 'High Priority', color: '#EF4444' },
                    { value: 'Medium', label: 'Medium Priority', color: '#F59E0B' },
                    { value: 'Low', label: 'Low Priority', color: '#10B981' },
                  ]}
                  showSearch={false}
                />
              </div>

              <div className="form-group task-modal-group--flex">
                <label className="form-label">
                  <Target size={14} className="task-modal-label-icon--primary" />
                  Associated Goal (Optional)
                </label>
                <CustomSelect
                  value={goalId}
                  onChange={(val) => setGoalId(val)}
                  options={[
                    { value: '', label: 'None (No Goal)' },
                    ...goals.map((g) => ({
                      value: g.id,
                      label: g.title,
                      description: g.category || 'General',
                    })),
                  ]}
                  placeholder="None (no goal)"
                  searchPlaceholder="Search goals..."
                  showSearch={goals.length > 4}
                  isClearable={true}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer task-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button
              type="submit"
              className={`btn btn-primary ${liveConflict ? 'task-modal-submit--disabled' : ''}`}
              disabled={!!liveConflict}
              title={liveConflict ? 'Time slot is already occupied' : undefined}
            >
              {isEditing ? 'Save Changes' : 'Schedule Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

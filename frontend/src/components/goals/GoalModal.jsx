import React, { useState, useEffect } from 'react';
import { X, Calendar } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayDateString } from '../../utils/dateUtils';
import { CustomSelect } from '../common/CustomSelect';
import '../../styles/components/goal-modal.css';

export function GoalModal() {
  const { activeModal, closeModal, addGoal, updateGoal, tasks } = useApp();

  const isEditing = activeModal?.type === 'goal' && activeModal?.data?.id;
  const initialData = activeModal?.data || {};

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [category, setCategory] = useState('General');
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (activeModal?.type === 'goal') {
      setTitle(initialData.title || '');
      setDescription(initialData.description || '');
      setStartDate(initialData.startDate || '');
      setTargetDate(initialData.targetDate || '');
      setCategory(initialData.category || 'General');
      setSelectedTaskIds(initialData.relatedTaskIds || []);
      setError('');
    }
  }, [activeModal]);

  if (activeModal?.type !== 'goal') return null;

  const handleToggleTask = (taskId) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please provide a goal title.');
      return;
    }
    if (title.trim().length > 255) {
      setError('Goal title cannot exceed 255 characters.');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      startDate: startDate || null,
      targetDate: targetDate || null,
      category,
      relatedTaskIds: selectedTaskIds,
    };

    if (isEditing) {
      updateGoal(initialData.id, payload);
    } else {
      addGoal(payload);
    }

    closeModal();
  };

  return (
    <div className="modal-backdrop" onClick={closeModal}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{isEditing ? 'Edit Goal' : 'Create New Goal'}</h3>
          <button type="button" className="btn-icon" onClick={closeModal} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div className="goal-modal-error">
                {error}
              </div>
            )}

            <div className="form-group">
              <label className="form-label">
                Goal Title<span className="required-star">*</span>
              </label>
              <input
                type="text"
                className="form-input"
                placeholder="Enter goal title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label">Description & Target Outcomes</label>
              <textarea
                className="form-textarea"
                rows={3}
                placeholder="Enter what success will look like"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  <Calendar size={14} className="goal-modal-label-icon" />
                  Starting Date
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <Calendar size={14} className="goal-modal-label-icon" />
                  Target Date
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Category</label>
              <CustomSelect
                value={category}
                onChange={(val) => setCategory(val)}
                options={['Study', 'Work', 'Health', 'Learning', 'Development', 'Personal', 'General']}
                showSearch={false}
              />
            </div>

            {/* Related Tasks */}
            <div className="form-group">
              <label className="form-label">Link Related Tasks ({selectedTaskIds.length} selected)</label>
              <div className="goal-modal-tasks-list">
                {tasks.slice(0, 10).map((t) => (
                  <label
                    key={t.id}
                    className={`goal-modal-task-item ${selectedTaskIds.includes(t.id) ? 'goal-modal-task-item--selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedTaskIds.includes(t.id)}
                      onChange={() => handleToggleTask(t.id)}
                    />
                    <span className="goal-modal-task-title">
                      {t.title}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="modal-footer goal-modal-footer">
            <button type="button" className="btn btn-secondary goal-modal-btn" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary goal-modal-btn">
              {isEditing ? 'Save Changes' : 'Create Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

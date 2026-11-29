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
  const [targetDate, setTargetDate] = useState(getTodayDateString(14));
  const [progress, setProgress] = useState(0);
  const [category, setCategory] = useState('General');
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (activeModal?.type === 'goal') {
      setTitle(initialData.title || '');
      setDescription(initialData.description || '');
      setTargetDate(initialData.targetDate || getTodayDateString(14));
      setProgress(initialData.progress !== undefined ? initialData.progress : 0);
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
    if (!targetDate) {
      setError('Please select a target completion date.');
      return;
    }
    const p = Number(progress);
    if (isNaN(p) || p < 0 || p > 100) {
      setError('Progress percentage must be between 0 and 100.');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      targetDate,
      progress: p,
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
                Goal Title*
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
                  Target Date
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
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
            </div>

            <div className="form-group">
              <div className="goal-modal-progress-header">
                <label className="form-label">Progress: {progress}%</label>
                <span className="goal-modal-progress-status">
                  {progress === 100 ? 'Completed' : 'In Progress'}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={progress}
                onChange={(e) => setProgress(e.target.value)}
                className="goal-modal-range"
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

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {isEditing ? 'Save Changes' : 'Create Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

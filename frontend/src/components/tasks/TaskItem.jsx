import React, { useState } from 'react';
import { Check, Clock, MoreVertical, Edit2, Trash2, Calendar, Target } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge, PriorityBadge } from '../common/StatusBadge';
import { formatTime } from '../../utils/dateUtils';
import { getEffectiveStatus } from '../../utils/taskUtils';
import '../../styles/components/task-item.css';

export function TaskItem({ task, showDate = false, compact = false, asCard = false }) {
  const { toggleTaskComplete, openModal, deleteTask, categories, goals, settings } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  const effectiveStatus = getEffectiveStatus(task);
  const isCompleted = effectiveStatus === 'completed';
  const isCancelled = effectiveStatus === 'cancelled';
  const isRescheduledOut = (task.rescheduledToMappings?.length || 0) > 0;
  const isOverdue = effectiveStatus === 'overdue';

  const category = categories.find((c) => c.id === task.categoryId) || {
    name: 'General',
    color: '#64748B',
  };
  const taskColor = task.color || category.color || '#3B82F6';

  const linkedGoal = goals.find((g) => g.id === task.goalId || g.relatedTaskIds?.includes(task.id));

  const is12Hour = settings.timeFormat !== '24h';

  // ----------------------------------------------------
  // CARD VIEW LAYOUT (True Grid Card)
  // ----------------------------------------------------
  if (asCard) {
    return (
      <div
        className={`task-card-box ${isCompleted ? 'is-completed' : ''} ${menuOpen ? 'task-card-box--menu-open' : ''}`}
        style={{ borderLeftColor: taskColor }}
      >
        {/* Card Header: Category Tag, Priority Badge & Action Menu */}
        <div className="task-card-header">
          <div className="task-card-badges">
            <span
              className="task-category-pill"
              style={{
                backgroundColor: `${category.color}18`,
                borderColor: `${category.color}38`,
              }}
            >
              <span
                className="task-category-dot"
                style={{ backgroundColor: category.color }}
              />
              {category.name}
            </span>
            <PriorityBadge priority={task.priority} />
          </div>

          {/* Action Menu */}
          <div className="task-menu-wrap" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {!isCompleted && !isRescheduledOut && !isCancelled && (
              <button
                type="button"
                className="task-reschedule-r-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  openModal('reschedule', task);
                }}
                title="Reschedule task"
              >
                R
              </button>
            )}
            <button
              type="button"
              className="btn-icon task-card-menu-btn"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(!menuOpen);
              }}
              aria-label="Task actions"
            >
              <MoreVertical size={15} />
            </button>

            {menuOpen && (
              <>
                <div
                  className="task-menu-backdrop"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                  }}
                />
                <div className="task-menu-dropdown">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm task-menu-item"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                      openModal('task', task);
                    }}
                  >
                    <Edit2 size={13} />
                    Edit Task
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm task-menu-item task-menu-item--danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                      deleteTask(task.id);
                    }}
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Card Body: Checkbox, Title & Description */}
        <div className="task-card-body">
          {isCancelled ? (
            <span
              className="custom-checkbox task-item-checkbox"
              style={{
                borderRadius: '50%',
                borderColor: 'rgba(239, 68, 68, 0.7)',
                background: 'rgba(239, 68, 68, 0.16)',
                color: '#F87171',
                fontSize: '0.72rem',
                fontWeight: 800,
                cursor: 'default',
              }}
              title={task.cancelRemarks ? `Cancelled: ${task.cancelRemarks}` : 'Cancelled'}
            >
              ✕
            </span>
          ) : !isRescheduledOut ? (
            <div
              className={`custom-checkbox task-item-checkbox ${isCompleted ? 'checked' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                toggleTaskComplete(task.id);
              }}
              role="checkbox"
              aria-checked={isCompleted}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  toggleTaskComplete(task.id);
                }
              }}
              title={isCompleted ? 'Mark as incomplete' : 'Mark as completed'}
            >
              {isCompleted && <Check size={14} strokeWidth={3} />}
            </div>
          ) : (
            <span
              className="custom-checkbox task-item-checkbox"
              style={{
                borderRadius: '50%',
                borderColor: 'rgba(59, 130, 246, 0.7)',
                background: 'rgba(59, 130, 246, 0.16)',
                color: '#60A5FA',
                fontSize: '0.72rem',
                fontWeight: 800,
                cursor: 'default',
              }}
              title="Rescheduled"
            >
              R
            </span>
          )}

          <div className="task-card-content">
            <span
              className={`task-card-title ${isCompleted || isCancelled ? 'task-card-title--completed' : ''}`}
              onClick={() => openModal('task', task)}
              title="Click to edit task"
            >
              {task.title}
            </span>
            {isCancelled && (
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#FCA5A5', marginTop: '3px' }}>
                Cancelled{task.cancelRemarks ? ` — Reason: ${task.cancelRemarks}` : ''}
              </div>
            )}
            {task.description && (
              <p className="task-card-desc">
                {task.description}
              </p>
            )}
            {(task.rescheduledToMappings?.length > 0 || task.rescheduledFromMappings?.length > 0) && (() => {
              const toList = task.rescheduledToMappings || [];
              const fromList = task.rescheduledFromMappings || [];
              const latestTo = toList[toList.length - 1]?.reschedule;
              const latestFrom = fromList[fromList.length - 1]?.reschedule;
              return (
                <>
                  {latestTo && (
                    <div style={{ marginTop: 4, fontSize: '0.72rem', fontWeight: 600, color: '#FBBF24' }}>
                      {toList.length > 1 ? `Rescheduled (${toList.length}×)` : 'Rescheduled'} → {latestTo.newDate}
                      {latestTo.newStartTime ? ` (${formatTime(latestTo.newStartTime, true)}${latestTo.newEndTime ? ` - ${formatTime(latestTo.newEndTime, true)}` : ''})` : ''}
                    </div>
                  )}
                  {latestFrom && (
                    <div style={{ marginTop: 4, fontSize: '0.72rem', fontWeight: 600, color: '#38BDF8' }}>
                      Rescheduled from {latestFrom.previousDate}
                      {latestFrom.previousStartTime ? ` (${formatTime(latestFrom.previousStartTime, true)}${latestFrom.previousEndTime ? ` - ${formatTime(latestFrom.previousEndTime, true)}` : ''})` : ''}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>

        {/* Card Footer: Goal, Time & Status */}
        <div className="task-card-footer">
          <div className="task-card-meta">
            {task.startTime && (
              <span
                className={`task-time-pill ${isOverdue ? 'task-time-pill--overdue' : ''}`}
                title={`Scheduled: ${formatTime(task.startTime, is12Hour)} - ${formatTime(task.endTime, is12Hour)}`}
              >
                <Clock size={11} />
                {formatTime(task.startTime, is12Hour)}
              </span>
            )}
            {linkedGoal && (
              <span
                className="task-goal-pill"
                title={`Associated with Goal: ${linkedGoal.title}`}
              >
                <Target size={11} />
                {linkedGoal.title}
              </span>
            )}
          </div>

          <StatusBadge status={effectiveStatus} />
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // ROW / LIST VIEW LAYOUT (Compact & Standard)
  // ----------------------------------------------------
  return (
    <div
      className={`task-row-item ${compact ? 'compact' : ''} ${isCompleted ? 'task-row-item--completed' : ''} ${menuOpen ? 'task-row-item--menu-open' : ''}`}
    >
      {/* Category indicator line flush with card edge */}
      <div
        className="task-row-indicator"
        style={{ backgroundColor: taskColor }}
      />

      {/* Custom Checkbox aligned with first line */}
      {isCancelled ? (
        <span
          className="custom-checkbox task-item-checkbox"
          style={{
            borderRadius: '50%',
            borderColor: 'rgba(239, 68, 68, 0.7)',
            background: 'rgba(239, 68, 68, 0.16)',
            color: '#F87171',
            fontSize: '0.72rem',
            fontWeight: 800,
            cursor: 'default',
          }}
          title={task.cancelRemarks ? `Cancelled: ${task.cancelRemarks}` : 'Cancelled'}
        >
          ✕
        </span>
      ) : (
        <div
          className={`custom-checkbox task-item-checkbox ${isCompleted ? 'checked' : ''}`}
          onClick={() => toggleTaskComplete(task.id)}
          role="checkbox"
          aria-checked={isCompleted}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              toggleTaskComplete(task.id);
            }
          }}
          title={isCompleted ? 'Mark as incomplete' : 'Mark as completed'}
        >
          {isCompleted && <Check size={14} strokeWidth={3} />}
        </div>
      )}

      {/* Task Content */}
      <div className="task-row-content">
        <div className="task-row-title-row">
          <span
            className={`task-row-title ${isCompleted ? 'task-row-title--completed' : ''}`}
          >
            {task.title}
          </span>
          <span
            className="task-category-pill"
            style={{
              backgroundColor: `${category.color}18`,
              borderColor: `${category.color}38`,
            }}
          >
            <span
              className="task-category-dot"
              style={{ backgroundColor: category.color }}
            />
            {category.name}
          </span>
          <PriorityBadge priority={task.priority} />
          {linkedGoal && (
            <span
              className="task-goal-pill task-goal-pill--row"
              title={`Associated with Goal: ${linkedGoal.title}`}
            >
              <Target size={11} />
              {linkedGoal.title}
            </span>
          )}
        </div>

        {task.description && (
          <p className="task-row-desc">
            {task.description}
          </p>
        )}

        <div className="task-row-meta">
          {showDate && task.date && (
            <span className="task-row-date">
              <Calendar size={12} />
              {task.date}
            </span>
          )}
          {task.startTime && (
            <span
              className={`task-time-pill task-time-pill--row ${isOverdue ? 'task-time-pill--overdue' : ''}`}
              title={`Scheduled: ${formatTime(task.startTime, is12Hour)} - ${formatTime(task.endTime, is12Hour)}`}
            >
              <Clock size={11} />
              {formatTime(task.startTime, is12Hour)} – {formatTime(task.endTime, is12Hour)}
            </span>
          )}
        </div>
      </div>

      {/* Status Badge */}
      <div className="task-row-status">
        <StatusBadge status={effectiveStatus} />
      </div>

      {/* Actions menu */}
      <div className="task-menu-wrap">
        <button
          type="button"
          className="btn-icon task-row-menu-btn"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Task actions"
        >
          <MoreVertical size={16} />
        </button>

        {menuOpen && (
          <>
            <div
              className="task-menu-backdrop"
              onClick={() => setMenuOpen(false)}
            />
            <div className="task-menu-dropdown">
              <button
                type="button"
                className="btn btn-ghost btn-sm task-menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  openModal('task', task);
                }}
              >
                <Edit2 size={13} />
                Edit Task
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm task-menu-item task-menu-item--danger"
                onClick={() => {
                  setMenuOpen(false);
                  deleteTask(task.id);
                }}
              >
                <Trash2 size={13} />
                Delete
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

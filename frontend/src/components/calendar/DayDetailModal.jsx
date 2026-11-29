import React, { useState } from 'react';
import {
  X,
  Calendar as CalendarIcon,
  Plus,
  Clock,
  List as ListIcon,
  Check,
  Edit2,
  Trash2,
  MapPin,
  Target,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDate, formatTime } from '../../utils/dateUtils';
import { getEffectiveStatus } from '../../utils/taskUtils';
import { DailyScheduleTimeline } from '../tasks/DailyScheduleTimeline';
import '../../styles/components/day-detail-modal.css';

export function DayDetailModal({ date, onClose }) {
  const {
    tasks,
    events,
    categories,
    goals,
    openModal,
    deleteEvent,
    deleteTask,
    toggleTaskComplete,
    settings,
    workChains = {},
  } = useApp();

  const [activeTab, setActiveTab] = useState('timeline'); // 'timeline', 'list', or 'chain'
  const is12Hour = settings?.timeFormat !== '24h';

  if (!date) return null;

  const dateChain = workChains?.[date] || { chain: [] };

  // Filter tasks & events for this date
  const dayTasks = tasks.filter((t) => t.date === date);
  const dayEvents = events.filter((e) => e.date === date);
  const totalEntries = dayTasks.length + dayEvents.length;

  // Combined sorted list for List tab
  const allItems = [
    ...dayEvents.map((e) => ({ ...e, isEvent: true })),
    ...dayTasks.map((t) => ({ ...t, isEvent: false })),
  ].sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));

  return (
    <div
      className="modal-backdrop ddm-backdrop"
      onClick={onClose}
    >
      <div
        className="modal-card ddm-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="ddm-header">
          <div className="ddm-header-left">
            <div className="ddm-header-icon">
              <CalendarIcon size={22} strokeWidth={2.3} />
            </div>
            <div className="ddm-header-text">
              <h2 className="ddm-title">
                {formatDate(date, { month: 'short', day: 'numeric', year: 'numeric' })} Schedule
              </h2>
              <div className="ddm-meta-row">
                <span className="ddm-entries-badge">
                  {totalEntries} {totalEntries === 1 ? 'entry' : 'entries'} planned
                </span>
                <span className="ddm-weekday-label">
                  • {formatDate(date, { weekday: 'long' })}
                </span>
              </div>
            </div>
          </div>

          {/* Close button (X) */}
          <button
            type="button"
            className="btn-icon ddm-close-btn"
            onClick={onClose}
            aria-label="Close modal"
            title="Close"
          >
            <X size={20} strokeWidth={2.5} />
          </button>
        </div>

        {/* Action Toolbar strip */}
        <div className="ddm-toolbar">
          {/* Segmented Switcher */}
          <div className="ddm-tabs">
            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              className={`ddm-tab-btn ${activeTab === 'timeline' ? 'is-active' : ''}`}
            >
              <Clock size={13} />
              Timeline
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`ddm-tab-btn ${activeTab === 'list' ? 'is-active' : ''}`}
            >
              <ListIcon size={13} />
              List
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chain')}
              className={`ddm-tab-btn ddm-tab-btn--chain ${activeTab === 'chain' ? 'is-active' : ''}`}
            >
              <span>🔗</span>
              Work Chain ({dateChain.chain?.length || 0})
            </button>
          </div>

          {/* Quick Add Buttons */}
          <div className="ddm-quick-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm ddm-add-task-btn"
              onClick={() => {
                onClose();
                openModal('task', { date });
              }}
            >
              <Plus size={14} strokeWidth={2.5} /> Task
            </button>
            <button
              type="button"
              className="btn btn-sm ddm-add-event-btn"
              onClick={() => {
                onClose();
                openModal('event', { date });
              }}
            >
              <Plus size={14} strokeWidth={2.5} /> Event
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="ddm-body">
          {activeTab === 'timeline' ? (
            <DailyScheduleTimeline
              date={date}
              compact={false}
              showHeader={false}
              includeEvents={true}
              onAddTask={() => {
                onClose();
                openModal('task', { date });
              }}
              onAddEvent={() => {
                onClose();
                openModal('event', { date });
              }}
              emptyMessage={`No tasks or events scheduled for ${formatDate(date, { month: 'short', day: 'numeric' })}.`}
            />
          ) : activeTab === 'chain' ? (
            (dateChain.chain && dateChain.chain.length > 0) ? (
              <div className="ddm-stack">
                <div className="ddm-chain-intro">
                  Continuous productivity chain with auto-computed break gaps & remarks:
                </div>
                {dateChain.chain.map((node, i) => {
                  const isWork = node.type === 'work';
                  const durMinutes = Math.floor((node.durationSeconds || 0) / 60);
                  const durHours = Math.floor(durMinutes / 60);
                  const remM = durMinutes % 60;
                  const durLabel = durHours > 0 ? `${durHours}h ${remM}m` : `${durMinutes}m`;
                  return (
                    <div
                      key={node.id || i}
                      className={`ddm-chain-node ${isWork ? 'ddm-chain-node--work' : 'ddm-chain-node--break'}`}
                    >
                      <div className="ddm-chain-node-left">
                        <span className="ddm-chain-emoji">{isWork ? '💼' : '☕'}</span>
                        <div>
                          <div className="ddm-chain-node-title">
                            {isWork ? (node.taskTitle || 'Focus Work Session') : `Break / Interruption: ${node.reason}`}
                          </div>
                          <div className="ddm-chain-node-time">
                            {node.startTime} – {node.endTime}
                            {!isWork && node.remarks && node.remarks !== node.reason && (
                              <span className="ddm-chain-remarks"> · "{node.remarks}"</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`ddm-chain-dur ${isWork ? 'ddm-chain-dur--work' : 'ddm-chain-dur--break'}`}
                      >
                        {isWork ? durLabel : `⚡ Gap: ${node.durationLabel || durLabel}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="ddm-empty-state">
                No work session chain recorded for {formatDate(date, { month: 'short', day: 'numeric' })}.
              </div>
            )
          ) : allItems.length === 0 ? (
            <div className="ddm-empty-state">
              No scheduled items for this date.
            </div>
          ) : (
            <div className="ddm-stack">
              {allItems.map((item) => {
                const isEvent = !!item.isEvent;
                const cat = categories.find((c) => c.id === item.categoryId) || {
                  color: isEvent ? '#8B5CF6' : '#1769FF',
                  name: isEvent ? 'Event' : 'General',
                };
                const effectiveStatus = isEvent ? 'scheduled' : getEffectiveStatus(item);
                const isCompleted = !isEvent && effectiveStatus === 'completed';

                const linkedGoal = goals.find(
                  (g) => g.id === item.goalId || g.relatedTaskIds?.includes(item.id)
                );

                return (
                  <div
                    key={item.id}
                    className="ddm-list-item"
                    style={{
                      borderLeftColor: isEvent ? '#8B5CF6' : cat.color || '#1769FF',
                    }}
                  >
                    <div className="ddm-list-item-left">
                      {!isEvent && (
                        <div
                          className={`custom-checkbox ddm-list-checkbox ${isCompleted ? 'checked' : ''}`}
                          onClick={() => toggleTaskComplete(item.id)}
                          title={isCompleted ? 'Mark incomplete' : 'Mark complete'}
                        >
                          {isCompleted && <Check size={12} strokeWidth={3} />}
                        </div>
                      )}

                      <div className="ddm-list-item-content">
                        <div className="ddm-list-item-header">
                          <span
                            className={`badge ddm-list-type-badge ${isEvent ? 'badge-primary' : 'badge-neutral'}`}
                          >
                            {isEvent ? 'Event' : 'Task'}
                          </span>
                          <strong
                            className={`ddm-list-item-title ${isCompleted ? 'is-completed' : ''}`}
                          >
                            {item.title}
                          </strong>
                          {item.priority && (
                            <span
                              className={`ddm-priority-badge ${
                                item.priority === 'High' ? 'ddm-priority-badge--high' : ''
                              }`}
                            >
                              {item.priority}
                            </span>
                          )}
                        </div>

                        {item.description && (
                          <p className="ddm-list-item-desc">
                            {item.description}
                          </p>
                        )}

                        <div className="ddm-list-item-meta">
                          <span>
                            <Clock size={12} className="ddm-meta-icon" />
                            {item.startTime
                              ? `${formatTime(item.startTime, is12Hour)} - ${formatTime(item.endTime, is12Hour)}`
                              : 'All day'}
                          </span>
                          {item.location && (
                            <span>
                              <MapPin size={12} className="ddm-meta-icon" />
                              {item.location}
                            </span>
                          )}
                          {linkedGoal && (
                            <span className="ddm-goal-link">
                              <Target size={11} color="var(--primary-color)" />
                              {linkedGoal.title}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions: Edit & Delete */}
                    <div className="ddm-list-item-actions">
                      <button
                        type="button"
                        className="btn-icon ddm-action-btn"
                        onClick={() => {
                          onClose();
                          if (isEvent) openModal('event', item);
                          else openModal('task', item);
                        }}
                        title="Edit"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon ddm-action-btn ddm-action-btn--danger"
                        onClick={() => {
                          if (isEvent) deleteEvent(item.id);
                          else deleteTask(item.id);
                        }}
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="ddm-footer">
          <button
            type="button"
            className="btn btn-secondary ddm-footer-close-btn"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

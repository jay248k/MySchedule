import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  Plus,
  Trash2,
  Edit2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Sparkles,
  HelpCircle,
  Lightbulb,
  X,
  Target,
  CheckCircle2,
  AlertTriangle,
  Flame,
  TrendingDown,
  Layers,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDate, getTodayDateString } from '../utils/dateUtils';
import { CustomSelect } from '../components/common/CustomSelect';
import '../styles/pages/deviations.css';

const REASON_CATEGORIES = [
  { id: 'Social Media / Browsing', label: '📱 Social Media / Browsing', color: '#EF4444' },
  { id: 'Procrastination', label: '⏳ Procrastination / Delaying', color: '#F59E0B' },
  { id: 'Fatigue / Burnout', label: '🥱 Fatigue / Low Energy', color: '#8B5CF6' },
  { id: 'Unexpected Interruption', label: '🚨 Unexpected Interruption', color: '#EC4899' },
  { id: 'Phone Call / Chat', label: '💬 Phone Call / Chatting', color: '#06B6D4' },
  { id: 'Over-engineering / Rabbit Hole', label: '⚙️ Over-engineering / Rabbit Hole', color: '#3B82F6' },
  { id: 'Productive Divergence', label: '🌟 Productive Alternative Work', color: '#10B981' },
  { id: 'Other', label: '❓ Other Reason', color: '#64748B' },
];

const getSafeReasonLabel = (reason) => {
  if (!reason) return 'Deviation Event';
  if (typeof reason === 'object' && reason !== null) {
    return reason.name || reason.label || reason.id || 'Deviation Event';
  }
  return String(reason);
};

const cleanRootCause = (rc) => {
  if (!rc) return '';
  if (typeof rc === 'object') {
    return JSON.stringify(rc);
  }
  const parts = String(rc).split(';').map((s) => s.trim()).filter(Boolean);
  return Array.from(new Set(parts)).join('; ');
};

export function DeviationsPage() {
  const [searchParams] = useSearchParams();
  const {
    tasks = [],
    selectedDate,
    setSelectedDate,
    deviations = [],
    addDeviation,
    updateDeviation,
    deleteDeviation,
    updateTask,
    addTask,
    logRescheduledTask,
    showToast,
  } = useApp();

  useEffect(() => {
    const devId = searchParams.get('deviation');
    if (devId && deviations.length > 0) {
      const el = document.getElementById(`deviation-card-${devId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.style.transition = 'all 0.3s ease';
        el.style.boxShadow = '0 0 0 3px var(--primary-color)';
        setTimeout(() => {
          el.style.boxShadow = '';
        }, 3000);
      }
    }
  }, [searchParams, deviations]);

  const todayStr = getTodayDateString();
  const activeDate = selectedDate || todayStr;
  const isToday = activeDate === todayStr;

  // Reschedule Missed Task State
  const [reschedulingTask, setReschedulingTask] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    date: todayStr,
    startTime: '10:00',
    endTime: '11:00',
  });

  const handleOpenReschedule = (task) => {
    const tDate = task.date || activeDate || todayStr;
    const tStart = task.startTime || '10:00';
    const tEnd = task.endTime || '11:00';
    setReschedulingTask(task);
    setRescheduleForm({
      date: tDate,
      startTime: tStart,
      endTime: tEnd,
    });
  };

  const handleConfirmReschedule = async (e) => {
    e.preventDefault();
    if (!reschedulingTask) return;

    if (reschedulingTask.id && tasks.some((t) => t.id === reschedulingTask.id)) {
      if (updateTask) {
        await updateTask(reschedulingTask.id, {
          date: rescheduleForm.date,
          startTime: rescheduleForm.startTime,
          endTime: rescheduleForm.endTime,
          status: 'pending',
        });
      }
    } else {
      if (addTask) {
        await addTask({
          title: reschedulingTask.title,
          date: rescheduleForm.date,
          startTime: rescheduleForm.startTime,
          endTime: rescheduleForm.endTime,
          status: 'pending',
          priority: 'medium',
        });
      }
    }

    // Log to Work Requests so it appears in /requests under Rescheduled tab with full audit trail
    if (logRescheduledTask) {
      await logRescheduledTask({
        taskId: reschedulingTask.id || null,
        taskTitle: reschedulingTask.title,
        originalDate: reschedulingTask.date || activeDate,
        originalStartTime: reschedulingTask.startTime || '09:00',
        originalEndTime: reschedulingTask.endTime || '10:00',
        newDate: rescheduleForm.date,
        newStartTime: rescheduleForm.startTime,
        newEndTime: rescheduleForm.endTime,
        reason: 'Missed schedule deviation rescheduled',
        remarks: `Rescheduled to ${rescheduleForm.date} (${rescheduleForm.startTime} – ${rescheduleForm.endTime})`,
      });
    }

    if (showToast) {
      showToast({
        type: 'success',
        title: 'Task Rescheduled! 📅',
        message: `"${reschedulingTask.title}" rescheduled to ${rescheduleForm.date} (${rescheduleForm.startTime} – ${rescheduleForm.endTime}).`,
      });
    }
    setReschedulingTask(null);
  };

  // View scope: 'all' (show all created cards) or 'day' (filter by activeDate)
  const [viewScope, setViewScope] = useState('all');

  // Deviations to display (sorted newest first)
  const displayedDeviations = useMemo(() => {
    const base = viewScope === 'day'
      ? deviations.filter((d) => d.date === activeDate)
      : deviations;
    return [...base].sort((a, b) => {
      const dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
      if (dateCmp !== 0) return dateCmp;
      return String(b.startTime || '').localeCompare(String(a.startTime || ''));
    });
  }, [deviations, activeDate, viewScope]);

  // Today's scheduled tasks only (for task selector in modal)
  const selectableTasks = useMemo(
    () => tasks.filter((t) => t.date === todayStr),
    [tasks, todayStr]
  );

  // Active date scheduled tasks for KPI count
  const dateTasks = useMemo(
    () => tasks.filter((t) => t.date === activeDate),
    [tasks, activeDate]
  );

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [rescheduleOnSave, setRescheduleOnSave] = useState(false);
  const [inlineReschedule, setInlineReschedule] = useState({
    date: todayStr,
    startTime: '18:00',
    endTime: '19:00',
  });

  // Form State
  const [form, setForm] = useState({
    date: activeDate,
    startTime: '10:00',
    endTime: '11:00',
    plannedAction: '',
    actualAction: '',
    reasonCategory: 'Social Media / Browsing',
    rootCause: '',
    lessonLearned: '',
    deviationType: 'unproductive',
    taskId: '',
  });

  // Calculate duration in minutes
  const formDurationMinutes = useMemo(() => {
    if (!form.startTime || !form.endTime) return 60;
    const [sh, sm] = form.startTime.split(':').map(Number);
    const [eh, em] = form.endTime.split(':').map(Number);
    const diff = (eh * 60 + em) - (sh * 60 + sm);
    return diff > 0 ? diff : 60;
  }, [form.startTime, form.endTime]);

  // Statistics
  const totalMinutesLost = useMemo(() => {
    return displayedDeviations.reduce((acc, d) => acc + (Number(d.durationMinutes) || 0), 0);
  }, [displayedDeviations]);
  const hoursLost = Math.floor(totalMinutesLost / 60);
  const minsLost = totalMinutesLost % 60;

  const handleOpenAddModal = (task = null) => {
    setEditingId(null);
    setRescheduleOnSave(false);
    setInlineReschedule({
      date: task?.date || todayStr,
      startTime: '18:00',
      endTime: '19:00',
    });
    setForm({
      date: task?.date || activeDate,
      startTime: task?.startTime || '10:00',
      endTime: task?.endTime || '11:00',
      plannedAction: task?.title || '',
      actualAction: '',
      reasonCategory: 'Social Media / Browsing',
      rootCause: '',
      lessonLearned: '',
      deviationType: 'unproductive',
      taskId: task?.id || '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (dev) => {
    setEditingId(dev.id);
    setRescheduleOnSave(false);
    const safeReason = getSafeReasonLabel(dev.reasonCategory);
    setForm({
      date: dev.date,
      startTime: dev.startTime,
      endTime: dev.endTime,
      plannedAction: dev.plannedAction,
      actualAction: dev.actualAction,
      reasonCategory: safeReason,
      rootCause: typeof dev.rootCause === 'object' && dev.rootCause !== null ? JSON.stringify(dev.rootCause) : (dev.rootCause || ''),
      lessonLearned: typeof dev.lessonLearned === 'object' && dev.lessonLearned !== null ? JSON.stringify(dev.lessonLearned) : (dev.lessonLearned || ''),
      deviationType: dev.deviationType || 'unproductive',
      taskId: dev.taskId || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      reasonCategory: getSafeReasonLabel(form.reasonCategory),
      durationMinutes: formDurationMinutes,
    };

    if (editingId) {
      await updateDeviation(editingId, payload);
    } else {
      await addDeviation(payload);
    }

    // If user selected a scheduled task and opted to reschedule it inline
    if (rescheduleOnSave && form.taskId) {
      const selectedTask = selectableTasks.find((t) => t.id === form.taskId);
      if (selectedTask) {
        if (updateTask) {
          await updateTask(selectedTask.id, {
            date: inlineReschedule.date,
            startTime: inlineReschedule.startTime,
            endTime: inlineReschedule.endTime,
            status: 'pending',
          });
        }
        if (logRescheduledTask) {
          await logRescheduledTask({
            taskId: selectedTask.id,
            taskTitle: selectedTask.title,
            originalDate: selectedTask.date || form.date,
            originalStartTime: selectedTask.startTime || form.startTime,
            originalEndTime: selectedTask.endTime || form.endTime,
            newDate: inlineReschedule.date,
            newStartTime: inlineReschedule.startTime,
            newEndTime: inlineReschedule.endTime,
            reason: form.actualAction || 'Rescheduled from deviation log',
            remarks: `Rescheduled to ${inlineReschedule.date} (${inlineReschedule.startTime} – ${inlineReschedule.endTime})`,
          });
        }
        if (showToast) {
          showToast({
            type: 'success',
            title: 'Task Rescheduled! 📅',
            message: `"${selectedTask.title}" moved to ${inlineReschedule.date} (${inlineReschedule.startTime} – ${inlineReschedule.endTime}).`,
          });
        }
      }
    }

    setIsModalOpen(false);
  };

  const formattedDateTitle = formatDate(activeDate, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="deviations-container">
      {/* Top Header Bar */}
      <div className="deviations-header">
        <div>
          <div className="deviations-title-wrap">
            <h1 className="deviations-title">
              Schedule Deviations & Mistakes Log
            </h1>
            <span className="deviations-badge-planned">
              PLANNED VS ACTUAL
            </span>
          </div>
          <p className="deviations-subtitle">
            Record specific timeslots where you were supposed to do one task, but ended up doing something else instead.
          </p>
        </div>

        {/* Date Selector & Add Button */}
        <div className="deviations-header-actions">
          {/* Day Stepper */}
          <div className="deviations-day-stepper">
            <button
              type="button"
              className="btn-icon"
              onClick={() => {
                const d = new Date(activeDate + 'T00:00:00');
                d.setDate(d.getDate() - 1);
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                setSelectedDate(`${y}-${m}-${day}`);
              }}
              title="Previous Day"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="deviations-stepper-label">
              {isToday ? `Today (${formatDate(activeDate, { month: 'short', day: 'numeric' })})` : formattedDateTitle}
            </span>
            <button
              type="button"
              className="btn-icon"
              onClick={() => {
                const d = new Date(activeDate + 'T00:00:00');
                d.setDate(d.getDate() + 1);
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                setSelectedDate(`${y}-${m}-${day}`);
              }}
              title="Next Day"
            >
              <ChevronRight size={14} />
            </button>
            {!isToday && (
              <button
                type="button"
                className="btn btn-ghost btn-xs deviations-today-btn"
                onClick={() => setSelectedDate(todayStr)}
              >
                Today
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm deviations-add-btn"
            onClick={() => handleOpenAddModal()}
          >
            <Plus size={14} />
            <span>Log Deviation</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="deviations-kpi-grid">
        {/* Card 1: Mistakes / Deviations */}
        <div className="deviations-kpi-card kpi-red">
          <div className="deviations-kpi-header">
            <span className="deviations-kpi-label">
              Mistakes / Deviations
            </span>
            <div className="deviations-kpi-icon-wrap icon-red">
              <AlertCircle size={13} />
            </div>
          </div>
          <div>
            <div className="deviations-kpi-value-row">
              <span className="deviations-kpi-val">
                {displayedDeviations.length}
              </span>
              <span className="deviations-kpi-unit">
                {displayedDeviations.length === 1 ? 'Event' : 'Events'}
              </span>
            </div>
            <div className="deviations-kpi-sub">
              {viewScope === 'all' ? 'All created logs' : `Logged for ${isToday ? 'today' : formattedDateTitle}`}
            </div>
          </div>
        </div>

        {/* Card 2: Total Diverted Time */}
        <div className="deviations-kpi-card kpi-amber">
          <div className="deviations-kpi-header">
            <span className="deviations-kpi-label">
              Total Diverted Time
            </span>
            <div className="deviations-kpi-icon-wrap icon-amber">
              <Clock size={13} />
            </div>
          </div>
          <div>
            <div className="deviations-kpi-value-row">
              <span className="deviations-kpi-val">
                {hoursLost > 0 ? `${hoursLost}h ${minsLost}m` : `${minsLost}`}
              </span>
              {hoursLost === 0 && (
                <span className="deviations-kpi-unit">
                  mins
                </span>
              )}
            </div>
            <div className="deviations-kpi-sub">
              Time spent away from plan
            </div>
          </div>
        </div>

        {/* Card 3: Scheduled Tasks Today */}
        <div className="deviations-kpi-card kpi-blue">
          <div className="deviations-kpi-header">
            <span className="deviations-kpi-label">
              Scheduled Tasks
            </span>
            <div className="deviations-kpi-icon-wrap icon-blue">
              <Target size={13} />
            </div>
          </div>
          <div>
            <div className="deviations-kpi-value-row">
              <span className="deviations-kpi-val">
                {dateTasks.length}
              </span>
              <span className="deviations-kpi-unit">
                Planned
              </span>
            </div>
            <div className="deviations-kpi-sub">
              Tasks available on schedule
            </div>
          </div>
        </div>

        {/* Card 4: Lessons Recorded */}
        <div className="deviations-kpi-card kpi-green">
          <div className="deviations-kpi-header">
            <span className="deviations-kpi-label">
              Lessons Recorded
            </span>
            <div className="deviations-kpi-icon-wrap icon-green">
              <Sparkles size={13} />
            </div>
          </div>
          <div>
            <div className="deviations-kpi-value-row">
              <span className="deviations-kpi-val">
                {displayedDeviations.filter((d) => Boolean(d.lessonLearned)).length}
              </span>
              <span className="deviations-kpi-unit">
                Lessons
              </span>
            </div>
            <div className="deviations-kpi-sub">
              Insights to prevent repeats
            </div>
          </div>
        </div>
      </div>

      {/* Main List of Deviations */}
      <div className="deviations-list-section">
        <div className="deviations-list-header">
          <h2 className="deviations-list-title">
            {viewScope === 'all'
              ? `All Logged Deviations (${displayedDeviations.length})`
              : `Logged Deviations for ${isToday ? 'Today' : formattedDateTitle} (${displayedDeviations.length})`}
          </h2>
          <div className="deviations-scope-tabs">
            <button
              type="button"
              className={`deviations-scope-btn ${viewScope === 'all' ? 'is-active' : ''}`}
              onClick={() => setViewScope('all')}
            >
              All Logs ({deviations.length})
            </button>
            <button
              type="button"
              className={`deviations-scope-btn ${viewScope === 'day' ? 'is-active' : ''}`}
              onClick={() => setViewScope('day')}
            >
              {isToday ? 'Today Only' : 'Selected Day'}
            </button>
          </div>
        </div>

        {displayedDeviations.length === 0 ? (
          <div className="deviations-empty-card">
            <div className="deviations-empty-icon">
              <CheckCircle2 size={18} />
            </div>
            <div className="deviations-empty-heading">
              {viewScope === 'all' ? 'No Schedule Deviations Logged Yet!' : 'No Schedule Deviations Logged for This Day!'}
            </div>
            <p className="deviations-empty-text">
              If you had a timeslot where you were supposed to work on something, but did something else instead, record it here to track habits and lessons learned.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm deviations-add-btn"
              onClick={() => handleOpenAddModal()}
            >
              <Plus size={13} /> Log First Deviation
            </button>
          </div>
        ) : (
          <div className="deviations-cards-grid">
            {displayedDeviations.map((dev, idx) => {
              const durM = Number(dev.durationMinutes) || 60;
              const h = Math.floor(durM / 60);
              const m = durM % 60;
              const durationLabel = h > 0 ? `${h}h ${m}m` : `${m}m`;
              const safeReason = getSafeReasonLabel(dev.reasonCategory);
              const categoryMatch = REASON_CATEGORIES.find((c) => c.id === safeReason) || {
                label: safeReason,
                color: (typeof dev.reasonCategory === 'object' && dev.reasonCategory?.color) || '#EF4444',
              };
              const displayCategoryLabel = getSafeReasonLabel(categoryMatch.label);
              const rootCauseClean = cleanRootCause(dev.rootCause);
              const targetTask = (tasks || []).find(
                (t) => (dev.taskId && t.id === dev.taskId) ||
                       (dev.plannedAction && t.title?.trim().toLowerCase() === dev.plannedAction?.trim().toLowerCase())
              );
              const isTaskSelected = Boolean(dev.taskId || targetTask || dev.plannedAction);

              return (
                <div key={dev.id} id={`deviation-card-${dev.id}`} className="deviation-card">
                  {/* Top Bar: Incident #, Time, Duration & Actions */}
                  <div className="deviation-top-bar">
                    <div className="deviation-tags-wrap">
                      <span className="deviation-incident-pill">
                        #{idx + 1}
                      </span>

                      <span className="deviation-time-pill">
                        <Clock size={11} />
                        <span>{dev.startTime} — {dev.endTime}</span>
                        <span className="deviation-duration-badge">-{durationLabel}</span>
                      </span>

                      <span className="deviation-date-pill">
                        <Calendar size={11} />
                        <span>{dev.date}</span>
                      </span>
                    </div>

                    {/* Action Buttons */}
                    <div className="deviation-actions">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(dev)}
                        title="Edit deviation details"
                        className="deviation-action-btn"
                      >
                        <Edit2 size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDeviation(dev.id)}
                        title="Delete log"
                        className="deviation-action-btn is-delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Contrast Divergence Split: Planned ➔ Actual Mistake */}
                  <div className="deviation-divergence-container">
                    <div className="deviation-split-side is-planned">
                      <div className="deviation-side-badge">
                        <Target size={12} />
                        <span>Planned Commitment</span>
                      </div>
                      <div className="deviation-side-text">
                        {dev.plannedAction}
                      </div>
                    </div>

                    <div className="deviation-split-side is-actual">
                      <div className="deviation-side-badge">
                        <AlertTriangle size={12} />
                        <span>Actual Activity (Mistake)</span>
                      </div>
                      <div className="deviation-side-text">
                        {dev.actualAction}
                      </div>
                    </div>
                  </div>

                  {/* Footer: Root Cause, Rule & Reschedule Action */}
                  {(rootCauseClean || dev.lessonLearned || isTaskSelected) && (
                    <div className="deviation-card-footer">
                      <div className="deviation-insights-row">
                        {rootCauseClean && (
                          <div className="deviation-insight-tag">
                            <HelpCircle size={11} className="insight-icon" />
                            <span className="insight-label">Trigger:</span>
                            <span className="insight-value">{rootCauseClean}</span>
                          </div>
                        )}

                        {dev.lessonLearned && (
                          <div className="deviation-insight-tag is-rule">
                            <Lightbulb size={11} className="insight-icon" />
                            <span className="insight-label">Rule:</span>
                            <span className="insight-value">{dev.lessonLearned}</span>
                          </div>
                        )}
                      </div>

                      {isTaskSelected && (
                        <button
                          type="button"
                          className="deviation-reschedule-btn"
                          onClick={() =>
                            handleOpenReschedule(
                              targetTask || {
                                id: dev.taskId,
                                title: dev.plannedAction,
                                date: dev.date,
                                startTime: dev.startTime,
                                endTime: dev.endTime,
                              }
                            )
                          }
                          title="Reschedule this missed task to a new date and time"
                        >
                          <Calendar size={12} />
                          <span>Reschedule</span>
                          <ArrowRight size={11} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Add or Edit Deviation */}
      {isModalOpen && (
        <div
          className="deviation-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="deviation-modal-dialog">
            {/* Header */}
            <div className="deviation-modal-header">
              <div className="deviation-modal-title-wrap">
                <div className="deviation-modal-icon-badge">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="deviation-modal-title">
                    {editingId ? 'Edit Deviation Log' : 'Log Schedule Mistake / Deviation'}
                  </h3>
                  <div className="deviation-modal-subtitle">
                    Write what you had to do vs what you actually did in this timeslot
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn-icon"
                onClick={() => setIsModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleSubmit} className="deviation-modal-form">
              {/* Task Selection: Only Today's Tasks (hidden if none available today) */}
              {selectableTasks.length > 0 && (
                <div className="deviation-form-section">
                  <label className="deviation-label-with-icon">
                    <Target size={14} color="var(--primary-color)" />
                    <span>Select Today&apos;s Scheduled Task</span>
                  </label>
                  <CustomSelect
                    value={form.taskId || ''}
                    onChange={(selectedId) => {
                      if (!selectedId) {
                        setForm((prev) => ({ ...prev, taskId: '', plannedAction: '' }));
                        setRescheduleOnSave(false);
                        return;
                      }
                      const t = selectableTasks.find((item) => item.id === selectedId);
                      if (t) {
                        setForm((prev) => ({
                          ...prev,
                          plannedAction: t.title,
                          taskId: t.id,
                          ...(t.startTime && { startTime: t.startTime }),
                          ...(t.endTime && { endTime: t.endTime }),
                          ...(t.date && { date: t.date }),
                        }));
                      }
                    }}
                    placeholder="Select today's scheduled task"
                    searchPlaceholder="Search today's tasks..."
                    isClearable={true}
                    options={[
                      { value: '', label: '-- Choose a scheduled task or write manually --' },
                      ...selectableTasks.map((t) => {
                        const catName = typeof t.category === 'object' && t.category !== null ? t.category.name : (t.category || 'Task');
                        const catColor = (typeof t.category === 'object' && t.category !== null ? t.category.color : null) || t.color || '#3B82F6';
                        return {
                          value: t.id,
                          label: t.title,
                          description: `${t.startTime || 'No time'}${t.endTime ? ` - ${t.endTime}` : ''} • ${catName}`,
                          color: catColor,
                        };
                      }),
                    ]}
                  />

                  {/* Inline Reschedule Option when a scheduled task is selected */}
                  {form.taskId && (
                    <div className="deviation-inline-reschedule">
                      <label className="deviation-inline-reschedule-toggle">
                        <input
                          type="checkbox"
                          checked={rescheduleOnSave}
                          onChange={(e) => setRescheduleOnSave(e.target.checked)}
                        />
                        <Calendar size={14} color="var(--primary-color)" />
                        <span>Reschedule this task to a new date &amp; time</span>
                      </label>

                      {rescheduleOnSave && (
                        <div className="deviation-time-grid" style={{ marginTop: 10 }}>
                          <div>
                            <label className="deviation-label-with-icon">New Date<span className="required-star">*</span></label>
                            <input
                              type="date"
                              className="form-input"
                              value={inlineReschedule.date}
                              onChange={(e) => setInlineReschedule((prev) => ({ ...prev, date: e.target.value }))}
                              required
                            />
                          </div>
                          <div>
                            <label className="deviation-label-with-icon">New Start Time<span className="required-star">*</span></label>
                            <input
                              type="time"
                              className="form-input"
                              value={inlineReschedule.startTime}
                              onChange={(e) => setInlineReschedule((prev) => ({ ...prev, startTime: e.target.value }))}
                              required
                            />
                          </div>
                          <div>
                            <label className="deviation-label-with-icon">New End Time<span className="required-star">*</span></label>
                            <input
                              type="time"
                              className="form-input"
                              value={inlineReschedule.endTime}
                              onChange={(e) => setInlineReschedule((prev) => ({ ...prev, endTime: e.target.value }))}
                              required
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Date & Time Slot Grid with Dynamic Duration */}
              <div className="deviation-form-section">
                <div className="deviation-time-grid">
                  <div>
                    <label className="deviation-label-with-icon">
                      <Calendar size={13} color="var(--primary-color)" />
                      Date<span className="required-star">*</span>
                    </label>
                    <input
                      type="date"
                      className="form-input"
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <label className="deviation-label-with-icon">
                      <Clock size={13} color="var(--primary-color)" />
                      Start Time<span className="required-star">*</span>
                    </label>
                    <input
                      type="time"
                      className="form-input"
                      value={form.startTime}
                      onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <label className="deviation-label-with-icon">
                      <Clock size={13} color="var(--primary-color)" />
                      End Time<span className="required-star">*</span>
                    </label>
                    <input
                      type="time"
                      className="form-input"
                      value={form.endTime}
                      onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                      required
                    />
                  </div>
                </div>

                {/* Duration indicator pill */}
                <div className="deviation-duration-pill">
                  <span className="deviation-duration-label">
                    <AlertCircle size={14} /> Total Diverted Timeslot:
                  </span>
                  <span className="deviation-duration-val">
                    {Math.floor(formDurationMinutes / 60) > 0 ? `${Math.floor(formDurationMinutes / 60)}h ` : ''}{formDurationMinutes % 60}m ({formDurationMinutes} mins)
                  </span>
                </div>
              </div>

              {/* Comparative Section: Planned vs Actual Mistake */}
              <div className="deviation-compare-grid">
                {/* 1. Planned Task Card */}
                <div className="deviation-compare-planned">
                  <label className="flex items-center gap-2 text-xs font-extrabold text-blue-400">
                    <Target size={15} />
                    <span>What I Was Supposed To Do (Planned)<span className="required-star">*</span>:</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Enter planned task"
                    className="form-input"
                    value={form.plannedAction}
                    onChange={(e) => setForm({ ...form, plannedAction: e.target.value })}
                    required
                  />
                  <span className="text-xs text-muted">
                    Original planned schedule commitment
                  </span>
                </div>

                {/* 2. What I Actually Did (The Mistake) */}
                <div className="deviation-compare-actual">
                  <label className="flex items-center gap-2 text-xs font-extrabold text-amber-500">
                    <AlertTriangle size={15} />
                    <span>What I Actually Did Instead (The Mistake)<span className="required-star">*</span>:</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Enter what was done"
                    className="form-input"
                    value={form.actualAction}
                    onChange={(e) => setForm({ ...form, actualAction: e.target.value })}
                    required
                  />
                  <span className="text-xs text-muted">
                    What actually diverted your focus
                  </span>
                </div>
              </div>

              {/* Root Cause & Actionable Lesson side-by-side in wide modal */}
              <div className="deviation-insights-form-grid">
                <div className="deviation-rootcause-section">
                  <label className="deviation-label-with-icon">
                    <HelpCircle size={14} color="var(--primary-color)" />
                    <span>Why Did This Happen? (Root Cause):</span>
                  </label>
                  <textarea
                    rows={2}
                    className="form-textarea"
                    placeholder="Enter root cause"
                    value={form.rootCause}
                    onChange={(e) => setForm({ ...form, rootCause: e.target.value })}
                  />
                </div>

                <div className="deviation-lesson-section">
                  <label className="flex items-center gap-2 text-xs font-extrabold text-emerald-500">
                    <Lightbulb size={15} />
                    <span>How Will I Avoid This Next Time? (Lesson):</span>
                  </label>
                  <textarea
                    rows={2}
                    className="form-textarea"
                    placeholder="Enter lesson learned"
                    value={form.lessonLearned}
                    onChange={(e) => setForm({ ...form, lessonLearned: e.target.value })}
                  />
                </div>
              </div>

              {/* Footer Actions */}
              <div className="deviation-modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary deviation-submit-btn"
                >
                  {editingId ? 'Update Deviation Log' : 'Save Deviation Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reschedule Missed Task */}
      {reschedulingTask && (
        <div
          className="deviation-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReschedulingTask(null);
          }}
        >
          <div className="deviation-modal-dialog deviation-modal-dialog--compact">
            <div className="deviation-modal-header">
              <div className="deviation-modal-header-left">
                <Calendar size={18} color="var(--primary-color)" />
                <h3 className="deviation-modal-title">Reschedule Missed Task</h3>
              </div>
              <button
                type="button"
                className="deviation-modal-close"
                onClick={() => setReschedulingTask(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmReschedule} className="deviation-modal-form">
              {/* Task Details Card */}
              <div className="deviation-reschedule-summary">
                <div className="deviation-reschedule-eyebrow">
                  Missed Scheduled Commitment
                </div>
                <div className="deviation-reschedule-task-title">
                  {reschedulingTask.title}
                </div>
                <div className="deviation-reschedule-original-time">
                  <Clock size={12} />
                  <span>Originally scheduled on {reschedulingTask.date || activeDate} ({reschedulingTask.startTime || '—'} – {reschedulingTask.endTime || '—'})</span>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="deviation-presets-group">
                <label className="deviation-presets-label">
                  Quick Reschedule Presets
                </label>
                <div className="deviation-presets-row">
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary deviation-preset-btn"
                    onClick={() => {
                      const now = new Date();
                      now.setHours(now.getHours() + 2);
                      const sh = String(now.getHours()).padStart(2, '0');
                      const sm = '00';
                      const eh = String((now.getHours() + 1) % 24).padStart(2, '0');
                      setRescheduleForm({
                        date: todayStr,
                        startTime: `${sh}:${sm}`,
                        endTime: `${eh}:${sm}`,
                      });
                    }}
                  >
                    ⚡ Later Today (+2h)
                  </button>

                  <button
                    type="button"
                    className="btn btn-xs btn-secondary deviation-preset-btn"
                    onClick={() => {
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      const ym = tomorrow.toISOString().split('T')[0];
                      setRescheduleForm({
                        date: ym,
                        startTime: '09:00',
                        endTime: '10:00',
                      });
                    }}
                  >
                    🌅 Tomorrow Morning
                  </button>

                  <button
                    type="button"
                    className="btn btn-xs btn-secondary deviation-preset-btn"
                    onClick={() => {
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      const ym = tomorrow.toISOString().split('T')[0];
                      setRescheduleForm({
                        date: ym,
                        startTime: '18:00',
                        endTime: '19:00',
                      });
                    }}
                  >
                    🌆 Tomorrow Evening
                  </button>
                </div>
              </div>

              {/* Date & Time Slot */}
              <div className="deviation-reschedule-fields">
                <div>
                  <label className="deviation-label-with-icon deviation-label-with-icon--sm">
                    <Calendar size={13} color="var(--primary-color)" />
                    <span>New Rescheduled Date<span className="required-star">*</span></span>
                  </label>
                  <input
                    type="date"
                    className="form-input"
                    value={rescheduleForm.date}
                    onChange={(e) => setRescheduleForm({ ...rescheduleForm, date: e.target.value })}
                    required
                  />
                </div>

                <div className="deviation-reschedule-time-grid">
                  <div>
                    <label className="deviation-label-with-icon deviation-label-with-icon--sm">
                      <Clock size={13} color="var(--primary-color)" />
                      <span>New Start Time<span className="required-star">*</span></span>
                    </label>
                    <input
                      type="time"
                      className="form-input"
                      value={rescheduleForm.startTime}
                      onChange={(e) => setRescheduleForm({ ...rescheduleForm, startTime: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="deviation-label-with-icon deviation-label-with-icon--sm">
                      <Clock size={13} color="var(--primary-color)" />
                      <span>New End Time<span className="required-star">*</span></span>
                    </label>
                    <input
                      type="time"
                      className="form-input"
                      value={rescheduleForm.endTime}
                      onChange={(e) => setRescheduleForm({ ...rescheduleForm, endTime: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="deviation-modal-footer deviation-modal-footer--spaced">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setReschedulingTask(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary deviation-confirm-reschedule-btn"
                >
                  <Calendar size={13} />
                  <span>Confirm Reschedule</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

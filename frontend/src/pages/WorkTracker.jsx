import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Timer,
  Play,
  Square,
  Clock,
  Plus,
  Edit2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coffee,
  CheckCircle2,
  FileText,
  AlertCircle,
  TrendingUp,
  Link2,
  Briefcase,
  Utensils,
  PhoneCall,
  Users,
  PauseCircle,
  Flag,
  Zap,
  Activity,
  Target,
  Sparkles,
  Layers,
  Code,
  Check,
  Flame,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDate, getTodayDateString } from '../utils/dateUtils';
import '../styles/pages/worktracker.css';

function getReasonMeta(reason, isWork = false) {
  if (isWork) {
    return {
      icon: <Briefcase size={16} color="#10B981" />,
      bg: 'rgba(16, 185, 129, 0.16)',
      borderColor: 'rgba(16, 185, 129, 0.35)',
      color: '#10B981',
      label: 'Focus Work Session',
    };
  }
  const r = (reason || '').toLowerCase();
  if (r.includes('coffee') || r.includes('tea')) {
    return {
      icon: <Coffee size={16} color="#F59E0B" />,
      bg: 'rgba(245, 158, 11, 0.16)',
      borderColor: 'rgba(245, 158, 11, 0.35)',
      color: '#F59E0B',
      label: reason || 'Coffee Break',
    };
  }
  if (r.includes('lunch') || r.includes('dinner') || r.includes('meal') || r.includes('food')) {
    return {
      icon: <Utensils size={16} color="#F97316" />,
      bg: 'rgba(249, 115, 22, 0.16)',
      borderColor: 'rgba(249, 115, 22, 0.35)',
      color: '#F97316',
      label: reason || 'Meal Intermission',
    };
  }
  if (r.includes('phone') || r.includes('call') || r.includes('discussion')) {
    return {
      icon: <PhoneCall size={16} color="#3B82F6" />,
      bg: 'rgba(59, 130, 246, 0.16)',
      borderColor: 'rgba(59, 130, 246, 0.35)',
      color: '#3B82F6',
      label: reason || 'Phone Call',
    };
  }
  if (r.includes('meeting') || r.includes('team') || r.includes('sync')) {
    return {
      icon: <Users size={16} color="#A855F7" />,
      bg: 'rgba(168, 85, 247, 0.16)',
      borderColor: 'rgba(168, 85, 247, 0.35)',
      color: '#A855F7',
      label: reason || 'Team Meeting',
    };
  }
  if (r.includes('personal') || r.includes('stepped') || r.includes('break') || r.includes('nap')) {
    return {
      icon: <PauseCircle size={16} color="#EC4899" />,
      bg: 'rgba(236, 72, 153, 0.16)',
      borderColor: 'rgba(236, 72, 153, 0.35)',
      color: '#EC4899',
      label: reason || 'Personal Break',
    };
  }
  if (r.includes('completed') || r.includes('finished work')) {
    return {
      icon: <CheckCircle2 size={16} color="#10B981" />,
      bg: 'rgba(16, 185, 129, 0.16)',
      borderColor: 'rgba(16, 185, 129, 0.35)',
      color: '#10B981',
      label: reason || 'Task Completed',
    };
  }
  if (r.includes('today') || r.includes('finish')) {
    return {
      icon: <Flag size={16} color="#6366F1" />,
      bg: 'rgba(99, 102, 241, 0.16)',
      borderColor: 'rgba(99, 102, 241, 0.35)',
      color: '#6366F1',
      label: reason || 'Finished for Today',
    };
  }
  return {
    icon: <Clock size={16} color="#06B6D4" />,
    bg: 'rgba(6, 182, 212, 0.16)',
    borderColor: 'rgba(6, 182, 212, 0.35)',
    color: '#06B6D4',
    label: reason || 'Intermission',
  };
}

function parseTimeToSeconds(timeStr) {
  if (!timeStr) return null;
  const str = String(timeStr).trim();
  if (str.includes('T')) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
  }
  const isPM = /pm/i.test(str);
  const isAM = /am/i.test(str);
  const match = str.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
  if (match) {
    let hours = parseInt(match[1], 10);
    const mins = parseInt(match[2], 10);
    const secs = match[3] ? parseInt(match[3], 10) : 0;
    if (isPM && hours < 12) hours += 12;
    if (isAM && hours === 12) hours = 0;
    return hours * 3600 + mins * 60 + secs;
  }
  return null;
}

function calculateTimeDiff(startStr, endStr) {
  const startSec = parseTimeToSeconds(startStr);
  const endSec = parseTimeToSeconds(endStr);
  if (startSec !== null && endSec !== null) {
    if (endSec >= startSec) {
      return endSec - startSec;
    } else {
      // Crossed midnight or wrap-around
      return (86400 - startSec) + endSec;
    }
  }
  return 0;
}

export function WorkTracker() {
  const {
    tasks = [],
    selectedDate,
    setSelectedDate,
    workSessions = [],
    activeWorkSession,
    startWorkSession,
    requestStopWorkSession,
    addManualWorkSession,
    updateWorkSession,
    workChains = {},
    finishDayWorkSession,
    currentLiveWorkSeconds = 0,
  } = useApp();

  const todayStr = getTodayDateString();
  const activeDate = selectedDate || todayStr;
  const isToday = activeDate === todayStr;

  const todayChain = workChains?.[activeDate] || {
    status: 'idle',
    accumulatedWorkSeconds: 0,
    chain: [],
  };

  const isRunning = Boolean(activeWorkSession?.isRunning);
  const isPaused = isToday && todayChain?.status === 'paused' && !isRunning;
  const isFinished = isToday && todayChain?.status === 'finished' && !isRunning;

  // Filter sessions for currently active date
  const dateSessions = workSessions.filter((s) => s.date === activeDate);
  const totalRecordedForDate = dateSessions.reduce(
    (acc, s) => acc + (Number(s.durationSeconds) || 0),
    0
  );

  // Active session or accumulated duration (derived from shared AppContext master ticker)
  let activeElapsedSeconds = 0;
  if (isRunning) {
    activeElapsedSeconds = Math.max(totalRecordedForDate, currentLiveWorkSeconds);
  } else if (isPaused) {
    activeElapsedSeconds = Math.max(totalRecordedForDate, todayChain?.accumulatedWorkSeconds || 0);
  } else {
    activeElapsedSeconds = totalRecordedForDate;
  }

  const activeHrs = Math.floor(activeElapsedSeconds / 3600);
  const activeMins = Math.floor((activeElapsedSeconds % 3600) / 60);
  const activeSecs = activeElapsedSeconds % 60;
  const activeTimerDisplay = `${String(activeHrs).padStart(2, '0')}:${String(activeMins).padStart(2, '0')}:${String(activeSecs).padStart(2, '0')}`;

  // Today's tasks for association
  const dateTasks = tasks.filter((t) => t.date === activeDate);

  // Quick task selection for new session
  const [selectedTaskId, setSelectedTaskId] = useState('');

  // Manual Session Modal State
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    date: activeDate,
    startTime: '09:00:00',
    endTime: '10:30:00',
    durationMinutes: 90,
    stopReason: 'Coffee / Tea Break',
    notes: '',
    taskId: '',
  });

  // Edit Session Modal State
  const [editingSession, setEditingSession] = useState(null);

  // Metrics (Clean inline calculations)
  const totalSecondsLogged =
    isRunning && activeWorkSession?.date === activeDate
      ? Math.max(totalRecordedForDate, currentLiveWorkSeconds)
      : totalRecordedForDate;

  const totalHours = Math.floor(totalSecondsLogged / 3600);
  const totalMinutes = Math.floor((totalSecondsLogged % 3600) / 60);
  const totalSecs = totalSecondsLogged % 60;

  const sessionCount = dateSessions.length + (isRunning ? 1 : 0);
  const avgSessionMinutes =
    sessionCount > 0 ? Math.round(totalSecondsLogged / 60 / sessionCount) : 0;

  // Breakdown of stop reasons
  const reasonBreakdown = {};
  dateSessions.forEach((s) => {
    const r = s.stopReason || 'Finished Work';
    reasonBreakdown[r] = (reasonBreakdown[r] || 0) + (Number(s.durationSeconds) || 0);
  });

  // Chronological Session Stream Builder
  // Alternating sequence: [Work 1: Start -> Stop] -> [Break 1: Stop -> Resume (Reason & Remarks)] -> [Work 2: Resume -> Stop/Live] -> ...
  const chronologicalStream = useMemo(() => {
    // 1. Sort all recorded sessions for this date chronologically
    const sorted = [...dateSessions].sort((a, b) => {
      const aSec = parseTimeToSeconds(a.startTime) ?? 0;
      const bSec = parseTimeToSeconds(b.startTime) ?? 0;
      return aSec - bSec;
    });

    const stream = [];

    for (let i = 0; i < sorted.length; i++) {
      const sess = sorted[i];
      const durSeconds = sess.durationSeconds || 0;
      const durMin = Math.floor(durSeconds / 60);
      const durSec = durSeconds % 60;
      const durHours = Math.floor(durMin / 60);
      const remainMin = durMin % 60;
      const durStr = durHours > 0 ? `${durHours}h ${remainMin}m` : `${durMin}m ${durSec}s`;

      // 1. Work Session Card (Start to Stop)
      stream.push({
        id: sess.id || `work-${i}`,
        type: 'work',
        sessionId: sess.id,
        taskId: sess.taskId,
        taskTitle: sess.taskTitle || 'General Focus Session',
        startTime: sess.startTime || 'Started',
        endTime: sess.endTime || 'Completed',
        durationSeconds: durSeconds,
        durationStr: durStr,
        rawSession: sess,
      });

      // 2. Break / Intermission Card (from stop time of this session to start time of next session or activeWorkSession)
      const nextSession = sorted[i + 1];
      const nextStartTime = nextSession?.startTime || (isRunning && (isToday || activeWorkSession?.date === activeDate) ? activeWorkSession?.startTime : null);

      if (sess.endTime && nextStartTime) {
        const gapSeconds = calculateTimeDiff(sess.endTime, nextStartTime);
        const gapMin = Math.floor(gapSeconds / 60);
        const gapSec = gapSeconds % 60;
        const gapHours = Math.floor(gapMin / 60);
        const gapRemainMin = gapMin % 60;
        const gapDurStr = gapHours > 0 ? `${gapHours}h ${gapRemainMin}m` : `${gapMin}m ${gapSec}s`;

        stream.push({
          id: `break-${sess.id || i}`,
          type: 'gap',
          startTime: sess.endTime,
          endTime: nextStartTime,
          durationSeconds: gapSeconds,
          durationStr: gapDurStr,
          reason: sess.stopReason || 'Intermission',
          notes: sess.notes || '',
          sessionId: sess.id,
          rawSession: sess,
        });
      } else if (sess.endTime && i === sorted.length - 1 && !isRunning) {
        // Last session and not currently tracking work -> Ongoing / Paused Break!
        stream.push({
          id: `break-ongoing-${sess.id}`,
          type: 'gap',
          isOngoing: true,
          startTime: sess.endTime,
          endTime: 'Ongoing Break',
          reason: sess.stopReason || todayChain?.lastPauseReason || 'Break',
          notes: sess.notes || todayChain?.lastPauseRemarks || '',
          sessionId: sess.id,
          rawSession: sess,
        });
      }
    }

    // 3. If currently running, add the Live Work Segment card at the end
    if (isRunning && (isToday || activeWorkSession?.date === activeDate) && activeWorkSession) {
      stream.push({
        id: 'active-live-work',
        type: 'work',
        isLive: true,
        taskId: activeWorkSession.taskId,
        taskTitle: activeWorkSession.taskTitle || 'Live Work Segment',
        startTime: activeWorkSession.startTime || 'Now',
        endTime: 'Tracking Live',
        durationSeconds: currentLiveWorkSeconds,
        durationStr: activeTimerDisplay,
      });
    }

    return stream;
  }, [dateSessions, activeWorkSession, isRunning, isPaused, isToday, currentLiveWorkSeconds, activeTimerDisplay, todayChain]);

  const handleStartSession = () => {
    const taskObj = dateTasks.find((t) => t.id === selectedTaskId);
    startWorkSession(taskObj || null);
  };

  const handleOpenManualModal = () => {
    setManualForm({
      date: activeDate,
      startTime: '09:00:00',
      endTime: '10:00:00',
      durationMinutes: 60,
      stopReason: 'Lunch / Dinner Break',
      notes: '',
      taskId: dateTasks[0]?.id || '',
    });
    setIsManualModalOpen(true);
  };

  const handleSaveManualSession = (e) => {
    e.preventDefault();
    const taskObj = dateTasks.find((t) => t.id === manualForm.taskId);
    addManualWorkSession({
      date: manualForm.date,
      startTime: manualForm.startTime,
      endTime: manualForm.endTime,
      durationSeconds: (Number(manualForm.durationMinutes) || 60) * 60,
      stopReason: manualForm.stopReason,
      notes: manualForm.notes,
      taskId: manualForm.taskId || null,
      taskTitle: taskObj ? taskObj.title : '',
    });
    setIsManualModalOpen(false);
  };

  const handleSaveEditSession = (e) => {
    e.preventDefault();
    if (!editingSession) return;
    updateWorkSession(editingSession.id, {
      stopReason: editingSession.stopReason,
      notes: editingSession.notes,
      taskId: editingSession.taskId,
      taskTitle: editingSession.taskTitle,
    });
    setEditingSession(null);
  };

  const formattedDateTitle = formatDate(activeDate, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const [logFilter, setLogFilter] = useState('all'); // 'all' | 'work' | 'gap'
  const tabTotals = useMemo(() => {
    const workItems = chronologicalStream.filter((x) => x.type === 'work' || x.isLive);
    const breakItems = chronologicalStream.filter((x) => x.type !== 'work' && !x.isLive);
    const workSecs = workItems.reduce((acc, x) => acc + (Number(x.durationSeconds) || 0), 0);
    const breakSecs = breakItems.reduce((acc, x) => acc + (Number(x.durationSeconds) || 0), 0);
    const fmtDur = (sec) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      if (h > 0) return `${h}h ${m}m`;
      if (m > 0) return `${m}m ${s}s`;
      return `${s}s`;
    };
    return {
      workCount: workItems.length,
      breakCount: breakItems.length,
      workLabel: fmtDur(workSecs),
      breakLabel: fmtDur(breakSecs),
    };
  }, [chronologicalStream]);

  const filteredStream = useMemo(() => {
    if (logFilter === 'work') return chronologicalStream.filter((x) => x.type === 'work' || x.isLive);
    if (logFilter === 'gap') return chronologicalStream.filter((x) => x.type !== 'work' && !x.isLive);
    return chronologicalStream;
  }, [chronologicalStream, logFilter]);

  return (
    <div className="worktracker-container">
      {/* 1. TOP COMMAND BAR: Date Stepper + Inline KPI Pills + Log Past Session */}
      <div className="wt-v3-topbar">
        <div className="cockpit-top-left">
          <div className="cockpit-day-stepper">
            <button
              type="button"
              className="btn-stepper-nav"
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
            <span className="cockpit-date-label">
              <Calendar size={13} className="text-secondary" />
              {isToday ? `Today (${formatDate(activeDate, { month: 'short', day: 'numeric' })})` : formattedDateTitle}
            </span>
            <button
              type="button"
              className="btn-stepper-nav"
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
                className="btn-jump-today"
                onClick={() => setSelectedDate(todayStr)}
                title="Return to Today"
              >
                Today
              </button>
            )}
          </div>

          <div className="wt-v3-stats-inline">
            <span className="wt-v3-stat-pill">
              <Zap size={13} color="#10B981" />
              <strong>{totalHours}h {totalMinutes}m {totalSecs}s</strong> Focused
            </span>
            <span className="wt-v3-stat-pill">
              <Layers size={13} color="#3B82F6" />
              <strong>{sessionCount}</strong> Blocks
            </span>
            <span className="wt-v3-stat-pill">
              <TrendingUp size={13} color="#8B5CF6" />
              <strong>{avgSessionMinutes}m</strong> Avg
            </span>
            <span className="wt-v3-stat-pill">
              <Coffee size={13} color="#F59E0B" />
              <strong>{Object.keys(reasonBreakdown).length}</strong> Breaks
            </span>
          </div>
        </div>

        <button
          type="button"
          className="btn-log-session-compact"
          onClick={handleOpenManualModal}
          title="Log past focus block or intermission"
        >
          <Plus size={14} />
          <span>Log Past Session</span>
        </button>
      </div>

      {/* 2. SLEEK TOGGL-STYLE LIVE TIMER & TASK BAR */}
      <div className={`wt-v3-timer-bar ${isRunning ? 'is-running' : isPaused ? 'is-paused' : ''}`}>
        <div className="wt-v3-timer-left">
          <span className="wt-v3-status-dot" />
          <div className="wt-v3-clock">
            {String(activeHrs).padStart(2, '0')}:{String(activeMins).padStart(2, '0')}:{String(activeSecs).padStart(2, '0')}
          </div>
        </div>

        <div className="wt-v3-timer-center">
          {isPaused ? (
            <div className="wt-v3-paused-row">
              <Coffee size={16} color="#F59E0B" />
              <span className="wt-v3-paused-reason">
                Paused: {(todayChain.lastPauseReason || 'Break').replace(/["'“”]/g, '')}
              </span>
              <span className="wt-v3-paused-time">
                at {todayChain.lastPausedTimeStr}
              </span>
            </div>
          ) : isRunning ? (
            <div className="wt-v3-running-info">
              <span className="wt-v3-running-kicker">
                TRACKING LIVE · STARTED {activeWorkSession.startTime}
              </span>
              <span className="wt-v3-running-title">
                {activeWorkSession.taskTitle || 'General Focus Session'}
              </span>
            </div>
          ) : (
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="cockpit-task-select wt-v3-task-select"
            >
              <option value="">🎯 General Focus (No linked task)</option>
              {dateTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} [{t.startTime || 'Scheduled'}]
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="wt-v3-timer-actions">
          {isRunning ? (
            <button
              type="button"
              onClick={requestStopWorkSession}
              id="btn-tracker-stop-session"
              className="btn-stop-focus"
            >
              <Square size={14} fill="currentColor" />
              <span>Stop Work</span>
            </button>
          ) : isPaused ? (
            <>
              <button
                type="button"
                onClick={handleStartSession}
                id="btn-tracker-resume-session"
                className="btn-resume-focus"
              >
                <Play size={14} fill="currentColor" />
                <span>Resume Work</span>
              </button>
              <button
                type="button"
                onClick={() => finishDayWorkSession(activeDate)}
                id="btn-tracker-finish-day"
                className="btn-finish-day"
              >
                <Flag size={13} />
                <span>Finish Day</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleStartSession}
                id="btn-tracker-start-session"
                className="btn-launch-focus"
              >
                <Play size={15} fill="currentColor" />
                <span>Start Focus</span>
              </button>
              {totalRecordedForDate > 0 && !isFinished && (
                <button
                  type="button"
                  onClick={() => finishDayWorkSession(activeDate)}
                  className="btn-finish-day"
                  title="Conclude workday tracking"
                >
                  <Flag size={13} />
                  <span>Finish</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 3. CLEAN SESSION LEDGER TABLE (ONLY TABLE BODY SCROLLS) */}
      <div className="wt-v3-table-card">
        <div className="wt-v3-table-header">
          <div className="wt-v3-table-title-row">
            <h2 className="wt-v3-table-title">
              Session Log
            </h2>
            <span className="focus-stream-counter">{filteredStream.length} entries</span>
            <span className="stream-badge-work wt-v3-header-badge">
              <Zap size={10} /> Focus: {tabTotals.workLabel}
            </span>
            <span className="stream-badge-break wt-v3-header-badge">
              <Coffee size={10} /> Breaks: {tabTotals.breakLabel}
            </span>
          </div>

          <div className="wt-v3-filter-tabs">
            {[
              { key: 'all', label: `All (${chronologicalStream.length})` },
              { key: 'work', label: `Focus (${tabTotals.workCount} · ${tabTotals.workLabel})` },
              { key: 'gap', label: `Breaks (${tabTotals.breakCount} · ${tabTotals.breakLabel})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setLogFilter(tab.key)}
                className={`wt-v3-filter-tab ${logFilter === tab.key ? 'is-active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredStream.length === 0 ? (
          <div className="wt-v3-empty-state">
            <Timer size={32} className="wt-v3-empty-icon" />
            <div className="wt-v3-empty-title">
              No sessions recorded yet
            </div>
            <div className="wt-v3-empty-sub">
              Click <strong>Start Focus</strong> above to begin tracking your work.
            </div>
          </div>
        ) : (
          <div className="wt-v3-table-scroll">
            <table className="wt-v3-table">
              <thead>
                <tr>
                  <th className="wt-v3-col-type">Type</th>
                  <th>Session / Break Reason</th>
                  <th className="wt-v3-col-time">Time Range</th>
                  <th className="wt-v3-col-duration">Duration</th>
                  <th className="wt-v3-col-action">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredStream.map((item, idx) => {
                  const isWork = item.type === 'work';
                  const isLive = item.isLive;
                  const isOngoing = item.isOngoing;
                  const linkedTask = item.taskId ? tasks.find((t) => t.id === item.taskId) : null;
                  const catName = typeof linkedTask?.category === 'object' ? linkedTask.category?.name : linkedTask?.category;

                  return (
                    <tr key={item.id || idx}>
                      <td>
                        {isLive ? (
                          <span className="stream-badge-work is-live">
                            <Activity size={10} className="animate-pulse" /> Live
                          </span>
                        ) : isWork ? (
                          <span className="stream-badge-work">
                            <Zap size={10} /> Focus
                          </span>
                        ) : (
                          <span className="stream-badge-break">
                            <Coffee size={10} /> {isOngoing ? 'Paused' : 'Break'}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="wt-v3-cell-title-wrap">
                          <span className="wt-v3-cell-title">
                            {isWork ? (item.taskTitle || 'Focus Session') : (item.reason || 'Break').replace(/["'“”]/g, '')}
                          </span>
                          {catName && (
                            <span className="stream-task-category-pill">{catName}</span>
                          )}
                        </div>
                      </td>
                      <td className="wt-v3-cell-time">
                        {isLive ? `Started ${item.startTime}` : `${item.startTime} → ${item.endTime}`}
                      </td>
                      <td className={`wt-v3-cell-duration ${isWork || isLive ? 'wt-v3-cell-duration--work' : 'wt-v3-cell-duration--break'}`}>
                        {item.durationStr}
                      </td>
                      <td className="wt-v3-cell-action">
                        {isLive ? (
                          <button
                            type="button"
                            className="btn-stop-focus wt-v3-table-action-btn"
                            onClick={requestStopWorkSession}
                          >
                            Stop
                          </button>
                        ) : isOngoing ? (
                          <button
                            type="button"
                            className="btn-resume-focus wt-v3-table-action-btn"
                            onClick={handleStartSession}
                          >
                            Resume
                          </button>
                        ) : item.rawSession ? (
                          <button
                            type="button"
                            className="stream-action-btn"
                            onClick={() => setEditingSession(item.rawSession)}
                            title="Edit details"
                          >
                            <Edit2 size={12} />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

                          {/* Manual Past Session Modal */}
                          {isManualModalOpen && (
                            <div
                              className="modal-overlay wt-modal-overlay"
                              onClick={(e) => {
                                if (e.target === e.currentTarget) setIsManualModalOpen(false);
                              }}
                            >
                              <div className="card wt-modal-card wt-modal-card--manual">
                                <div className="wt-modal-header">
                                  <div className="wt-modal-header-left">
                                    <div className="wt-modal-header-icon">
                                      <Plus size={16} />
                                    </div>
                                    <div>
                                      <h3 className="wt-modal-title">
                                        Log Past Work Session
                                      </h3>
                                      <div className="wt-modal-subtitle">
                                        Manually add a completed focus interval
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    className="btn-icon wt-modal-close-btn"
                                    onClick={() => setIsManualModalOpen(false)}
                                  >
                                    <X size={16} />
                                  </button>
                                </div>

                                <form onSubmit={handleSaveManualSession} className="wt-modal-form">
                                  <div>
                                    <label className="wt-modal-label">
                                      <Calendar size={13} className="wt-icon-primary" />
                                      <span>Date<span className="required-star">*</span>:</span>
                                    </label>
                                    <input
                                      type="date"
                                      className="form-input wt-modal-input"
                                      value={manualForm.date}
                                      onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })}
                                      required
                                    />
                                  </div>

                                  <div className="wt-modal-grid-2">
                                    <div>
                                      <label className="wt-modal-label">
                                        <Clock size={13} className="wt-icon-emerald" />
                                        <span>Start Time<span className="required-star">*</span>:</span>
                                      </label>
                                      <input
                                        type="time"
                                        className="form-input wt-modal-input"
                                        value={manualForm.startTime}
                                        onChange={(e) => setManualForm({ ...manualForm, startTime: e.target.value })}
                                        required
                                      />
                                    </div>
                                    <div>
                                      <label className="wt-modal-label">
                                        <Clock size={13} className="wt-icon-amber" />
                                        <span>End Time<span className="required-star">*</span>:</span>
                                      </label>
                                      <input
                                        type="time"
                                        className="form-input wt-modal-input"
                                        value={manualForm.endTime}
                                        onChange={(e) => setManualForm({ ...manualForm, endTime: e.target.value })}
                                        required
                                      />
                                    </div>
                                  </div>

                                  <div>
                                    <label className="wt-modal-label">
                                      <Timer size={13} className="wt-icon-emerald" />
                                      <span>Duration (Minutes)<span className="required-star">*</span>:</span>
                                    </label>
                                    <input
                                      type="number"
                                      min="1"
                                      max="1440"
                                      className="form-input wt-modal-input"
                                      value={manualForm.durationMinutes}
                                      onChange={(e) => setManualForm({ ...manualForm, durationMinutes: e.target.value })}
                                      required
                                    />
                                  </div>

                                  <div>
                                    <label className="wt-modal-label">
                                      <Coffee size={13} className="wt-icon-amber" />
                                      <span>Reason for Stopping / Pause:</span>
                                    </label>
                                    <select
                                      className="form-input wt-modal-input"
                                      value={manualForm.stopReason}
                                      onChange={(e) => setManualForm({ ...manualForm, stopReason: e.target.value })}
                                    >
                                      <option value="Coffee / Tea Break">☕ Coffee / Tea Break</option>
                                      <option value="Lunch / Dinner Break">🍱 Lunch / Dinner Break</option>
                                      <option value="Phone Call / Discussion">📞 Phone Call / Discussion</option>
                                      <option value="Team Meeting">👥 Team Meeting</option>
                                      <option value="Stepped Away / Personal">🚶 Stepped Away / Personal</option>
                                      <option value="Task Completed">🎯 Task Completed</option>
                                      <option value="Switching Tasks">🔀 Switching Tasks</option>
                                      <option value="Urgent Interruption">⚠️ Urgent Interruption</option>
                                      <option value="Finished for Today">Finished for Today</option>
                                      <option value="Finished Work">✅ Finished Work</option>
                                    </select>
                                  </div>

                                  <div>
                                    <label className="wt-modal-label">
                                      <Target size={13} className="wt-icon-violet" />
                                      <span>Linked Task (Optional):</span>
                                    </label>
                                    <select
                                      className="form-input wt-modal-input"
                                      value={manualForm.taskId}
                                      onChange={(e) => setManualForm({ ...manualForm, taskId: e.target.value })}
                                    >
                                      <option value="">🎯 General Focus / No Task</option>
                                      {dateTasks.map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.title}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div>
                                    <label className="wt-modal-label">
                                      <FileText size={13} className="wt-icon-cyan" />
                                      <span>Notes / Progress:</span>
                                    </label>
                                    <textarea
                                      rows={2}
                                      className="form-input wt-modal-input wt-modal-textarea"
                                      placeholder="What was completed during this block..."
                                      value={manualForm.notes}
                                      onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                                    />
                                  </div>

                                  <div className="wt-modal-footer">
                                    <button
                                      type="button"
                                      className="btn btn-secondary wt-modal-btn-cancel"
                                      onClick={() => setIsManualModalOpen(false)}
                                    >
                                      <X size={14} /> Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      className="btn btn-primary wt-modal-btn-submit"
                                    >
                                      <Check size={14} /> Save Session Log
                                    </button>
                                  </div>
                                </form>
                              </div>
                            </div>
                          )}

                          {/* Edit Session Modal */}
                          {editingSession && (
                            <div
                              className="modal-overlay wt-modal-overlay"
                              onClick={(e) => {
                                if (e.target === e.currentTarget) setEditingSession(null);
                              }}
                            >
                              <div className="card wt-modal-card wt-modal-card--edit">
                                {/* Modal Header */}
                                <div className="wt-modal-header">
                                  <div className="wt-modal-header-left">
                                    <div className="wt-modal-header-icon">
                                      <Edit2 size={16} />
                                    </div>
                                    <div>
                                      <h3 className="wt-modal-title">
                                        Edit Work Session Details
                                      </h3>
                                      <div className="wt-modal-subtitle">
                                        Update stop reason or linked task
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    className="btn-icon wt-modal-close-btn"
                                    onClick={() => setEditingSession(null)}
                                  >
                                    <X size={16} />
                                  </button>
                                </div>

                                <form onSubmit={handleSaveEditSession} className="wt-modal-form">
                                  {/* Session Meta Strip */}
                                  {(editingSession.startTime || editingSession.durationSeconds) && (
                                    <div className="wt-edit-meta-strip">
                                      <div className="wt-edit-meta-left">
                                        <Clock size={13} className="wt-icon-primary" />
                                        <span className="wt-edit-meta-time">
                                          {editingSession.startTime || 'Start'} → {editingSession.endTime || 'Present'}
                                        </span>
                                      </div>
                                      {editingSession.durationSeconds ? (
                                        <div className="wt-edit-meta-dur-wrap">
                                          <Timer size={12} className="wt-icon-emerald" />
                                          <span className="wt-edit-meta-dur">
                                            {Math.floor(editingSession.durationSeconds / 60)}m {editingSession.durationSeconds % 60}s
                                          </span>
                                        </div>
                                      ) : null}
                                    </div>
                                  )}

                                  {/* Stop / Break Reason Field */}
                                  <div>
                                    <label className="wt-modal-label">
                                      <Coffee size={13} className="wt-icon-amber" />
                                      <span>Stop Reason<span className="required-star">*</span>:</span>
                                    </label>

                                    {/* Quick Presets */}
                                    <div className="wt-edit-presets">
                                      {[
                                        'Coffee / Tea Break',
                                        'Lunch Break',
                                        'Team Meeting',
                                        'Phone Call',
                                        'Stepped Away',
                                        'Task Completed',
                                        'Switching Tasks',
                                      ].map((preset) => {
                                        const isSelected = editingSession.stopReason === preset;
                                        return (
                                          <button
                                            key={preset}
                                            type="button"
                                            onClick={() => setEditingSession({ ...editingSession, stopReason: preset })}
                                            className={`wt-edit-preset-btn ${isSelected ? 'is-selected' : ''}`}
                                          >
                                            {preset}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <input
                                      type="text"
                                      className="form-input wt-modal-input"
                                      value={editingSession.stopReason || ''}
                                      onChange={(e) => setEditingSession({ ...editingSession, stopReason: e.target.value })}
                                      placeholder="e.g. Lunch, Team Meeting, Call..."
                                      required
                                    />
                                  </div>

                                  {/* Linked Task Field */}
                                  <div>
                                    <label className="wt-modal-label">
                                      <Target size={13} className="wt-icon-violet" />
                                      <span>Linked Task:</span>
                                    </label>
                                    <select
                                      className="form-input wt-modal-input"
                                      value={editingSession.taskId || ''}
                                      onChange={(e) => {
                                        const selectedId = e.target.value;
                                        const taskObj = dateTasks.find((t) => t.id === selectedId);
                                        setEditingSession({
                                          ...editingSession,
                                          taskId: selectedId || null,
                                          taskTitle: taskObj ? taskObj.title : 'General Focus Session',
                                        });
                                      }}
                                    >
                                      <option value="">🎯 General Focus (No linked task)</option>
                                      {dateTasks.map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.title}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  {/* Modal Footer Actions */}
                                  <div className="wt-modal-footer">
                                    <button
                                      type="button"
                                      className="btn btn-secondary wt-modal-btn-cancel"
                                      onClick={() => setEditingSession(null)}
                                    >
                                      <X size={14} /> Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      className="btn btn-primary wt-modal-btn-submit"
                                    >
                                      <Check size={14} /> Update Session
                                    </button>
                                  </div>
                                </form>
                              </div>
                            </div>
                          )}
                        </div>
                        );
}

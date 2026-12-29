import React, { useState, useEffect, useMemo } from 'react';
import {
  Smartphone,
  Plus,
  Clock,
  Trash2,
  Edit2,
  X,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { getTodayDateString } from '../utils/dateUtils';
import { CustomSelect } from '../components/common/CustomSelect';
import '../styles/pages/dashboard.css';
import '../styles/pages/screen-time-page.css';

const APP_COLOR_PALETTE = ['#EC4899', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#06B6D4', '#6366F1'];
const DAILY_TOTAL_LIMIT_KEY = '__DAILY_TOTAL_LIMIT__';

function minutesToHHMM(totalMins) {
  const m = Math.max(0, Number(totalMins) || 0);
  const hrs = Math.floor(m / 60);
  const mins = m % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function parseHHMM(str) {
  const match = String(str || '').trim().match(/^(\d{1,2}):([0-5]\d)$/);
  if (!match) return null;
  const hrs = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const total = hrs * 60 + mins;
  return total > 0 ? total : null;
}

function formatDuration(totalMins) {
  const m = Math.max(0, Number(totalMins) || 0);
  const hrs = Math.floor(m / 60);
  const mins = m % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function ScreenTimePage() {
  const { showToast } = useApp();
  const todayStr = getTodayDateString();

  const [dailyEntries, setDailyEntries] = useState([]);
  const [dynamicApps, setDynamicApps] = useState([]);
  const [loading, setLoading] = useState(true);

  // Inline New App Creator & Manage Apps state
  const [showNewAppCreator, setShowNewAppCreator] = useState(false);
  const [newAppNameInput, setNewAppNameInput] = useState('');
  const [newAppLimitInput, setNewAppLimitInput] = useState('60');
  const [newAppColorInput, setNewAppColorInput] = useState('#EC4899');
  const [editingDynamicAppId, setEditingDynamicAppId] = useState(null);
  const [savingNewApp, setSavingNewApp] = useState(false);

  // Modal 0: Manage User's Apps in DB
  const [isManageAppsModalOpen, setIsManageAppsModalOpen] = useState(false);

  // Modal 1: Add/Edit Total Screen Time
  const [isTotalModalOpen, setIsTotalModalOpen] = useState(false);
  const [totalForm, setTotalForm] = useState({
    date: todayStr,
    timeHHMM: '02:00',
    notes: '',
  });
  const [totalAppTimes, setTotalAppTimes] = useState({});
  const [savingTotal, setSavingTotal] = useState(false);

  // Global Day Limit (stored once, hours + minutes)
  const [dayLimitMinutes, setDayLimitMinutes] = useState(null);
  const [isDayLimitModalOpen, setIsDayLimitModalOpen] = useState(false);
  const [dayLimitHours, setDayLimitHours] = useState('3');
  const [dayLimitMins, setDayLimitMins] = useState('0');
  const [savingDayLimit, setSavingDayLimit] = useState(false);

  // Collapsed by default: only open apps when user clicks the arrow button
  const [expandedEntryIds, setExpandedEntryIds] = useState({});
  const toggleEntryExpand = (entryId) => {
    setExpandedEntryIds((prev) => ({ ...prev, [entryId]: !prev[entryId] }));
  };

  // Modal 2: Add App Time Under a Total Screen Time Entry
  const [appModalTarget, setAppModalTarget] = useState(null); // DailyScreenTime object
  const [editingAppId, setEditingAppId] = useState(null);
  const [appForm, setAppForm] = useState({
    appName: '',
    spentMinutes: '30',
    notes: '',
  });
  const [savingApp, setSavingApp] = useState(false);

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const [entriesRes, appsRes, limitsRes] = await Promise.all([
        api.getDailyScreenTimes(),
        api.getScreenTimeApps().catch(() => ({ data: [] })),
        api.getScreenTimeLimits().catch(() => ({ data: [] })),
      ]);
      if (entriesRes?.success && Array.isArray(entriesRes.data)) {
        setDailyEntries(entriesRes.data);
      }
      if (appsRes?.success && Array.isArray(appsRes.data)) {
        setDynamicApps(appsRes.data);
      }
      if (limitsRes?.success && Array.isArray(limitsRes.data)) {
        const globalLimit = limitsRes.data.find((l) => l.appName === DAILY_TOTAL_LIMIT_KEY);
        if (globalLimit?.dailyLimitMinutes) {
          setDayLimitMinutes(Number(globalLimit.dailyLimitMinutes));
        }
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Load Failed',
        message: err.message || 'Could not load screen time records.',
      });
    } finally {
      setLoading(false);
    }
  };

  const appColorMap = useMemo(() => {
    const map = {};
    dynamicApps.forEach((a) => {
      if (a.appName) map[a.appName.toLowerCase()] = a.color || '#EC4899';
    });
    return map;
  }, [dynamicApps]);

  const appLimitMap = useMemo(() => {
    const map = {};
    dynamicApps.forEach((a) => {
      if (a.appName && a.dailyLimitMinutes) {
        map[a.appName.toLowerCase()] = Number(a.dailyLimitMinutes);
      }
    });
    return map;
  }, [dynamicApps]);

  useEffect(() => {
    fetchEntries();
  }, []);

  const openNewTotalModal = () => {
    setTotalForm({
      date: todayStr,
      timeHHMM: '02:00',
      notes: '',
    });
    const existingForToday = (dailyEntries || []).find((e) => e.date === todayStr);
    const initialMap = {};
    if (existingForToday?.apps) {
      existingForToday.apps.forEach((a) => {
        initialMap[a.appName] = minutesToHHMM(a.spentMinutes || 0);
      });
    }
    setTotalAppTimes(initialMap);
    setIsTotalModalOpen(true);
  };

  const openEditTotalModal = (entry) => {
    setTotalForm({
      date: entry.date,
      timeHHMM: minutesToHHMM(entry.totalMinutes || 0),
      notes: entry.notes || '',
    });
    const initialMap = {};
    (entry.apps || []).forEach((a) => {
      initialMap[a.appName] = minutesToHHMM(a.spentMinutes || 0);
    });
    setTotalAppTimes(initialMap);
    setIsTotalModalOpen(true);
  };

  const openDayLimitModal = () => {
    const mins = dayLimitMinutes ?? 180;
    setDayLimitHours(String(Math.floor(mins / 60)));
    setDayLimitMins(String(mins % 60));
    setIsDayLimitModalOpen(true);
  };

  const handleSaveDayLimit = async (e) => {
    e.preventDefault();
    const h = Math.max(0, parseInt(dayLimitHours, 10) || 0);
    const m = Math.max(0, Math.min(59, parseInt(dayLimitMins, 10) || 0));
    const parsedMins = h * 60 + m;
    if (parsedMins <= 0) {
      showToast({
        type: 'warning',
        title: 'Invalid Day Limit',
        message: 'Please enter a daily limit greater than 0 minutes.',
      });
      return;
    }
    setSavingDayLimit(true);
    try {
      const res = await api.saveScreenTimeLimit({
        appName: DAILY_TOTAL_LIMIT_KEY,
        category: 'Daily Total',
        dailyLimitMinutes: parsedMins,
      });
      if (res?.success) {
        setDayLimitMinutes(parsedMins);
        setIsDayLimitModalOpen(false);
        showToast({
          type: 'success',
          title: 'Day Limit Saved',
          message: `Daily screen time limit set to ${formatDuration(parsedMins)}.`,
        });
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Save Failed', message: err.message || 'Could not save day limit.' });
    } finally {
      setSavingDayLimit(false);
    }
  };

  const handleSaveTotal = async (e) => {
    e.preventDefault();
    const totalMinutes = parseHHMM(totalForm.timeHHMM);
    if (!totalMinutes) {
      showToast({
        type: 'warning',
        title: 'Invalid Time Format',
        message: 'Please enter total screen time in HH:MM format (e.g. 02:30).',
      });
      return;
    }

    const appsPayload = [];
    let appsSumMinutes = 0;
    dynamicApps.forEach((app) => {
      const val = totalAppTimes[app.appName];
      if (val && String(val).trim()) {
        const mins = parseHHMM(val);
        if (mins > 0) {
          appsSumMinutes += mins;
          appsPayload.push({ appName: app.appName, spentMinutes: mins });
        }
      }
    });

    if (appsSumMinutes > totalMinutes) {
      showToast({
        type: 'warning',
        title: 'Exceeds Total Screen Time',
        message: `Total apps time (${formatDuration(appsSumMinutes)}) cannot exceed Total Screen Time (${formatDuration(totalMinutes)}).`,
      });
      return;
    }

    setSavingTotal(true);
    try {
      const res = await api.saveDailyScreenTimeTotal({
        date: totalForm.date,
        totalMinutes,
        targetLimitMinutes: dayLimitMinutes,
        notes: totalForm.notes,
        apps: appsPayload,
      });
      if (res?.success) {
        showToast({
          type: 'success',
          title: 'Total Screen Time Saved',
          message: `Logged ${formatDuration(totalMinutes)} total screen time for ${totalForm.date}.`,
        });
        setIsTotalModalOpen(false);
        fetchEntries();
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Save Failed', message: err.message || 'Could not save total screen time.' });
    } finally {
      setSavingTotal(false);
    }
  };

  const openAddAppModal = (dailyEntry) => {
    setAppModalTarget(dailyEntry);
    setEditingAppId(null);
    setShowNewAppCreator(false);
    setNewAppNameInput('');
    setNewAppLimitInput('60');
    setEditingDynamicAppId(null);
    const toHHMM = (mins) => {
      const m = Math.max(0, Number(mins) || 0);
      return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    };
    const suggested = dailyEntry.unallocatedMinutes > 0 ? Math.min(30, dailyEntry.unallocatedMinutes) : 15;
    setAppForm({
      appName: dynamicApps[0]?.appName || '',
      spentMinutes: toHHMM(suggested),
      notes: '',
    });
  };

  const openEditAppModal = (dailyEntry, app) => {
    setAppModalTarget(dailyEntry);
    setEditingAppId(app.id);
    setShowNewAppCreator(false);
    setNewAppNameInput('');
    setNewAppLimitInput('60');
    setEditingDynamicAppId(null);
    const m = Math.max(0, Number(app.spentMinutes) || 0);
    setAppForm({
      appName: app.appName || '',
      spentMinutes: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,
      notes: app.notes || '',
    });
  };

  const handleCreateDynamicApp = async () => {
    if (!newAppNameInput.trim()) return;
    setSavingNewApp(true);
    try {
      const res = await api.saveScreenTimeApp({
        ...(editingDynamicAppId ? { id: editingDynamicAppId } : {}),
        appName: newAppNameInput.trim(),
        dailyLimitMinutes: Math.max(1, parseInt(newAppLimitInput, 10) || 60),
        color: newAppColorInput,
      });
      if (res?.success && res.data) {
        setAppForm((prev) => ({ ...prev, appName: res.data.appName }));
        setNewAppNameInput('');
        setNewAppLimitInput('60');
        setNewAppColorInput('#EC4899');
        setEditingDynamicAppId(null);
        setShowNewAppCreator(false);
        await fetchEntries();
        showToast({
          type: 'success',
          title: editingDynamicAppId ? 'App Updated' : 'App Added',
          message: `${res.data.appName} (limit ${formatDuration(res.data.dailyLimitMinutes)}) saved.`,
        });
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Failed', message: err.message || 'Could not save app.' });
    } finally {
      setSavingNewApp(false);
    }
  };

  const handleEditDynamicApp = (appObj) => {
    setEditingDynamicAppId(appObj.id);
    setNewAppNameInput(appObj.appName || '');
    setNewAppLimitInput(String(appObj.dailyLimitMinutes || 60));
    setNewAppColorInput(appObj.color || '#EC4899');
  };

  const handleCancelEditDynamicApp = () => {
    setEditingDynamicAppId(null);
    setNewAppNameInput('');
    setNewAppLimitInput('60');
    setNewAppColorInput('#EC4899');
  };

  const handleDeleteDynamicApp = async (appId, e) => {
    e.stopPropagation();
    try {
      await api.deleteScreenTimeApp(appId);
      setDynamicApps((prev) => prev.filter((a) => a.id !== appId));
    } catch (err) {
      showToast({ type: 'error', title: 'Delete Failed', message: err.message || 'Could not remove app.' });
    }
  };

  const handleSaveApp = async (e) => {
    e.preventDefault();
    if (!appModalTarget) return;
    if (!appForm.appName.trim()) {
      showToast({ type: 'warning', title: 'App Name Required', message: 'Please enter an app name.' });
      return;
    }

    setSavingApp(true);
    try {
      const str = String(appForm.spentMinutes || '').trim();
      let parsedSpent = 0;
      if (str.includes(':')) {
        const [hStr, mStr] = str.split(':');
        parsedSpent = (Math.max(0, parseInt(hStr, 10) || 0) * 60) + Math.max(0, Math.min(59, parseInt(mStr, 10) || 0));
      } else {
        parsedSpent = Math.max(0, parseInt(str, 10) || 0);
      }

      const trimmedAppName = appForm.appName.trim();
      const duplicateExisting = !editingAppId && (appModalTarget.apps || []).find(
        (a) => (a.appName || '').trim().toLowerCase() === trimmedAppName.toLowerCase()
      );
      if (duplicateExisting) {
        showToast({
          type: 'warning',
          title: 'App Already Added',
          message: `${duplicateExisting.appName} is already added for ${appModalTarget.date}. Please edit the existing entry instead.`,
        });
        setSavingApp(false);
        return;
      }

      const totalMinsLimit = Number(appModalTarget.totalMinutes) || 0;
      const otherAppsMins = (appModalTarget.apps || [])
        .filter((a) => (editingAppId ? a.id !== editingAppId : (a.appName || '').trim().toLowerCase() !== trimmedAppName.toLowerCase()))
        .reduce((sum, a) => sum + (Number(a.spentMinutes) || 0), 0);

      if (otherAppsMins + parsedSpent > totalMinsLimit) {
        const remaining = Math.max(0, totalMinsLimit - otherAppsMins);
        showToast({
          type: 'warning',
          title: 'Exceeds Total Screen Time',
          message:
            remaining === 0
              ? `All ${formatDuration(totalMinsLimit)} of Total Screen Time for ${appModalTarget.date} has already been used.`
              : `You can only add ${formatDuration(remaining)} app time (total cannot exceed ${formatDuration(totalMinsLimit)}).`,
        });
        setSavingApp(false);
        return;
      }

      const res = await api.addAppUnderDailyScreenTime({
        ...(editingAppId ? { id: editingAppId } : {}),
        dailyScreenTimeId: appModalTarget.id,
        date: appModalTarget.date,
        appName: trimmedAppName,
        spentMinutes: parsedSpent,
        notes: appForm.notes,
      });
      if (res?.success) {
        showToast({
          type: 'success',
          title: 'App Time Added',
          message: `Added ${appForm.appName} (${formatDuration(parsedSpent)}) under ${appModalTarget.date}.`,
        });
        setAppModalTarget(null);
        fetchEntries();
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Save Failed', message: err.message || 'Could not add app screen time.' });
    } finally {
      setSavingApp(false);
    }
  };

  const handleDeleteApp = async (appId) => {
    try {
      const res = await api.deleteAppScreenTime(appId);
      if (res?.success) {
        showToast({ type: 'info', title: 'App Removed', message: 'App breakdown entry deleted.' });
        fetchEntries();
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Delete Failed', message: err.message || 'Could not delete app.' });
    }
  };

  const handleDeleteTotal = async (totalId) => {
    try {
      const res = await api.deleteDailyScreenTime(totalId);
      if (res?.success) {
        showToast({ type: 'info', title: 'Day Deleted', message: 'Daily screen time record removed.' });
        fetchEntries();
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Delete Failed', message: err.message || 'Could not delete record.' });
    }
  };

  const stats = useMemo(() => {
    const todayEntry = dailyEntries.find((e) => e.date === todayStr);
    const totalDays = dailyEntries.length;
    const totalMinsAll = dailyEntries.reduce((sum, e) => sum + (e.totalMinutes || 0), 0);
    const avgMins = totalDays > 0 ? Math.round(totalMinsAll / totalDays) : 0;
    const totalAppsCount = dailyEntries.reduce((sum, e) => sum + (e.apps?.length || 0), 0);

    return {
      todayTotal: todayEntry ? formatDuration(todayEntry.totalMinutes) : '0m',
      todayApps: todayEntry?.apps?.length || 0,
      avgDaily: formatDuration(avgMins),
      totalDays,
      totalAppsCount,
    };
  }, [dailyEntries, todayStr]);

  return (
    <div className="st-page">
      {/* Theme-Matched Header Banner */}
      <div className="st-header-banner">
        <div className="st-header-left">
          <div className="st-header-icon">
            <Smartphone size={18} />
          </div>
          <div>
            <h1 className="st-header-title">
              Mobile Screen Time Manager
            </h1>
            <p className="st-header-subtitle">
              Log daily Total Screen Time and individual app breakdowns.
            </p>
          </div>
        </div>

        <div className="st-header-actions">
          <button
            type="button"
            onClick={openDayLimitModal}
            className="st-btn-manage-apps"
          >
            <Clock size={14} />
            <span>{dayLimitMinutes ? `Day Limit: ${formatDuration(dayLimitMinutes)}` : 'Day Limit'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsManageAppsModalOpen(true)}
            className="st-btn-manage-apps"
          >
            <Layers size={14} />
            <span>Manage Apps ({dynamicApps.length})</span>
          </button>

          <button
            type="button"
            onClick={openNewTotalModal}
            className="st-btn-add-total"
          >
            <Plus size={14} />
            <span>Add Total Screen Time</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="st-kpi-grid">
        {[
          { label: "Today's Total Screen Time", value: stats.todayTotal, sub: `${stats.todayApps} apps added today`, color: '#EC4899', icon: <Smartphone size={16} /> },
          { label: 'Average Daily Screen Time', value: stats.avgDaily, sub: `Across ${stats.totalDays} logged days`, color: '#8B5CF6', icon: <Clock size={16} /> },
          { label: 'Total App Breakdowns', value: stats.totalAppsCount, sub: 'Apps linked under daily totals', color: '#3B82F6', icon: <Layers size={16} /> },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="st-kpi-card"
          >
            <div
              className="st-kpi-icon"
              style={{
                background: `${kpi.color}18`,
                color: kpi.color,
              }}
            >
              {kpi.icon}
            </div>
            <div>
              <div className="st-kpi-label">{kpi.label}</div>
              <div className="st-kpi-value">{kpi.value}</div>
              <div className="st-kpi-sub">{kpi.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Daily Total Screen Time Cards */}
      {loading ? (
        <div className="st-loading">
          <Sparkles size={32} className="st-loading-icon" />
          <p>Loading screen time records...</p>
        </div>
      ) : dailyEntries.length === 0 ? (
        <div className="card st-empty-card">
          <Smartphone size={40} color="#EC4899" className="st-empty-icon" />
          <h3 className="st-empty-title">
            No Total Screen Time Logged Yet
          </h3>
          <p className="st-empty-desc">
            Start by adding your total mobile screen time for today, then add individual app times underneath it.
          </p>
          <button
            type="button"
            onClick={openNewTotalModal}
            className="st-empty-btn"
          >
            <Plus size={16} /> Add Total Screen Time
          </button>
        </div>
      ) : (
        <div className="st-entries-list">
          {dailyEntries.map((entry) => {
            const totalMins = Number(entry.totalMinutes) || 0;
            const allocatedMins = (entry.apps || []).reduce((sum, a) => sum + (Number(a.spentMinutes) || 0), 0);
            const effectiveLimit = dayLimitMinutes !== null ? dayLimitMinutes : entry.targetLimitMinutes;
            const entryIsOverLimit = effectiveLimit ? totalMins > effectiveLimit : false;
            const entryExceededMinutes = entryIsOverLimit ? totalMins - effectiveLimit : 0;
            const isExpanded = Boolean(expandedEntryIds[entry.id]);

            return (
              <div
                key={entry.id}
                className="card st-entry-card"
              >
                {/* Card Header: Top Bar, Hero Total & Color Breakdown Bar */}
                <div className="st-entry-header">
                  <div className="st-entry-top-bar">
                    <div className="st-entry-top-left">
                      <div className="st-date-badge">
                        <Calendar size={11} />
                        <span>{entry.date}</span>
                      </div>
                      {effectiveLimit && (
                        <span className={`st-limit-badge ${entryIsOverLimit ? 'st-limit-badge--over' : 'st-limit-badge--within'}`}>
                          {entryIsOverLimit ? <AlertTriangle size={10} /> : <CheckCircle2 size={10} />}
                          {entryIsOverLimit
                            ? `+${formatDuration(entryExceededMinutes)} over`
                            : `Within ${formatDuration(effectiveLimit)}`}
                        </span>
                      )}
                    </div>

                    <div className="st-entry-actions">
                      <button
                        type="button"
                        onClick={() => openAddAppModal(entry)}
                        className="st-btn-add-app"
                        title="Add App Time"
                      >
                        <Plus size={12} /> App
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditTotalModal(entry)}
                        title="Edit Total Screen Time"
                        className="st-btn-edit-total"
                      >
                        <Edit2 size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTotal(entry.id)}
                        title="Delete Daily Record"
                        className="st-btn-delete-total"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="st-entry-hero-row">
                    <div className="st-total-metric">
                      <span className="st-total-label">Total</span>
                      <span className="st-total-text">
                        {formatDuration(entry.totalMinutes)}
                      </span>
                    </div>
                    {entry.apps && entry.apps.length > 0 && (
                      <span className="st-apps-count-pill">
                        {entry.apps.length} {entry.apps.length === 1 ? 'app' : 'apps'} • {formatDuration(allocatedMins)}
                      </span>
                    )}
                  </div>

                  {entry.apps && entry.apps.length > 0 && totalMins > 0 && (
                    <div className="st-breakdown-bar">
                      {entry.apps.map((app) => {
                        const appKey = (app.appName || '').toLowerCase();
                        const appColor = appColorMap[appKey] || '#EC4899';
                        const pct = Math.max(2, ((Number(app.spentMinutes) || 0) / totalMins) * 100);
                        return (
                          <div
                            key={app.id}
                            className="st-breakdown-seg"
                            style={{ width: `${pct}%`, backgroundColor: appColor }}
                            title={`${app.appName}: ${formatDuration(app.spentMinutes)}`}
                          />
                        );
                      })}
                    </div>
                  )}

                  {entry.notes && (
                    <p className="st-entry-notes">{entry.notes}</p>
                  )}
                </div>

                {/* Apps Breakdown (Scrollable inside fixed-height card) */}
                {entry.apps && entry.apps.length > 0 ? (
                  <div className="st-apps-grid">
                    {entry.apps.map((app) => {
                      const appKey = (app.appName || '').toLowerCase();
                      const appColor = appColorMap[appKey] || '#EC4899';
                      const spent = Number(app.spentMinutes) || 0;
                      const sharePct = totalMins > 0 ? Math.round((spent / totalMins) * 100) : 0;

                      return (
                        <div
                          key={app.id}
                          className="st-app-card"
                          style={{ '--app-color': appColor }}
                        >
                          <div className="st-app-top">
                            <div className="st-app-title-row">
                              <span
                                className="st-app-dot"
                                style={{ '--app-color': appColor }}
                              />
                              <span className="st-app-name">
                                {app.appName}
                              </span>
                            </div>

                            <div className="st-app-right">
                              <div className="st-app-meta">
                                <strong
                                  className="st-app-spent"
                                  style={{ color: appColor }}
                                >
                                  {formatDuration(spent)}
                                </strong>
                                <span className="st-app-share">{sharePct}%</span>
                              </div>
                              <div className="st-app-actions">
                                <button
                                  type="button"
                                  onClick={() => openEditAppModal(entry, app)}
                                  title="Edit App Time"
                                  className="st-icon-btn st-icon-btn--secondary"
                                >
                                  <Edit2 size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteApp(app.id)}
                                  title="Remove App"
                                  className="st-icon-btn st-icon-btn--danger"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="st-app-progress-track">
                            <div
                              className="st-app-progress-fill"
                              style={{
                                width: `${Math.min(100, Math.max(4, sharePct))}%`,
                                backgroundColor: appColor,
                              }}
                            />
                          </div>

                          {app.notes && (
                            <div className="st-app-notes">{app.notes}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="st-no-apps" style={{ flex: 1 }}>
                    <span>No apps added under this total yet.</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal 0: Manage User's Apps in DB */}
      {isManageAppsModalOpen && (
        <div
          className="st-modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setIsManageAppsModalOpen(false); }}
        >
          <div className="card st-modal-card st-modal-card--wide">
            <div className="st-modal-header">
              <div>
                <h3 className="st-modal-title">Manage Your Apps</h3>
                <p className="st-modal-subtitle">
                  Apps added here will appear in the dropdown across all screen time forms.
                </p>
              </div>
              <button type="button" onClick={() => setIsManageAppsModalOpen(false)} className="st-modal-close">
                <X size={20} />
              </button>
            </div>

            <div className="st-creator-box">
              <div className="st-creator-field">
                <label className="st-form-label">
                  App Name <span className="required-star">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Instagram, YouTube, Chrome"
                  value={newAppNameInput}
                  onChange={(e) => setNewAppNameInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateDynamicApp(); } }}
                  className="st-form-input"
                />
              </div>

              <div className="st-creator-grid-2">
                <div className="st-creator-field">
                  <label className="st-form-label">
                    Daily Limit (Minutes) <span className="required-star">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    placeholder="60"
                    title="Daily Limit (Minutes)"
                    value={newAppLimitInput}
                    onChange={(e) => setNewAppLimitInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateDynamicApp(); } }}
                    className="st-form-input"
                  />
                </div>

                <div className="st-creator-field">
                  <label className="st-form-label">App Color</label>
                  <label className="st-color-picker-wrap">
                    <input
                      type="color"
                      value={newAppColorInput}
                      onChange={(e) => setNewAppColorInput(e.target.value)}
                      className="st-color-picker-input"
                    />
                    <span className="st-color-picker-hex">{String(newAppColorInput || '#EC4899').toUpperCase()}</span>
                  </label>
                </div>
              </div>

              <div className="st-creator-actions-row">
                <div className="st-color-presets">
                  {['#EC4899', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#06B6D4'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNewAppColorInput(preset)}
                      title={preset}
                      className={`st-color-preset-dot ${newAppColorInput?.toLowerCase() === preset.toLowerCase() ? 'is-active' : ''}`}
                      style={{ backgroundColor: preset }}
                    />
                  ))}
                </div>

                <div className="st-creator-btns">
                  {editingDynamicAppId && (
                    <button
                      type="button"
                      onClick={handleCancelEditDynamicApp}
                      className="st-creator-btn-cancel"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCreateDynamicApp}
                    disabled={savingNewApp || !newAppNameInput.trim()}
                    className={`st-creator-btn-submit ${editingDynamicAppId ? 'st-creator-btn-submit--edit' : ''}`}
                  >
                    {savingNewApp ? 'Saving...' : editingDynamicAppId ? 'Update App' : '+ Add App'}
                  </button>
                </div>
              </div>

              <div className="st-creator-hint">
                Set daily limit in minutes (e.g. 30 for 30m, 60 for 1h). Exceeded days highlight in red.
              </div>
            </div>

            <div className="st-dynamic-apps-header">
              <span>Saved Apps ({dynamicApps.length})</span>
            </div>

            <div className="st-dynamic-apps-list">
              {dynamicApps.length === 0 ? (
                <p className="st-dynamic-apps-empty">
                  No apps added yet. Add your first app above!
                </p>
              ) : (
                dynamicApps.map((appObj) => (
                  <div
                    key={appObj.id}
                    className={`st-dynamic-app-item ${editingDynamicAppId === appObj.id ? 'st-dynamic-app-item--editing' : ''}`}
                  >
                    <div className="st-dynamic-app-left">
                      <span
                        className="st-dynamic-app-dot"
                        style={{ '--app-color': appObj.color || '#EC4899' }}
                      />
                      <span className="st-dynamic-app-name">{appObj.appName}</span>
                      <span className="st-dynamic-app-limit">
                        Limit: {formatDuration(appObj.dailyLimitMinutes || 60)}
                      </span>
                    </div>
                    <div className="st-dynamic-app-actions">
                      <button
                        type="button"
                        onClick={() => handleEditDynamicApp(appObj)}
                        title="Edit App & Limit"
                        className="st-icon-btn st-icon-btn--blue"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteDynamicApp(appObj.id, e)}
                        title="Delete App"
                        className="st-icon-btn st-icon-btn--danger"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Add / Edit Total Screen Time */}
      {isTotalModalOpen && (
        <div
          className="st-modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setIsTotalModalOpen(false); }}
        >
          <div className="card st-modal-card">
            <div className="st-modal-header">
              <div className="st-modal-title-wrap">
                <div className="st-modal-icon">
                  <Smartphone size={18} />
                </div>
                <div>
                  <h3 className="st-modal-title">Log Total Screen Time</h3>
                  <p className="st-modal-subtitle">Step 1: Set total daily phone usage</p>
                </div>
              </div>
              <button type="button" onClick={() => setIsTotalModalOpen(false)} className="st-modal-close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveTotal} className="st-modal-form">
              <div>
                <label className="st-form-label">
                  Date <span className="required-star">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={totalForm.date}
                  onChange={(e) => setTotalForm({ ...totalForm, date: e.target.value })}
                  className="st-form-input"
                />
              </div>

              <div>
                <label className="st-form-label">
                  Total Screen Time (HH:MM) <span className="required-star">*</span>
                </label>
                <input
                  type="time"
                  required
                  value={totalForm.timeHHMM}
                  onChange={(e) => setTotalForm({ ...totalForm, timeHHMM: e.target.value })}
                  className="st-form-input"
                />
              </div>

              <div>
                <label className="st-form-label">Notes (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Any remarks about today's mobile usage..."
                  value={totalForm.notes}
                  onChange={(e) => setTotalForm({ ...totalForm, notes: e.target.value })}
                  className="st-form-input st-form-textarea"
                />
              </div>

              {dynamicApps.length > 0 && (() => {
                const totalMinsVal = parseHHMM(totalForm.timeHHMM) || 0;
                const allocatedSum = dynamicApps.reduce(
                  (sum, app) => sum + (totalAppTimes[app.appName] ? (parseHHMM(totalAppTimes[app.appName]) || 0) : 0),
                  0
                );
                const remainingMins = Math.max(0, totalMinsVal - allocatedSum);
                const isOver = allocatedSum > totalMinsVal;

                return (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'rgba(255, 255, 255, 0.025)',
                      border: `1px solid ${isOver ? 'rgba(239, 68, 68, 0.45)' : 'var(--border-color)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        Apps Time Breakdown (Optional)
                      </span>
                      <span style={{ fontWeight: 700, color: isOver ? '#F87171' : '#34D399' }}>
                        {isOver
                          ? `Over by ${formatDuration(allocatedSum - totalMinsVal)}`
                          : `Remaining: ${formatDuration(remainingMins)}`}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 170, overflowY: 'auto' }}>
                      {dynamicApps.map((app) => (
                        <div
                          key={app.id || app.appName}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.82rem', fontWeight: 600 }}>
                            <span
                              style={{
                                width: 9,
                                height: 9,
                                borderRadius: '50%',
                                backgroundColor: app.color || '#EC4899',
                                display: 'inline-block',
                              }}
                            />
                            {app.appName}
                          </span>
                          <input
                            type="time"
                            value={totalAppTimes[app.appName] || ''}
                            onChange={(e) =>
                              setTotalAppTimes((prev) => ({ ...prev, [app.appName]: e.target.value }))
                            }
                            className="st-form-input"
                            style={{ width: 130, padding: '6px 10px' }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div className="st-modal-footer">
                <button type="button" onClick={() => setIsTotalModalOpen(false)} className="btn btn-secondary st-modal-btn-cancel">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTotal}
                  className="st-modal-btn-submit st-modal-btn-submit--pink"
                >
                  {savingTotal ? 'Saving...' : 'Save Total Screen Time'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Add App Time Under Total Screen Time */}
      {appModalTarget && (
        <div
          className="st-modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setAppModalTarget(null); }}
        >
          <div className="card st-modal-card">
            <div className="st-modal-header">
              <div>
                <h3 className="st-modal-title">
                  Add App Under {appModalTarget.date}
                </h3>
                <p className="st-modal-subtitle">
                  Total: {formatDuration(appModalTarget.totalMinutes)} • Unallocated: {formatDuration(appModalTarget.unallocatedMinutes)}
                </p>
              </div>
              <button type="button" onClick={() => setAppModalTarget(null)} className="st-modal-close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveApp} className="st-modal-form">
              <div>
                <div className="st-select-app-header">
                  <label className="st-form-label st-form-label--inline">
                    Select App <span className="required-star">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewAppCreator((v) => !v)}
                    className="st-btn-toggle-new-app"
                  >
                    <Plus size={12} /> {showNewAppCreator ? 'Close' : 'Add New App'}
                  </button>
                </div>

                {showNewAppCreator && (
                  <div className="st-inline-creator-box">
                    <div className="st-inline-creator-row">
                      <input
                        type="text"
                        placeholder="Enter app name (e.g. Instagram)"
                        value={newAppNameInput}
                        onChange={(e) => setNewAppNameInput(e.target.value)}
                        className="st-inline-creator-name"
                      />
                      <input
                        type="number"
                        min="1"
                        max="1440"
                        placeholder="Limit (m)"
                        value={newAppLimitInput}
                        onChange={(e) => setNewAppLimitInput(e.target.value)}
                        className="st-inline-creator-limit"
                      />
                      <button
                        type="button"
                        onClick={handleCreateDynamicApp}
                        disabled={savingNewApp || !newAppNameInput.trim()}
                        className="st-inline-creator-save"
                      >
                        {savingNewApp ? 'Saving...' : 'Save App'}
                      </button>
                    </div>
                  </div>
                )}

                <CustomSelect
                  value={appForm.appName}
                  onChange={(val) => setAppForm({ ...appForm, appName: val })}
                  options={dynamicApps.map((appObj) => ({
                    value: appObj.appName,
                    label: appObj.appName,
                    color: appObj.color || '#EC4899',
                  }))}
                  placeholder="-- Select an App --"
                  searchPlaceholder="Search saved apps..."
                  showSearch={dynamicApps.length > 4}
                />
                {dynamicApps.length === 0 && (
                  <p className="st-no-apps-warning">
                    No apps saved yet. Click &quot;+ Add New App&quot; above to add your apps first.
                  </p>
                )}
              </div>

              <div>
                <label className="st-form-label">
                  Time Spent (HH:MM) <span className="required-star">*</span>
                </label>
                <input
                  type="time"
                  required
                  title="Enter time in HH:MM format (e.g. 00:30 or 01:45)"
                  value={appForm.spentMinutes}
                  onChange={(e) => setAppForm({ ...appForm, spentMinutes: e.target.value })}
                  className="st-form-input"
                />
              </div>

              <div>
                <label className="st-form-label">Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Reels, study videos, etc."
                  value={appForm.notes}
                  onChange={(e) => setAppForm({ ...appForm, notes: e.target.value })}
                  className="st-form-input"
                />
              </div>

              <div className="st-modal-footer">
                <button type="button" onClick={() => setAppModalTarget(null)} className="btn btn-secondary st-modal-btn-cancel">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingApp}
                  className="st-modal-btn-submit st-modal-btn-submit--green"
                >
                  {savingApp ? 'Saving...' : 'Add App Time'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal 3: Set / Update Day Limit (Hours + Minutes) */}
      {isDayLimitModalOpen && (
        <div
          className="st-modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setIsDayLimitModalOpen(false); }}
        >
          <div className="card st-modal-card">
            <div className="st-modal-header">
              <div className="st-modal-title-wrap">
                <div className="st-modal-icon">
                  <Clock size={18} />
                </div>
                <div>
                  <h3 className="st-modal-title">Day Limit</h3>
                  <p className="st-modal-subtitle">Set your daily screen time target once</p>
                </div>
              </div>
              <button type="button" onClick={() => setIsDayLimitModalOpen(false)} className="st-modal-close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveDayLimit} className="st-modal-form">
              <div className="st-form-grid-2">
                <div>
                  <label className="st-form-label">
                    Hours <span className="required-star">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="24"
                    required
                    value={dayLimitHours}
                    onChange={(e) => setDayLimitHours(e.target.value)}
                    className="st-form-input"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="st-form-label">
                    Minutes <span className="required-star">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    required
                    value={dayLimitMins}
                    onChange={(e) => setDayLimitMins(e.target.value)}
                    className="st-form-input"
                  />
                </div>
              </div>

              <div className="st-modal-footer">
                <button type="button" onClick={() => setIsDayLimitModalOpen(false)} className="btn btn-secondary st-modal-btn-cancel">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDayLimit}
                  className="st-modal-btn-submit st-modal-btn-submit--pink"
                >
                  {savingDayLimit ? 'Saving...' : 'Save Day Limit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ScreenTimePage;

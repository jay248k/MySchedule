import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Palette,
  Sliders,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Bell,
  Database,
  Moon,
  Sun,
  RotateCcw,
  Trash2,
  Check,
  BookOpen,
  Sparkles,
  Headphones,
  Calendar,
  Clock,
  Laptop,
  Volume2,
  Download,
  Upload,
  Shield,
  Layers,
  Zap,
  Activity,
  HardDrive,
  RefreshCw,
  Eye,
  EyeOff,
  Layout,
  Cpu,
  Info,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Target,
  Flag,
  Timer,
  Flame,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { COLOR_COMBINATIONS } from '../utils/themeUtils';
import { SIDEBAR_NAV_ITEMS, DEFAULT_NAVIGATION_ORDER } from '../constants/navigationConfig';
import '../styles/pages/settings.css';

const ACCENT_COLORS = [
  { name: 'Electric Sapphire', hex: '#1769FF' },
  { name: 'Cyber Indigo', hex: '#6366F1' },
  { name: 'Emerald Matrix', hex: '#10B981' },
  { name: 'Royal Amethyst', hex: '#8B5CF6' },
  { name: 'Sunset Coral', hex: '#F97316' },
  { name: 'Crimson Ruby', hex: '#F43F5E' },
  { name: 'Nordic Cyan', hex: '#06B6D4' },
  { name: 'Golden Amber', hex: '#F59E0B' },
  { name: 'Stealth Slate', hex: '#475569' },
];

export function Settings() {
  const {
    settings,
    setSettings,
    resetDemoData,
    clearAllData,
    showToast,
    tasks,
    goals,
    categories,
    dailyReports,
    bulkImportTasks,
  } = useApp();

  // URL query parameter synchronization (e.g. /settings?tab=sidebar-order or /settings?tab=reports-tabs)
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(() => {
    if (tabParam === 'reports-tabs') return 'navigation';
    return tabParam || 'appearance';
  });

  const [expandedSubmenus, setExpandedSubmenus] = useState(() => ({
    '/reports': tabParam === 'reports-tabs',
  }));

  const toggleSubmenuExpand = (path) => {
    setExpandedSubmenus((prev) => ({
      ...prev,
      [path]: !prev[path],
    }));
  };

  useEffect(() => {
    if (tabParam === 'reports-tabs') {
      setActiveTab('navigation');
      setExpandedSubmenus((prev) => ({ ...prev, '/reports': true }));
    } else if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const [draggedNavIdx, setDraggedNavIdx] = useState(null);
  const [dragOverNavIdx, setDragOverNavIdx] = useState(null);
  const [draggedReportIdx, setDraggedReportIdx] = useState(null);
  const [dragOverReportIdx, setDragOverReportIdx] = useState(null);

  const handleUpdate = (key, value) => {
    const updated = {
      ...settings,
      [key]: value,
    };
    if (key === 'accentColor') {
      const matched = COLOR_COMBINATIONS.find(
        (c) => c.primary.toLowerCase() === (value || '').toLowerCase()
      );
      if (matched) {
        updated.colorCombinationId = matched.id;
      }
    }
    setSettings(updated);
    showToast({
      type: 'success',
      title: 'Preferences Updated',
      message: 'System setting has been saved successfully.',
    });
  };

  // Full System Backup Export
  const handleExportSystemBackup = () => {
    const backupPayload = {
      version: '2.4.0',
      exportedAt: new Date().toISOString(),
      workspace: settings.workspaceName || 'My Schedule Workspace',
      settings,
      tasks,
      goals,
      categories,
      dailyReports,
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupPayload, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', dataStr);
    dlAnchor.setAttribute('download', `my_schedule_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();

    showToast({
      type: 'success',
      title: 'Backup Exported! 💾',
      message: 'Complete workspace JSON archive downloaded to your device.',
    });
  };

  // Calculate cookie storage size
  const storageMetrics = useMemo(() => {
    let totalBytes = 0;
    if (typeof document !== 'undefined') {
      totalBytes = (document.cookie || '').length * 2;
    }
    const kbUsed = (totalBytes / 1024).toFixed(1);
    const percent = Math.min(100, Math.round((totalBytes / (64 * 1024)) * 100)); // 64KB cookie standard budget
    return { kbUsed, percent };
  }, [tasks, goals, categories, dailyReports]);

  // Tab definitions
  const TABS = [
    { id: 'appearance', label: 'Appearance & Themes', icon: Palette, desc: 'Color palettes, OLED, and styles' },
    { id: 'navigation', label: 'Sidebar Navigation Order', icon: Layers, desc: 'Reorder menu sequence, submenus & links' },
    { id: 'scheduling', label: 'Scheduling & Calendar', icon: Sliders, desc: 'Work hours, calendar views, format' },
    { id: 'focus', label: 'Focus Mode & Audio', icon: Headphones, desc: 'Pomodoro timer and soundscapes' },
    { id: 'notifications', label: 'Notifications & Alerts', icon: Bell, desc: 'Reminders, standup notifications' },
    { id: 'workspace', label: 'Workspace & General', icon: Laptop, desc: 'System defaults, density, auto-save' },
    { id: 'data', label: 'Backup & System Health', icon: Database, desc: 'JSON backup, storage diagnostics' },
  ];

  // Helper toggle switch component
  const ToggleSwitch = ({ checked, onChange, id, disabled, title }) => (
    <button
      type="button"
      id={id}
      title={title}
      disabled={disabled}
      onClick={() => {
        if (!disabled && onChange) onChange(!checked);
      }}
      className={`settings-toggle ${checked ? 'settings-toggle--checked' : ''} ${disabled ? 'settings-toggle--disabled' : ''}`}
    >
      <div
        className={`settings-toggle-knob ${checked ? 'settings-toggle-knob--checked' : ''}`}
      />
    </button>
  );

  return (
    <div className="settings-page">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER BANNER                                                      */}
      {/* ========================================================================= */}
      <div className="card settings-header-card">
        <div>
          <div className="settings-header-title-row">
            <h1 className="settings-header-title">
              System Preferences & Control Center
            </h1>
            <span className="badge badge-primary settings-version-badge">
              v2.4.0 Live
            </span>
          </div>
          <p className="settings-header-subtitle">
            Fine-tune appearance, scheduling engines, focus soundscapes, notifications, and client-side data.
          </p>
        </div>

        <div className="settings-header-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm settings-export-btn"
            onClick={handleExportSystemBackup}
          >
            <Download size={15} /> Export Backup
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. MAIN 2-COLUMN SETTINGS WORKSPACE (NO BLANK VOID)                       */}
      {/* ========================================================================= */}
      <div className="settings-workspace">
        {/* Left Column: Vertical Category Navigation */}
        <div className="card settings-sidebar">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`settings-tab-btn ${isActive ? 'settings-tab-btn--active' : ''}`}
              >
                <div className={`settings-tab-icon ${isActive ? 'settings-tab-icon--active' : ''}`}>
                  <Icon size={16} />
                </div>
                <div>
                  <div className={`settings-tab-label ${isActive ? 'settings-tab-label--active' : ''}`}>
                    {tab.label}
                  </div>
                  <div className="settings-tab-desc">
                    {tab.desc}
                  </div>
                </div>
              </button>
            );
          })}

          {/* Quick System Telemetry Widget */}
          <div className="settings-telemetry">
            <div className="settings-telemetry-header">
              <Activity size={13} color="var(--primary-color)" /> System Storage Usage
            </div>
            <div className="settings-telemetry-stats">
              <span className="settings-telemetry-used">{storageMetrics.kbUsed} KB Used</span>
              <span className="settings-telemetry-percent">{storageMetrics.percent}% capacity</span>
            </div>
            <div className="settings-telemetry-bar">
              <div
                className="settings-telemetry-fill"
                style={{ width: `${Math.max(5, storageMetrics.percent)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Column: Tab Panels filling the entire screen */}
        <div className="settings-content">
          {/* ========================================================================= */}
          {/* TAB 1: APPEARANCE & THEMES                                                */}
          {/* ========================================================================= */}
          {activeTab === 'appearance' && (
            <>
              {/* Theme Modes */}
              <div className="card settings-section-card">
                <div className="settings-section-header">
                  <Palette size={20} color="var(--primary-color)" />
                  <div>
                    <h2 className="settings-section-title">Theme Presentation Mode</h2>
                    <span className="settings-section-subtitle">
                      Choose between light, slate navy, true OLED black, or warm paper aesthetics.
                    </span>
                  </div>
                </div>

                <div className="settings-theme-grid">
                  {[
                    {
                      id: 'light',
                      name: 'Airy Light',
                      desc: 'Clean & high-contrast daylight',
                      icon: Sun,
                      previewBg: '#F3F8FF',
                      border: '#DFEAFE',
                    },
                    {
                      id: 'dark',
                      name: 'Deep Navy (Dark)',
                      desc: 'Subtle slate midnight contrast',
                      icon: Moon,
                      previewBg: '#0A1124',
                      border: '#1A2D56',
                    },
                    {
                      id: 'oled',
                      name: 'Very Dark (OLED)',
                      desc: 'Pitch black & deep obsidian',
                      icon: Sparkles,
                      previewBg: '#05070B',
                      border: '#1A2332',
                    },
                    {
                      id: 'warm',
                      name: 'Warm Paper',
                      desc: 'Soft cream sepia aesthetic',
                      icon: BookOpen,
                      previewBg: '#FAF7F2',
                      border: '#E7E5E4',
                    },
                  ].map((m) => {
                    const isSelected = (settings.theme || 'light') === m.id;
                    const IconComp = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleUpdate('theme', m.id)}
                        className={`settings-theme-card ${isSelected ? 'settings-theme-card--selected' : ''}`}
                      >
                        <div className="settings-theme-card-top">
                          <div
                            className="settings-theme-preview"
                            style={{
                              backgroundColor: m.previewBg,
                              borderColor: m.border,
                            }}
                          >
                            <IconComp
                              size={17}
                              color={isSelected ? 'var(--primary-color)' : 'var(--text-secondary)'}
                            />
                          </div>
                          {isSelected && (
                            <span className="settings-theme-active-badge">
                              <Check size={14} /> Active
                            </span>
                          )}
                        </div>
                        <span className="settings-theme-name">
                          {m.name}
                        </span>
                        <span className="settings-theme-desc">
                          {m.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent Color Palette */}
              <div className="card settings-section-card">
                <div className="settings-accent-header">
                  <div>
                    <h3 className="settings-accent-title">Brand Accent Color</h3>
                    <span className="settings-section-subtitle">
                      Affects buttons, checkmarks, progress bars, and high-priority tags across the application.
                    </span>
                  </div>
                  <span className="settings-accent-current">
                    Current: <strong className="settings-accent-value">{settings.accentColor || '#1769FF'}</strong>
                  </span>
                </div>

                <div className="settings-accent-grid">
                  {ACCENT_COLORS.map((accent) => {
                    const isSelected = (settings.accentColor || '').toLowerCase() === accent.hex.toLowerCase();
                    return (
                      <button
                        key={accent.hex}
                        type="button"
                        onClick={() => handleUpdate('accentColor', accent.hex)}
                        className={`settings-accent-btn ${isSelected ? 'settings-accent-btn--selected' : ''}`}
                        style={isSelected ? { borderColor: accent.hex } : undefined}
                      >
                        <span
                          className="settings-accent-swatch"
                          style={{
                            backgroundColor: accent.hex,
                            ...(isSelected ? { boxShadow: `0 0 10px ${accent.hex}` } : {}),
                          }}
                        />
                        <span className="settings-accent-name">
                          {accent.name}
                        </span>
                        {isSelected && <Check size={14} color={accent.hex} className="settings-accent-check" />}
                      </button>
                    );
                  })}

                  {/* Custom Hex Color Picker */}
                  <label className="settings-accent-custom">
                    <input
                      type="color"
                      value={settings.accentColor || '#1769FF'}
                      onChange={(e) => handleUpdate('accentColor', e.target.value)}
                      className="settings-accent-color-input"
                    />
                    <span>Custom Hex Color</span>
                  </label>
                </div>
              </div>
            </>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: SCHEDULING & CALENDAR ENGINE                                       */}
          {/* ========================================================================= */}
          {activeTab === 'scheduling' && (
            <div className="card settings-section-card">
              <div className="settings-section-header">
                <Sliders size={20} color="var(--primary-color)" />
                <div>
                  <h2 className="settings-section-title">Calendar & Schedule Engine</h2>
                  <span className="settings-section-subtitle">
                    Configure start of week, working hours bounds, time format, and smart auto-balancing.
                  </span>
                </div>
              </div>

              <div className="settings-form-grid">
                <div className="form-group">
                  <label className="form-label settings-form-label">
                    First Day of the Week
                  </label>
                  <select
                    className="select"
                    value={settings.weekStartsOnSunday ? 'sunday' : 'monday'}
                    onChange={(e) => handleUpdate('weekStartsOnSunday', e.target.value === 'sunday')}
                  >
                    <option value="sunday">Sunday (Western standard)</option>
                    <option value="monday">Monday (ISO 8601 standard)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Default Calendar View
                  </label>
                  <select
                    className="select"
                    value={settings.defaultCalendarView || 'month'}
                    onChange={(e) => handleUpdate('defaultCalendarView', e.target.value)}
                  >
                    <option value="month">Month Grid View</option>
                    <option value="week">Weekly View</option>
                    <option value="day">Day Google Calendar View</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Time Clock Format
                  </label>
                  <select
                    className="select"
                    value={settings.timeFormat || '12h'}
                    onChange={(e) => handleUpdate('timeFormat', e.target.value)}
                  >
                    <option value="12h">12-Hour Format (02:30 PM)</option>
                    <option value="24h">24-Hour Military Format (14:30)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Default Task Duration
                  </label>
                  <select
                    className="select"
                    value={settings.defaultDuration || '45'}
                    onChange={(e) => handleUpdate('defaultDuration', e.target.value)}
                  >
                    <option value="15">15 Minutes (Micro sprint)</option>
                    <option value="30">30 Minutes (Standard slot)</option>
                    <option value="45">45 Minutes (Recommended)</option>
                    <option value="60">60 Minutes (Full hour block)</option>
                    <option value="90">90 Minutes (Deep focus block)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Working Hours: Start Time
                  </label>
                  <input
                    type="time"
                    className="form-input"
                    value={settings.workHourStart || '09:00'}
                    onChange={(e) => handleUpdate('workHourStart', e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Working Hours: End Time
                  </label>
                  <input
                    type="time"
                    className="form-input"
                    value={settings.workHourEnd || '18:30'}
                    onChange={(e) => handleUpdate('workHourEnd', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: FOCUS MODE & AUDIO SETTINGS                                        */}
          {/* ========================================================================= */}
          {activeTab === 'focus' && (
            <div className="card settings-section-card">
              <div className="settings-section-header">
                <Headphones size={20} color="var(--primary-color)" />
                <div>
                  <h2 className="settings-section-title">Focus Mode & Synthesizer Settings</h2>
                  <span className="settings-section-subtitle">
                    Customize Pomodoro intervals, default background ambient soundscapes, and auto-transition triggers.
                  </span>
                </div>
              </div>

              <div className="settings-form-grid">
                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Default Focus Timer Duration
                  </label>
                  <select
                    className="select"
                    value={settings.defaultFocusMins || '25'}
                    onChange={(e) => handleUpdate('defaultFocusMins', e.target.value)}
                  >
                    <option value="15">15 Minutes (Short Sprint)</option>
                    <option value="25">25 Minutes (Standard Pomodoro)</option>
                    <option value="45">45 Minutes (Ultradian Rhythm)</option>
                    <option value="50">50 Minutes (Deep Work Session)</option>
                    <option value="60">60 Minutes (1-Hour Marathon)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Default Break Duration
                  </label>
                  <select
                    className="select"
                    value={settings.defaultBreakMins || '5'}
                    onChange={(e) => handleUpdate('defaultBreakMins', e.target.value)}
                  >
                    <option value="5">5 Minutes (Short Break)</option>
                    <option value="10">10 Minutes (Standard Break)</option>
                    <option value="15">15 Minutes (Extended Re-energize)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Default Ambient Soundscape
                  </label>
                  <select
                    className="select"
                    value={settings.defaultAmbientSound || 'none'}
                    onChange={(e) => handleUpdate('defaultAmbientSound', e.target.value)}
                  >
                    <option value="none">No Sound (Silence)</option>
                    <option value="rain">🌧️ Rainfall & Thunder</option>
                    <option value="lofi">🎧 Warm Lofi Chords</option>
                    <option value="cafe">☕ Quiet Cafe Murmur</option>
                    <option value="whitenoise">🌊 Deep White Noise</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Default Ambient Audio Volume
                  </label>
                  <div className="settings-volume-row">
                    <Volume2 size={16} color="var(--primary-color)" />
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={settings.defaultAmbientVolume || 0.5}
                      onChange={(e) => handleUpdate('defaultAmbientVolume', parseFloat(e.target.value))}
                      className="settings-volume-range"
                    />
                    <span className="settings-volume-value">
                      {Math.round((settings.defaultAmbientVolume || 0.5) * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Toggles */}
              <div className="settings-toggles-list">
                <div className="settings-toggle-row">
                  <div>
                    <div className="settings-toggle-title">
                      Auto-Transition to Next Schedule Task
                    </div>
                    <div className="settings-toggle-desc">
                      When you click "Done & Next Task" in Focus Mode, automatically pick the next pending task.
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.autoAdvanceFocus !== false}
                    onChange={(val) => handleUpdate('autoAdvanceFocus', val)}
                    id="toggle-auto-advance"
                  />
                </div>

                <div className="settings-toggle-row">
                  <div>
                    <div className="settings-toggle-title">
                      Breathing Guide Calming Visual Pulse
                    </div>
                    <div className="settings-toggle-desc">
                      Display gentle 4s inhale / 4s exhale breathing circle behind timer to maintain mindfulness.
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.enableBreathingGuide !== false}
                    onChange={(val) => handleUpdate('enableBreathingGuide', val)}
                    id="toggle-breathing"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: NOTIFICATIONS & REMINDERS                                          */}
          {/* ========================================================================= */}
          {activeTab === 'notifications' && (
            <div className="card settings-section-card">
              <div className="settings-section-header">
                <Bell size={20} color="var(--primary-color)" />
                <div>
                  <h2 className="settings-section-title">Notification Rules & Alerts</h2>
                  <span className="settings-section-subtitle">
                    Control badges, standup reminders, celebration sound effects, and overdue warnings.
                  </span>
                </div>
              </div>

              <div className="settings-notif-list">
                {/* Notification Scope & Timeframe Setting */}
                <div className="settings-notif-timeframe-box">
                  <div className="settings-notif-timeframe-header">
                    <div>
                      <div className="settings-notif-timeframe-title">
                        <Clock size={16} color="var(--primary-color)" />
                        Overdue & Missed Notification Timeframe
                      </div>
                      <div className="settings-notif-timeframe-desc">
                        Choose which overdue tasks trigger alerts, badges, and popups. Today only prevents past backlog spam.
                      </div>
                    </div>

                    <div className="settings-notif-timeframe-pills">
                      {[
                        { id: 'today', label: "Today's Only" },
                        { id: 'month', label: 'This Month' },
                        { id: 'year', label: 'This Year' },
                        { id: 'all', label: 'All Historic' },
                      ].map((tf) => {
                        const isSelected = (settings.notificationTimeframe || 'today') === tf.id;
                        return (
                          <button
                            key={tf.id}
                            type="button"
                            onClick={() => handleUpdate('notificationTimeframe', tf.id)}
                            className={`settings-notif-pill ${isSelected ? 'settings-notif-pill--active' : ''}`}
                          >
                            {tf.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="settings-notif-active-rule">
                    💡 Active rule:{' '}
                    <strong className="settings-notif-active-value">
                      {(settings.notificationTimeframe || 'today') === 'today'
                        ? "Today's scheduled tasks only (Recommended)"
                        : ((settings.notificationTimeframe || 'today') === 'month'
                        ? "Tasks from the current month"
                        : ((settings.notificationTimeframe || 'today') === 'year'
                        ? "Tasks from the entire current year"
                        : "All historic overdue tasks"))}
                    </strong>
                  </div>
                </div>
                <div className="settings-toggle-row">
                  <div>
                    <div className="settings-toggle-title">
                      In-App Badge Counters
                    </div>
                    <div className="settings-toggle-desc">
                      Show real-time red badge indicators in the top header and sidebar for pending tasks.
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.enableInAppNotifications !== false}
                    onChange={(val) => handleUpdate('enableInAppNotifications', val)}
                    id="toggle-in-app-notif"
                  />
                </div>

                <div className="settings-toggle-row">
                  <div>
                    <div className="settings-toggle-title">
                      Daily Work Standup Evening Reminder
                    </div>
                    <div className="settings-toggle-desc">
                      Notify to submit your daily accomplishment log and standup report before logging off.
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.enableStandupReminder !== false}
                    onChange={(val) => handleUpdate('enableStandupReminder', val)}
                    id="toggle-standup-remind"
                  />
                </div>

                <div className="settings-toggle-row">
                  <div>
                    <div className="settings-toggle-title">
                      Task Completion Celebration Feedback
                    </div>
                    <div className="settings-toggle-desc">
                      Trigger a celebration toast and sensory feedback when finishing tasks or milestones.
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.enableCelebrationEffects !== false}
                    onChange={(val) => handleUpdate('enableCelebrationEffects', val)}
                    id="toggle-celebration"
                  />
                </div>

                <div className="settings-toggle-row">
                  <div>
                    <div className="settings-toggle-title">
                      Overdue Schedule Alert Banners
                    </div>
                    <div className="settings-toggle-desc">
                      Display intelligent auto-balance suggestion banners when overdue tasks pile up from previous days.
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.enableOverdueAlerts !== false}
                    onChange={(val) => handleUpdate('enableOverdueAlerts', val)}
                    id="toggle-overdue-alert"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: SIDEBAR MENU CUSTOMIZATION                                           */}
          {/* ========================================================================= */}
          {activeTab === 'navigation' && (
            <div className="card settings-section-card">
              <div className="settings-nav-header">
                <div className="settings-nav-title-group">
                  <Layers size={22} color="var(--primary-color)" />
                  <div>
                    <h2 className="settings-section-title">Sidebar Menu Customization</h2>
                    <span className="settings-section-subtitle">
                      Reorder navigation or toggle items ON/OFF to control their visibility in the sidebar. Changes save automatically.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-secondary settings-nav-reset-btn"
                  onClick={() => {
                    handleUpdate('navigationOrder', DEFAULT_NAVIGATION_ORDER);
                    handleUpdate('hiddenNavigationItems', []);
                    showToast({
                      type: 'info',
                      title: 'Reset Navigation',
                      message: 'Sidebar order and visibility restored to default.',
                    });
                  }}
                >
                  <RotateCcw size={14} /> Reset Default
                </button>
              </div>

              <div className="settings-nav-list">
                {(() => {
                  const ALL_ITEMS = SIDEBAR_NAV_ITEMS.map((item) => ({
                    path: item.path,
                    label: item.settingsLabel || item.name,
                    color: item.iconColor,
                    hasSubmenu: item.hasSubmenu,
                    subItemsKey: item.subItemsKey,
                    subItems: item.subItems,
                  }));

                  let currentOrder = settings?.navigationOrder;
                  if (typeof currentOrder === 'string') {
                    try { currentOrder = JSON.parse(currentOrder); } catch { currentOrder = null; }
                  }
                  if (!Array.isArray(currentOrder) || currentOrder.length === 0) {
                    currentOrder = ALL_ITEMS.map((i) => i.path);
                  } else {
                    currentOrder = [...currentOrder];
                    ALL_ITEMS.forEach((item) => {
                      if (!currentOrder.includes(item.path)) {
                        const goalsIdx = currentOrder.indexOf('/goals');
                        if (goalsIdx !== -1) {
                          currentOrder.splice(goalsIdx + 1, 0, item.path);
                        } else {
                          const settingsIdx = currentOrder.indexOf('/settings');
                          if (settingsIdx !== -1) {
                            currentOrder.splice(settingsIdx, 0, item.path);
                          } else {
                            currentOrder.push(item.path);
                          }
                        }
                      }
                    });
                  }

                  let hiddenPaths = settings?.hiddenNavigationItems;
                  if (typeof hiddenPaths === 'string') {
                    try { hiddenPaths = JSON.parse(hiddenPaths); } catch { hiddenPaths = []; }
                  }
                  if (!Array.isArray(hiddenPaths)) hiddenPaths = [];

                  const toggleVisibility = (path) => {
                    if (path === '/settings') return;
                    const isHidden = hiddenPaths.includes(path);
                    const updated = isHidden
                      ? hiddenPaths.filter((p) => p !== path)
                      : [...hiddenPaths, path];
                    handleUpdate('hiddenNavigationItems', updated);
                    showToast({
                      type: 'info',
                      title: isHidden ? 'Menu Item Visible' : 'Menu Item Hidden',
                      message: `"${path}" will ${isHidden ? 'now appear in' : 'be hidden from'} the sidebar.`,
                    });
                  };

                  // Order items according to currentOrder
                  const sorted = [...ALL_ITEMS].sort((a, b) => {
                    const idxA = currentOrder.indexOf(a.path);
                    const idxB = currentOrder.indexOf(b.path);
                    return (idxA >= 0 ? idxA : 99) - (idxB >= 0 ? idxB : 99);
                  });

                  const moveItem = (index, direction) => {
                    const newSorted = [...sorted];
                    const targetIndex = index + direction;
                    if (targetIndex < 0 || targetIndex >= newSorted.length) return;
                    const temp = newSorted[index];
                    newSorted[index] = newSorted[targetIndex];
                    newSorted[targetIndex] = temp;
                    const newPathOrder = newSorted.map((i) => i.path);
                    handleUpdate('navigationOrder', newPathOrder);
                  };

                  return sorted.map((item, idx) => {
                    const isDragging = draggedNavIdx === idx;
                    const isDragOver = dragOverNavIdx === idx;
                    const isHidden = hiddenPaths.includes(item.path);
                    const isSettingsItem = item.path === '/settings';
                    const isSubmenuExpanded = Boolean(expandedSubmenus[item.path]);

                    return (
                      <div
                        key={item.path}
                        className={`settings-nav-item ${isHidden ? 'settings-nav-item--hidden' : ''} ${isDragOver ? 'settings-nav-item--drag-over' : ''} ${isDragging ? 'settings-nav-item--dragging' : ''}`}
                      >
                        {/* Parent Menu Header Row */}
                        <div
                          draggable={true}
                          onDragStart={(e) => {
                            setDraggedNavIdx(idx);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverNavIdx !== idx) setDragOverNavIdx(idx);
                          }}
                          onDragLeave={() => {
                            if (dragOverNavIdx === idx) setDragOverNavIdx(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (draggedNavIdx === null || draggedNavIdx === idx) return;
                            const newSorted = [...sorted];
                            const draggedItem = newSorted.splice(draggedNavIdx, 1)[0];
                            newSorted.splice(idx, 0, draggedItem);
                            setDraggedNavIdx(null);
                            setDragOverNavIdx(null);
                            const newPathOrder = newSorted.map((i) => i.path);
                            handleUpdate('navigationOrder', newPathOrder);
                            showToast({
                              type: 'success',
                              title: 'Sidebar Reordered',
                              message: `Moved "${draggedItem.label}" to position #${idx + 1}.`,
                            });
                          }}
                          onDragEnd={() => {
                            setDraggedNavIdx(null);
                            setDragOverNavIdx(null);
                          }}
                          className="settings-nav-row"
                          title="Drag and drop to reorder"
                        >
                          <div className="settings-nav-row-left">
                            <div className="settings-nav-grip">
                              <GripVertical size={16} />
                            </div>
                            <span className="settings-nav-index">
                              #{idx + 1}
                            </span>
                            <div
                              className={`settings-nav-dot ${isHidden ? 'settings-nav-dot--hidden' : ''}`}
                              style={{ background: item.color }}
                            />
                            <span className={`settings-nav-label ${isHidden ? 'settings-nav-label--hidden' : ''}`}>
                              {item.label}
                            </span>
                            <span className="settings-nav-path">
                              ({item.path})
                            </span>

                            {/* Submenu Dropdown Expand / Manage Button */}
                            {item.hasSubmenu && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSubmenuExpand(item.path);
                                }}
                                className={`settings-submenu-toggle-btn ${isSubmenuExpanded ? 'settings-submenu-toggle-btn--expanded' : ''}`}
                                title={isSubmenuExpanded ? 'Collapse submenus' : 'Manage submenus sequence'}
                              >
                                <CornerDownRight size={12} />
                                <span>{item.subItems?.length || 0} Submenus</span>
                                <ChevronDown
                                  size={13}
                                  className={`settings-submenu-chevron ${isSubmenuExpanded ? 'settings-submenu-chevron--expanded' : ''}`}
                                />
                              </button>
                            )}
                          </div>

                          <div className="settings-nav-row-right">
                            {/* Visibility Toggle Button */}
                            <div
                              className={`settings-nav-visibility ${isHidden ? 'settings-nav-visibility--hidden' : ''}`}
                              title={
                                isSettingsItem
                                  ? 'Settings must remain visible'
                                  : isHidden
                                  ? 'Click toggle to show in sidebar'
                                  : 'Click toggle to hide from sidebar'
                              }
                            >
                              {isHidden ? (
                                <EyeOff size={13} className="settings-nav-eye--hidden" />
                              ) : (
                                <Eye size={13} className="settings-nav-eye--visible" />
                              )}
                              <span className={`settings-nav-visibility-text ${isHidden ? 'settings-nav-visibility-text--hidden' : ''}`}>
                                {isHidden ? 'Hidden' : 'Visible'}
                              </span>
                              <ToggleSwitch
                                id={`toggle-nav-${item.path.replace(/\//g, '') || 'root'}`}
                                checked={!isHidden}
                                disabled={isSettingsItem}
                                title={
                                  isSettingsItem
                                    ? 'Settings must remain visible'
                                    : isHidden
                                    ? 'Show in sidebar'
                                    : 'Hide from sidebar'
                                }
                                onChange={() => toggleVisibility(item.path)}
                              />
                            </div>

                            {/* Move Up / Down Reorder */}
                            <div className="settings-nav-arrows">
                              <button
                                type="button"
                                className={`btn-icon settings-nav-arrow-btn ${idx === 0 ? 'settings-nav-arrow-btn--disabled' : ''}`}
                                disabled={idx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveItem(idx, -1);
                                }}
                                title="Move Up"
                              >
                                <ArrowUp size={15} />
                              </button>
                              <button
                                type="button"
                                className={`btn-icon settings-nav-arrow-btn ${idx === sorted.length - 1 ? 'settings-nav-arrow-btn--disabled' : ''}`}
                                disabled={idx === sorted.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveItem(idx, 1);
                                }}
                                title="Move Down"
                              >
                                <ArrowDown size={15} />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Expandable Submenu Sequence Manager */}
                        {item.hasSubmenu && isSubmenuExpanded && (
                          <div className="settings-submenu-panel">
                            <div className="settings-submenu-header">
                              <div className="settings-submenu-title-group">
                                <CornerDownRight size={15} color="#06B6D4" />
                                <div>
                                  <span className="settings-submenu-title">
                                    {item.label} Submenu Sequence & Layout
                                  </span>
                                  <span className="settings-submenu-desc">
                                    Reorder child submenu sequence. Changes sync immediately to sidebar dropdown and page navigation tabs.
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                className="btn btn-sm btn-secondary settings-submenu-reset-btn"
                                onClick={() => {
                                  handleUpdate(item.subItemsKey || 'reportsOrder', [
                                    '/reports',
                                    '/reports/pending',
                                    '/reports/completed',
                                    '/reports/missed',
                                    '/reports/rescheduled',
                                    '/reports/cancelled',
                                    '/reports/habits',
                                    '/reports/goals',
                                    '/reports/red-flags',
                                    '/reports/tracker-logs',
                                  ]);
                                  showToast({
                                    type: 'info',
                                    title: 'Reset Submenu Sequence',
                                    message: `${item.label} submenus restored to default order.`,
                                  });
                                }}
                              >
                                <RotateCcw size={12} /> Reset Order
                              </button>
                            </div>

                            {/* Submenu Draggable / Arrow List */}
                            <div className="settings-submenu-list">
                              {(() => {
                                let currentSubOrder = settings?.[item.subItemsKey || 'reportsOrder'];
                                if (typeof currentSubOrder === 'string') {
                                  try { currentSubOrder = JSON.parse(currentSubOrder); } catch { currentSubOrder = null; }
                                }
                                if (!Array.isArray(currentSubOrder) || currentSubOrder.length === 0) {
                                  currentSubOrder = item.subItems.map((i) => i.path);
                                } else {
                                  currentSubOrder = [...currentSubOrder];
                                  item.subItems.forEach((sub) => {
                                    if (!currentSubOrder.includes(sub.path) && !currentSubOrder.includes(sub.key)) {
                                      const missedIdx = currentSubOrder.findIndex((p) => p === '/reports/missed' || p === 'missed');
                                      if (missedIdx !== -1) {
                                        currentSubOrder.splice(missedIdx + 1, 0, sub.path);
                                      } else {
                                        currentSubOrder.push(sub.path);
                                      }
                                    }
                                  });
                                }

                                const sortedSub = [...item.subItems].sort((a, b) => {
                                  const idxA = currentSubOrder.indexOf(a.path) !== -1 ? currentSubOrder.indexOf(a.path) : (currentSubOrder.indexOf(a.key) !== -1 ? currentSubOrder.indexOf(a.key) : 99);
                                  const idxB = currentSubOrder.indexOf(b.path) !== -1 ? currentSubOrder.indexOf(b.path) : (currentSubOrder.indexOf(b.key) !== -1 ? currentSubOrder.indexOf(b.key) : 99);
                                  return idxA - idxB;
                                });

                                const moveSubItem = (sIdx, dir) => {
                                  const newSorted = [...sortedSub];
                                  const target = sIdx + dir;
                                  if (target < 0 || target >= newSorted.length) return;
                                  const temp = newSorted[sIdx];
                                  newSorted[sIdx] = newSorted[target];
                                  newSorted[target] = temp;
                                  const newPathOrder = newSorted.map((i) => i.path);
                                  handleUpdate(item.subItemsKey || 'reportsOrder', newPathOrder);
                                };

                                return sortedSub.map((subItem, sIdx) => {
                                  const SubIcon = subItem.icon || FileText;
                                  const isDraggingSub = draggedReportIdx === sIdx;
                                  const isDragOverSub = dragOverReportIdx === sIdx;

                                  return (
                                    <div
                                      key={subItem.path}
                                      draggable={true}
                                      onDragStart={(e) => {
                                        e.stopPropagation();
                                        setDraggedReportIdx(sIdx);
                                        e.dataTransfer.effectAllowed = 'move';
                                      }}
                                      onDragOver={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (dragOverReportIdx !== sIdx) setDragOverReportIdx(sIdx);
                                      }}
                                      onDragLeave={(e) => {
                                        e.stopPropagation();
                                        if (dragOverReportIdx === sIdx) setDragOverReportIdx(null);
                                      }}
                                      onDrop={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (draggedReportIdx === null || draggedReportIdx === sIdx) return;
                                        const newSorted = [...sortedSub];
                                        const dragged = newSorted.splice(draggedReportIdx, 1)[0];
                                        newSorted.splice(sIdx, 0, dragged);
                                        setDraggedReportIdx(null);
                                        setDragOverReportIdx(null);
                                        const newPathOrder = newSorted.map((i) => i.path);
                                        handleUpdate(item.subItemsKey || 'reportsOrder', newPathOrder);
                                        showToast({
                                          type: 'success',
                                          title: 'Submenu Reordered',
                                          message: `Moved "${dragged.label}" to position #${sIdx + 1}.`,
                                        });
                                      }}
                                      onDragEnd={(e) => {
                                        e.stopPropagation();
                                        setDraggedReportIdx(null);
                                        setDragOverReportIdx(null);
                                      }}
                                      className={`settings-submenu-item ${isDragOverSub ? 'settings-submenu-item--drag-over' : ''} ${isDraggingSub ? 'settings-submenu-item--dragging' : ''}`}
                                      title="Drag and drop to reorder submenu"
                                    >
                                      <div className="settings-submenu-item-left">
                                        <div className="settings-submenu-grip">
                                          <GripVertical size={14} />
                                        </div>
                                        <span className="settings-submenu-index">
                                          #{sIdx + 1}
                                        </span>
                                        <div
                                          className="settings-submenu-dot"
                                          style={{ background: subItem.color || '#06B6D4' }}
                                        />
                                        <SubIcon size={14} color={subItem.color || '#06B6D4'} />
                                        <span className="settings-submenu-label">
                                          {subItem.label}
                                        </span>
                                        <span className="settings-submenu-path">
                                          ({subItem.path})
                                        </span>
                                      </div>

                                      <div className="settings-nav-arrows">
                                        <button
                                          type="button"
                                          className={`btn-icon settings-submenu-arrow-btn ${sIdx === 0 ? 'settings-submenu-arrow-btn--disabled' : ''}`}
                                          disabled={sIdx === 0}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            moveSubItem(sIdx, -1);
                                          }}
                                          title="Move Up"
                                        >
                                          <ArrowUp size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          className={`btn-icon settings-submenu-arrow-btn ${sIdx === sortedSub.length - 1 ? 'settings-submenu-arrow-btn--disabled' : ''}`}
                                          disabled={sIdx === sortedSub.length - 1}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            moveSubItem(sIdx, 1);
                                          }}
                                          title="Move Down"
                                        >
                                          <ArrowDown size={13} />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                });
                              })()}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}
          {/* ========================================================================= */}
          {activeTab === 'workspace' && (
            <div className="card settings-section-card">
              <div className="settings-section-header">
                <Laptop size={20} color="var(--primary-color)" />
                <div>
                  <h2 className="settings-section-title">Workspace Environment</h2>
                  <span className="settings-section-subtitle">
                    Default landing page, workspace organization title, layout comfort, and sync.
                  </span>
                </div>
              </div>

              <div className="settings-form-grid">
                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Workspace Organization Name
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={settings.workspaceName || 'My Schedule Workspace'}
                    onChange={(e) => handleUpdate('workspaceName', e.target.value)}
                    placeholder="Enter workspace name"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Default Landing Page upon Startup
                  </label>
                  <select
                    className="select"
                    value={settings.defaultLandingPage || '/'}
                    onChange={(e) => handleUpdate('defaultLandingPage', e.target.value)}
                  >
                    <option value="/">Dashboard Overview</option>
                    <option value="/today">Today's Schedule & Tasks</option>
                    <option value="/calendar">Monthly Calendar</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    Interface Grid Density
                  </label>
                  <select
                    className="select"
                    value={settings.layoutComfort || 'comfortable'}
                    onChange={(e) => handleUpdate('layoutComfort', e.target.value)}
                  >
                    <option value="comfortable">Comfortable Spacing (Balanced)</option>
                    <option value="compact">Compact Density (High information density)</option>
                    <option value="spacious">Spacious (Relaxed padding)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label settings-form-label">
                    UI Animation Dynamics
                  </label>
                  <select
                    className="select"
                    value={settings.animationMode || 'smooth'}
                    onChange={(e) => handleUpdate('animationMode', e.target.value)}
                  >
                    <option value="smooth">Full Fluid Micro-Animations</option>
                    <option value="reduced">Reduced Motion (Fast snappy cuts)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 6: BACKUP & SYSTEM HEALTH DIAGNOSTICS                                 */}
          {/* ========================================================================= */}
          {activeTab === 'data' && (
            <>
              {/* Backup & Restore Card */}
              <div className="card settings-section-card">
                <div className="settings-section-header">
                  <HardDrive size={20} color="var(--primary-color)" />
                  <div>
                    <h2 className="settings-section-title">System Backup & Data Migration</h2>
                    <span className="settings-section-subtitle">
                      Download or restore your complete schedule, goals, habits, and daily standup history.
                    </span>
                  </div>
                </div>

                <div className="settings-backup-grid">
                  <div className="settings-backup-box">
                    <div>
                      <div className="settings-backup-title">
                        Export Complete JSON Archive
                      </div>
                      <div className="settings-backup-desc">
                        Includes {tasks.length} tasks, {goals.length} goals, {categories.length} categories, and {dailyReports.length} submitted daily reports.
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary settings-backup-btn"
                      onClick={handleExportSystemBackup}
                    >
                      <Download size={16} /> Download Backup JSON
                    </button>
                  </div>

                  <div className="settings-backup-box">
                    <div>
                      <div className="settings-backup-title">
                        Restore from JSON File
                      </div>
                      <div className="settings-backup-desc">
                        Upload a previously generated backup JSON file to restore your entire workspace.
                      </div>
                    </div>
                    <label className="btn btn-secondary settings-restore-label">
                      <Upload size={16} /> Select Backup File
                      <input
                        type="file"
                        accept=".json"
                        className="settings-hidden-input"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            try {
                              const parsed = JSON.parse(event.target.result);
                              if (parsed.tasks && Array.isArray(parsed.tasks)) {
                                bulkImportTasks(parsed.tasks);
                              }
                              if (parsed.settings) {
                                setSettings({ ...settings, ...parsed.settings });
                              }
                              showToast({
                                type: 'success',
                                title: 'Backup Restored! ✨',
                                message: `Successfully restored workspace items from ${file.name}.`,
                              });
                            } catch (err) {
                              showToast({
                                type: 'danger',
                                title: 'Invalid Backup File',
                                message: 'Could not parse the selected JSON file.',
                              });
                            }
                          };
                          reader.readAsText(file);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Data Storage & Reset Card */}
              <div className="card settings-section-card">
                <div className="settings-reset-header">
                  <Database size={20} color="var(--danger)" />
                  <div>
                    <h2 className="settings-section-title">Data Storage & Reset Controls</h2>
                    <span className="settings-section-subtitle">
                      Manage sample demo data or perform a clean system wipe.
                    </span>
                  </div>
                </div>

                <div className="settings-reset-actions">
                  <button
                    type="button"
                    className="btn btn-secondary settings-reset-btn"
                    onClick={resetDemoData}
                    id="btn-reset-demo-data"
                  >
                    <RotateCcw size={15} /> Reset to Sample Demo Data
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger settings-reset-btn"
                    onClick={clearAllData}
                    id="btn-clear-all-data"
                  >
                    <Trash2 size={15} /> Clear All Stored Data
                  </button>
                </div>
              </div>

              {/* System Diagnostics */}
              <div className="card settings-section-card">
                <div className="settings-section-header">
                  <Cpu size={20} color="var(--primary-color)" />
                  <div>
                    <h2 className="settings-section-title">System Telemetry & Health</h2>
                    <span className="settings-section-subtitle">
                      Local client diagnostic state and runtime status.
                    </span>
                  </div>
                </div>

                <div className="settings-diagnostics-grid">
                  <div className="settings-diagnostic-card">
                    <div className="settings-diagnostic-label">APP VERSION</div>
                    <div className="settings-diagnostic-value">v2.4.0 Production Build</div>
                  </div>
                  <div className="settings-diagnostic-card">
                    <div className="settings-diagnostic-label">RUNTIME CLIENT</div>
                    <div className="settings-diagnostic-value">Vite 8 · React 18 · Redux Toolkit</div>
                  </div>
                  <div className="settings-diagnostic-card">
                    <div className="settings-diagnostic-label">DATABASE ENGINE</div>
                    <div className="settings-diagnostic-value">Neon PostgreSQL Cloud + Secure Cookies</div>
                  </div>
                  <div className="settings-diagnostic-card">
                    <div className="settings-diagnostic-label">CLIENT NETWORK</div>
                    <div className="settings-diagnostic-value settings-diagnostic-value--online">● Online & Synchronized</div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Settings;

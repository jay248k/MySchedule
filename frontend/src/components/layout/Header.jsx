import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Bell,
  Menu,
  Plus,
  Calendar,
  LogIn,
  LogOut,
  UserPlus,
  ShieldCheck,
  UploadCloud,
  Moon,
  Sun,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  RotateCw,
  Check,
  FileText,
  Clock,
  X as XIcon,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate, getTodayDateString, isTaskOverdue, isTaskInNotificationTimeframe } from '../../utils/dateUtils';
import { GlobalSearchModal } from '../common/GlobalSearchModal';
import CancelRemarksModal from '../requests/CancelRemarksModal';
import RescheduleRequestModal from '../requests/RescheduleRequestModal';
import '../../styles/components/header.css';

export function Header() {
  const navigate = useNavigate();
  const {
    tasks,
    events,
    selectedDate,
    setSelectedDate,
    user: appUser,
    notifications,
    markNotificationRead,
    clearNotifications,
    openModal,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    sidebarCollapsed,
    setSidebarCollapsed,
    globalSearchQuery,
    setGlobalSearchQuery,
    settings,
    setSettings,
    showToast,
    requests,
    logRescheduledTask,
    completeWorkRequest,
    rescheduleWorkRequest,
    cancelWorkRequest,
    updateTask,
    toggleTaskComplete,
    fetchAllData,
    isSyncing,
    lastSyncedAt,
  } = useApp();

  const {
    user: authUser,
    isAuthenticated,
    openLoginModal,
    openSignupModal,
    logout,
  } = useAuth();

  const user = authUser || appUser;

  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [cancellingRequest, setCancellingRequest] = useState(null);
  const [reschedulingRequest, setReschedulingRequest] = useState(null);

  // Global keyboard shortcut: Ctrl+K or Cmd+K
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const todayStr = getTodayDateString();
  const activeDate = selectedDate || todayStr;
  const isSelectedToday = activeDate === todayStr;
  const formattedSelectedDate = formatDate(activeDate, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const autoMissedTasks = useMemo(() => {
    if (!tasks || !Array.isArray(tasks)) return [];
    const timeframe = settings?.notificationTimeframe || 'today';
    return tasks.filter((t) => {
      if (
        t.status === 'completed' ||
        t.status === 'cancelled' ||
        t.isRescheduled ||
        (Array.isArray(t.rescheduledToMappings) && t.rescheduledToMappings.length > 0)
      ) {
        return false;
      }
      return isTaskOverdue(t) && isTaskInNotificationTimeframe(t, timeframe);
    });
  }, [tasks, settings]);

  const pendingRequests = (requests || []).filter((r) => r.status === 'pending');
  const unreadCount = notifications.filter((n) => !n.read).length;
  const totalAlertCount = unreadCount + autoMissedTasks.length + pendingRequests.length;

  const handleMarkRequestComplete = (reqId) => {
    completeWorkRequest(reqId);
  };

  const handleMarkTaskComplete = (task) => {
    toggleTaskComplete(task.id);
  };

  const handleConfirmCancelItem = (remarks) => {
    if (cancellingRequest) {
      if (cancellingRequest.isTask) {
        updateTask(cancellingRequest.id, {
          status: 'cancelled',
          cancelRemarks: remarks.trim(),
          updatedAt: new Date().toISOString(),
        });
        showToast({
          type: 'warning',
          title: 'Task Cancelled',
          message: `"${cancellingRequest.title}" cancelled with remarks: "${remarks.trim()}".`,
        });
      } else {
        cancelWorkRequest(cancellingRequest.id, remarks);
      }
      setCancellingRequest(null);
    }
  };

  const handleConfirmRescheduleItem = ({ date, startTime, endTime, remarks }) => {
    if (reschedulingRequest) {
      if (reschedulingRequest.isTask) {
        updateTask(reschedulingRequest.id, {
          date,
          startTime,
          endTime,
          timeSlot: `${startTime} - ${endTime}`,
          status: 'pending',
          rescheduleNotes: remarks || '',
          updatedAt: new Date().toISOString(),
        });
        if (logRescheduledTask) {
          logRescheduledTask({
            taskId: reschedulingRequest.id,
            taskTitle: reschedulingRequest.title,
            originalDate: reschedulingRequest.date,
            originalStartTime: reschedulingRequest.startTime,
            originalEndTime: reschedulingRequest.endTime,
            newDate: date,
            newStartTime: startTime,
            newEndTime: endTime,
            reason: remarks || 'Missed task rescheduled via notification',
            remarks: remarks || `Rescheduled to ${date} (${startTime} - ${endTime})`,
          });
        }
        showToast({
          type: 'info',
          title: 'Task Rescheduled',
          message: `"${reschedulingRequest.title}" moved to ${date} (${startTime} - ${endTime}).`,
        });
      } else {
        rescheduleWorkRequest(reschedulingRequest.id, { date, startTime, endTime, remarks });
      }
      setReschedulingRequest(null);
    }
  };

  return (
    <header className="top-header">
      {/* Mobile Menu Button & Search */}
      <div className="header-left">
        <button
          type="button"
          className="btn-icon mobile-menu-btn"
          onClick={() => {
            if (window.innerWidth > 1024) {
              setSidebarCollapsed(!sidebarCollapsed);
            } else {
              setMobileSidebarOpen(!mobileSidebarOpen);
            }
          }}
          id="btn-mobile-sidebar-toggle"
          aria-label="Toggle navigation"
          title="Toggle Navigation Menu"
        >
          <Menu size={22} />
        </button>

        {/* Global Search Bar (Opens Command Palette Modal) */}
        <div
          className="header-search"
          onClick={() => setIsGlobalSearchOpen(true)}
          role="button"
          tabIndex={0}
          title="Search anything across workspace (Ctrl+K)"
        >
          <Search size={18} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search tasks, meetings, priorities"
            readOnly
            onClick={() => setIsGlobalSearchOpen(true)}
          />
          <div className="search-shortcut-badge">
            <kbd className="header-search-kbd">Ctrl</kbd>
            <span>K</span>
          </div>
        </div>
      </div>

      {/* Header Actions */}
      <div className="header-right">
        {/* Global Date Selector Badge & Popover */}
        <div className="header-date-picker-wrap">
          <button
            type="button"
            className={`header-date-badge ${!isSelectedToday ? 'is-custom-date' : ''}`}
            onClick={() => setIsDatePickerOpen((prev) => !prev)}
            title={`Active workspace date: ${formattedSelectedDate} (${isSelectedToday ? 'Today' : 'Custom date'}). Click to change date globally.`}
          >
            <Calendar size={15} color="var(--primary-color)" />
            <span>{formattedSelectedDate}</span>
            {!isSelectedToday && (
              <span className="header-date-custom-dot" />
            )}
            <ChevronDown size={13} className="header-date-chevron" />
          </button>

          {isDatePickerOpen && (
            <>
              <div
                className="header-date-backdrop"
                onClick={() => setIsDatePickerOpen(false)}
              />
              <div
                className="header-date-popover"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="header-date-popover-header">
                  <div className="header-date-popover-titles">
                    <span className="header-date-popover-title">
                      Global System Date
                    </span>
                    <span className="header-date-popover-subtitle">
                      Changes data across all pages
                    </span>
                  </div>
                  {!isSelectedToday && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs header-date-reset-btn"
                      onClick={() => {
                        setSelectedDate(todayStr);
                        setIsDatePickerOpen(false);
                      }}
                      title="Reset back to Today"
                    >
                      <RotateCcw size={11} /> Today
                    </button>
                  )}
                </div>

                {/* Date Input */}
                <div>
                  <label className="header-date-input-label">
                    Pick Specific Date
                  </label>
                  <input
                    type="date"
                    className="form-input header-date-input"
                    value={activeDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        setSelectedDate(e.target.value);
                        setIsDatePickerOpen(false);
                      }
                    }}
                  />
                </div>

                {/* Quick Presets */}
                <div className="header-date-presets">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm header-date-preset-btn"
                    onClick={() => {
                      const d = new Date(todayStr + 'T00:00:00');
                      d.setDate(d.getDate() - 1);
                      const y = d.getFullYear();
                      const m = String(d.getMonth() + 1).padStart(2, '0');
                      const day = String(d.getDate()).padStart(2, '0');
                      setSelectedDate(`${y}-${m}-${day}`);
                      setIsDatePickerOpen(false);
                    }}
                  >
                    Yesterday
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm header-date-preset-btn ${isSelectedToday ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => {
                      setSelectedDate(todayStr);
                      setIsDatePickerOpen(false);
                    }}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm header-date-preset-btn"
                    onClick={() => {
                      const d = new Date(todayStr + 'T00:00:00');
                      d.setDate(d.getDate() + 1);
                      const y = d.getFullYear();
                      const m = String(d.getMonth() + 1).padStart(2, '0');
                      const day = String(d.getDate()).padStart(2, '0');
                      setSelectedDate(`${y}-${m}-${day}`);
                      setIsDatePickerOpen(false);
                    }}
                  >
                    Tomorrow
                  </button>
                </div>

                {/* Prev / Next Day Steppers */}
                <div className="header-date-steppers">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm header-date-stepper-btn"
                    onClick={() => {
                      const d = new Date(activeDate + 'T00:00:00');
                      d.setDate(d.getDate() - 1);
                      const y = d.getFullYear();
                      const m = String(d.getMonth() + 1).padStart(2, '0');
                      const day = String(d.getDate()).padStart(2, '0');
                      setSelectedDate(`${y}-${m}-${day}`);
                    }}
                  >
                    <ChevronLeft size={13} /> Previous Day
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm header-date-stepper-btn"
                    onClick={() => {
                      const d = new Date(activeDate + 'T00:00:00');
                      d.setDate(d.getDate() + 1);
                      const y = d.getFullYear();
                      const m = String(d.getMonth() + 1).padStart(2, '0');
                      const day = String(d.getDate()).padStart(2, '0');
                      setSelectedDate(`${y}-${m}-${day}`);
                    }}
                  >
                    Next Day <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Real-time Cloud Sync & Rotation Button */}
        <button
          type="button"
          className={`btn-icon header-sync-btn ${isSyncing ? 'header-sync-btn--syncing' : ''}`}
          onClick={() => fetchAllData({ showToastNotification: true, force: true })}
          title={isSyncing ? 'Hard reloading all APIs...' : 'Hard Reload: Force-refresh all APIs & clear caches'}
          id="btn-header-sync-rotate"
        >
          <RotateCw
            size={16}
            className={`header-sync-icon ${isSyncing ? 'header-sync-icon--spinning' : ''}`}
          />
          <span
            className={`header-sync-dot ${isSyncing ? 'header-sync-dot--syncing' : ''}`}
          />
        </button>

        {/* Quick Bulk Import Button */}
        <button
          type="button"
          className="btn btn-secondary btn-sm header-import-btn"
          onClick={() => openModal('bulk-import', { type: 'tasks' })}
          id="btn-header-bulk-import"
          title="Bulk Import Tasks, Goals, or Categories"
        >
          <UploadCloud size={15} />
          <span>Import</span>
        </button>

        {/* Quick Add Button */}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => openModal('task')}
          id="btn-header-add-task"
        >
          <Plus size={16} />
          <span>Add Task</span>
        </button>

        {/* Quick Theme Toggle */}
        <button
          type="button"
          className="btn-icon"
          onClick={() => {
            const nextTheme =
              settings?.theme === 'light'
                ? 'dark'
                : settings?.theme === 'dark'
                  ? 'oled'
                  : 'light';
            setSettings({ ...settings, theme: nextTheme });
            const titleMap = {
              light: 'Light Mode',
              dark: 'Dark Navy Mode',
              oled: 'Pure Very Dark (OLED)',
            };
            showToast({
              type: 'info',
              title: titleMap[nextTheme] || 'Theme Updated',
              message: `Switched to ${titleMap[nextTheme] || nextTheme} appearance.`,
            });
          }}
          aria-label="Toggle theme appearance"
          title={`Current theme: ${settings?.theme || 'light'}. Click to cycle.`}
          id="btn-header-theme-toggle"
        >
          {settings?.theme === 'light' ? (
            <Moon size={19} />
          ) : settings?.theme === 'oled' ? (
            <Sun size={19} color="#FBBF24" />
          ) : (
            <Moon size={19} color="var(--primary-color)" />
          )}
        </button>

        {/* Notifications Popover */}
        <div className="header-popover-anchor">
          <button
            type="button"
            className={`btn-icon header-notif-btn ${notifOpen ? 'header-notif-btn--open' : ''}`}
            onClick={() => setNotifOpen(!notifOpen)}
            aria-label="Notifications"
            id="btn-notifications"
            title={`Notifications (${totalAlertCount} alerts)`}
          >
            <Bell size={20} strokeWidth={2.2} />
            {totalAlertCount > 0 && (
              <span
                className={`header-notif-badge ${pendingRequests.length > 0 ? 'header-notif-badge--warning' : ''}`}
              >
                {totalAlertCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div
                className="header-popover-backdrop"
                onClick={() => setNotifOpen(false)}
              />
              <div className="header-notif-popover">
                <div className="header-notif-header">
                  <span className="header-notif-header-title">Notifications & Requests</span>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm header-notif-clear-btn"
                      onClick={clearNotifications}
                    >
                      Clear all
                    </button>
                  )}
                </div>

                <div className="header-notif-body">
                  {/* Automatically Detected Missed Tasks Section */}
                  {autoMissedTasks.length > 0 && (
                    <div className="header-notif-section header-notif-section--missed">
                      <div className="header-notif-section-header header-notif-section-header--missed">
                        <span className="header-notif-section-title header-notif-section-title--missed">
                          Unmarked Tasks ({autoMissedTasks.length})
                        </span>
                        <span className="header-notif-section-meta">Time Passed</span>
                      </div>

                      {autoMissedTasks.map((t) => (
                        <div
                          key={t.id}
                          className="header-notif-alert-item"
                        >
                          <div className="header-notif-alert-top">
                            <span className="header-notif-alert-title">
                              {t.title}
                            </span>
                            <span className="header-notif-alert-date header-notif-alert-date--missed">
                              {t.date}
                            </span>
                          </div>

                          <div className="header-notif-alert-schedule">
                            Scheduled: {t.startTime || ''} {t.endTime ? `- ${t.endTime}` : ''} (Not marked)
                          </div>

                          {/* The 3 Action Buttons */}
                          <div className="header-notif-actions-grid">
                            <button
                              type="button"
                              onClick={() => handleMarkTaskComplete(t)}
                              className="header-notif-action-btn header-notif-action-btn--complete"
                            >
                              <Check size={12} /> Complete
                            </button>

                            <button
                              type="button"
                              onClick={() => setReschedulingRequest({ ...t, isTask: true })}
                              className="header-notif-action-btn header-notif-action-btn--reschedule"
                            >
                              <Calendar size={12} /> Reschedule
                            </button>

                            <button
                              type="button"
                              onClick={() => setCancellingRequest({ ...t, isTask: true })}
                              className="header-notif-action-btn header-notif-action-btn--cancel"
                            >
                              <XIcon size={12} /> Cancel
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Pending Missed Work Requests Section */}
                  {pendingRequests.length > 0 && (
                    <div className="header-notif-section header-notif-section--requests">
                      <div className="header-notif-section-header header-notif-section-header--requests">
                        <span className="header-notif-section-title header-notif-section-title--requests">
                          Missed Work Requests ({pendingRequests.length})
                        </span>
                        <span className="header-notif-section-meta">Action Required</span>
                      </div>

                      {pendingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="header-notif-alert-item"
                        >
                          <div className="header-notif-alert-top">
                            <span className="header-notif-alert-title">
                              {req.title}
                            </span>
                            <span className="header-notif-alert-date header-notif-alert-date--request">
                              {req.date}
                            </span>
                          </div>

                          {/* Reason */}
                          <div className="header-notif-request-reason">
                            <strong className="header-notif-request-reason-label">Reason:</strong> {req.reason}
                          </div>

                          {/* The 3 Action Buttons */}
                          <div className="header-notif-actions-grid">
                            <button
                              type="button"
                              onClick={() => handleMarkRequestComplete(req.id)}
                              className="header-notif-action-btn header-notif-action-btn--complete"
                            >
                              <Check size={12} /> Complete
                            </button>

                            <button
                              type="button"
                              onClick={() => setReschedulingRequest(req)}
                              className="header-notif-action-btn header-notif-action-btn--reschedule"
                            >
                              <Calendar size={12} /> Reschedule
                            </button>

                            <button
                              type="button"
                              onClick={() => setCancellingRequest(req)}
                              className="header-notif-action-btn header-notif-action-btn--cancel"
                            >
                              <XIcon size={12} /> Cancel
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Standard Notifications */}
                  {notifications.length === 0 && pendingRequests.length === 0 && autoMissedTasks.length === 0 ? (
                    <div className="header-notif-empty">
                      No notifications or pending requests.
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => markNotificationRead(item.id)}
                        className={`header-notif-item ${item.read ? '' : 'header-notif-item--unread'}`}
                      >
                        <div className="header-notif-item-top">
                          <span className="header-notif-item-title">
                            {item.title}
                          </span>
                          <span className="header-notif-item-time">{item.time}</span>
                        </div>
                        <p className="header-notif-item-msg">{item.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sign In button if not authenticated */}
        {!isAuthenticated && (
          <button
            type="button"
            className="btn btn-primary btn-sm header-signin-btn"
            onClick={openLoginModal}
            id="btn-header-signin"
          >
            <LogIn size={15} />
            <span>Sign In</span>
          </button>
        )}

        {/* User Profile */}
        <div className="header-popover-anchor">
          <div
            className="user-profile-btn header-profile-trigger"
            onClick={() => setProfileOpen(!profileOpen)}
            id="user-profile-menu-trigger"
          >
            <div
              className="user-avatar header-user-avatar"
              style={user.avatarBg ? { backgroundColor: user.avatarBg } : undefined}
            >
              {user.avatarInitials || 'AM'}
            </div>
            <div className="user-info">
              <span className="user-name">{user.name || 'User'}</span>
              <span className="user-role header-user-role">
                {isAuthenticated ? (
                  <>
                    <span className="header-user-online-dot" />
                    <span>{user.title || 'Active Member'}</span>
                  </>
                ) : (
                  <span>Guest Mode</span>
                )}
              </span>
            </div>
          </div>

          {profileOpen && (
            <>
              <div
                className="header-popover-backdrop"
                onClick={() => setProfileOpen(false)}
              />
              <div className="header-profile-popover">
                <div className="header-profile-header">
                  <div className="header-profile-name-row">
                    <div className="header-profile-name">{user.name}</div>
                    {isAuthenticated ? (
                      <span className="header-profile-status-badge header-profile-status-badge--connected">
                        Connected
                      </span>
                    ) : (
                      <span className="header-profile-status-badge header-profile-status-badge--guest">
                        Guest
                      </span>
                    )}
                  </div>
                  <div className="header-profile-email">{user.email || 'Not logged in'}</div>
                </div>

                {!isAuthenticated ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm header-profile-login-btn"
                      onClick={() => {
                        setProfileOpen(false);
                        openLoginModal();
                      }}
                    >
                      <LogIn size={15} />
                      Sign In / Sign Up
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm header-profile-signup-btn"
                      onClick={() => {
                        setProfileOpen(false);
                        openSignupModal();
                      }}
                    >
                      <UserPlus size={15} />
                      Create New Account
                    </button>
                  </>
                ) : null}


                <button
                  type="button"
                  className="btn btn-ghost btn-sm header-profile-menu-btn"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/settings');
                  }}
                >
                  Account Settings
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm header-profile-menu-btn"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/reports');
                  }}
                >
                  My Productivity
                </button>

                {isAuthenticated && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm header-profile-signout-btn"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      showToast({
                        type: 'info',
                        title: 'Signed Out',
                        message: 'You have been signed out of your account.',
                      });
                    }}
                  >
                    <LogOut size={15} />
                    Sign Out
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Global Search Command Palette Modal */}
      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={() => setIsGlobalSearchOpen(false)}
      />

      {/* Mandatory Cancel Remarks Modal */}
      <CancelRemarksModal
        isOpen={!!cancellingRequest}
        requestTitle={cancellingRequest?.title || ''}
        onClose={() => setCancellingRequest(null)}
        onConfirm={handleConfirmCancelItem}
      />

      {/* Reschedule Request Modal */}
      <RescheduleRequestModal
        isOpen={!!reschedulingRequest}
        request={reschedulingRequest}
        onClose={() => setReschedulingRequest(null)}
        onConfirm={handleConfirmRescheduleItem}
      />
    </header>
  );
}

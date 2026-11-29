import React, { useState, useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Calendar,
  Tags,
  Target,
  BarChart3,
  Archive,
  Flame,
  Settings,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  X,
  LogIn,
  LogOut,
  ShieldCheck,
  Timer,
  AlertCircle,
  FileText,
  Flag,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  BookOpen,
  GitBranch,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { getTodayDateString } from '../../utils/dateUtils';
import { getEffectiveStatus } from '../../utils/taskUtils';
import { analyzeRedFlags } from '../../utils/redFlagEngine';
import { SIDEBAR_NAV_ITEMS, REPORTS_SUB_ITEMS } from '../../constants/navigationConfig';
import '../../styles/components/sidebar.css';

export function Sidebar() {
  const location = useLocation();
  const {
    tasks = [],
    categories = [],
    goals = [],
    workSessions = [],
    selectedDate,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    user: appUser,
    activeWorkSession,
    requests = [],
    settings,
  } = useApp();

  const {
    user: authUser,
    isAuthenticated,
    openLoginModal,
    logout,
  } = useAuth();

  const currentUser = authUser || appUser;

  const todayStr = getTodayDateString();
  const activeDate = selectedDate || todayStr;
  const isSelectedToday = activeDate === todayStr;
  const activeTasks = tasks.filter((t) => t.date === activeDate);
  const pendingActiveCount = activeTasks.filter(
    (t) => getEffectiveStatus(t) !== 'completed'
  ).length;

  const isTrackingLive = Boolean(activeWorkSession?.isRunning);
  const pendingRequestsCount = (requests || []).filter((r) => r.status === 'pending').length;

  // Real-time Red Flag Analysis
  const redFlagAnalysis = analyzeRedFlags({
    tasks,
    categories,
    goals,
    workSessions,
    activeWorkSession,
    targetDate: activeDate,
  });
  const activeRedFlagsCount = redFlagAnalysis.activeCount;

  // Submenu toggle state (defaults open if current URL is under /reports)
  const isReportsActive = location.pathname.startsWith('/reports');
  const [reportsSubmenuOpen, setReportsSubmenuOpen] = useState(isReportsActive);

  // Dynamic ordering support for Reports sub-tabs from settings.reportsOrder
  const sortedReportsSubItems = useMemo(() => {
    const defaultSubItems = REPORTS_SUB_ITEMS;
    let order = settings?.reportsOrder;
    if (typeof order === 'string') {
      try { order = JSON.parse(order); } catch { order = null; }
    }
    if (!Array.isArray(order) || order.length === 0) {
      return defaultSubItems;
    }
    const effectiveOrder = [...order];
    defaultSubItems.forEach((item) => {
      if (!effectiveOrder.includes(item.path) && !effectiveOrder.includes(item.key)) {
        const missedIdx = effectiveOrder.findIndex((p) => p === '/reports/missed' || p === 'missed');
        if (missedIdx !== -1) {
          effectiveOrder.splice(missedIdx + 1, 0, item.path);
        } else {
          effectiveOrder.push(item.path);
        }
      }
    });
    return [...defaultSubItems].sort((a, b) => {
      const idxA = effectiveOrder.indexOf(a.path) !== -1 ? effectiveOrder.indexOf(a.path) : (effectiveOrder.indexOf(a.key) !== -1 ? effectiveOrder.indexOf(a.key) : 999);
      const idxB = effectiveOrder.indexOf(b.path) !== -1 ? effectiveOrder.indexOf(b.path) : (effectiveOrder.indexOf(b.key) !== -1 ? effectiveOrder.indexOf(b.key) : 999);
      return idxA - idxB;
    });
  }, [settings?.reportsOrder]);

  const allNavItems = useMemo(() => {
    const badgesByPath = {
      '/work-tracker': {
        badge: isTrackingLive ? 'LIVE' : null,
        badgeColor: isTrackingLive ? '#10B981' : undefined,
      },
    };

    return SIDEBAR_NAV_ITEMS.map((item) => ({
      ...item,
      name: item.getDynamicName ? item.getDynamicName(isSelectedToday) : item.name,
      ...(badgesByPath[item.path] || {}),
      ...(item.path === '/reports' ? { subItems: sortedReportsSubItems } : {}),
    }));
  }, [isSelectedToday, isTrackingLive, sortedReportsSubItems]);

  // Dynamic ordering support from settings.navigationOrder and visibility filtering from settings.hiddenNavigationItems
  const visibleNavItems = useMemo(() => {
    let hiddenPaths = settings?.hiddenNavigationItems;
    if (typeof hiddenPaths === 'string') {
      try { hiddenPaths = JSON.parse(hiddenPaths); } catch { hiddenPaths = []; }
    }
    const hiddenSet = new Set(Array.isArray(hiddenPaths) ? hiddenPaths : []);

    let order = settings?.navigationOrder;
    if (typeof order === 'string') {
      try { order = JSON.parse(order); } catch { order = null; }
    }

    // Filter out items hidden by user (never hide /settings to prevent lockout)
    const filtered = allNavItems.filter((item) => {
      if (item.path === '/settings') return true;
      return !hiddenSet.has(item.path);
    });

    if (!Array.isArray(order) || order.length === 0) {
      return filtered;
    }
    const effectiveOrder = [...order];
    allNavItems.forEach((item) => {
      if (!effectiveOrder.includes(item.path)) {
        const goalsIdx = effectiveOrder.indexOf('/goals');
        if (goalsIdx !== -1) {
          effectiveOrder.splice(goalsIdx + 1, 0, item.path);
        } else {
          const settingsIdx = effectiveOrder.indexOf('/settings');
          if (settingsIdx !== -1) {
            effectiveOrder.splice(settingsIdx, 0, item.path);
          } else {
            effectiveOrder.push(item.path);
          }
        }
      }
    });
    const orderMap = new Map();
    effectiveOrder.forEach((p, idx) => orderMap.set(p, idx));
    return [...filtered].sort((a, b) => {
      const idxA = orderMap.has(a.path) ? orderMap.get(a.path) : 999;
      const idxB = orderMap.has(b.path) ? orderMap.get(b.path) : 999;
      return idxA - idxB;
    });
  }, [allNavItems, settings?.navigationOrder, settings?.hiddenNavigationItems]);

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      <aside
        className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${
          mobileSidebarOpen ? 'mobile-open' : ''
        }`}
      >
        {/* Brand Header */}
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <img src="/logo.png" alt="My Schedule" className="sidebar-logo-img" />
          </div>
          {!sidebarCollapsed && (
            <div className="sidebar-brand-text">
              <span className="sidebar-title">My Schedule</span>
              <span className="sidebar-tagline">Plan · Focus · Achieve</span>
            </div>
          )}
          {mobileSidebarOpen && (
            <button
              type="button"
              className="btn-icon sidebar-mobile-close-btn"
              onClick={() => setMobileSidebarOpen(false)}
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Navigation Menu */}
        <nav className="sidebar-menu">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;

            if (item.hasSubmenu) {
              const isItemActive = location.pathname.startsWith(item.path);
              const isOpen = reportsSubmenuOpen || isItemActive;

              return (
                <div
                  key={item.path}
                  className={`sidebar-submenu-group ${sidebarCollapsed ? 'sidebar-submenu-group--collapsed' : ''}`}
                >
                  <NavLink
                    to={item.path}
                    className={({ isActive }) =>
                      `sidebar-nav-item ${isActive || isItemActive ? 'active' : ''}`
                    }
                    onClick={() => {
                      if (!sidebarCollapsed) {
                        setReportsSubmenuOpen(!isOpen);
                      }
                    }}
                    title={sidebarCollapsed ? item.name : undefined}
                  >
                    <Icon size={sidebarCollapsed ? 19 : 17} className="sidebar-nav-icon" />
                    {!sidebarCollapsed && <span>{item.name}</span>}
                    {!sidebarCollapsed && (
                      <span className="sidebar-submenu-chevron">
                        {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </span>
                    )}
                  </NavLink>

                  {/* Expandable Submenu */}
                  {!sidebarCollapsed && isOpen && item.subItems && (
                    <div className="sidebar-submenu">
                      {item.subItems.map((sub) => {
                        const SubIcon = sub.icon;
                        return (
                          <NavLink
                            key={sub.path}
                            to={sub.path}
                            end={sub.path === '/reports'}
                            className={({ isActive }) =>
                              `sidebar-sub-item ${isActive ? 'active' : ''}`
                            }
                            onClick={() => setMobileSidebarOpen(false)}
                          >
                            <SubIcon size={13} className="sidebar-sub-icon" />
                            <span>{sub.name}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  `sidebar-nav-item ${isActive ? 'active' : ''}`
                }
                onClick={() => setMobileSidebarOpen(false)}
                title={sidebarCollapsed ? item.name : undefined}
              >
                <Icon size={sidebarCollapsed ? 19 : 17} className="sidebar-nav-icon" />
                {!sidebarCollapsed && <span>{item.name}</span>}
                {!sidebarCollapsed && item.badge && (
                  <span
                    className={`sidebar-nav-badge ${item.badgeColor ? 'sidebar-nav-badge--colored' : ''}`}
                    style={item.badgeColor ? { background: item.badgeColor } : undefined}
                  >
                    {item.badge}
                  </span>
                )}
                {sidebarCollapsed && item.badge && (
                  <span
                    className="sidebar-nav-collapsed-dot"
                    style={{
                      backgroundColor: item.badgeColor || '#38BDF8',
                      boxShadow: `0 0 6px ${item.badgeColor || '#38BDF8'}`,
                    }}
                  />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Unified Sidebar Footer */}
        <div className={`sidebar-footer ${sidebarCollapsed ? 'sidebar-footer--collapsed' : ''}`}>
          {sidebarCollapsed ? (
            <>
              <button
                type="button"
                className="sidebar-avatar-btn-collapsed"
                style={currentUser?.avatarBg ? { background: currentUser.avatarBg } : undefined}
                onClick={openLoginModal}
                title={isAuthenticated ? `${currentUser?.name} (${currentUser?.email})` : 'Sign In / Register'}
              >
                {currentUser?.avatarInitials || 'AM'}
              </button>
              <button
                type="button"
                className="btn-icon sidebar-expand-btn"
                onClick={() => setSidebarCollapsed(false)}
                title="Expand sidebar"
              >
                <ChevronRight size={18} />
              </button>
            </>
          ) : (
            <>
              <div className="sidebar-user-info">
                <div
                  className="sidebar-avatar"
                  style={currentUser?.avatarBg ? { background: currentUser.avatarBg } : undefined}
                >
                  {currentUser?.avatarInitials || 'AM'}
                </div>
                <div className="sidebar-user-text">
                  <span className="sidebar-user-name">
                    {currentUser?.name || 'Guest User'}
                  </span>
                  <span className={`sidebar-user-status ${isAuthenticated ? 'sidebar-user-status--synced' : ''}`}>
                    {isAuthenticated ? (
                      <>
                        <span className="sidebar-sync-dot" />
                        Cloud Synced
                      </>
                    ) : (
                      'Local Guest'
                    )}
                  </span>
                </div>
              </div>

              <div className="sidebar-footer-actions">
                {!isAuthenticated ? (
                  <button
                    type="button"
                    className="sidebar-signin-btn"
                    onClick={openLoginModal}
                    title="Sign In or Register"
                  >
                    <LogIn size={12} />
                    Sign In
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={logout}
                    className="btn-icon sidebar-signout-btn"
                    title="Sign Out"
                  >
                    <LogOut size={13} />
                  </button>
                )}

                <button
                  type="button"
                  className="btn-icon sidebar-collapse-btn"
                  onClick={() => setSidebarCollapsed(true)}
                  title="Collapse sidebar"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
            </>
          )}
        </div>
      </aside>
    </>
  );
}

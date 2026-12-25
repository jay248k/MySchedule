import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileNavigation } from './MobileNavigation';
import { TaskModal } from '../tasks/TaskModal';
import { RescheduleTaskModal } from '../tasks/RescheduleTaskModal';
import { EventModal } from '../events/EventModal';
import { GoalModal } from '../goals/GoalModal';
import { CategoryModal } from '../categories/CategoryModal';
import { BulkImportModal } from '../common/BulkImportModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { StopReasonModal } from '../workTracker/StopReasonModal';
import MissedTaskFloatingPopup from '../common/MissedTaskFloatingPopup';
import { ScrollToTop } from '../common/ScrollToTop';

export function AppLayout() {
  return (
    <div className="app-layout">
      {/* Scroll to top on every route change */}
      <ScrollToTop />

      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="main-wrapper">
        <Header />

        <main className="page-container" data-main-content>
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <MobileNavigation />
      </div>

      {/* Bottom-Right Notification & Missed Task Alert Popup */}
      <MissedTaskFloatingPopup />

      {/* Global Modals */}
      <TaskModal />
      <RescheduleTaskModal />
      <EventModal />
      <GoalModal />
      <CategoryModal />
      <BulkImportModal />
      <StopReasonModal />

      {/* Global Feedback Dialogs & Notifications */}
      <ConfirmDialog />
    </div>
  );
}

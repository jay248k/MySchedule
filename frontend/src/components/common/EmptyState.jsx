import React from 'react';
import { Inbox } from 'lucide-react';
import '../../styles/components/empty-state.css';

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No tasks found',
  description = 'There are no items matching your criteria. Try adjusting your filters or create a new item.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <Icon size={28} />
      </div>
      <h3 className="empty-state-title">
        {title}
      </h3>
      <p className="empty-state-description">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          className="btn btn-primary btn-sm empty-state-action"
          onClick={onAction}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

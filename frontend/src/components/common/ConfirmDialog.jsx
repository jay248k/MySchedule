import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ToastContainer as ReactToastifyContainer, Slide } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import '../../styles/components/confirm-dialog.css';

export function ConfirmDialog() {
  const { confirmDialog } = useApp();

  if (!confirmDialog) return null;

  const { title, message, confirmText, isDanger, onConfirm, onCancel } = confirmDialog;

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className="modal-card confirm-dialog-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="confirm-dialog-title-group">
            <div
              className={`confirm-dialog-icon ${isDanger ? 'confirm-dialog-icon--danger' : 'confirm-dialog-icon--primary'}`}
            >
              <AlertTriangle size={20} />
            </div>
            <h3 className="modal-title confirm-dialog-title">
              {title}
            </h3>
          </div>
          <button type="button" className="btn-icon" onClick={onCancel}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p className="confirm-dialog-message">
            {message}
          </p>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${isDanger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
          >
            {confirmText || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer() {
  return (
    <ReactToastifyContainer
      position="top-right"
      autoClose={1800}
      hideProgressBar={false}
      newestOnTop={true}
      closeOnClick
      rtl={false}
      pauseOnFocusLoss={false}
      draggable
      pauseOnHover={false}
      transition={Slide}
      theme="dark"
      limit={1}
    />
  );
}


import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, AlertCircle } from 'lucide-react';
import '../styles/pages/not-found.css';

export function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="not-found-container">
      <div className="not-found-icon">
        <AlertCircle size={32} />
      </div>
      <h1 className="not-found-title">
        Page Not Found
      </h1>
      <p className="not-found-description">
        The page you are looking for doesn't exist or has been moved. Use the navigation menu or return to your Dashboard.
      </p>
      <button
        type="button"
        className="btn btn-primary not-found-btn"
        onClick={() => navigate('/')}
      >
        <Home size={16} /> Back to Dashboard
      </button>
    </div>
  );
}

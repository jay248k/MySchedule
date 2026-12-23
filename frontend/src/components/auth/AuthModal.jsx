import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Briefcase,
  Eye,
  EyeOff,
  Zap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import '../../styles/components/auth-modal.css';

export function AuthModal() {
  const {
    authModalOpen,
    authModalTab,
    setAuthModalTab,
    closeAuthModal,
    login,
    signup,
    demoLogin,
    isLoading,
    isAuthenticated,
  } = useAuth();

  const { showToast } = useApp();

  // Form fields - Clean empty initial states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [title, setTitle] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const lowerErr = (errorMsg || '').toLowerCase();
  const isEmailError =
    lowerErr.includes('email') ||
    lowerErr.includes('register') ||
    lowerErr.includes('account');
  const isPasswordError =
    lowerErr.includes('password') ||
    lowerErr.includes('mismatch') ||
    lowerErr.includes('incorrect');

  // Reset form when modal opens or tab changes
  useEffect(() => {
    setErrorMsg('');
    setName('');
    setEmail('');
    setPassword('');
    setTitle('');
  }, [authModalTab, authModalOpen]);

  // Handle ESC key to close modal (only if authenticated)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && authModalOpen && isAuthenticated) {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authModalOpen, closeAuthModal, isAuthenticated]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (authModalTab === 'login') {
      if (!email.trim()) {
        setErrorMsg('Please enter your email address');
        return;
      }
      if (!password) {
        setErrorMsg('Please enter your password');
        return;
      }

      setIsSubmitting(true);
      const res = await login(email.trim(), password);
      setIsSubmitting(false);

      if (res.success) {
        showToast({
          type: 'success',
          title: 'Welcome Back!',
          message: res.message || `Signed in as ${res.user.name}`,
        });
      } else {
        const errorText = res.error || 'Invalid email or password';
        setErrorMsg(errorText);
        showToast({
          type: 'error',
          title: 'Sign In Failed',
          message: errorText,
        });
      }
    } else {
      // Sign Up validation
      if (!name.trim()) {
        setErrorMsg('Please enter your full name');
        return;
      }
      if (!email.trim() || !email.includes('@')) {
        setErrorMsg('Please enter a valid email address');
        return;
      }
      if (!password || password.length < 6) {
        setErrorMsg('Password must be at least 6 characters long');
        return;
      }

      setIsSubmitting(true);
      const res = await signup({
        name: name.trim(),
        email: email.trim(),
        password,
        title: title.trim() || undefined,
      });
      setIsSubmitting(false);

      if (res.success) {
        showToast({
          type: 'success',
          title: 'Account Created!',
          message: res.message || `Welcome to MySchedule, ${res.user.name}!`,
        });
      } else {
        const errorText = res.error || 'Failed to create account';
        setErrorMsg(errorText);
        showToast({
          type: 'error',
          title: 'Sign Up Failed',
          message: errorText,
        });
      }
    }
  };

  const handleDemoClick = async () => {
    setErrorMsg('');
    setIsSubmitting(true);
    const res = await demoLogin('admin@myschedule.app');
    setIsSubmitting(false);

    if (res.success) {
      showToast({
        type: 'success',
        title: 'Demo Account Connected',
        message: 'Signed in as Demo User: Alex Morgan.',
      });
    } else {
      setErrorMsg(res.error || 'Could not launch demo account');
    }
  };

  return (
    <div
      className="auth-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && isAuthenticated) closeAuthModal();
      }}
    >
      <div className="auth-modal-card">
        {/* Modal Top Header with Glow Effect */}
        <div className="auth-modal-header">
          <div>
            <div className="auth-modal-badge">
              <ShieldCheck size={14} />
              Neon DB Cloud Auth
            </div>
            <h2 className="auth-modal-title">
              {authModalTab === 'login' ? 'Sign in to MySchedule' : 'Create your account'}
            </h2>
            <p className="auth-modal-subtitle">
              {authModalTab === 'login'
                ? 'Access your tasks, goals, and schedule from any device'
                : 'Join today and sync your schedule with cloud storage'}
            </p>
          </div>

          {isAuthenticated && (
            <button
              type="button"
              onClick={closeAuthModal}
              className="btn-icon auth-modal-close-btn"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Tab Switcher */}
        <div className="auth-modal-tabs">
          <button
            type="button"
            onClick={() => setAuthModalTab('login')}
            className={`auth-modal-tab-btn ${authModalTab === 'login' ? 'auth-modal-tab-btn--active' : ''}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setAuthModalTab('signup')}
            className={`auth-modal-tab-btn ${authModalTab === 'signup' ? 'auth-modal-tab-btn--active' : ''}`}
          >
            Create Account
          </button>
        </div>

        {/* Error Alert Banner */}
        {errorMsg && (
          <div className="auth-modal-error-banner">
            <AlertCircle size={18} className="auth-modal-error-icon" />
            <span>{errorMsg}</span>
          </div>
        )}


        {/* Form Body */}
        <form onSubmit={handleSubmit} className="auth-modal-form">
          {/* Full Name (Sign Up only) */}
          {authModalTab === 'signup' && (
            <div>
              <label className="auth-modal-label">
                Full Name<span className="required-star">*</span>
              </label>
              <div className="auth-modal-input-wrap">
                <User
                  size={18}
                  className="auth-modal-input-icon"
                />
                <input
                  type="text"
                  placeholder="Enter full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="auth-modal-input"
                  required
                />
              </div>
            </div>
          )}

          {/* Email Address */}
          <div>
            <label className="auth-modal-label">
              Email Address<span className="required-star">*</span>
            </label>
            <div className="auth-modal-input-wrap">
              <Mail
                size={18}
                className="auth-modal-input-icon"
              />
              <input
                type="email"
                placeholder="Enter email address"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                className={`auth-modal-input ${isEmailError ? 'auth-modal-input--error' : ''}`}
                required
              />
            </div>
          </div>

          {/* Job Title / Role (Sign Up optional) */}
          {authModalTab === 'signup' && (
            <div>
              <label className="auth-modal-label">
                Role / Title <span className="auth-modal-optional">(Optional)</span>
              </label>
              <div className="auth-modal-input-wrap">
                <Briefcase
                  size={18}
                  className="auth-modal-input-icon"
                />
                <input
                  type="text"
                  placeholder="Enter role or designation"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="auth-modal-input"
                />
              </div>
            </div>
          )}

          {/* Password */}
          <div>
            <div className="auth-modal-label-row">
              <label className="auth-modal-label--inline">
                Password<span className="required-star">*</span>
              </label>
              {authModalTab === 'signup' && (
                <span className="auth-modal-hint">min 6 characters</span>
              )}
            </div>
            <div className="auth-modal-input-wrap">
              <Lock
                size={18}
                className={`auth-modal-input-icon ${isPasswordError ? 'auth-modal-input-icon--error' : ''}`}
              />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                className={`auth-modal-input auth-modal-input--password ${isPasswordError ? 'auth-modal-input--error' : ''}`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="auth-modal-eye-btn"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || isLoading}
            className={`auth-modal-submit-btn ${isSubmitting ? 'auth-modal-submit-btn--submitting' : ''}`}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>{authModalTab === 'login' ? 'Signing in...' : 'Creating account...'}</span>
              </>
            ) : (
              <>
                <span>{authModalTab === 'login' ? 'Sign In' : 'Create My Account'}</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>

          {/* Divider */}
          <div className="auth-modal-divider">
            <div className="auth-modal-divider-line" />
            <span className="auth-modal-divider-text">
              OR
            </span>
            <div className="auth-modal-divider-line" />
          </div>

          {/* 1-Click Demo Login */}
          <button
            type="button"
            onClick={handleDemoClick}
            disabled={isSubmitting || isLoading}
            className={`auth-modal-demo-btn ${isSubmitting ? 'auth-modal-demo-btn--submitting' : ''}`}
          >
            <Zap size={16} fill="#38BDF8" />
            <span>⚡ Instant 1-Click Demo Sign In</span>
          </button>
        </form>

        {/* Footer info */}
        <div className="auth-modal-footer">
          {authModalTab === 'login' ? (
            <span>
              Don't have an account yet?{' '}
              <button
                type="button"
                onClick={() => setAuthModalTab('signup')}
                className="auth-modal-footer-link"
              >
                Sign up now
              </button>
            </span>
          ) : (
            <span>
              Already registered?{' '}
              <button
                type="button"
                onClick={() => setAuthModalTab('login')}
                className="auth-modal-footer-link"
              >
                Sign in to your account
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

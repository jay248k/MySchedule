import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Sparkles,
  AlertCircle,
  ShieldCheck,
  Calendar,
  ArrowRight,
  Briefcase,
} from 'lucide-react';
import '../styles/pages/login-page.css';

export function LoginPage() {
  const navigate = useNavigate();
  const { login, signup, demoLogin, isLoading } = useAuth();
  const { showToast } = useApp();

  const [activeTab, setActiveTab] = useState('login'); // 'login' | 'signup'

  // Input fields - clean & completely empty by default
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (activeTab === 'login') {
      if (!email.trim()) {
        setErrorMsg('Please enter email');
        return;
      }
      if (!password) {
        setErrorMsg('Please enter password');
        return;
      }

      setIsSubmitting(true);
      const res = await login(email.trim(), password);
      setIsSubmitting(false);

      if (res.success) {
        showToast({
          type: 'success',
          title: 'Welcome Back!',
          message: res.message || `Signed in as ${res.user?.name || 'User'}`,
        });
        navigate('/', { replace: true });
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
      if (!name.trim()) {
        setErrorMsg('Please enter name');
        return;
      }
      if (!email.trim() || !email.includes('@')) {
        setErrorMsg('Please enter email');
        return;
      }
      if (!password || password.length < 6) {
        setErrorMsg('Password must be at least 6 characters');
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
          message: res.message || `Welcome to MySchedule, ${res.user?.name}!`,
        });
        navigate('/', { replace: true });
      } else {
        const errorText = res.error || 'Failed to create account';
        setErrorMsg(errorText);
        showToast({
          type: 'error',
          title: 'Registration Failed',
          message: errorText,
        });
      }
    }
  };

  const handleDemoLogin = async () => {
    setErrorMsg('');
    setIsSubmitting(true);
    const res = await demoLogin('admin@myschedule.app');
    setIsSubmitting(false);

    if (res.success) {
      showToast({
        type: 'success',
        title: 'Demo Session Active',
        message: 'Loaded sample productivity workspace with full access!',
      });
      navigate('/', { replace: true });
    } else {
      const errorText = res.error || 'Demo sign in failed. Please check backend connection.';
      setErrorMsg(errorText);
      showToast({
        type: 'error',
        title: 'Demo Sign In Failed',
        message: errorText,
      });
    }
  };

  return (
    <div className="login-page-container">
      {/* Main Compact Authentication Card (Fits 100% inside screen, zero scroll) */}
      <div className="login-page-card">
        {/* Compact Brand Header */}
        <div className="login-page-brand">
          <div className="login-page-logo-box" style={{ overflow: 'hidden', padding: 0 }}>
            <img src="/logo.png" alt="MySchedule" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <div>
            <h1 className="login-page-title">
              MySchedule
            </h1>
            <p className="login-page-subtitle">
              Plan • Focus • Achieve
            </p>
          </div>
        </div>

        {/* Tab Switcher: Sign In vs Create Account */}
        <div className="login-page-tabs">
          <button
            type="button"
            onClick={() => {
              setActiveTab('login');
              setErrorMsg('');
            }}
            className={`login-page-tab-btn ${activeTab === 'login' ? 'login-page-tab-btn--active' : ''}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('signup');
              setErrorMsg('');
            }}
            className={`login-page-tab-btn ${activeTab === 'signup' ? 'login-page-tab-btn--active' : ''}`}
          >
            Create Account
          </button>
        </div>

        {/* Error Alert Banner */}
        {errorMsg && (
          <div className="login-page-error-banner">
            <AlertCircle size={15} className="login-page-error-icon" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Fields */}
        <form onSubmit={handleSubmit} className="login-page-form">
          {activeTab === 'signup' && (
            <>
              <div>
                <label className="login-page-label">
                  Full Name
                </label>
                <div className="login-page-input-wrap">
                  <User
                    size={15}
                    color="#64748B"
                    className="login-page-input-icon"
                  />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter name"
                    required
                    className="login-page-input"
                  />
                </div>
              </div>

              <div>
                <label className="login-page-label">
                  Role (Optional)
                </label>
                <div className="login-page-input-wrap">
                  <Briefcase
                    size={15}
                    color="#64748B"
                    className="login-page-input-icon"
                  />
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter role"
                    className="login-page-input"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="login-page-label">
              Email Address
            </label>
            <div className="login-page-input-wrap">
              <Mail
                size={15}
                color="#64748B"
                className="login-page-input-icon"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Enter email"
                required
                autoComplete="email"
                className={`login-page-input ${isEmailError ? 'login-page-input--error' : ''}`}
              />
            </div>
          </div>

          <div>
            <label className="login-page-label">
              Password
            </label>
            <div className="login-page-input-wrap">
              <Lock
                size={15}
                color={isPasswordError ? '#EF4444' : '#64748B'}
                className="login-page-input-icon"
              />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Enter password"
                required
                autoComplete={activeTab === 'login' ? 'current-password' : 'new-password'}
                className={`login-page-input login-page-input--password ${isPasswordError ? 'login-page-input--error' : ''}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="login-page-eye-btn"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || isLoading}
            className={`login-page-submit-btn ${isSubmitting ? 'login-page-submit-btn--submitting' : ''}`}
          >
            {isSubmitting ? (
              'Authenticating...'
            ) : (
              <>
                <span>{activeTab === 'login' ? 'Sign In' : 'Create Account'}</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="login-page-divider">
          <div className="login-page-divider-line" />
          <span>OR</span>
          <div className="login-page-divider-line" />
        </div>

        {/* 1-Click Instant Demo Login */}
        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={isSubmitting || isLoading}
          className={`login-page-demo-btn ${isSubmitting ? 'login-page-demo-btn--submitting' : ''}`}
        >
          <Sparkles size={14} />
          <span>Instant 1-Click Demo Sign In</span>
        </button>

        {/* Compact Security Badge */}
        <div className="login-page-security-badge">
          <ShieldCheck size={13} color="#10B981" />
          <span>Encrypted Cloud Sync • Neon DB PostgreSQL</span>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;

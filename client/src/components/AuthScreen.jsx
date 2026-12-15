import React, { useState } from 'react';
import { motion } from 'motion/react';
import GlareHover from './GlareHover';
import api from '../services/api';

const AuthScreen = ({ onAuthSuccess }) => {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError('Name must be at least 2 characters');
      return;
    }
    if (!email.trim()) {
      setError('Email is required');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (!password) {
      setError('Password is required');
      return;
    }

    try {
      setSubmitting(true);
      const user = mode === 'register'
        ? await api.auth.register({ name: name.trim(), email: email.trim(), password })
        : await api.auth.login({ email: email.trim(), password });

      onAuthSuccess(user);
    } catch (err) {
      const detail = err.data?.error?.errors?.[0]?.message;
      setError(detail || err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: '#050508',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div className="page-grain" aria-hidden="true" />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
        className="liquid-glass liquid-glass--strong"
        style={{
          width: '100%',
          maxWidth: '26rem',
          padding: '2.25rem',
          borderRadius: 'var(--radius-xl)',
          borderColor: 'rgba(255,255,255,0.12)',
          position: 'relative',
          zIndex: 2
        }}
      >
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'var(--fg-100)',
              marginBottom: '0.5rem'
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7057e8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
            Nudge<em style={{ color: '#7057e8', fontStyle: 'normal' }}>.</em>
          </div>
          <p style={{ color: 'var(--fg-60, rgba(255,255,255,0.65))', fontSize: '0.925rem' }}>
            {mode === 'login'
              ? 'Sign in to access your personal deadlines'
              : 'Create an account to organize your deadlines'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          className="glass-panel"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '4px',
            padding: '4px',
            borderRadius: 'var(--radius-full)',
            marginBottom: '1.5rem'
          }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`dashboard-tab ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`dashboard-tab ${mode === 'register' ? 'is-active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Register
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="glass-panel"
            style={{
              padding: '0.75rem 1rem',
              marginBottom: '1.25rem',
              borderColor: 'rgba(223,83,99,0.4)',
              background: 'rgba(223,83,99,0.1)',
              color: '#ff9aa3',
              fontSize: '0.875rem',
              borderRadius: 'var(--radius-md)'
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="auth-name" className="label">Full Name</label>
              <input
                id="auth-name"
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Write your name here"
                autoComplete="name"
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email" className="label">Email Address</label>
            <input
              id="auth-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: '1.5rem' }}>
            <label htmlFor="auth-password" className="label">Password</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
            />
          </div>

          <GlareHover
            mode="hover"
            variant="streak"
            glareColor="#7057e8"
            glareOpacity={0.6}
            softness={0.45}
            background="transparent"
            borderColor="rgba(112,87,232,0.4)"
            borderRadius="999px"
            width="100%"
          >
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              disabled={submitting}
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </GlareHover>
        </form>
      </motion.div>
    </div>
  );
};

export default AuthScreen;
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'motion/react';
import BlurText from './components/BlurText/BlurText';
import SpotlightCard from './components/SpotlightCard';
import DepthCarousel from './components/DepthCarousel';
import CountUp from './components/CountUp/CountUp';
import GlareHover from './components/GlareHover';
import SmartActionCenter from './components/SmartActionCenter';
import AuthScreen from './components/AuthScreen';
import api from './services/api';

/* =========================================
   ICONS (inline SVG)
========================================= */
const icons = {
  plus: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v16M4 12h16"/></svg>,
  check: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7"/></svg>,
  edit: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5M11 5a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>,
  delete: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>,
  bell: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>,
  calendar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  clock: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  nudge: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>,
  logout: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
};

/* =========================================
   HERO VIDEO BACKGROUND
========================================= */
const HeroVideo = () => {
  const videoRef = useRef(null);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.play().catch(() => {});
    const onCanPlay = () => v.classList.add('is-settled');
    v.addEventListener('canplay', onCanPlay);
    return () => v.removeEventListener('canplay', onCanPlay);
  }, []);
  return (
    <video
      ref={videoRef}
      className="hero-video"
      autoPlay
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      poster="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1920 1080'%3E%3Crect fill='%23050508'/%3E%3C/svg%3E"
    >
      <source src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260511_230229_7c9bc431-46cf-489a-948d-e8144d8eb5d4.mp4" type="video/mp4" />
    </video>
  );
};

/* =========================================
   CURSOR SPOTLIGHT OVERLAY
========================================= */
const SpotlightOverlay = () => {
  const [pos, setPos] = useState({ x: '50%', y: '50%' });
  useEffect(() => {
    let raf = 0;
    let target = { x: 0.5, y: 0.5 };
    let current = { x: 0.5, y: 0.5 };
    const move = e => { target.x = e.clientX / window.innerWidth; target.y = e.clientY / window.innerHeight; };
    window.addEventListener('pointermove', move, { passive: true });
    const tick = () => {
      current.x += (target.x - current.x) * 0.12;
      current.y += (target.y - current.y) * 0.12;
      setPos({ x: `${current.x * 100}%`, y: `${current.y * 100}%` });
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div
      className="spotlight-overlay"
      style={{ '--mx': pos.x, '--my': pos.y }}
      aria-hidden="true"
    />
  );
};

/* =========================================
   NAVIGATION
========================================= */
const Nav = ({ onNewReminder, scrollY, user, onLogout }) => (
  <nav className={`nav ${scrollY > 100 ? 'scrolled' : ''}`} role="navigation" aria-label="Main">
    <div className="nav-pill liquid-glass liquid-glass--nav">
      <span className="nav-wordmark">
        <span style={{display:'inline-flex',alignItems:'center',gap:6}}>{icons.nudge}</span>
        Nudge<em>.</em>
      </span>
      <div className="nav-links">
        <a href="#upcoming">Upcoming</a>
        <a href="#overdue">Overdue</a>
        <a href="#completed">Completed</a>
        <a href="#notifications">History</a>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        {user && (
          <span
            title={user.email}
            style={{
              fontSize: '0.8rem',
              color: 'rgba(255,255,255,0.75)',
              padding: '0.35rem 0.7rem',
              borderRadius: '999px',
              background: 'rgba(255,255,255,0.06)'
            }}
          >
            {user.name}
          </span>
        )}
        <GlareHover
          className="nav-cta"
          mode="hover"
          variant="streak"
          glareColor="#7057e8"
          glareOpacity={0.55}
          softness={0.5}
          background="transparent"
          borderColor="rgba(112,87,232,0.3)"
          borderRadius="999px"
          width="auto"
          height="auto"
          onClick={onNewReminder}
        >
          <button className="btn btn-primary btn-sm" style={{background:'transparent',border:'none',boxShadow:'none',padding:'0.5rem 1rem'}} onClick={onNewReminder}>
            {icons.plus} New Reminder
          </button>
        </GlareHover>
        {onLogout && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            {icons.logout} Logout
          </button>
        )}
      </div>
    </div>
  </nav>
);

/* =========================================
   HERO SECTION
========================================= */
const Hero = ({ onNewReminder, user, onLogout }) => (
  <section className="hero-stage" aria-labelledby="hero-title">
    <HeroVideo />
    <div className="hero-scrim" />
    <SpotlightOverlay />
    <Nav onNewReminder={onNewReminder} scrollY={0} user={user} onLogout={onLogout} />
    <div className="hero-content">
      <div className="hero-body">
        <BlurText
          className="hero-eyebrow"
          text="Never miss what matters"
          animateBy="words"
          trigger="load"
          delay={0.2}
          stepDuration={0.08}
          effect="blur"
          blur={12}
          distance={0}
          easing="easeOut"
          fromColor="var(--fg-40)"
          color="var(--fg-100)"
        >
          <span className="eyebrow" style={{opacity:0}}>
            <span className="dot" />
            Never miss what matters
          </span>
        </BlurText>
        <h1 id="hero-title" className="hero-headline">
          <BlurText
            text="Deadlines that arrive on time"
            animateBy="words"
            trigger="load"
            delay={0.4}
            stepDuration={0.09}
            effect="blur"
            blur={16}
            distance={8}
            easing="easeOut"
            fromColor="transparent"
            color="var(--fg-100)"
            className="blur-word"
          />
        </h1>
        <p className="hero-sub">
          Cinematic deadline scheduling with intelligent notifications.
          Create reminders once — they arrive exactly when you need them.
        </p>
        <div className="hero-actions">
          <GlareHover
            mode="hover"
            variant="streak"
            glareColor="#7057e8"
            glareOpacity={0.6}
            softness={0.45}
            background="transparent"
            borderColor="rgba(112,87,232,0.4)"
            borderRadius="999px"
            onClick={onNewReminder}
          >
            <button className="btn btn-primary btn-lg" onClick={onNewReminder}>
              {icons.plus} Create Reminder
            </button>
          </GlareHover>
          <GlareHover
            mode="hover"
            variant="sheen"
            glareColor="#ffffff"
            glareOpacity={0.12}
            softness={0.6}
            background="rgba(255,255,255,0.04)"
            borderColor="rgba(255,255,255,0.1)"
            borderRadius="999px"
            onClick={() => document.getElementById('upcoming')?.scrollIntoView({behavior:'smooth'})}
          >
            <button className="btn btn-ghost btn-lg" onClick={() => document.getElementById('upcoming')?.scrollIntoView({behavior:'smooth'})}>
              See how it works {icons.clock}
            </button>
          </GlareHover>
        </div>
      </div>
    </div>
    <div className="page-grain" aria-hidden="true" />
  </section>
);

/* =========================================
   STATS WITH COUNTUP
========================================= */
const CinematicStats = ({ reminders }) => {
  const pending = reminders.filter(r => r.status === 'pending').length;
  const overdue = reminders.filter(r => r.status === 'pending' && new Date(r.dueDate) < new Date()).length;
  const completed = reminders.filter(r => r.status === 'completed').length;
  const total = reminders.length;

  return (
    <section className="section section--dark" id="stats" aria-labelledby="stats-title">
      <div className="container">
        <div className="section-head" style={{marginBottom:'3rem'}}>
          <h2 id="stats-title" className="section-title" style={{textAlign:'left',marginBottom:'0.5rem'}}>At a glance</h2>
          <p className="section-lede" style={{maxWidth:'none',textAlign:'left'}}>Real-time counts. Numbers count up on first view.</p>
        </div>
        <div className="stats-grid" role="list">
          <article className="stat-card" role="listitem">
            <span className="stat-accent" />
            <CountUp
              to={total}
              duration={1.6}
              delay={0.1}
              easing="expo"
              trigger="view"
              format="standard"
              separator=","
              className="stat-number"
            />
            <p className="stat-label">Total Reminders</p>
          </article>
          <article className="stat-card" role="listitem">
            <span className="stat-accent" style={{background:'var(--color-warning)',boxShadow:'0 0 18px var(--color-warning)'}} />
            <CountUp
              to={pending}
              duration={1.4}
              delay={0.2}
              easing="expo"
              trigger="view"
              format="standard"
              className="stat-number"
            />
            <p className="stat-label">Pending</p>
          </article>
          <article className="stat-card" role="listitem">
            <span className="stat-accent" style={{background:'var(--color-danger)',boxShadow:'0 0 18px var(--color-danger)'}} />
            <CountUp
              to={overdue}
              duration={1.2}
              delay={0.3}
              easing="expo"
              trigger="view"
              format="standard"
              className="stat-number"
            />
            <p className="stat-label">Overdue</p>
          </article>
          <article className="stat-card" role="listitem">
            <span className="stat-accent" style={{background:'var(--color-success)',boxShadow:'0 0 18px var(--color-success)'}} />
            <CountUp
              to={completed}
              duration={1.5}
              delay={0.4}
              easing="expo"
              trigger="view"
              format="standard"
              className="stat-number"
            />
            <p className="stat-label">Completed</p>
          </article>
        </div>
      </div>
    </section>
  );
};

/* =========================================
   CINEMATIC CAROUSEL — Visual Showcase
========================================= */
const CinematicCarousel = ({ reminders }) => {
  const totalReminders = reminders.length;
  const pendingCount = reminders.filter(r => r.status === 'pending').length;
  const completedCount = reminders.filter(r => r.status === 'completed').length;

  const carouselItems = reminders.length > 0
    ? reminders.slice(0, 6).map((r, i) => ({
        image: `https://picsum.photos/seed/nudge-${r.id || i}/800/1000`,
        alt: r.title || `Reminder ${i + 1}`,
        reminderId: r.id
      }))
    : [
        { image: 'https://picsum.photos/seed/nudge-welcome/800/1000', alt: 'Welcome to Nudge' },
        { image: 'https://picsum.photos/seed/nudge-create/800/1000', alt: 'Create your first reminder' },
        { image: 'https://picsum.photos/seed/nudge-schedule/800/1000', alt: 'Smart scheduling' },
        { image: 'https://picsum.photos/seed/nudge-notify/800/1000', alt: 'Timely notifications' },
        { image: 'https://picsum.photos/seed/nudge-complete/800/1000', alt: 'Mark complete with ease' },
        { image: 'https://picsum.photos/seed/nudge-insights/800/1000', alt: 'Feasibility insights' },
      ];

  return (
    <section className="section section--dark" id="showcase" aria-labelledby="showcase-title" style={{
      marginTop: '2rem'
    }}>
      <div className="container">
        <div className="section-head" style={{
          marginBottom: '2rem',
          textAlign: 'center'
        }}>
          <BlurText
            className="section-title"
            text="Your Deadline Journey"
            animateBy="words"
            trigger="view"
            delay={0.1}
            stepDuration={0.08}
            effect="blur"
            blur={8}
            distance={4}
            easing="easeOut"
            fromColor="var(--fg-40)"
            color="var(--fg-100)"
          />
          <p className="section-lede" style={{
            maxWidth: '600px',
            margin: '1rem auto 0'
          }}>
            {totalReminders === 0
              ? 'Start your journey by creating your first reminder'
              : `${totalReminders} reminders • ${pendingCount} pending • ${completedCount} completed`}
          </p>
        </div>

        <div className="depth-carousel-wrapper" style={{
          maxWidth: '900px',
          margin: '0 auto'
        }}>
          <DepthCarousel
            items={carouselItems}
            cardWidth={280}
            cardHeight={350}
            radius={16}
            tint="#05060a"
            depth={180}
            spread={70}
            tilt={18}
            tiltDirection="right"
            perspective={1200}
            visibleCards={3}
            falloff={0.25}
            blur={5}
            duration={600}
            ease="power3.out"
            autoplay={true}
            autoplayDelay={4000}
            loop={true}
            showControls={true}
            showIndicators={true}
            className="cinematic-carousel"
          />
        </div>

        <div style={{
          marginTop: '2rem',
          textAlign: 'center',
          color: 'var(--fg-40)',
          fontSize: '0.875rem'
        }}>
          {reminders.length === 0
            ? 'Create reminders to see them come alive in your personal carousel'
            : 'Swipe or drag to explore • Click a card to focus'}
        </div>
      </div>
    </section>
  );
};

/* =========================================
   DASHBOARD — Functional Core (Cinematic Upgrade)
========================================= */
const Dashboard = ({
  reminders,
  notifications,
  loading,
  error,
  onCreate,
  onEdit,
  onDelete,
  onComplete,
  onRefreshNotifications,
  onClearError
}) => {
  const [activeTab, setActiveTab] = useState('upcoming');
  const [spotlightRow, setSpotlightRow] = useState(null);

  const pendingReminders = reminders.filter(r => r.status === 'pending');
  const completedReminders = reminders.filter(r => r.status === 'completed');
  const overdueReminders = pendingReminders.filter(r => new Date(r.dueDate) < new Date());
  const upcomingReminders = pendingReminders.filter(r => new Date(r.dueDate) >= new Date());

  const formatDate = (dateStr) => new Date(dateStr).toLocaleString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  const getStatusBadge = (status) => {
    const map = { pending: 'badge-warning', completed: 'badge-success', cancelled: 'badge-gray' };
    return map[status] || 'badge-gray';
  };

  const getPriorityBadge = (priority) => {
    const map = { low: 'badge-gray', medium: 'badge-primary', high: 'badge-danger' };
    return map[priority] || 'badge-gray';
  };

  const tabs = [
    { id: 'upcoming', label: `Upcoming (${upcomingReminders.length})`, count: upcomingReminders.length },
    { id: 'overdue', label: `Overdue (${overdueReminders.length})`, count: overdueReminders.length },
    { id: 'completed', label: `Completed (${completedReminders.length})`, count: completedReminders.length },
  ];

  return (
    <section className="dashboard" id="upcoming" aria-label="Dashboard">
      <header className="dashboard-header">
        <h1 className="dashboard-title">Your <span className="accent">Reminders</span></h1>
        <GlareHover
          mode="hover"
          variant="streak"
          glareColor="#7057e8"
          glareOpacity={0.55}
          softness={0.5}
          background="transparent"
          borderColor="rgba(112,87,232,0.3)"
          borderRadius="999px"
          onClick={onCreate}
        >
          <button className="btn btn-primary" onClick={onCreate}>{icons.plus} New Reminder</button>
        </GlareHover>
      </header>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="glass-panel mb-6 p-4"
          style={{borderColor:'rgba(223,83,99,0.3)',background:'rgba(223,83,99,0.08)'}}
          role="alert"
        >
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
            <span style={{color:'#ff9aa3'}}>{error}</span>
            <button className="btn btn-ghost btn-sm" onClick={onClearError}>Dismiss</button>
          </div>
        </motion.div>
      )}

      {/* Tab Navigation */}
      <div className="glass-panel reminder-tabs mb-6" style={{padding:'6px',display:'inline-flex',gap:'4px',borderRadius:'var(--radius-full)'}}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`dashboard-tab ${activeTab === tab.id ? 'is-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
            aria-selected={activeTab === tab.id}
            role="tab"
            aria-controls={`${tab.id}-panel`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      <div role="tabpanel" id={`${activeTab}-panel`} aria-labelledby={`${activeTab}-tab`}>
        {activeTab === 'upcoming' && (
          <UpcomingPanel
            reminders={upcomingReminders}
            formatDate={formatDate}
            getPriorityBadge={getPriorityBadge}
            getStatusBadge={getStatusBadge}
            onEdit={onEdit}
            onComplete={onComplete}
            onDelete={onDelete}
            spotlightRow={spotlightRow}
            setSpotlightRow={setSpotlightRow}
          />
        )}
        {activeTab === 'overdue' && (
          <OverduePanel
            reminders={overdueReminders}
            formatDate={formatDate}
            getPriorityBadge={getPriorityBadge}
            onEdit={onEdit}
            onComplete={onComplete}
            spotlightRow={spotlightRow}
            setSpotlightRow={setSpotlightRow}
          />
        )}
        {activeTab === 'completed' && (
          <CompletedPanel
            reminders={completedReminders}
            formatDate={formatDate}
          />
        )}
      </div>

      {/* Notification History */}
      <section className="card mt-6" id="notifications" aria-labelledby="notifications-title" style={{ marginTop: '24px' }}>
        <div className="card-header notification-header flex items-center justify-between">
          <h2
            id="notifications-title"
            className="notification-title text-lg font-semibold flex items-center gap-2"
          >
            {icons.bell}
            <span className="notification-heading-text">
              <span>Notification</span>
              <span>History</span>
            </span>
          </h2>
          <GlareHover
            mode="hover"
            variant="sheen"
            glareColor="#ffffff"
            glareOpacity={0.1}
            softness={0.6}
            background="rgba(255,255,255,0.04)"
            borderColor="rgba(255,255,255,0.1)"
            borderRadius="999px"
            onClick={onRefreshNotifications}
          >
            <button className="btn btn-ghost btn-sm" onClick={onRefreshNotifications} disabled={loading}>
              {icons.clock} Refresh
            </button>
          </GlareHover>
        </div>
        <div className="card-body p-0">
          {notifications.length === 0 ? (
            <div className="empty-state">
              {icons.bell}
              <p className="empty-state-title">No notifications yet</p>
              <p className="empty-state-description">Notifications will appear here when reminders are due</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Reminder</th>
                    <th>Scheduled</th>
                    <th>Attempted</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Error</th>
                  </tr>
                </thead>
                <tbody>
                  {notifications
                    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                    .slice(0, 50)
                    .map((notification) => (
                      <tr key={notification.id}>
                        <td className="font-medium max-w-xs truncate" title={notification.reminderId?.title || notification.reminderId}>
                          {notification.reminderId?.title || notification.reminderId}
                        </td>
                        <td>{formatDate(notification.scheduledAt)}</td>
                        <td>{notification.attemptedAt ? formatDate(notification.attemptedAt) : '-'}</td>
                        <td>
                          <span className={getStatusBadge(notification.status)}>
                            {notification.status}
                          </span>
                        </td>
                        <td>
                          <span className="badge badge-gray">{notification.attemptCount}</span>
                        </td>
                        <td className="text-sm text-gray-500 max-w-xs truncate" title={notification.errorMessage}>
                          {notification.errorMessage || '-'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </section>
  );
};

/* =========================================
   TABLE PANELS
========================================= */
const UpcomingPanel = ({ reminders, formatDate, getPriorityBadge, getStatusBadge, onEdit, onComplete, onDelete, spotlightRow, setSpotlightRow }) => {
  if (reminders.length === 0) {
    return (
      <div className="glass-panel py-12 text-center">
        {icons.calendar}
        <p className="empty-state-title mt-4">No upcoming reminders</p>
        <p className="empty-state-description mt-2">Create your first reminder to get started</p>
      </div>
    );
  }
  return (
    <div className="glass-panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Due Date</th>
              <th>Priority</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {reminders
              .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
              .map((reminder) => (
                <tr
                  key={reminder.id}
                  className={`table-row-spotlight ${spotlightRow === reminder.id ? 'is-spotlit' : ''}`}
                  onMouseEnter={() => setSpotlightRow(reminder.id)}
                  onMouseLeave={() => setSpotlightRow(null)}
                >
                  <td className="font-medium">{reminder.title}</td>
                  <td><span className="badge badge-primary">{reminder.category}</span></td>
                  <td>{formatDate(reminder.dueDate)}</td>
                  <td><span className={getPriorityBadge(reminder.priority)}>{reminder.priority}</span></td>
                  <td><span className={getStatusBadge(reminder.status)}>{reminder.status}</span></td>
                  <td className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <GlareHover mode="hover" variant="sheen" glareColor="#ffffff" glareOpacity={0.08} softness={0.6} background="rgba(255,255,255,0.04)" borderColor="rgba(255,255,255,0.1)" borderRadius="var(--radius-sm)" onClick={() => onEdit(reminder)}>
                        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(reminder)} aria-label="Edit reminder">{icons.edit}</button>
                      </GlareHover>
                      <GlareHover mode="hover" variant="streak" glareColor="#149b78" glareOpacity={0.5} softness={0.5} background="transparent" borderColor="rgba(20,155,120,0.3)" borderRadius="var(--radius-sm)" onClick={() => onComplete(reminder.id)}>
                        <button className="btn btn-success btn-sm" onClick={() => onComplete(reminder.id)} aria-label="Mark complete">{icons.check}</button>
                      </GlareHover>
                      <GlareHover mode="hover" variant="streak" glareColor="#df5363" glareOpacity={0.5} softness={0.5} background="transparent" borderColor="rgba(223,83,99,0.3)" borderRadius="var(--radius-sm)" onClick={() => onDelete(reminder.id)}>
                        <button className="btn btn-ghost btn-sm text-danger" onClick={() => onDelete(reminder.id)} aria-label="Delete reminder">{icons.delete}</button>
                      </GlareHover>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const OverduePanel = ({ reminders, formatDate, getPriorityBadge, onEdit, onComplete, spotlightRow, setSpotlightRow }) => {
  if (reminders.length === 0) {
    return (
      <div className="glass-panel py-12 text-center">
        {icons.check}
        <p className="empty-state-title mt-4">You're all caught up!</p>
        <p className="empty-state-description mt-2">No overdue reminders. Keep up the great work!</p>
      </div>
    );
  }

  return (
    <div className="glass-panel overflow-hidden" style={{borderColor:'rgba(223,83,99,0.2)'}}>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th className="text-danger">Due Date</th>
              <th>Priority</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {reminders
              .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
              .map((reminder) => (
                <tr
                  key={reminder.id}
                  className={`table-row-spotlight ${spotlightRow === reminder.id ? 'is-spotlit' : ''}`}
                  onMouseEnter={() => setSpotlightRow(reminder.id)}
                  onMouseLeave={() => setSpotlightRow(null)}
                >
                  <td className="font-medium">{reminder.title}</td>
                  <td><span className="badge badge-primary">{reminder.category}</span></td>
                  <td className="text-danger font-medium">{formatDate(reminder.dueDate)}</td>
                  <td><span className={getPriorityBadge(reminder.priority)}>{reminder.priority}</span></td>
                  <td className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <GlareHover mode="hover" variant="sheen" glareColor="#ffffff" glareOpacity={0.08} softness={0.6} background="rgba(255,255,255,0.04)" borderColor="rgba(255,255,255,0.1)" borderRadius="var(--radius-sm)" onClick={() => onEdit(reminder)}>
                        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(reminder)}>{icons.edit} Reschedule</button>
                      </GlareHover>
                      <GlareHover mode="hover" variant="streak" glareColor="#149b78" glareOpacity={0.5} softness={0.5} background="transparent" borderColor="rgba(20,155,120,0.3)" borderRadius="var(--radius-sm)" onClick={() => onComplete(reminder.id)}>
                        <button className="btn btn-success btn-sm" onClick={() => onComplete(reminder.id)}>{icons.check} Complete</button>
                      </GlareHover>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const CompletedPanel = ({ reminders, formatDate }) => {
  if (reminders.length === 0) {
    return (
      <div className="glass-panel py-12 text-center">
        {icons.check}
        <p className="empty-state-title mt-4">No completed reminders yet</p>
        <p className="empty-state-description mt-2">Finish a reminder to see it here</p>
      </div>
    );
  }
  return (
    <div className="glass-panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Due Date</th>
              <th>Completed At</th>
            </tr>
          </thead>
          <tbody>
            {reminders
              .sort((a, b) => new Date(b.completedAt || b.updatedAt) - new Date(a.completedAt || a.updatedAt))
              .map((reminder) => (
                <tr key={reminder.id}>
                  <td>{reminder.title}</td>
                  <td><span className="badge badge-primary">{reminder.category}</span></td>
                  <td>{formatDate(reminder.dueDate)}</td>
                  <td><span className="text-sm text-gray-500">{formatDate(reminder.completedAt || reminder.updatedAt)}</span></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* =========================================
   MODAL (Liquid Glass)
========================================= */
const ReminderModal = ({
  isOpen,
  onClose,
  editingReminder,
  formData,
  formErrors,
  loading,
  handleSubmit,
  handleChange
}) => {
  if (!isOpen) return null;

  const categories = [
    { value: 'personal', label: 'Personal' },
    { value: 'work', label: 'Work' },
    { value: 'study', label: 'Study' },
    { value: 'health', label: 'Health' },
    { value: 'other', label: 'Other' },
  ];
  const priorities = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 22, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 22, scale: 0.98 }}
        transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }}
        className="modal liquid-glass liquid-glass--strong"
        style={{borderRadius:'var(--radius-xl)',borderColor:'rgba(255,255,255,0.12)',maxWidth:'40rem'}}
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header" style={{borderColor:'rgba(255,255,255,0.08)'}}>
          <h2 id="modal-title" className="modal-title">
            {editingReminder ? 'Edit Reminder' : 'Create Reminder'}
          </h2>
        </div>
        <form onSubmit={handleSubmit} className="modal-body" style={{padding:'1.75rem'}}>
          <div className="form-group">
            <label htmlFor="title" className="label">Title *</label>
            <input
              type="text"
              id="title"
              name="title"
              className={`input ${formErrors.title ? 'border-danger' : ''}`}
              value={formData.title}
              onChange={handleChange}
              placeholder="Enter reminder title"
              maxLength={200}
              autoFocus
            />
            {formErrors.title && <p className="form-error">{formErrors.title}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="description" className="label">Description</label>
            <textarea
              id="description"
              name="description"
              className="input textarea"
              value={formData.description}
              onChange={handleChange}
              placeholder="Optional description"
              maxLength={2000}
            />
          </div>

          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:'1rem'}}>
            <div className="form-group">
              <label htmlFor="category" className="label">Category</label>
              <select
                id="category"
                name="category"
                className="input select"
                value={formData.category}
                onChange={handleChange}
              >
                {categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="priority" className="label">Priority</label>
              <select
                id="priority"
                name="priority"
                className="input select"
                value={formData.priority}
                onChange={handleChange}
              >
                {priorities.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="estimatedMinutes" className="label">Estimated Effort (minutes)</label>
              <input
                type="number"
                id="estimatedMinutes"
                name="estimatedMinutes"
                className="input"
                value={formData.estimatedMinutes ?? ''}
                onChange={(e) => {
                  const value = e.target.value === '' ? null : parseInt(e.target.value, 10);
                  setFormData(prev => ({ ...prev, estimatedMinutes: value }));
                }}
                min="1"
                max="10080"
                placeholder="Optional (e.g., 90)"
              />
              <p className="text-xs text-gray-500 mt-1">Used for deadline feasibility analysis. Leave blank if unknown.</p>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="dueDate" className="label">Due Date & Time *</label>
            <input
              type="datetime-local"
              id="dueDate"
              name="dueDate"
              className={`input ${formErrors.dueDate ? 'border-danger' : ''}`}
              value={formData.dueDate}
              onChange={handleChange}
            />
            {formErrors.dueDate && <p className="form-error">{formErrors.dueDate}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="timezone" className="label">Timezone</label>
            <input
              type="text"
              id="timezone"
              name="timezone"
              className="input"
              value={formData.timezone}
              onChange={handleChange}
              placeholder="IANA timezone (e.g., America/New_York)"
            />
            <p className="text-xs text-gray-500 mt-1">Used for display. Stored dates are in UTC.</p>
          </div>

          <div className="modal-footer" style={{marginTop:'1.5rem',paddingTop:'1.25rem',borderTop:'1px solid rgba(255,255,255,0.06)'}}>
            <GlareHover mode="hover" variant="sheen" glareColor="#ffffff" glareOpacity={0.1} softness={0.6} background="rgba(255,255,255,0.04)" borderColor="rgba(255,255,255,0.1)" borderRadius="999px" onClick={onClose}>
              <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>Cancel</button>
            </GlareHover>
            <GlareHover mode="hover" variant="streak" glareColor="#7057e8" glareOpacity={0.55} softness={0.45} background="transparent" borderColor="rgba(112,87,232,0.4)" borderRadius="999px" onClick={handleSubmit}>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <> <span className="spinner" style={{width:16,height:16,marginRight:8}} /> Saving... </> : (editingReminder ? 'Update' : 'Create')}
              </button>
            </GlareHover>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

/* =========================================
   MAIN APP
========================================= */
function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [reminders, setReminders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingReminder, setEditingReminder] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'other',
    dueDate: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    priority: 'medium',
    estimatedMinutes: null
  });
  const [formErrors, setFormErrors] = useState({});
  const [scrollY, setScrollY] = useState(0);
  const [feasibility, setFeasibility] = useState(null);
  const [dailyCapacity, setDailyCapacity] = useState(240);
  const [feasibilityLoading, setFeasibilityLoading] = useState(false);
  const [feasibilityError, setFeasibilityError] = useState(null);
  const [recommendations, setRecommendations] = useState([]);

  // Generate actionable recommendations from feasibility results and reminders
  const generateRecommendations = useCallback((feasibilityData, userReminders) => {
    if (!feasibilityData || !userReminders || userReminders.length === 0) {
      return [];
    }

    const now = new Date();
    const pendingReminders = userReminders.filter(r => r.status === 'pending');
    const recs = [];

    // 1. Overdue tasks - highest priority
    const overdueTasks = pendingReminders.filter(r => new Date(r.dueDate) < now);
    if (overdueTasks.length > 0) {
      overdueTasks.slice(0, 3).forEach(task => {
        recs.push({
          id: `overdue-${task.id}`,
          title: task.title,
          reason: `Overdue by ${Math.ceil((now - new Date(task.dueDate)) / (1000 * 60 * 60))} hours`,
          riskLevel: 'Critical',
          score: 100,
          type: 'overdue'
        });
      });
    }

    // 2. Upcoming urgent deadlines (due within 24h)
    const upcomingUrgent = pendingReminders
      .filter(r => {
        const due = new Date(r.dueDate);
        return due >= now && due <= new Date(now.getTime() + 24 * 60 * 60 * 1000);
      })
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 3);

    upcomingUrgent.forEach(task => {
      const hoursUntil = Math.ceil((new Date(task.dueDate) - now) / (1000 * 60 * 60));
      recs.push({
        id: `urgent-${task.id}`,
        title: task.title,
        reason: `Due in ${hoursUntil}h`,
        riskLevel: hoursUntil <= 6 ? 'High' : 'Medium',
        score: hoursUntil <= 6 ? 90 : 70,
        type: 'urgent'
      });
    });

    // 3. Tasks with missing effort estimates (if feasibility is indeterminate)
    if (feasibilityData.feasible === null) {
      const unknownEffortTasks = pendingReminders
        .filter(r => r.estimatedMinutes === null || r.estimatedMinutes === undefined)
        .slice(0, 3);

      unknownEffortTasks.forEach(task => {
        recs.push({
          id: `unknown-${task.id}`,
          title: task.title,
          reason: 'Missing effort estimate — add estimated minutes to enable feasibility analysis',
          riskLevel: 'Unknown',
          score: 50,
          type: 'unknown-effort'
        });
      });
    }

    // 4. Overloaded schedule - corrective actions
    if (feasibilityData.feasible === false) {
      const excessHours = Math.round(feasibilityData.excessMinutes / 60 * 10) / 10;
      recs.push({
        id: 'overload-action',
        title: 'Reduce workload or extend deadlines',
        reason: `Exceeds capacity by ${excessHours}h. Reschedule, delegate, or remove ${feasibilityData.excessMinutes} minutes of tasks.`,
        riskLevel: 'Critical',
        score: 85,
        type: 'overload'
      });

      // Suggest completing quick tasks first
      const quickTasks = pendingReminders
        .filter(r => r.estimatedMinutes !== null && r.estimatedMinutes !== undefined && r.estimatedMinutes <= 30)
        .sort((a, b) => a.estimatedMinutes - b.estimatedMinutes)
        .slice(0, 2);

      quickTasks.forEach(task => {
        recs.push({
          id: `quick-${task.id}`,
          title: task.title,
          reason: `Quick win: ${task.estimatedMinutes} min — complete to free up capacity`,
          riskLevel: 'Low',
          score: 40,
          type: 'quick-win'
        });
      });
    }

    // 5. Feasible schedule - maintenance guidance
    if (feasibilityData.feasible === true) {
      recs.push({
        id: 'feasible-guidance',
        title: 'Schedule is feasible',
        reason: 'All estimated tasks fit within daily capacity. Continue current pace.',
        riskLevel: 'Low',
        score: 20,
        type: 'feasible'
      });

      // Suggest next priority tasks
      const nextTasks = pendingReminders
        .filter(r => r.estimatedMinutes !== null && r.estimatedMinutes !== undefined)
        .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
        .slice(0, 2);

      nextTasks.forEach(task => {
        recs.push({
          id: `next-${task.id}`,
          title: task.title,
          reason: `Next up — ${Math.ceil((new Date(task.dueDate) - now) / (1000 * 60 * 60))}h until due`,
          riskLevel: 'Low',
          score: 30,
          type: 'next'
        });
      });
    }

    // Deduplicate by title and limit
    const seen = new Set();
    return recs.filter(r => {
      if (seen.has(r.title)) return false;
      seen.add(r.title);
      return true;
    }).slice(0, 6);
  }, []);

  const fetchFeasibility = useCallback(async () => {
    if (!user) return;
    try {
      setFeasibilityLoading(true);
      setFeasibilityError(null);
      const data = await api.feasibility.evaluate(dailyCapacity);
      setFeasibility(data);
      // Generate recommendations after feasibility is fetched
      setRecommendations(generateRecommendations(data, reminders));
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
      } else {
        setFeasibilityError(err.message);
      }
    } finally {
      setFeasibilityLoading(false);
    }
  }, [user, dailyCapacity, reminders, generateRecommendations]);

  useEffect(() => {
    fetchFeasibility();
  }, [fetchFeasibility]);

  // Regenerate recommendations when reminders change
  useEffect(() => {
    if (feasibility) {
      setRecommendations(generateRecommendations(feasibility, reminders));
    }
  }, [reminders, feasibility, generateRecommendations]);

  // Check active session on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const currentUser = await api.auth.me();
        if (active) setUser(currentUser);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const fetchReminders = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await api.reminders.list();
      setReminders(data);
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.notifications.list();
      setNotifications(data);
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
      } else {
        console.error('Failed to fetch notifications:', err);
      }
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchReminders();
      fetchNotifications();
    } else {
      setReminders([]);
      setNotifications([]);
    }
  }, [user, fetchReminders, fetchNotifications]);

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
      setReminders([]);
      setNotifications([]);
      setError(null);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    const errors = {};
    if (!formData.title.trim()) errors.title = 'Title is required';
    if (!formData.dueDate) errors.dueDate = 'Due date is required';
    if (errors.title || errors.dueDate) { setFormErrors(errors); return; }
    try {
      setLoading(true);
      const payload = {
        ...formData,
        dueDate: new Date(formData.dueDate).toISOString()
      };

      if (editingReminder) {
        await api.reminders.update(editingReminder.id, payload);
      } else {
        await api.reminders.create(payload);
      }
      closeModal();
      fetchReminders();
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingReminder(null);
    setFormData({
      title: '', description: '', category: 'other',
      dueDate: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      priority: 'medium',
      estimatedMinutes: null
    });
    setShowModal(true);
  };

  const openEditModal = (reminder) => {
    setEditingReminder(reminder);
    setFormData({
      title: reminder.title,
      description: reminder.description || '',
      category: reminder.category,
      dueDate: new Date(reminder.dueDate).toISOString().slice(0, 16),
      timezone: reminder.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      priority: reminder.priority,
      estimatedMinutes: reminder.estimatedMinutes ?? null
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingReminder(null);
    setFormErrors({});
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this reminder?')) return;
    try { await api.reminders.delete(id); fetchReminders(); }
    catch (err) { setError(err.message); }
  };

  const handleComplete = async (id) => {
    try { await api.reminders.complete(id); fetchReminders(); }
    catch (err) { setError(err.message); }
  };

  const clearError = () => setError(null);

  if (authChecking) {
    return (
      <div style={{ minHeight: '100dvh', background: '#050508', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner" style={{ width: 32, height: 32 }} />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthSuccess={(loggedInUser) => setUser(loggedInUser)} />;
  }

  if (loading && reminders.length === 0) {
    return (
      <div className="dashboard-container">
        <div className="dashboard-content">
          <div className="flex items-center justify-between mb-8">
            <div className="space-y-3">
              <div className="skeleton" style={{ width: 180, height: 28 }} />
              <div className="skeleton" style={{ width: 260, height: 14 }} />
            </div>
            <div className="skeleton" style={{ width: 44, height: 44, borderRadius: '50%' }} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[1, 2, 3, 4].map((item) => (
              <div className="glass-panel p-5" key={item}>
                <div className="skeleton mb-4" style={{ width: 100, height: 14 }} />
                <div className="skeleton mb-3" style={{ width: 140, height: 30 }} />
                <div className="skeleton" style={{ width: 80, height: 12 }} />
              </div>
            ))}
          </div>

          <div className="glass-panel p-6">
            <div className="skeleton mb-6" style={{ width: 180, height: 22 }} />
            {[1, 2, 3, 4].map((item) => (
              <div className="flex items-center gap-4 mb-5" key={item}>
                <div className="skeleton" style={{ width: 42, height: 42, borderRadius: 10 }} />
                <div className="flex-1 space-y-2">
                  <div className="skeleton" style={{ width: '45%', height: 14 }} />
                  <div className="skeleton" style={{ width: '65%', height: 11 }} />
                </div>
                <div className="skeleton" style={{ width: 65, height: 16 }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{minHeight:'100dvh',background:'#050508'}}>
      {/* Cinematic Hero */}
      <Hero onNewReminder={openCreateModal} user={user} onLogout={handleLogout} />

      {/* Stats with CountUp */}
      <CinematicStats reminders={reminders} />

      {/* Cinematic Depth Carousel — Visual Showcase */}
      <CinematicCarousel reminders={reminders} />

      {/* Smart Action Center — Feasibility & Recommendations */}
      <SmartActionCenter
        feasibility={feasibility}
        dailyCapacityMinutes={dailyCapacity}
        onCapacityChange={setDailyCapacity}
        onRefresh={fetchFeasibility}
        loading={feasibilityLoading}
        error={feasibilityError}
        recommendations={recommendations}
      />

      {/* Dashboard — Functional Core */}
      <Dashboard
        reminders={reminders}
        notifications={notifications}
        loading={loading}
        error={error}
        setError={setError}
        onCreate={openCreateModal}
        onEdit={openEditModal}
        onDelete={handleDelete}
        onComplete={handleComplete}
        onRefreshNotifications={fetchNotifications}
        onClearError={clearError}
        showModal={showModal}
        closeModal={closeModal}
        editingReminder={editingReminder}
        formData={formData}
        formErrors={formErrors}
        handleSubmit={handleSubmit}
        handleChange={handleChange}
      />

      {/* Modal */}
      <ReminderModal
        isOpen={showModal}
        onClose={closeModal}
        editingReminder={editingReminder}
        formData={formData}
        formErrors={formErrors}
        loading={loading}
        handleSubmit={handleSubmit}
        handleChange={handleChange}
      />
    </div>
  );
}

export default App;
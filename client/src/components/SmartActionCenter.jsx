
import React from 'react';
import './SmartActionCenter.css';

const formatMinutes = (minutes) => {
  const value = Math.max(0, Number(minutes) || 0);
  const hours = Math.floor(value / 60);
  const mins = value % 60;

  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  return `${mins}m`;
};

const formatDate = (date) => {
  if (!date) return 'Not available';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return 'Not available';

  return parsed.toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
};

function SmartActionCenter({
  feasibility = null,
  dailyCapacityMinutes = 240,
  onCapacityChange,
  onRefresh,
  loading = false,
  error = null,
  recommendations = []
}) {
  const getStatus = () => {
    if (!feasibility || feasibility.feasible === null ||
        feasibility.feasible === undefined) {
      return {
        label: 'Unable to determine',
        className: 'unknown',
        description: 'Add estimated effort to your reminders to evaluate your workload.'
      };
    }

    if (feasibility.feasible) {
      return {
        label: 'Deadlines look achievable',
        className: 'feasible',
        description: 'Your estimated workload fits within your available daily capacity.'
      };
    }

    return {
      label: 'Workload overload detected',
      className: 'overloaded',
      description: 'Your pending workload may exceed the available time before deadlines.'
    };
  };

  const status = getStatus();

  return (
    <section className="smart-action-center" id="smart-action-center">
      <div className="smart-action-header">
        <div>
          <span className="smart-action-eyebrow">PLAN SMARTER</span>
          <h2>Smart Action Centre</h2>
          <p>Understand your workload before deadlines catch up with you.</p>
        </div>

        <button
          type="button"
          className="smart-refresh-button"
          onClick={onRefresh}
          disabled={loading || !onRefresh}
        >
          {loading ? 'Refreshing...' : '↻ Refresh'}
        </button>
      </div>

      <div className="smart-capacity-card">
        <div>
          <span className="smart-card-label">DAILY WORK CAPACITY</span>
          <h3>{formatMinutes(dailyCapacityMinutes)}</h3>
          <p>Time available for your tasks each day</p>
        </div>

        <div className="smart-capacity-control">
          <label htmlFor="daily-capacity">
            Available minutes per day
          </label>

          <input
            id="daily-capacity"
            type="number"
            min="60"
            max="1440"
            step="15"
            value={dailyCapacityMinutes}
            onChange={(event) => {
              const value = Number(event.target.value);

              if (onCapacityChange && value >= 60 && value <= 1440) {
                onCapacityChange(value);
              }
            }}
            disabled={!onCapacityChange}
          />

          <span>Minimum 60 · Maximum 1440</span>
        </div>
      </div>

      <div className={`smart-feasibility-card ${status.className}`}>
        <div className="smart-feasibility-top">
          <div>
            <span className="smart-card-label">DEADLINE FEASIBILITY</span>
            <h3>{status.label}</h3>
            <p>{status.description}</p>
          </div>

          <div className="smart-status-indicator">
            {status.className === 'feasible'
              ? '✓'
              : status.className === 'overloaded'
                ? '!'
                : '?'}
          </div>
        </div>

        {loading && (
          <p className="smart-loading-message">
            Checking your workload...
          </p>
        )}

        {error && (
          <p className="smart-error-message">
            {error}
          </p>
        )}

        <div className="smart-metrics-grid">
          <div className="smart-metric">
            <span>First conflict</span>
            <strong>
              {formatDate(feasibility?.firstConflictAt)}
            </strong>
          </div>

          <div className="smart-metric">
            <span>Excess workload</span>
            <strong>
              {formatMinutes(feasibility?.excessMinutes)}
            </strong>
          </div>

          <div className="smart-metric">
            <span>Unknown effort</span>
            <strong>
              {Number(feasibility?.unknownEffortCount) || 0} tasks
            </strong>
          </div>

          <div className="smart-metric">
            <span>Overdue tasks</span>
            <strong>
              {Number(feasibility?.overdueCount) || 0}
            </strong>
          </div>
        </div>
      </div>

      <div className="smart-recommendations-card">
        <div className="smart-recommendations-header">
          <div>
            <span className="smart-card-label">YOUR NEXT MOVES</span>
            <h3>Recommended tasks</h3>
          </div>
        </div>

        {recommendations.length > 0 ? (
          <div className="smart-recommendations-list">
            {recommendations.map((task) => (
              <div
                className="smart-recommendation-item"
                key={task._id || task.id}
              >
                <div>
                  <strong>{task.title}</strong>
                  <p>{task.reason || 'Recommended based on your task priority.'}</p>
                </div>

                <div className="smart-recommendation-meta">
                  <span>{task.riskLevel || 'Pending'}</span>
                  {Number.isFinite(task.score) && (
                    <strong>Score: {task.score}</strong>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="smart-empty-state">
            <span className="smart-empty-icon">✦</span>
            <strong>No recommendations available yet</strong>
            <p>
              Recommended tasks will appear here when the priority
              recommendation API is connected.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

export default SmartActionCenter;

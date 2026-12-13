/** Recalculate the summary from persisted warning events, keeping active risk and resolved history separate. */
export const recalculateProctoringSummary = (warnings = []) => {
  const activeWarnings = warnings.filter((warning) => warning.status === 'active');
  const resolvedWarnings = warnings.filter((warning) => warning.status !== 'active');
  const lastEventAt = warnings.length
    ? warnings.reduce((latest, warning) => {
        const candidate = warning.endedAt || warning.startedAt;
        return !latest || new Date(candidate) > new Date(latest) ? candidate : latest;
      }, null)
    : null;
  const activeRisk = activeWarnings.reduce((total, warning) => {
    const base = warning.severity === 'high' ? 28 : 16;
    const liveDurationMs = Math.max(0, Date.now() - new Date(warning.startedAt).getTime());
    return total + base + Math.min(liveDurationMs / 4000, 3) * 8;
  }, 0);
  const historyBump = Math.min(
    resolvedWarnings.reduce((total, warning) => total + (warning.severity === 'high' ? 3 : 1.5), 0),
    12,
  );
  return {
    warningCount: warnings.length,
    activeCount: activeWarnings.length,
    riskScore: activeWarnings.length ? Math.min(100, Math.round(activeRisk + historyBump)) : 0,
    lastEventAt,
  };
};

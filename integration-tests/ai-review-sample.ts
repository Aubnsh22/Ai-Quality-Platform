export function calculateFailureRate(failedRuns: number, totalRuns: number) {
  return Math.round((failedRuns / totalRuns) * 100);
}

export function isCriticalFailure(severity: string) {
  return severity.toLowerCase() === "critical";
}

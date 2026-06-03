export function isDevOpsEnabled(): boolean {
  if (process.env.DEV_OPS_ENABLED === 'true') {
    return true;
  }
  return process.env.NODE_ENV !== 'production';
}

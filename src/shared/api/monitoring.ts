import { api } from './client';
import type { MonitoringOverviewResponse } from './types';

export const fetchMonitoringOverview = async (): Promise<MonitoringOverviewResponse> => {
  const response = await api.get<MonitoringOverviewResponse>('/monitoring/overview');
  return response.data;
};

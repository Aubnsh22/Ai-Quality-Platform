import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { DashboardOverview, Review, Stats } from '../types';

import { API_BASE_URL } from '../lib/api';

function selectedProjectId() {
  if (typeof window === 'undefined') return 'ALL';
  return window.localStorage.getItem('quality_selected_project') || 'ALL';
}

function authConfig(withProject = false) {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('quality_access_token') : null;
  const projectId = selectedProjectId();
  return { ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}), ...(withProject && projectId !== 'ALL' ? { params: { projectId } } : {}) };
}

// Fetch all reviews
export function useReviews(enabled = true, projectVersion = 0) {
  return useQuery<Review[]>({
    queryKey: ['reviews', projectVersion, selectedProjectId()],
    queryFn: async () => {
      const response = await axios.get(`${API_BASE_URL}/reviews`, authConfig(true));
      console.log('Fetched Reviews:', response.data);
      return Array.isArray(response.data) ? response.data : [];
    },
    enabled,
    refetchInterval: 2000,
  });
}

// Fetch dashboard stats
export function useStats(enabled = true) {
  return useQuery<Stats>({
    queryKey: ['stats'],
    queryFn: async () => {
      const response = await axios.get(`${API_BASE_URL}/stats`, authConfig());
      console.log('Fetched Stats:', response.data);
      return response.data;
    },
    enabled,
    refetchInterval: 2000,
  });
}

export function useDashboardOverview(enabled = true, projectVersion = 0) {
  return useQuery<DashboardOverview>({
    queryKey: ['dashboard-overview', projectVersion, selectedProjectId()],
    queryFn: async () => {
      const response = await axios.get(`${API_BASE_URL}/dashboard/overview`, authConfig(true));
      return response.data;
    },
    enabled,
    refetchInterval: 5000,
  });
}

// Fetch single review
export function useReview(id: number | null) {
  return useQuery<Review>({
    queryKey: ['review', id],
    queryFn: async () => {
      if (!id) throw new Error('No ID provided');
      const response = await axios.get(`${API_BASE_URL}/reviews/${id}`, authConfig());
      return response.data;
    },
    enabled: !!id,
  });
}

// Delete review mutation
export function useDeleteReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      const response = await axios.delete(`${API_BASE_URL}/reviews/${id}`, authConfig());
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

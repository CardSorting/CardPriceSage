import { type AnalysisResponse } from "@shared/schema";

export async function analyzeCard(file: File, message?: string): Promise<AnalysisResponse> {
  const formData = new FormData();
  formData.append('image', file);
  if (message) {
    formData.append('message', message);
  }

  const response = await fetch('/api/claude/chat', {
    method: 'POST',
    body: formData,
    credentials: 'include'
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to analyze card');
  }

  return await response.json();
}

export async function getRecentAnalyses(limit?: number) {
  const params = new URLSearchParams();
  if (limit) params.append('limit', limit.toString());
  
  const response = await fetch(`/api/analyses/recent?${params}`, {
    credentials: 'include'
  });

  if (!response.ok) {
    throw new Error('Failed to fetch recent analyses');
  }

  return await response.json();
}

import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    
    // Handle authentication errors that require re-authentication
    if (res.status === 401) {
      try {
        const errorData = JSON.parse(text);
        if (errorData.requiresReauth) {
          // Clear any cached auth data and redirect to login
          window.location.href = '/api/login';
          return;
        }
      } catch (e) {
        // If not JSON, continue with normal error handling
      }
    }
    
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
    });

    if (res.status === 401) {
      // Check if this is a requiresReauth error
      try {
        const text = await res.text();
        const errorData = JSON.parse(text);
        if (errorData.requiresReauth) {
          // Clear any cached auth data and redirect to login
          window.location.href = '/api/login';
          return null;
        }
      } catch (e) {
        // If not JSON, continue with normal 401 handling
      }
      
      if (unauthorizedBehavior === "returnNull") {
        return null;
      }
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "returnNull" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: false, // Disable all retries to prevent loops
    },
    mutations: {
      retry: false,
    },
  },
});

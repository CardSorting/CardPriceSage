import { useQuery } from "@tanstack/react-query";

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  storeName?: string;
}

// Singleton promise to prevent concurrent auth requests
let authPromise: Promise<User | null> | null = null;

async function fetchAuthUser(): Promise<User | null> {
  if (authPromise) {
    return authPromise;
  }

  authPromise = fetch("/api/auth/user", { credentials: "include" })
    .then(async (res) => {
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
        return null;
      }
      if (!res.ok) {
        throw new Error(`${res.status}: ${res.statusText}`);
      }
      return res.json();
    })
    .catch((error) => {
      console.error("Auth fetch error:", error);
      return null;
    })
    .finally(() => {
      // Reset the promise after completion to allow future requests
      setTimeout(() => {
        authPromise = null;
      }, 100);
    });

  return authPromise;
}

export function useAuth() {
  const { data: user, isLoading, error } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchAuthUser,
    staleTime: 30 * 1000, // 30 seconds - shorter cache for more responsive updates
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true, // Refetch when window gains focus
    refetchOnReconnect: true, // Refetch when connection is restored
    retry: false,
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user && !error,
    error,
  };
}
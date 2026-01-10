import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createAuthClient } from "better-auth/client";
import { deviceAuthorizationClient } from "better-auth/client/plugins";
import { openUrl } from "@tauri-apps/plugin-opener";

export interface User {
  id: string;
  name: string;
  email: string;
  username?: string;
  displayUsername?: string;
  image?: string;
  role?: string;
}

interface DeviceAuthState {
  userCode: string | null;
  verificationUri: string | null;
  isPolling: boolean;
}

interface AuthState {
  user: User | null;
  sessionToken: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  deviceAuth: DeviceAuthState;

  // Actions
  setUser: (user: User | null) => void;
  setSessionToken: (token: string | null) => void;
  setLoading: (loading: boolean) => void;
  login: () => Promise<void>;
  cancelLogin: () => void;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
}

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:9999";

// Create better-auth client with device authorization plugin
const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [deviceAuthorizationClient()],
});

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      sessionToken: null,
      isLoading: true,
      isAuthenticated: false,
      deviceAuth: {
        userCode: null,
        verificationUri: null,
        isPolling: false,
      },

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setSessionToken: (sessionToken) => set({ sessionToken }),
      setLoading: (isLoading) => set({ isLoading }),

      login: async () => {
        try {
          console.log("[Auth] Starting device authorization flow");

          // Request device code
          const { data, error } = await authClient.device.code({
            client_id: "beamlore-desktop",
            scope: "openid profile email",
          });

          if (error || !data) {
            console.error("[Auth] Failed to get device code:", error);
            return;
          }

          console.log("[Auth] Device code received:", data.user_code);
          console.log("[Auth] Verification URI:", data.verification_uri);

          // Update state with device auth info
          set({
            deviceAuth: {
              userCode: data.user_code,
              verificationUri: data.verification_uri,
              isPolling: true,
            },
          });

          // Open browser to verification page
          await openUrl(data.verification_uri);

          // Start polling for token
          const pollInterval = (data.interval || 5) * 1000;
          let polling = true;

          const poll = async () => {
            if (!polling || !get().deviceAuth.isPolling) {
              return;
            }

            try {
              const tokenResult = await authClient.device.token({
                grant_type: "urn:ietf:params:oauth:grant-type:device_code",
                device_code: data.device_code,
                client_id: "beamlore-desktop",
              });

              console.log("[Auth] Token poll result:", JSON.stringify(tokenResult, null, 2));

              // Check for successful authorization
              const responseData = tokenResult.data;
              if (responseData && !tokenResult.error) {
                console.log("[Auth] Authorization successful!");
                polling = false;

                // Extract user and session from response
                // The response may have: { user, session } or { access_token, ... }
                const user = responseData.user;
                const sessionToken = responseData.session?.token || responseData.access_token;

                console.log("[Auth] User from response:", user);
                console.log("[Auth] Session token:", sessionToken ? "present" : "none");

                set({
                  sessionToken: sessionToken || null,
                  user: user || null,
                  isAuthenticated: !!user,
                  deviceAuth: {
                    userCode: null,
                    verificationUri: null,
                    isPolling: false,
                  },
                });

                // If we didn't get user data, try to fetch it
                if (!user && sessionToken) {
                  await get().checkSession();
                }
                return;
              }

              if (tokenResult.error) {
                const errorCode = (tokenResult.error as { error?: string }).error;
                console.log("[Auth] Token poll error code:", errorCode);

                if (errorCode === "authorization_pending") {
                  // Continue polling
                  setTimeout(poll, pollInterval);
                } else if (errorCode === "slow_down") {
                  // Slow down polling
                  setTimeout(poll, pollInterval + 5000);
                } else {
                  // Authorization failed
                  console.error("[Auth] Authorization failed:", tokenResult.error);
                  polling = false;
                  set({
                    deviceAuth: {
                      userCode: null,
                      verificationUri: null,
                      isPolling: false,
                    },
                  });
                }
              } else {
                // No error but also no token - keep polling
                setTimeout(poll, pollInterval);
              }
            } catch (err) {
              console.error("[Auth] Polling error:", err);
              setTimeout(poll, pollInterval);
            }
          };

          // Start polling
          setTimeout(poll, pollInterval);
        } catch (error) {
          console.error("[Auth] Failed to start login:", error);
          set({
            deviceAuth: {
              userCode: null,
              verificationUri: null,
              isPolling: false,
            },
          });
        }
      },

      cancelLogin: () => {
        set({
          deviceAuth: {
            userCode: null,
            verificationUri: null,
            isPolling: false,
          },
        });
      },

      logout: async () => {
        const { sessionToken } = get();

        try {
          // Call logout endpoint
          await fetch(`${API_URL}/api/auth/sign-out`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
            },
            credentials: "include",
          });
        } catch {
          // Ignore errors, just clear local state
        }

        set({ user: null, sessionToken: null, isAuthenticated: false });
      },

      checkSession: async () => {
        const { sessionToken } = get();
        set({ isLoading: true });

        console.log("[Auth] Checking session with token:", sessionToken ? "present" : "none");

        if (!sessionToken) {
          set({ user: null, isAuthenticated: false, isLoading: false });
          return;
        }

        try {
          // Use authClient.getSession with Bearer token (requires bearer plugin on backend)
          const result = await authClient.getSession({
            fetchOptions: {
              headers: {
                Authorization: `Bearer ${sessionToken}`,
              },
            },
          });

          console.log("[Auth] Session result:", result);

          if (result.data?.user) {
            set({ user: result.data.user as User, isAuthenticated: true });
            console.log("[Auth] User set:", result.data.user);
          } else {
            set({ user: null, isAuthenticated: false });
            console.log("[Auth] No user in session data");
          }
        } catch {
          set({ user: null, isAuthenticated: false });
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: "beamlore-auth",
      partialize: (state) => ({
        sessionToken: state.sessionToken,
      }),
    }
  )
);

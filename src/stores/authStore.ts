import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createAuthClient } from "better-auth/client";
import { deviceAuthorizationClient } from "better-auth/client/plugins";
import { openUrl } from "@tauri-apps/plugin-opener";
import { API_URL } from "@/lib/api";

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
  setUser: (user: User | null) => void;
  setSessionToken: (token: string | null) => void;
  setLoading: (loading: boolean) => void;
  login: () => Promise<void>;
  cancelLogin: () => void;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
}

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
          // Request device code
          const { data, error } = await authClient.device.code({
            client_id: "beamlore-desktop",
            scope: "openid profile email",
          });

          if (error || !data) {
            console.error("[Auth] Failed to get device code:", error);
            return;
          }

          set({
            deviceAuth: {
              userCode: data.user_code,
              verificationUri: data.verification_uri,
              isPolling: true,
            },
          });

          await openUrl(data.verification_uri);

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

              const responseData = tokenResult.data as { user?: User; session?: { token?: string }; access_token?: string } | null;
              if (responseData && !tokenResult.error) {
                polling = false;

                const user = responseData.user;
                const sessionToken = responseData.session?.token || responseData.access_token;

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

                if (!user && sessionToken) {
                  await get().checkSession();
                }
                return;
              }

              if (tokenResult.error) {
                const errorCode = (tokenResult.error as { error?: string }).error;

                if (errorCode === "authorization_pending") {
                  setTimeout(poll, pollInterval);
                } else if (errorCode === "slow_down") {
                  setTimeout(poll, pollInterval + 5000);
                } else {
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
                setTimeout(poll, pollInterval);
              }
            } catch (err) {
              console.error("[Auth] Polling error:", err);
              setTimeout(poll, pollInterval);
            }
          };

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
          await fetch(`${API_URL}/api/auth/sign-out`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
            },
            credentials: "include",
          });
        } catch {}

        set({ user: null, sessionToken: null, isAuthenticated: false });
      },

      checkSession: async () => {
        const { sessionToken } = get();
        set({ isLoading: true });

        if (!sessionToken) {
          set({ user: null, isAuthenticated: false, isLoading: false });
          return;
        }

        try {
          const result = await authClient.getSession({
            fetchOptions: {
              headers: {
                Authorization: `Bearer ${sessionToken}`,
              },
            },
          });

          if (result.data?.user) {
            set({ user: result.data.user as User, isAuthenticated: true });
          } else {
            set({ user: null, isAuthenticated: false });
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

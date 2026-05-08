import { create } from "zustand";
import { persist } from "zustand/middleware";

import { api } from "../api";

export const useAppStore = create(
  persist(
    (set, get) => ({
      // theme
      darkMode: false,
      setDarkMode: (value) => set({ darkMode: !!value }),
      toggleDarkMode: () => set((s) => ({ darkMode: !s.darkMode })),

      // preferences
      autoStart: false,
      setAutoStart: (value) => set({ autoStart: !!value }),

      selectedCameraId: "",
      setSelectedCameraId: (id) => set({ selectedCameraId: id ? String(id) : "" }),

      // backend status
      backendOnline: false,
      backendLastCheckedAt: 0,
      refreshBackendHealth: async () => {
        try {
          await api.health();
          set({ backendOnline: true, backendLastCheckedAt: Date.now() });
        } catch {
          set({ backendOnline: false, backendLastCheckedAt: Date.now() });
        }
      },

      // data
      users: [],
      faces: {},
      selectedUser: "",
      setSelectedUser: (email) => set({ selectedUser: email }),

      // runtime status
      status: "Waiting for detection…",
      setStatus: (status) => set({ status }),

      // stats
      framesProcessed: 0,
      activitiesDetected: 0,
      confidenceScore: "0%",

      activityName: "-",
      activityConfidence: 0,
      faceName: "Unknown",
      faceConfidence: 0,

      history: [],

      setHistory: (items) => set({ history: Array.isArray(items) ? items : [] }),

      clearHistory: () => set({ history: [] }),

      resetCounters: () =>
        set({
          framesProcessed: 0,
          activitiesDetected: 0,
          confidenceScore: "0%",
          activityName: "-",
          activityConfidence: 0,
          faceName: "Unknown",
          faceConfidence: 0,
          history: []
        }),

      setFramesProcessed: (value) => set({ framesProcessed: Number(value) || 0 }),
      setActivitiesDetected: (value) => set({ activitiesDetected: Number(value) || 0 }),

      incrementFrame: () => set((s) => ({ framesProcessed: s.framesProcessed + 1 })),
      incrementActivity: () => set((s) => ({ activitiesDetected: s.activitiesDetected + 1 })),

      setDetectionResult: ({ activity, face }) =>
        set({
          activityName: activity.name,
          activityConfidence: activity.confidence,
          confidenceScore: `${activity.confidence}%`,
          faceName: face?.name || "Unknown",
          faceConfidence: face?.confidence ?? 0
        }),

      addHistoryItem: (item) =>
        set((s) => ({
          history: [item, ...s.history].slice(0, 10)
        })),

      // API actions
      refreshUsers: async () => {
        const list = await api.listUsers();
        set({ users: Array.isArray(list) ? list : [] });
      },

      refreshFaces: async () => {
        const map = await api.getFaces();
        set({ faces: map && typeof map === "object" ? map : {} });
      },

      refreshLogs: async (limit = 10) => {
        const logs = await api.listLogs(limit);
        const items = (Array.isArray(logs) ? logs : []).map((l) => ({
          name: l.activity,
          confidence: l.confidence,
          time: l.time ? new Date(l.time).toLocaleString() : new Date().toLocaleString()
        }));
        set({ history: items });
      },

      clearLogs: async () => {
        await api.clearLogs();
        set({ history: [] });
      },

      registerUser: async ({ name, email }) => {
        const created = await api.upsertUser({ name, email });
        await get().refreshUsers();
        set({ selectedUser: created?.email || email });
        return created;
      },

      enrollFace: async ({ email, descriptor }) => {
        await api.enrollFace({ email, descriptor });
        await get().refreshFaces();
      },

      clearFaces: async () => {
        await api.clearFaces();
        await get().refreshFaces();
      }
    }),
    {
      name: "had_store",
      partialize: (state) => ({
        darkMode: state.darkMode,
        autoStart: state.autoStart,
        selectedCameraId: state.selectedCameraId
      })
    }
  )
);

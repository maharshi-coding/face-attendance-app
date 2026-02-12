"use client";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: string;
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setStoredAuth(accessToken: string, user: User) {
  localStorage.setItem("access_token", accessToken);
  localStorage.setItem("user", JSON.stringify(user));
}

export function clearStoredAuth() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("user");
}

export function isAuthenticated(): boolean {
  return !!localStorage.getItem("access_token");
}

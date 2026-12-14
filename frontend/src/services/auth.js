const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

// Login for Staff and Admin
export const loginUser = async (username, password, role) => {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username,
      password,
      role,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Login failed");
  }

  localStorage.setItem("qflowToken", data.token);
  localStorage.setItem("qflowRole", data.role);
  localStorage.setItem("qflowUsername", data.username);

  return data;
};

// Get authentication headers
export const getAuthHeaders = () => {
  const token = localStorage.getItem("qflowToken");

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
};

// Logout
export const logoutUser = () => {
  localStorage.removeItem("qflowToken");
  localStorage.removeItem("qflowRole");
  localStorage.removeItem("qflowUsername");

  window.location.href = "/";
};

// Check login and role
export const isAuthorized = (role) => {
  return (
    Boolean(localStorage.getItem("qflowToken")) &&
    localStorage.getItem("qflowRole") === role
  );
};

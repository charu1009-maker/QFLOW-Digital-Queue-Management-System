const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_URL = API_BASE.endsWith("/api") ? API_BASE : `${API_BASE}/api`;

// Common API response handler
const handleResponse = async (response) => {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
};

// Generate a new token
export const generateToken = async (citizenData) => {
  const response = await fetch(`${API_URL}/tokens/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(citizenData),
  });

  return handleResponse(response);
};

// Track an existing token
export const trackToken = async (tokenNumber) => {
  const response = await fetch(
    `${API_URL}/tokens/track/${encodeURIComponent(tokenNumber)}`,
  );

  return handleResponse(response);
};

// Cancel a waiting token
export const cancelToken = async (tokenNumber) => {
  const response = await fetch(
    `${API_URL}/tokens/cancel/${encodeURIComponent(tokenNumber)}`,
    {
      method: "PATCH",
    },
  );

  return handleResponse(response);
};

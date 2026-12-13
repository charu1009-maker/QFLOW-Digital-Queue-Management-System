const API_URL = "http://localhost:5000/api";

// Generate a new token
export const generateToken = async (citizenData) => {
  const response = await fetch(`${API_URL}/tokens/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(citizenData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Token generation failed");
  }

  return data;
};

// Track an existing token
export const trackToken = async (tokenNumber) => {
  const response = await fetch(
    `${API_URL}/tokens/track/${encodeURIComponent(tokenNumber)}`,
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Token tracking failed");
  }

  return data;
};
export const cancelToken = async (tokenNumber) => {
  const response = await fetch(
    `${API_URL}/tokens/cancel/${encodeURIComponent(tokenNumber)}`,
    {
      method: "PATCH",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Token cancellation failed");
  }

  return data;
};

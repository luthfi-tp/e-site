import React, { useState } from "react";
import axios from "axios";

const apiURL = process.env.REACT_APP_API_URL;

export default function PasswordReset() {
  const token = new URLSearchParams(window.location.search).get("token");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault(); setError(""); setMessage("");
    try {
      const response = token
        ? await axios.post(`${apiURL}/api/password-reset/confirm`, { token, password })
        : await axios.post(`${apiURL}/api/password-reset/request`, { email });
      setMessage(response.data.success || response.data.message);
    } catch (e) { setError(e.response?.data?.error || "Unable to process your request. Please try again."); }
  };
  return <main className="min-h-screen flex items-center justify-center bg-gray-50 p-4"><form onSubmit={submit} className="w-full max-w-md bg-white shadow p-6 space-y-4"><h1 className="text-2xl font-semibold">{token ? "Choose a new password" : "Reset your password"}</h1><p className="text-sm text-gray-600">{token ? "Reset links expire after 30 minutes." : "Enter your account email and we’ll send a reset link if an account exists."}</p>{!token && <input type="email" required className="border p-3 w-full" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />}{token && <input type="password" required minLength="8" className="border p-3 w-full" placeholder="New password (at least 8 characters)" value={password} onChange={(e) => setPassword(e.target.value)} />}{error && <p role="alert" className="text-red-700">{error}</p>}{message && <p role="status" className="text-green-700">{message}</p>}<button className="w-full bg-gray-800 text-white py-3">{token ? "Save new password" : "Send reset link"}</button><a className="block text-center text-sm text-gray-600" href="/">Back to shop</a></form></main>;
}

"use client";

import { useRef, useState } from "react";

const API = "http://127.0.0.1:8000";

type Status = "idle" | "recording" | "thinking" | "speaking";

export default function VoicePage() {
  const [email, setEmail] = useState("user@example.com");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  async function login() {
    setMessage("");
    try {
      const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setMessage("Login failed: check email and password");
        return;
      }
      const data = await res.json();
      setToken(data.access_token);
      setMessage("Logged in");
    } catch {
      setMessage("Cannot reach the backend (is the server running? CORS?)");
    }
  }

  async function startRecording() {
    setMessage("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunks.current = [];
      mr.ondataavailable = (e) => chunks.current.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        sendAudio(new Blob(chunks.current, { type: mr.mimeType }));
      };
      mr.start();
      recorder.current = mr;
      setStatus("recording");
    } catch {
      setMessage("Microphone blocked: allow mic access in the browser");
    }
  }

  function stopRecording() {
    recorder.current?.stop();
  }

  async function sendAudio(blob: Blob) {
    setStatus("thinking");
    try {
      const form = new FormData();
      form.append("file", blob, "speech.webm");
      const res = await fetch(`${API}/voice/chat`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMessage(`Error ${res.status}: ${err.detail ?? "request failed"}`);
        setStatus("idle");
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setStatus("idle");
      };
      setStatus("speaking");
      await audio.play();
    } catch {
      setMessage("Request failed: cannot reach the backend (CORS?)");
      setStatus("idle");
    }
  }

  const label = {
    idle: "Start recording",
    recording: "Stop and send",
    thinking: "Thinking... (about 30 s on CPU)",
    speaking: "Speaking...",
  }[status];

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-8">
      <h1 className="text-2xl font-bold">Voice assistant</h1>

      {!token ? (
        <div className="flex flex-col gap-2">
          <input
            className="rounded border p-2 text-black"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
          />
          <input
            className="rounded border p-2 text-black"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />
          <button className="rounded bg-blue-600 p-2 text-white" onClick={login}>
            Log in
          </button>
        </div>
      ) : (
        <button
          className="rounded bg-green-600 p-4 text-white disabled:opacity-50"
          disabled={status === "thinking" || status === "speaking"}
          onClick={status === "recording" ? stopRecording : startRecording}
        >
          {label}
        </button>
      )}

      {message && <p className="text-sm">{message}</p>}
    </main>
  );
}
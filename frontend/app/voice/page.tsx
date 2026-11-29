"use client";

import { useEffect, useRef, useState } from "react";

const API = "http://localhost:8000";

type Msg = { role: "user" | "assistant"; content: string };
type Status = "idle" | "recording" | "thinking" | "speaking";

export default function VoicePage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const bottom = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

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
    } catch {
      setMessage("Cannot reach the backend (is it running?)");
    }
  }

  function newChat() {
    setMessages([]);
    setConversationId(null);
    setMessage("");
  }

  async function sendText() {
    const content = text.trim();
    if (!content || status !== "idle") return;
    setText("");
    setMessage("");
    setMessages((m) => [...m, { role: "user", content }]);
    setStatus("thinking");
    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: content, conversation_id: conversationId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMessage(`Error ${res.status}: ${err.detail ?? "request failed"}`);
        return;
      }
      const data = await res.json();
      setConversationId(data.conversation_id);
      setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
    } catch {
      setMessage("Request failed: cannot reach the backend (CORS?)");
    } finally {
      setStatus("idle");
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
      if (conversationId) form.append("conversation_id", conversationId);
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
      const convId = res.headers.get("X-Conversation-Id");
      const transcript = decodeURIComponent(res.headers.get("X-Transcript") ?? "");
      const reply = decodeURIComponent(res.headers.get("X-Reply") ?? "");
      if (convId) setConversationId(convId);
      setMessages((m) => [
        ...m,
        { role: "user", content: transcript },
        { role: "assistant", content: reply },
      ]);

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

  const busy = status === "thinking" || status === "speaking";
  const micLabel = {
    idle: "Start recording",
    recording: "Stop and send",
    thinking: "Thinking...",
    speaking: "Speaking...",
  }[status];

  return (
    <main className="mx-auto flex h-screen max-w-md flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Voice assistant</h1>
        {token && (
          <button className="rounded border px-2 py-1 text-sm" onClick={newChat}>
            New chat
          </button>
        )}
      </div>

      {!token ? (
        <div className="flex flex-col gap-2">
          <input
            className="rounded border p-2 text-black"
            type="email"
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
        <>
          <div className="flex flex-1 flex-col gap-2 overflow-y-auto rounded border p-3">
            {messages.length === 0 && (
              <p className="text-sm opacity-60">
                Type a message or press the mic to start talking.
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                  m.role === "user"
                    ? "self-end bg-blue-600 text-white"
                    : "self-start bg-gray-200 text-black"
                }`}
              >
                {m.content}
              </div>
            ))}
            {status === "thinking" && (
              <div className="self-start text-sm opacity-60">Thinking...</div>
            )}
            <div ref={bottom} />
          </div>

          <div className="flex gap-2">
            <input
              className="flex-1 rounded border p-2 text-black"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendText()}
              placeholder="Type a message"
              disabled={busy || status === "recording"}
            />
            <button
              className="rounded bg-blue-600 px-3 text-white disabled:opacity-50"
              onClick={sendText}
              disabled={busy || status === "recording" || !text.trim()}
            >
              Send
            </button>
          </div>

          <button
            className="rounded bg-green-600 p-3 text-white disabled:opacity-50"
            disabled={busy}
            onClick={status === "recording" ? stopRecording : startRecording}
          >
            {micLabel}
          </button>
        </>
      )}

      {message && <p className="text-sm">{message}</p>}
    </main>
  );
}
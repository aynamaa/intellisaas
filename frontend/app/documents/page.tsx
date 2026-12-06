"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";

type Doc = {
  id: string;
  filename: string;
  file_type: string;
  status: string;
  summary: string | null;
  created_at: string;
};
type QA = { question: string; answer: string };

export default function DocumentsPage() {
  const { token, ready, logout } = useAuth();
  const router = useRouter();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [selected, setSelected] = useState<Doc | null>(null);
  const [qa, setQa] = useState<QA[]>([]);
  const [question, setQuestion] = useState("");
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (ready && !token) router.replace("/login");
  }, [ready, token, router]);

  useEffect(() => {
    if (!ready || !token) return;
    api<Doc[]>("/documents/")
      .then(setDocs)
      .catch(() => {});
  }, [ready, token]);

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  function selectDoc(d: Doc) {
    setSelected(d);
    setQa([]);
    setQuestion("");
    setError("");
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const doc = await api<Doc>("/documents/upload", {
        method: "POST",
        body: form,
      });
      setDocs(await api<Doc[]>("/documents/"));
      selectDoc(doc);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function ask() {
    const q = question.trim();
    if (!q || !selected || asking) return;
    setQuestion("");
    setError("");
    setAsking(true);
    try {
      const data = await api<{ answer: string }>(
        `/documents/${selected.id}/chat`,
        { method: "POST", body: JSON.stringify({ question: q }) }
      );
      setQa((list) => [...list, { question: q, answer: data.answer }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="flex h-screen">
      <aside className="hidden w-64 flex-col gap-2 border-r p-4 md:flex">
        <button
          className="rounded border px-2 py-1 text-sm disabled:opacity-50"
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
        >
          {uploading ? "Uploading..." : "+ Upload document"}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.docx,.doc,.txt"
          className="hidden"
          onChange={onUpload}
        />
        <div className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {docs.length === 0 && (
            <p className="text-sm opacity-60">No documents yet.</p>
          )}
          {docs.map((d) => (
            <button
              key={d.id}
              onClick={() => selectDoc(d)}
              className={`w-full truncate rounded px-2 py-2 text-left text-sm ${
                d.id === selected?.id
                  ? "bg-gray-200 text-black"
                  : "hover:bg-gray-100 hover:text-black"
              }`}
            >
              {d.filename}
            </button>
          ))}
        </div>
      </aside>

      <main className="mx-auto flex h-screen max-w-2xl flex-1 flex-col gap-4 p-8">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">Documents</h1>
          <Link href="/voice" className="rounded border px-2 py-1 text-sm">
            Voice
          </Link>
          {token && (
            <button className="rounded border px-2 py-1 text-sm" onClick={onLogout}>
              Log out
            </button>
          )}
        </div>

        {uploading && (
          <p className="text-sm opacity-60">
            Uploading and summarizing (this can take a minute on CPU)...
          </p>
        )}

        {selected ? (
          <>
            <div className="rounded border p-3 text-sm">
              <p className="font-semibold">{selected.filename}</p>
              <p className="opacity-60">Status: {selected.status}</p>
              <p className="mt-2">{selected.summary ?? "No summary available."}</p>
            </div>

            <div className="flex flex-1 flex-col gap-2 overflow-y-auto rounded border p-3">
              {qa.length === 0 && (
                <p className="text-sm opacity-60">
                  Ask a question about this document.
                </p>
              )}
              {qa.map((item, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <div className="max-w-[80%] self-end rounded-lg bg-blue-600 px-3 py-2 text-sm text-white">
                    {item.question}
                  </div>
                  <div className="max-w-[80%] self-start whitespace-pre-wrap rounded-lg bg-gray-200 px-3 py-2 text-sm text-black">
                    {item.answer}
                  </div>
                </div>
              ))}
              {asking && (
                <div className="self-start text-sm opacity-60">Thinking...</div>
              )}
            </div>

            <div className="flex gap-2">
              <input
                className="flex-1 rounded border p-2 text-black"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && ask()}
                placeholder="Ask about this document"
                disabled={asking}
              />
              <button
                className="rounded bg-blue-600 px-3 text-white disabled:opacity-50"
                onClick={ask}
                disabled={asking || !question.trim()}
              >
                Ask
              </button>
            </div>
          </>
        ) : (
          <p className="text-sm opacity-60">
            Select a document on the left, or upload a new one.
          </p>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}
      </main>
    </div>
  );
}
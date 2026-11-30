"use client";

import React, { useEffect, useState } from "react";
import { Megaphone, Plus, Trash2, Loader2, Clock } from "lucide-react";
import {
  getHackathonAnnouncementsAction,
  adminCreateHackathonAnnouncementAction,
  adminDeleteHackathonAnnouncementAction,
  HackathonAnnouncement,
  AnnouncementPriority,
} from "@/app/actions/hackathon-announcements";

export function HackathonAnnouncementsPanel() {
  const [announcements, setAnnouncements] = useState<HackathonAnnouncement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<AnnouncementPriority>("general");
  const [error, setError] = useState<string | null>(null);

  const loadAnnouncements = async () => {
    setIsLoading(true);
    try {
      const res = await getHackathonAnnouncementsAction();
      if (res.success) {
        setAnnouncements(res.announcements);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await adminCreateHackathonAnnouncementAction({
        title: title.trim(),
        message: message.trim(),
        priority,
      });
      if (res.success && res.announcement) {
        setAnnouncements((prev) => [res.announcement!, ...prev]);
        setTitle("");
        setMessage("");
        setPriority("general");
      } else {
        setError(res.error || "Failed to post announcement.");
      }
    } catch {
      setError("Network error posting announcement.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await adminDeleteHackathonAnnouncementAction(id);
    if (res.success) {
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-neutral-200/90 shadow-2xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-4">
        <div>
          <h3 className="text-base font-bold text-pine flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-spring" />
            Contestant Announcements
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Post updates, pitch schedules, or urgent notices directly to the Contestant Dashboard.
          </p>
        </div>
        <span className="text-[11px] font-mono text-neutral-500 bg-neutral-100 px-2.5 py-1 rounded-full self-start sm:self-auto">
          {announcements.length} Posted
        </span>
      </div>

      <form onSubmit={handleCreate} className="space-y-3 bg-neutral-50/70 p-4 rounded-xl border border-neutral-200/80">
        {error && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Announcement title (e.g. Pitch Order & Stage Call)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-2 h-10 px-3.5 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-pine focus:outline-none focus:ring-2 focus:ring-pine/15"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
            className="h-10 px-3 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-pine focus:outline-none focus:ring-2 focus:ring-pine/15"
          >
            <option value="general">General Update</option>
            <option value="important">Important Notice</option>
            <option value="schedule">Schedule Update</option>
          </select>
        </div>
        <textarea
          rows={3}
          required
          placeholder="Write the announcement details for hackathon contestants..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full p-3.5 rounded-xl border border-neutral-200 bg-white text-xs text-pine focus:outline-none focus:ring-2 focus:ring-pine/15 resize-none"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || !title.trim() || !message.trim()}
            className="px-4 py-2 rounded-xl bg-pine hover:bg-pine/90 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Post Announcement</span>
          </button>
        </div>
      </form>

      {isLoading ? (
        <div className="py-6 text-center text-xs text-neutral-500">Loading announcements...</div>
      ) : announcements.length === 0 ? (
        <div className="py-6 text-center text-xs text-neutral-400">
          No announcements posted yet.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {announcements.map((ann) => (
            <div
              key={ann.id}
              className="p-3.5 rounded-xl border border-neutral-200 bg-white flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      ann.priority === "important"
                        ? "bg-red-100 text-red-800"
                        : ann.priority === "schedule"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-pine/10 text-pine"
                    }`}
                  >
                    {ann.priority}
                  </span>
                  <span className="font-bold text-xs text-pine truncate">{ann.title}</span>
                  <span className="text-[10px] font-mono text-neutral-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(ann.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 whitespace-pre-line">{ann.message}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(ann.id)}
                title="Delete announcement"
                className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer flex-shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

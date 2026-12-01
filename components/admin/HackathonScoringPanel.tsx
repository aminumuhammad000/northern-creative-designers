"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  Award,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Globe,
  Lock,
  UserCheck,
} from "lucide-react";
import { AdminHackathonTeam } from "@/app/actions/admin";
import {
  adminSaveJuryScoreAction,
  adminGetJuryAndWeightedResultsAction,
  adminPublishOfficialResultsAction,
  JuryTeamSummary,
} from "@/app/actions/voting";

interface HackathonScoringPanelProps {
  teams: AdminHackathonTeam[];
  hackathonId: string;
  resultsPublished: boolean;
  onUpdated?: () => void;
}

export function HackathonScoringPanel({
  teams,
  hackathonId,
  resultsPublished: initialPublished,
  onUpdated,
}: HackathonScoringPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [summaries, setSummaries] = useState<JuryTeamSummary[]>([]);
  const [resultsPublished, setResultsPublished] = useState(initialPublished);
  const [loadingScores, setLoadingScores] = useState(true);

  const [selectedTeam, setSelectedTeam] = useState<AdminHackathonTeam | null>(null);
  const [judgeName, setJudgeName] = useState("Admin Jury");
  const [cultural, setCultural] = useState<number>(20);
  const [problem, setProblem] = useState<number>(20);
  const [craft, setCraft] = useState<number>(20);
  const [presentation, setPresentation] = useState<number>(20);
  const [feedback, setFeedback] = useState("");
  const [scoreStatus, setScoreStatus] = useState<"locked" | "draft">("locked");

  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchScores = async () => {
    setLoadingScores(true);
    try {
      const res = await adminGetJuryAndWeightedResultsAction();
      if (res.success) {
        setSummaries(res.summaries);
        setResultsPublished(res.resultsPublished);
      }
    } catch (err) {
      console.error("Failed to load jury summaries:", err);
    } finally {
      setLoadingScores(false);
    }
  };

  useEffect(() => {
    fetchScores();
  }, []);

  useEffect(() => {
    setResultsPublished(initialPublished);
  }, [initialPublished]);

  const summaryMap = useMemo(() => {
    const map = new Map<string, JuryTeamSummary>();
    summaries.forEach((s) => map.set(s.team_id, s));
    return map;
  }, [summaries]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teams.filter((t) => {
      if (statusFilter === "shortlisted") {
        if (!["shortlisted", "stage_finalist", "winner"].includes(t.status)) return false;
      } else if (statusFilter !== "all" && t.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.lead_name.toLowerCase().includes(q) ||
        t.team_name.toLowerCase().includes(q) ||
        t.lead_email.toLowerCase().includes(q) ||
        t.track.toLowerCase().includes(q)
      );
    });
  }, [teams, searchQuery, statusFilter]);

  const handleSelectTeam = (team: AdminHackathonTeam) => {
    setSelectedTeam(team);
    setBanner(null);
    const existing = summaryMap.get(team.id);
    const adminEval = existing?.scores.find(
      (s) => s.judge_name.toLowerCase() === judgeName.trim().toLowerCase()
    ) || existing?.scores[0];

    if (adminEval) {
      setJudgeName(adminEval.judge_name);
      setCultural(adminEval.cultural_semiotics);
      setProblem(adminEval.problem_solution);
      setCraft(adminEval.craft_execution);
      setPresentation(adminEval.presentation);
      setFeedback(adminEval.feedback || "");
      setScoreStatus(adminEval.status === "draft" ? "draft" : "locked");
    } else {
      setJudgeName("Admin Jury");
      setCultural(20);
      setProblem(20);
      setCraft(20);
      setPresentation(20);
      setFeedback("");
      setScoreStatus("locked");
    }
  };

  const totalScore = Number(
    (
      Math.min(25, Math.max(0, Number(cultural) || 0)) +
      Math.min(25, Math.max(0, Number(problem) || 0)) +
      Math.min(25, Math.max(0, Number(craft) || 0)) +
      Math.min(25, Math.max(0, Number(presentation) || 0))
    ).toFixed(2)
  );

  const handleSaveScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeam) return;
    setIsSaving(true);
    setBanner(null);

    try {
      const res = await adminSaveJuryScoreAction({
        hackathon_id: hackathonId,
        team_id: selectedTeam.id,
        judge_name: judgeName.trim() || "Admin Jury",
        cultural_semiotics: cultural,
        problem_solution: problem,
        craft_execution: craft,
        presentation: presentation,
        feedback,
        status: scoreStatus,
      });

      if (res.success) {
        setBanner({
          type: "success",
          text:
            res.message ||
            `Score ${totalScore}/100 assigned to ${selectedTeam.lead_name}.`,
        });
        await fetchScores();
        onUpdated?.();
      } else {
        setBanner({
          type: "error",
          text: res.error || "Failed to save score.",
        });
      }
    } catch {
      setBanner({
        type: "error",
        text: "Unexpected error saving participant score.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    setIsPublishing(true);
    setBanner(null);
    try {
      const res = await adminPublishOfficialResultsAction(!resultsPublished);
      if (res.success) {
        setResultsPublished(!resultsPublished);
        setBanner({
          type: "success",
          text: res.message || "Publication status updated.",
        });
        await fetchScores();
        onUpdated?.();
      } else {
        setBanner({
          type: "error",
          text: res.error || "Failed to update publication status.",
        });
      }
    } catch {
      setBanner({
        type: "error",
        text: "Unexpected error updating publication status.",
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const selectedSummary = selectedTeam ? summaryMap.get(selectedTeam.id) : undefined;

  return (
    <div className="space-y-5">
      {/* Top Operations Card */}
      <div className="p-6 rounded-2xl bg-white border border-neutral-200/90 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-pine text-spring">
              Jury &amp; Admin Evaluation
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                resultsPublished
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {resultsPublished ? "Results Published" : "Provisional / Unpublished"}
            </span>
          </div>
          <h3 className="text-lg font-bold text-pine">
            Search Participant &amp; Assign Score
          </h3>
          <p className="text-xs text-neutral-500">
            Scores assigned here update the participant&apos;s dashboard, judge standings, and the 70/30 leaderboard.
          </p>
        </div>

        <button
          type="button"
          onClick={handleTogglePublish}
          disabled={isPublishing}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider shadow-xs flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
            resultsPublished
              ? "bg-neutral-200 hover:bg-neutral-300 text-neutral-800"
              : "bg-pine hover:bg-[#042810] text-spring"
          }`}
        >
          {isPublishing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : resultsPublished ? (
            <Lock className="w-3.5 h-3.5" />
          ) : (
            <Globe className="w-3.5 h-3.5" />
          )}
          <span>
            {resultsPublished ? "Unpublish Results" : "Publish Results to Leaderboard"}
          </span>
        </button>
      </div>

      {banner && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-xs sm:text-sm font-semibold ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Search & Participant List */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200/90 shadow-2xs overflow-hidden flex flex-col">
          <div className="p-4 border-b border-neutral-100 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search participant by name, team, email, or track..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white text-xs font-medium text-pine focus:outline-none focus:ring-2 focus:ring-pine/20 focus:border-pine"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-neutral-200 bg-neutral-50 text-xs font-bold text-pine focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="shortlisted">Shortlisted Only</option>
              <option value="applied">Applied Only</option>
            </select>
          </div>

          <div className="divide-y divide-neutral-100 max-h-[580px] overflow-y-auto">
            {loadingScores && teams.length === 0 ? (
              <div className="p-10 text-center text-xs text-neutral-500">
                <Loader2 className="w-6 h-6 animate-spin text-pine mx-auto mb-2" />
                Loading participants...
              </div>
            ) : filteredTeams.length === 0 ? (
              <div className="p-10 text-center text-xs text-neutral-500">
                No hackathon participants match your search.
              </div>
            ) : (
              filteredTeams.map((team) => {
                const s = summaryMap.get(team.id);
                const isSelected = selectedTeam?.id === team.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => handleSelectTeam(team)}
                    className={`w-full text-left p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-pine/5 border-l-4 border-l-pine"
                        : "hover:bg-neutral-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-pine truncate">
                          {team.lead_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            ["shortlisted", "stage_finalist", "winner"].includes(team.status)
                              ? "bg-emerald-100 text-emerald-800"
                              : team.status === "rejected"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {team.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                        {team.track} • {team.lead_email}
                      </p>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <div className="font-mono font-black text-sm text-pine">
                        {s ? `${s.avg_jury_score.toFixed(1)}` : "0.0"}{" "}
                        <span className="text-[10px] font-normal text-neutral-400">/ 100</span>
                      </div>
                      <div className="text-[10px] font-mono text-neutral-400">
                        {s?.judge_count || 0} {s?.judge_count === 1 ? "score" : "scores"} •{" "}
                        {s?.audience_votes || 0} votes
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Assign Score Form */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-6">
          {!selectedTeam ? (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center space-y-3 text-neutral-500">
              <div className="w-12 h-12 rounded-2xl bg-pine/10 text-pine flex items-center justify-center">
                <Award className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-pine text-sm">Select a Participant</h4>
              <p className="text-xs max-w-xs">
                Search and click on any hackathon participant on the left to assign or update their rubric score.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSaveScore} className="space-y-4">
              <div className="pb-3 border-b border-neutral-100 flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-spring bg-pine px-2 py-0.5 rounded-full">
                    Scoring Target
                  </span>
                  <h4 className="font-black text-pine text-base mt-1.5">
                    {selectedTeam.lead_name}
                  </h4>
                  <p className="text-xs text-neutral-500">
                    {selectedTeam.track} • {selectedTeam.lead_email}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono uppercase text-neutral-400 block">
                    Total Score
                  </span>
                  <span className="text-2xl font-black font-mono text-pine">
                    {totalScore}
                    <span className="text-xs font-normal text-neutral-400">/100</span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-pine mb-1">
                    Evaluator / Judge Name
                  </label>
                  <input
                    type="text"
                    required
                    value={judgeName}
                    onChange={(e) => setJudgeName(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-neutral-200 text-xs font-semibold text-pine focus:outline-none focus:ring-2 focus:ring-pine/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-pine mb-1">
                    Evaluation Status
                  </label>
                  <select
                    value={scoreStatus}
                    onChange={(e) => setScoreStatus(e.target.value as "locked" | "draft")}
                    className="w-full h-9 px-3 rounded-xl border border-neutral-200 text-xs font-semibold text-pine focus:outline-none"
                  >
                    <option value="locked">Locked (Official)</option>
                    <option value="draft">Draft (Provisional)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Cultural Semiotics (0–25)", val: cultural, set: setCultural },
                  { label: "Problem & Solution (0–25)", val: problem, set: setProblem },
                  { label: "Craft & Execution (0–25)", val: craft, set: setCraft },
                  { label: "Presentation (0–25)", val: presentation, set: setPresentation },
                ].map((item) => (
                  <div key={item.label} className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80">
                    <label className="block text-[10px] font-mono font-bold text-neutral-600 uppercase mb-1">
                      {item.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={25}
                      step="0.5"
                      value={item.val}
                      onChange={(e) =>
                        item.set(Math.min(25, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 bg-white font-mono font-bold text-sm text-pine focus:outline-none focus:ring-2 focus:ring-pine/20"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-pine mb-1">
                  Feedback / Remarks (Visible on Participant Dashboard)
                </label>
                <textarea
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Optional judge notes or feedback for the participant..."
                  className="w-full p-3 rounded-xl border border-neutral-200 text-xs text-pine focus:outline-none focus:ring-2 focus:ring-pine/20"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-3 rounded-xl bg-pine hover:bg-[#042810] text-spring font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{isSaving ? "Saving Score..." : "Save Participant Score"}</span>
              </button>

              {selectedSummary && selectedSummary.scores.length > 0 && (
                <div className="pt-3 border-t border-neutral-100 space-y-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
                    <UserCheck className="w-3 h-3" />
                    Recorded Evaluations ({selectedSummary.scores.length})
                  </span>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {selectedSummary.scores.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setJudgeName(sc.judge_name);
                          setCultural(sc.cultural_semiotics);
                          setProblem(sc.problem_solution);
                          setCraft(sc.craft_execution);
                          setPresentation(sc.presentation);
                          setFeedback(sc.feedback || "");
                          setScoreStatus(sc.status === "draft" ? "draft" : "locked");
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200/70 flex items-center justify-between text-xs cursor-pointer"
                      >
                        <span className="font-bold text-pine truncate">
                          {sc.judge_name}{" "}
                          <span className="text-[10px] font-normal text-neutral-500">
                            ({sc.status})
                          </span>
                        </span>
                        <span className="font-mono font-black text-pine">
                          {sc.total_score}/100
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

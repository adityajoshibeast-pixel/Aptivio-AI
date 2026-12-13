"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Compass, Loader2, RefreshCw } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { useAuth } from "@/hooks/useAuth";
import {
  CAREER_PATHS,
  PROFICIENCY_LEVELS,
  computeOverallProgress,
  getGapActions,
  getLearningRecommendations,
  matchPath,
  normalizeSkillName,
  type ProficiencyLevel,
  type SkillType,
} from "@/lib/career-paths/catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

interface NormalizedUserSkill {
  normalized_skill_name: string;
  skill_type: SkillType;
  proficiency_level: ProficiencyLevel;
}

type UserSkillApiRecord = {
  normalized_skill_name?: string | null;
  skill_type?: string | null;
  proficiency_level?: string | null;
};

function sanitizeUserSkills(raw: unknown): NormalizedUserSkill[] {
  if (!Array.isArray(raw)) return [];
  const validLevels = new Set<string>(PROFICIENCY_LEVELS);
  const result: NormalizedUserSkill[] = [];

  for (const item of raw as UserSkillApiRecord[]) {
    if (!item || typeof item !== "object") continue;
    const rawName = typeof item.normalized_skill_name === "string" ? item.normalized_skill_name : "";
    const normalizedName = normalizeSkillName(rawName);
    if (!normalizedName) continue;

    const skillType: SkillType =
      item.skill_type === "Strength" || item.skill_type === "Interested"
        ? item.skill_type
        : "Interested";
    const proficiency: ProficiencyLevel =
      typeof item.proficiency_level === "string" && validLevels.has(item.proficiency_level)
        ? (item.proficiency_level as ProficiencyLevel)
        : "Beginner";

    result.push({
      normalized_skill_name: normalizedName,
      skill_type: skillType,
      proficiency_level: proficiency,
    });
  }

  return result;
}

export function CareerPaths() {
  const { user } = useAuth();
  const [userSkills, setUserSkills] = useState<NormalizedUserSkill[]>([]);
  const [loadingSkills, setLoadingSkills] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [addingSkill, setAddingSkill] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadUserSkills = useCallback(async () => {
    setLoadingSkills(true);
    setLoadError(null);
    try {
      const result = await authorizedFetch<{ skills?: UserSkillApiRecord[] }>("/api/user-skills");
      setUserSkills(sanitizeUserSkills(result?.skills));
    } catch (err) {
      setLoadError(
        err instanceof ApiError ? err.message : "Failed to load your saved skills."
      );
      setUserSkills([]);
    } finally {
      setLoadingSkills(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadUserSkills();
  }, [user, loadUserSkills]);

  // Derived synchronously from userSkills so careerPathResults can never be stale or undefined.
  const overallProgress = useMemo(() => computeOverallProgress(userSkills), [userSkills]);

  const careerPathResults = useMemo(() => {
    const allActions = getGapActions(userSkills);
    return new Map(
      CAREER_PATHS.map((path) => {
        const match = matchPath(userSkills, path);
        const recommendations = getLearningRecommendations(userSkills, path);
        const actions = allActions.filter((a) =>
          (path.requiredSkills as readonly string[]).includes(a.skill)
        );
        return [path.id, { match, recommendations, actions }] as const;
      })
    );
  }, [userSkills]);

  const addMissingSkill = async (
    skillName: string,
    proficiency: ProficiencyLevel = "Beginner"
  ) => {
    const normalizedName = normalizeSkillName(skillName);
    if (!normalizedName) return;
    setAddingSkill(normalizedName);
    setActionError(null);

    try {
      await authorizedFetch("/api/user-skills", {
        method: "POST",
        body: JSON.stringify({
          customSkillName: normalizedName,
          proficiencyLevel: proficiency,
          skillType: "Interested",
          yearsOfExperience: null,
        }),
      });
      await loadUserSkills();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Skill already exists — refresh cleanly.
        await loadUserSkills();
      } else {
        setActionError(
          err instanceof ApiError ? err.message : "Unable to add this skill right now."
        );
      }
    } finally {
      setAddingSkill(null);
    }
  };

  if (!user) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8 text-sm text-slate-500">
        Sign in to explore career paths.
      </div>
    );
  }

  if (loadingSkills) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8 text-sm text-slate-500">
        <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-[#7557E8]" />
        Loading career insights...
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-xl rounded-xl border border-red-200 bg-red-50 p-6 text-center"
      >
        <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
        <h2 className="mt-3 text-base font-semibold text-red-900">
          Unable to load Career Paths
        </h2>
        <p className="mt-1 text-sm text-red-700">{loadError}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadUserSkills()}
          className="mt-4 gap-1.5"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </Button>
      </div>
    );
  }

  if (userSkills.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <Compass className="mx-auto h-10 w-10 text-[#7557E8]" />
        <h2 className="mt-3 text-lg font-semibold text-[#172554]">
          Add your skills to unlock Career Paths
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
          Save your strengths and areas of interest in My Skills to see personalized
          readiness scores and skill-gap recommendations.
        </p>
        <Button variant="violet" asChild className="mt-5">
          <Link href="/skills">Manage Skills</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Overall progress summary */}
      <Card>
        <CardHeader>
          <CardTitle>Career Readiness</CardTitle>
          <CardDescription>
            How your saved skills align with curated career paths.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={overallProgress.averageReadiness} />
          <div className="mt-2 text-sm text-slate-500">
            {overallProgress.pathsMatched} of {overallProgress.totalPaths} paths show 60%+ readiness
          </div>
        </CardContent>
      </Card>

      {/* Career path cards grid */}
      <div className="grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {CAREER_PATHS.map((path) => {
          const result = careerPathResults.get(path.id);
          if (!result) return null;

          return (
            <Card key={path.id} className="flex min-w-0 flex-col hover:shadow-soft">
              <CardHeader className="pb-3">
                <CardTitle className="text-base text-[#172554]">{path.title}</CardTitle>
                <CardDescription className="text-xs">{path.headline}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3 text-xs">
                <div>
                  <Progress value={result.match.readiness} className="mb-1.5" />
                  <div className="text-slate-500">Readiness: {result.match.readiness}%</div>
                </div>

                <div>
                  <p className="mb-1 font-medium text-slate-700">Strengths</p>
                  {result.match.strengths.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {result.match.strengths.map((s) => (
                        <Badge key={s.normalized_skill_name} variant="success" className="text-[10px]">
                          {s.normalized_skill_name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400">None</span>
                  )}
                </div>

                <div>
                  <p className="mb-1 font-medium text-slate-700">Areas of interest</p>
                  {result.match.interested.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {result.match.interested.map((s) => (
                        <Badge key={s.normalized_skill_name} variant="sky" className="text-[10px]">
                          {s.normalized_skill_name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400">None</span>
                  )}
                </div>

                <div>
                  <p className="mb-1 font-medium text-slate-700">Gaps (skills to add)</p>
                  {result.match.gaps.length > 0 ? (
                    <div className="space-y-1.5">
                      {result.match.gaps.map((gap) => (
                        <div key={gap} className="flex items-center gap-2">
                          <Badge variant="secondary" className="min-w-0 flex-1 truncate text-[10px]">
                            {gap}
                          </Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={addingSkill === gap}
                            onClick={() => void addMissingSkill(gap, "Beginner")}
                            className="h-7 shrink-0 px-2.5 text-[10px]"
                          >
                            {addingSkill === gap ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              "Add"
                            )}
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400">None</span>
                  )}
                </div>

                <div className="mt-auto border-t border-slate-100 pt-2.5">
                  <p className="mb-1 font-medium text-slate-700">Learning recommendations</p>
                  {result.recommendations.length > 0 ? (
                    <div className="space-y-1">
                      {result.recommendations.slice(0, 3).map((rec) => (
                        <div key={rec.skill}>
                          <Link
                            href={rec.url}
                            className="text-[#0284C7] hover:underline break-words [overflow-wrap:anywhere]"
                          >
                            {rec.skill}: {rec.description}
                          </Link>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400">No specific recommendations</span>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Brain,
  CheckCircle2,
  Loader2,
  Palette,
} from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { useAuth } from "@/hooks/useAuth";
import {
  PROFICIENCY_LEVELS,
  SkillType,
  normalizeSkillName,
  CAREER_PATHS,
  matchPath,
  getLearningRecommendations,
  computeOverallProgress,
  getGapActions,
} from "@/lib/career-paths/catalog";
import { AGE_RANGES, COUNTRIES } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useParams } from "next/navigation";

export function CareerPaths() {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab");
  const { user, isEmailVerified } = useAuth();

  const [userSkills, setUserSkills] = useState<Array<{
    normalized_skill_name: string;
    skill_type: SkillType;
    proficiency_level: "Beginner" | "Intermediate" | "Advanced" | "Expert";
  }>>([]);
  const [loadingSkills, setLoadingSkills] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [careerPathResults, setCareerPathResults] = useState<Map<string, {
    match: ReturnType<typeof matchPath>;
    recommendations: Array<{ skill: string; url: string; description: string }>;
    actions: Array<{
      skill: string;
      pathId: string;
      pathTitle: string;
      suggestedProficiency: "Beginner" | "Intermediate" | "Advanced" | "Expert";
    }>;
  }>>(new Map());
  const [overallProgress, setOverallProgress] = useState({
    averageReadiness: 0,
    pathsMatched: 0,
    totalPaths: CAREER_PATHS.length,
  });
  const [loadingOverall, setLoadingOverall] = useState(true);

  // Load user skills from API
  useEffect(() => {
    loadUserSkills();
  }, []);

  const loadUserSkills = async () => {
    setLoadingSkills(true);
    setLoadError(null);
    try {
      const result = await authorizedFetch<{ skills: UserSkillRecord[] }>("/api/user-skills");
      const normalized = result.skills.map((skill) => ({
        normalized_skill_name: skill.normalized_skill_name,
        skill_type: skill.skill_type as SkillType,
        proficiency_level: skill.proficiency_level as "Beginner" | "Intermediate" | "Advanced" | "Expert",
      }));
      setUserSkills(normalized);
    } catch (err) {
      setLoadError("Failed to load user skills.");
    } finally {
      setLoadingSkills(false);
      // Also compute progress after skills are loaded
      computeProgress();
    }
  };

  // Compute overall progress and per-path results
  const computeProgress = async () => {
    if (userSkills.length === 0) {
      setOverallProgress({
        averageReadiness: 0,
        pathsMatched: 0,
        totalPaths: CAREER_PATHS.length,
      });
      setCareerPathResults(new Map());
      setLoadingOverall(false);
      return;
    }

    // Compute overall progress
    const overall = computeOverallProgress(userSkills);
    setOverallProgress({
      averageReadiness: overall.averageReadiness,
      pathsMatched: overall.pathsMatched,
      totalPaths: overall.totalPaths,
    });

    // Compute per-path results
    const results = new Map<string, {
      match: ReturnType<typeof matchPath>;
      recommendations: Array<{ skill: string; url: string; description: string }>;
      actions: Array<{
        skill: string;
        pathId: string;
        pathTitle: string;
        suggestedProficiency: "Beginner" | "Intermediate" | "Advanced" | "Expert";
      }>;
    }>();

    for (const path of CAREER_PATHS) {
      const match = matchPath(userSkills, path);
      const recommendations = getLearningRecommendations(userSkills, path);
      const allActions = getGapActions(userSkills);

      // Filter actions to only those required by this path
      const pathActions = allActions.filter((a) =>
        (path.requiredSkills as readonly string[]).includes(a.skill)
      );

      results.set(path.id, {
        match,
        recommendations,
        actions: pathActions,
      });
    }

    setCareerPathResults(results);
    setLoadingOverall(false);
  };

  // Add a missing skill via POST /api/user-skills
  const addMissingSkill = async (skillName: string, proficiency: "Beginner" | "Intermediate" | "Advanced" | "Expert" = "Beginner") => {
    setLoadingOverall(true); // show loading during add

    try {
      const res = await authorizedFetch("/api/user-skills", {
        method: "POST",
        body: JSON.stringify({
          customSkillName: normalizeSkillName(skillName),
          proficiencyLevel: proficiency,
          skillType: "Interested",
          yearsOfExperience: null,
        }),
      });

      // Refresh skills after add
      const refreshed = await authorizedFetch<{ skills: UserSkillRecord[] }>("/api/user-skills");
      const normalized = refreshed.skills.map((skill) => ({
        normalized_skill_name: skill.normalized_skill_name,
        skill_type: skill.skill_type as SkillType,
        proficiency_level: skill.proficiency_level as "Beginner" | "Intermediate" | "Advanced" | "Expert",
      }));
      setUserSkills(normalized);

      // Recompute progress
      await computeProgress();

      // Show success feedback
      window.setTimeout(() => {
        // Could show a toast/snackbar here
      }, 1500);
    } catch (err: any) {
      console.error("Failed to add skill:", err);
      // Handle 409 duplicate
      if (err instanceof ApiError && err.status === 409) {
        // Skill already exists, just refresh
        const refreshed = await authorizedFetch<{ skills: UserSkillRecord[] }>("/api/user-skills");
        const normalized = refreshed.skills.map((skill) => ({
          normalized_skill_name: skill.normalized_skill_name,
          skill_type: skill.skill_type as SkillType,
          proficiency_level: skill.proficiency_level as "Beginner" | "Intermediate" | "Advanced" | "Expert",
        }));
        setUserSkills(normalized);
        await computeProgress();
      }
    }
  };

  // If not authenticated, show placeholder
  if (!user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-8 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin mr-3" />
        <p>Sign in to explore career paths.</p>
      </div>
    );
  }

  // If skills are still loading, show spinner
  if (loadingSkills || loadingOverall) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-8 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin mr-3" />
        <p>Loading career insights...</p>
      </div>
    );
  }

  // If no skills, show empty state
  if (userSkills.length === 0) {
    return (
      <div className="p-8 text-center text-slate-500">
        <Loader2 className="mx-auto h-12 w-12 mb-4" />
        <p>Add your skills in the Skills section to get personalized career path insights.</p>
        <Button variant="violet" asChild className="mt-4 gap-1.5">
          <Link href="/skills">Manage Skills</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      {/* Overall progress summary */}
      <Card>
        <CardHeader>
          <CardTitle>Career Readiness</CardTitle>
          <CardDescription>
            How your skills align with common career paths. Add more skills for better matches.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={overallProgress.averageReadiness} />
          <div className="text-sm text-slate-500 mt-2">
            {overallProgress.pathsMatched} of {overallProgress.totalPaths} paths show 60%+ readiness
          </div>
        </CardContent>
      </Card>

      {/* Career path cards grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 mt-6">
        {CAREER_PATHS.map((path) => {
          const result = careerPathResults.get(path.id)!;

          return (
            <Card key={path.id} className="hover:shadow-soft">
              <CardHeader>
                <CardTitle>{path.title}</CardTitle>
                <CardDescription>{path.headline}</CardDescription>
              </CardHeader>
              <CardContent>
                <Progress value={result.match.readiness} className="mb-3" />
                <div className="text-sm text-slate-500 mb-3">
                  Readiness: {result.match.readiness}%
                </div>

                <div className="mb-3">
                  <p className="font-medium text-slate-700">Strengths</p>
                  {result.match.strengths.length > 0
                    ? result.match.strengths.map((s) => (
                        <Badge key={s.normalized_skill_name} variant="success" className="text-[10px] mb-1">
                          {s.normalized_skill_name}
                        </Badge>
                      ))
                    : <span className="text-slate-400 text-xs">None</span>}
                </div>

                <div className="mb-3">
                  <p className="font-medium text-slate-700">Areas of interest</p>
                  {result.match.interested.length > 0
                    ? result.match.interested.map((s) => (
                        <Badge key={s.normalized_skill_name} variant="sky" className="text-[10px] mb-1">
                          {s.normalized_skill_name}
                        </Badge>
                      ))
                    : <span className="text-slate-400 text-xs">None</span>}
                </div>

                <div className="mb-3">
                  <p className="font-medium text-slate-700">Gaps (skills to add)</p>
                  {result.match.gaps.length > 0
                    ? result.match.gaps.map((gap) => (
                        <div key={gap} className="flex items-center gap-2 text-xs mt-1">
                          <Badge variant="secondary" className="flex-1">
                            {gap}
                          </Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => addMissingSkill(gap, "Beginner")}
                            className="px-2 py-1 text-[10px]"
                          >
                            Add
                          </Button>
                        </div>
                      ))
                    : <span className="text-slate-400 text-xs">None</span>}
                </div>

                <div>
                  <p className="font-medium text-slate-700 mt-2">Learning recommendations</p>
                  {result.recommendations.length > 0
                    ? result.recommendations.slice(0, 3).map((rec) => (
                        <div key={rec.skill} className="text-xs mt-1">
                          <a href={rec.url} target="_blank" rel="noopener" className="text-[#0284C7] hover:underline">
                            {rec.skill}: {rec.description}
                          </a>
                        </div>
                      ))
                    : <span className="text-slate-400 text-xs">No specific recommendations</span>}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// Type for user skill records from API
type UserSkillRecord = {
  normalized_skill_name: string;
  skill_type: string;
  proficiency_level: string;
};
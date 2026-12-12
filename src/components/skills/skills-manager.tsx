"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { authorizedFetch, ApiError } from "@/lib/api-client";
import {
  PROFICIENCY_LEVELS,
  SKILL_TYPES,
  type ProficiencyLevel,
  type SkillType,
} from "@/lib/validations/skill";
import type {
  CatalogueSkill,
  SkillCategory,
  UserSkillRecord,
} from "@/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function SkillsManager() {
  // Saved user skills
  const [userSkills, setUserSkills] = useState<UserSkillRecord[]>([]);
  const [loadingUserSkills, setLoadingUserSkills] = useState(true);
  const [userSkillsError, setUserSkillsError] = useState<string | null>(null);

  // Catalogue search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [catalogueSkills, setCatalogueSkills] = useState<CatalogueSkill[]>([]);
  const [loadingCatalogue, setLoadingCatalogue] = useState(true);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);

  // Add skill state
  const [selectedCatalogueSkill, setSelectedCatalogueSkill] =
    useState<CatalogueSkill | null>(null);
  const [customSkillName, setCustomSkillName] = useState("");
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [proficiencyLevel, setProficiencyLevel] =
    useState<ProficiencyLevel>("Intermediate");
  const [skillType, setSkillType] = useState<SkillType>("Strength");
  const [yearsOfExperience, setYearsOfExperience] = useState("");
  const [savingSkill, setSavingSkill] = useState(false);
  const [addFeedback, setAddFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  // Edit skill modal
  const [editingSkill, setEditingSkill] = useState<UserSkillRecord | null>(
    null
  );
  const [editProficiency, setEditProficiency] =
    useState<ProficiencyLevel>("Intermediate");
  const [editType, setEditType] = useState<SkillType>("Strength");
  const [editYears, setEditYears] = useState("");
  const [updatingSkill, setUpdatingSkill] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete confirmation modal
  const [deletingSkill, setDeletingSkill] = useState<UserSkillRecord | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadUserSkills = useCallback(async () => {
    setLoadingUserSkills(true);
    setUserSkillsError(null);
    try {
      const data = await authorizedFetch<{ skills: UserSkillRecord[] }>(
        "/api/user-skills"
      );
      setUserSkills(data.skills);
    } catch (err) {
      setUserSkillsError(
        err instanceof ApiError ? err.message : "Failed to load saved skills."
      );
    } finally {
      setLoadingUserSkills(false);
    }
  }, []);

  const loadCatalogue = useCallback(async (q: string, category: string) => {
    setLoadingCatalogue(true);
    setCatalogueError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (category && category !== "all") params.set("category", category);

      const data = await authorizedFetch<{
        categories: SkillCategory[];
        skills: CatalogueSkill[];
      }>(`/api/skills?${params.toString()}`);

      setCategories(data.categories);
      setCatalogueSkills(data.skills);
    } catch (err) {
      setCatalogueError(
        err instanceof ApiError
          ? err.message
          : "Failed to load skill catalogue."
      );
    } finally {
      setLoadingCatalogue(false);
    }
  }, []);

  useEffect(() => {
    loadUserSkills();
  }, [loadUserSkills]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadCatalogue(searchQuery, selectedCategory);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery, selectedCategory, loadCatalogue]);

  const savedNormalizedSet = new Set(
    userSkills.map((s) => s.normalized_skill_name)
  );

  const handleSelectCatalogueSkill = (skill: CatalogueSkill) => {
    setIsCustomMode(false);
    setCustomSkillName("");
    setSelectedCatalogueSkill(skill);
    setAddFeedback(null);
  };

  const handleEnableCustomMode = () => {
    setSelectedCatalogueSkill(null);
    setIsCustomMode(true);
    if (searchQuery.trim() && !customSkillName) {
      setCustomSkillName(searchQuery.trim());
    }
    setAddFeedback(null);
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddFeedback(null);

    if (!isCustomMode && !selectedCatalogueSkill) {
      setAddFeedback({
        type: "error",
        message: "Select a skill from the catalogue or switch to Add Custom Skill.",
      });
      return;
    }

    if (isCustomMode && !customSkillName.trim()) {
      setAddFeedback({
        type: "error",
        message: "Please enter a custom skill name.",
      });
      return;
    }

    setSavingSkill(true);
    try {
      const body = isCustomMode
        ? {
            customSkillName: customSkillName.trim(),
            proficiencyLevel,
            skillType,
            yearsOfExperience: yearsOfExperience.trim() || null,
          }
        : {
            skillId: selectedCatalogueSkill!.id,
            proficiencyLevel,
            skillType,
            yearsOfExperience: yearsOfExperience.trim() || null,
          };

      const data = await authorizedFetch<{ skill: UserSkillRecord }>(
        "/api/user-skills",
        {
          method: "POST",
          body: JSON.stringify(body),
        }
      );

      setUserSkills((prev) => [data.skill, ...prev]);
      setSelectedCatalogueSkill(null);
      setCustomSkillName("");
      setIsCustomMode(false);
      setYearsOfExperience("");
      setAddFeedback({
        type: "success",
        message: `"${data.skill.display_name}" added to your skills.`,
      });
    } catch (err) {
      setAddFeedback({
        type: "error",
        message:
          err instanceof ApiError ? err.message : "Failed to save skill.",
      });
    } finally {
      setSavingSkill(false);
    }
  };

  const openEditModal = (skill: UserSkillRecord) => {
    setEditingSkill(skill);
    setEditProficiency(skill.proficiency_level);
    setEditType(skill.skill_type);
    setEditYears(
      skill.years_of_experience !== null && skill.years_of_experience !== undefined
        ? String(skill.years_of_experience)
        : ""
    );
    setEditError(null);
  };

  const handleUpdateSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSkill) return;

    setUpdatingSkill(true);
    setEditError(null);
    try {
      const data = await authorizedFetch<{ skill: UserSkillRecord }>(
        `/api/user-skills/${editingSkill.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            proficiencyLevel: editProficiency,
            skillType: editType,
            yearsOfExperience: editYears.trim() || null,
          }),
        }
      );

      setUserSkills((prev) =>
        prev.map((item) => (item.id === data.skill.id ? data.skill : item))
      );
      setEditingSkill(null);
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : "Failed to update skill."
      );
    } finally {
      setUpdatingSkill(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingSkill) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await authorizedFetch<{ deletedId: string }>(
        `/api/user-skills/${deletingSkill.id}`,
        {
          method: "DELETE",
        }
      );
      setUserSkills((prev) =>
        prev.filter((item) => item.id !== deletingSkill.id)
      );
      setDeletingSkill(null);
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Failed to delete skill."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const strengthsCount = userSkills.filter(
    (s) => s.skill_type === "Strength"
  ).length;
  const interestedCount = userSkills.filter(
    (s) => s.skill_type === "Interested"
  ).length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#172554]">
              My Skills
            </h1>
            <Badge variant="violet">{userSkills.length} Saved</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Search the skill catalogue or add custom skills, set proficiency,
            and distinguish your strengths from areas of interest.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Badge variant="success">{strengthsCount} Strengths</Badge>
          <Badge variant="sky">{interestedCount} Interested</Badge>
        </div>
      </div>

      {/* Top Two-Column Workspace: Search & Add */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Skill Catalogue Search */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle>Skill Catalogue</CardTitle>
                <CardDescription>
                  Search curated skills or filter by category.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleEnableCustomMode}
                className="w-fit gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Custom Skill
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-7">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search skills (e.g. TypeScript, Figma)..."
                  className="pl-9 pr-9"
                  aria-label="Search skills"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="sm:col-span-5">
                <Select
                  value={selectedCategory}
                  onValueChange={setSelectedCategory}
                >
                  <SelectTrigger aria-label="Filter by category">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.slug}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {catalogueError && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{catalogueError}</span>
              </div>
            )}

            {loadingCatalogue ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#7557E8]" />
                Searching skill catalogue...
              </div>
            ) : catalogueSkills.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                <p className="text-sm font-medium text-[#172554]">
                  No matching catalogue skills found
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  You can add &ldquo;{searchQuery || "a new skill"}&rdquo; as a
                  custom skill instead.
                </p>
                <Button
                  type="button"
                  variant="violet"
                  size="sm"
                  onClick={handleEnableCustomMode}
                  className="mt-3 gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add as Custom Skill
                </Button>
              </div>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {catalogueSkills.map((skill) => {
                  const alreadyAdded = savedNormalizedSet.has(
                    skill.normalized_name
                  );
                  const isSelected = selectedCatalogueSkill?.id === skill.id;
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => handleSelectCatalogueSkill(skill)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        alreadyAdded
                          ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-60"
                          : isSelected
                          ? "border-[#7557E8] bg-[#F4F1FE]"
                          : "border-slate-200/80 bg-white hover:border-[#7557E8]/40 hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0 pr-3">
                        <p className="truncate text-sm font-semibold text-[#172554]">
                          {skill.name}
                        </p>
                        {skill.description && (
                          <p className="truncate text-xs text-slate-500">
                            {skill.description}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {skill.category && (
                          <Badge variant="secondary" className="text-[11px]">
                            {skill.category.name}
                          </Badge>
                        )}
                        {alreadyAdded && (
                          <Badge variant="success" className="text-[11px]">
                            Added
                          </Badge>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Add Skill Form */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>
              {isCustomMode ? "Add Custom Skill" : "Add Selected Skill"}
            </CardTitle>
            <CardDescription>
              {isCustomMode
                ? "Enter a skill that isn't listed in the catalogue."
                : "Choose a skill on the left, set your level, and save."}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleAddSkill} className="space-y-4">
              {isCustomMode ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="custom-skill-name">Custom skill name</Label>
                    <button
                      type="button"
                      onClick={() => setIsCustomMode(false)}
                      className="text-xs font-medium text-[#7557E8] hover:underline"
                    >
                      Use catalogue instead
                    </button>
                  </div>
                  <Input
                    id="custom-skill-name"
                    value={customSkillName}
                    onChange={(e) => setCustomSkillName(e.target.value)}
                    placeholder="e.g. Prompt Engineering"
                    maxLength={80}
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Selected catalogue skill</Label>
                  <div className="flex h-10 items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm">
                    {selectedCatalogueSkill ? (
                      <>
                        <span className="font-semibold text-[#172554]">
                          {selectedCatalogueSkill.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedCatalogueSkill(null)}
                          className="text-slate-400 hover:text-slate-700"
                          aria-label="Clear selected skill"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <span className="text-slate-400">
                        Select a skill from the list...
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="proficiency-level">Proficiency level</Label>
                  <Select
                    value={proficiencyLevel}
                    onValueChange={(v) =>
                      setProficiencyLevel(v as ProficiencyLevel)
                    }
                  >
                    <SelectTrigger id="proficiency-level">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROFICIENCY_LEVELS.map((level) => (
                        <SelectItem key={level} value={level}>
                          {level}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="skill-type">Classification</Label>
                  <Select
                    value={skillType}
                    onValueChange={(v) => setSkillType(v as SkillType)}
                  >
                    <SelectTrigger id="skill-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SKILL_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="years-experience">
                  Years of experience{" "}
                  <span className="font-normal text-slate-400">(optional)</span>
                </Label>
                <Input
                  id="years-experience"
                  type="number"
                  min={0}
                  max={60}
                  step="0.5"
                  value={yearsOfExperience}
                  onChange={(e) => setYearsOfExperience(e.target.value)}
                  placeholder="e.g. 2"
                />
              </div>

              {addFeedback && (
                <div
                  role={addFeedback.type === "error" ? "alert" : "status"}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    addFeedback.type === "error"
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {addFeedback.type === "error" ? (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{addFeedback.message}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="violet"
                className="w-full gap-1.5"
                disabled={savingSkill}
              >
                {savingSkill ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving skill...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Save Skill
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Bottom: Saved User Skills */}
      <Card>
        <CardHeader>
          <CardTitle>Saved Skills</CardTitle>
          <CardDescription>
            Your verified skill inventory stored in Aptivio AI.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {userSkillsError && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{userSkillsError}</span>
            </div>
          )}

          {loadingUserSkills ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#7557E8]" />
              Loading your saved skills...
            </div>
          ) : userSkills.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-[#7557E8]" />
              <p className="mt-3 text-sm font-semibold text-[#172554]">
                No skills saved yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Search the catalogue above or add a custom skill to start
                building your skill profile.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {userSkills.map((skill) => (
                <div
                  key={skill.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 transition-colors hover:bg-white hover:shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-[#172554]">
                        {skill.display_name}
                      </h4>
                      <Badge
                        variant={
                          skill.skill_type === "Strength" ? "success" : "sky"
                        }
                        className="shrink-0 text-[11px]"
                      >
                        {skill.skill_type}
                      </Badge>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <Badge variant="secondary" className="text-[11px]">
                        {skill.category_name}
                      </Badge>
                      <Badge variant="violet" className="text-[11px]">
                        {skill.proficiency_level}
                      </Badge>
                      {skill.years_of_experience !== null && (
                        <Badge variant="outline" className="text-[11px]">
                          {skill.years_of_experience}{" "}
                          {Number(skill.years_of_experience) === 1
                            ? "yr"
                            : "yrs"}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-200/70 pt-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(skill)}
                      className="h-8 gap-1 px-2.5 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDeleteError(null);
                        setDeletingSkill(skill);
                      }}
                      className="h-8 gap-1 px-2.5 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Skill Modal */}
      <Dialog
        open={Boolean(editingSkill)}
        onOpenChange={(open) => !open && setEditingSkill(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit {editingSkill?.display_name}</DialogTitle>
            <DialogDescription>
              Update your proficiency level, classification, or experience.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdateSkill} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-proficiency">Proficiency level</Label>
              <Select
                value={editProficiency}
                onValueChange={(v) => setEditProficiency(v as ProficiencyLevel)}
              >
                <SelectTrigger id="edit-proficiency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROFICIENCY_LEVELS.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-type">Classification</Label>
              <Select
                value={editType}
                onValueChange={(v) => setEditType(v as SkillType)}
              >
                <SelectTrigger id="edit-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SKILL_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-years">Years of experience (optional)</Label>
              <Input
                id="edit-years"
                type="number"
                min={0}
                max={60}
                step="0.5"
                value={editYears}
                onChange={(e) => setEditYears(e.target.value)}
              />
            </div>

            {editError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {editError}
              </p>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingSkill(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="violet"
                disabled={updatingSkill}
              >
                {updatingSkill ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(deletingSkill)}
        onOpenChange={(open) => !open && setDeletingSkill(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Skill</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove{" "}
              <span className="font-semibold text-[#172554]">
                {deletingSkill?.display_name}
              </span>{" "}
              from your skill profile? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {deleteError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {deleteError}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingSkill(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Skill"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

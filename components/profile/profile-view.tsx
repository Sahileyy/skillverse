"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth, AuthUser } from "@/components/auth/auth-context";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import { ProfileUpdateInput } from "@/lib/validations/profile";
import { MySessions } from "@/components/mentor/booking-requests";
import { getBadgeForXp, getNextBadge } from "@/lib/badges";
import type { GroqSkillValidation } from "@/lib/groq";
import { Sparkles, Award, Megaphone, Zap } from "@/components/ui/icons";

type ProfileEditFormProps = {
  user: AuthUser;
  onSave: (data: ProfileUpdateInput) => Promise<void>;
  onCancel: () => void;
  isSaving: boolean;
};

function ProfileEditForm({ user, onSave, onCancel, isSaving }: ProfileEditFormProps) {
  const role = user.role;
  const [name, setName] = useState(user.name || "");
  const [education, setEducation] = useState(user.profile?.education || "");
  const [headline, setHeadline] = useState(user.profile?.headline || "");
  const [bio, setBio] = useState(user.profile?.bio || "");
  const [skills, setSkills] = useState<string[]>(user.profile?.skills || []);
  const [skillsInput, setSkillsInput] = useState("");
  const [interests, setInterests] = useState<string[]>(user.profile?.interests || []);
  const [interestsInput, setInterestsInput] = useState("");
  const [careerGoal, setCareerGoal] = useState(user.profile?.careerGoal || "");
  const [image, setImage] = useState(user.image || "");
  const [githubUrl, setGithubUrl] = useState(user.profile?.githubUrl || "");
  const [linkedinUrl, setLinkedinUrl] = useState(user.profile?.linkedinUrl || "");

  const handleAddSkill = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = skillsInput.trim().replace(/^,+|,+$/g, "");
      if (val && !skills.includes(val)) {
        setSkills((prev) => [...prev, val]);
        setSkillsInput("");
      }
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const handleAddInterest = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = interestsInput.trim().replace(/^,+|,+$/g, "");
      if (val && !interests.includes(val)) {
        setInterests((prev) => [...prev, val]);
        setInterestsInput("");
      }
    }
  };

  const handleRemoveInterest = (interestToRemove: string) => {
    setInterests((prev) => prev.filter((i) => i !== interestToRemove));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalSkills = [...skills];
    const skillTrim = skillsInput.trim().replace(/^,+|,+$/g, "");
    if (skillTrim && !finalSkills.includes(skillTrim)) {
      finalSkills.push(skillTrim);
    }

    const finalInterests = [...interests];
    const interestTrim = interestsInput.trim().replace(/^,+|,+$/g, "");
    if (interestTrim && !finalInterests.includes(interestTrim)) {
      finalInterests.push(interestTrim);
    }

    onSave({
      name,
      education: education || null,
      headline: headline || null,
      bio: bio || null,
      skills: finalSkills,
      interests: finalInterests,
      careerGoal: careerGoal || null,
      image: image || null,
      githubUrl: githubUrl || null,
      linkedinUrl: linkedinUrl || null,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="clay-card rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-base font-bold text-slate-900">Edit Your {role} Profile</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Update your learning credentials, technical interests, and platform settings.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {/* Full Name */}
        <div>
          <label className="block text-xs font-bold text-slate-700">Full Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sahil Krishna"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        {/* Education */}
        <div>
          <label className="block text-xs font-bold text-slate-700">Education / College *</label>
          <input
            type="text"
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            placeholder="e.g. B.Tech Computer Science, Sreepathy Institute"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        {/* Headline */}
        <div>
          <label className="block text-xs font-bold text-slate-700">Headline</label>
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder={role === "MENTOR" ? "e.g. Full-Stack Lead @ Startup" : "e.g. Aspiring Backend Engineer"}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        {/* Role Specific: Career Goal (Student) or Profile Image (Mentor/Admin) */}
        {role === "STUDENT" ? (
          <div>
            <label className="block text-xs font-bold text-slate-700">Career Goal *</label>
            <input
              type="text"
              value={careerGoal}
              onChange={(e) => setCareerGoal(e.target.value)}
              placeholder="e.g. Full-Stack Developer, AI Engineer, UI/UX Architect"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-bold text-slate-700">Profile Image URL (Optional)</label>
            <input
              type="url"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://example.com/avatar.jpg"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
        )}
      </div>

      {/* Experience / Bio for Mentor or General Bio */}
      <div>
        <label className="block text-xs font-bold text-slate-700">
          {role === "MENTOR" ? "Experience & Bio *" : "Bio / About You"}
        </label>
        <textarea
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder={
            role === "MENTOR"
              ? "Share your industry background, mentorship philosophy, and key projects..."
              : "A short summary of what you are working on or learning..."
          }
          className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
        />
      </div>

      {/* Skills Tag Input */}
      <div>
        <label className="block text-xs font-bold text-slate-700">
          Technical Skills * (Press Enter or comma to add)
        </label>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 p-2.5 focus-within:border-blue-600 focus-within:ring-1 focus-within:ring-blue-600">
          {skills.map((skill) => (
            <span
              key={skill}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700"
            >
              {skill}
              <button
                type="button"
                onClick={() => handleRemoveSkill(skill)}
                className="size-3.5 hover:text-red-600"
              >
                ×
              </button>
            </span>
          ))}
          <input
            type="text"
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            onKeyDown={handleAddSkill}
            placeholder={skills.length === 0 ? "Type skill (e.g. React, Next.js, Python)..." : "Add more..."}
            className="min-w-[120px] flex-1 border-none bg-transparent p-0 text-xs text-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {/* Interests Tag Input */}
      <div>
        <label className="block text-xs font-bold text-slate-700">
          Areas of Interest * (Press Enter or comma to add)
        </label>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 p-2.5 focus-within:border-blue-600 focus-within:ring-1 focus-within:ring-blue-600">
          {interests.map((interest) => (
            <span
              key={interest}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700"
            >
              {interest}
              <button
                type="button"
                onClick={() => handleRemoveInterest(interest)}
                className="size-3.5 hover:text-red-600"
              >
                ×
              </button>
            </span>
          ))}
          <input
            type="text"
            value={interestsInput}
            onChange={(e) => setInterestsInput(e.target.value)}
            onKeyDown={handleAddInterest}
            placeholder={interests.length === 0 ? "Type interest (e.g. Open Source, System Design, AI)..." : "Add more..."}
            className="min-w-[120px] flex-1 border-none bg-transparent p-0 text-xs text-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {/* External Links */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold text-slate-700">GitHub URL</label>
          <input
            type="url"
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder="https://github.com/username"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700">LinkedIn URL</label>
          <input
            type="url"
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            placeholder="https://linkedin.com/in/username"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-3">
        <button
          type="button"
          onClick={onCancel}
          className="h-10 rounded-xl px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="h-10 rounded-xl bg-slate-900 px-6 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
        >
          {isSaving ? "Saving..." : "Save Profile Changes"}
        </button>
      </div>
    </form>
  );
}

export default function ProfileView() {
  const { user, refreshUser, isLoading: isAuthLoading } = useAuth();
  const openLoginModal = useLoginModal();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [xpCelebration, setXpCelebration] = useState<number | null>(null);

  const [validatorRole, setValidatorRole] = useState("Full-Stack Software Engineer");
  const [isValidatingSkills, setIsValidatingSkills] = useState(false);
  const [validationData, setValidationResult] = useState<GroqSkillValidation | null>(null);
  const [validationOwner, setValidationOwner] = useState("");
  const validationResult = validationOwner === user?.id ? validationData : null;
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleValidateSkillsWithGroq = async (overrideRole?: string) => {
    const roleToTest = overrideRole || validatorRole;
    if (!roleToTest || roleToTest.trim().length < 2) return;
    setIsValidatingSkills(true);
    setValidationError(null);

    try {
      const res = await fetch("/api/ai/validate-skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: roleToTest.trim(),
          skills: user?.profile?.skills || [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setValidationError(data.error || "Failed to validate skills with Groq AI");
        return;
      }

      setValidationOwner(user?.id || ""); setValidationResult(data.validation);
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : "Network error validating skills");
    } finally {
      setIsValidatingSkills(false);
    }
  };

  const handleSaveProfile = async (formData: ProfileUpdateInput) => {
    setIsSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setXpCelebration(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Failed to update profile");
        setIsSaving(false);
        return;
      }

      await refreshUser();
      setIsEditing(false);
      setSuccessMessage(data.message || "Profile updated successfully!");

      if (data.xpAwarded && data.xpAwarded > 0) {
        setXpCelebration(data.xpAwarded);
      }
    } catch {
      setErrorMessage("Network error while saving profile. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-2 border-slate-900 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="clay-card workspace-auth">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <svg className="size-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7 7z" />
          </svg>
        </div>
        <h2 className="mt-4 text-2xl font-bold text-slate-900">Make this space yours.</h2>
        <p className="mt-2 text-sm text-slate-600">
          Sign in to update your profile, find your next learning goal, and keep track of your sessions.
        </p>
        <button
          onClick={openLoginModal}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
        >
          Sign In / Register
        </button>
      </div>
    );
  }

  const role = user.role;
  const isProfileComplete = Boolean(
    user.profile?.education &&
    user.profile?.skills && user.profile.skills.length > 0 &&
    user.profile?.interests && user.profile.interests.length > 0 &&
    (role === "MENTOR" ? user.profile?.bio : user.profile?.careerGoal)
  );

  return (
    <div className="workspace-view profile-view">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="view-breadcrumb flex items-center justify-between text-xs font-medium text-slate-500">
          <div className="flex items-center gap-2">
            <Link href="/" className="hover:text-slate-900 transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-slate-900 font-semibold">User Profile</span>
          </div>

          {role !== "ADMIN" && (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">
                {user.xp || 0} XP
              </span>
            </div>
          )}
        </div>

        {/* XP Award Celebration Alert */}
        {xpCelebration && (
          <div className="clay-card rounded-2xl border border-blue-300 bg-blue-50 p-4 text-blue-900 shadow-xs flex items-center justify-between animate-fade-in">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-400 text-slate-950 font-black text-lg">
                <Sparkles className="size-5 text-slate-950" />
              </span>
              <div>
                <p className="font-bold text-sm">+{xpCelebration} XP Earned!</p>
                <p className="text-xs text-blue-800">
                  Congratulations on completing your SkillVerse profile setup!
                </p>
              </div>
            </div>
            <button
              onClick={() => setXpCelebration(null)}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Feedback Messages */}
        {successMessage && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-800">
            {successMessage}
          </div>
        )}
        {errorMessage && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
            {errorMessage}
          </div>
        )}

        <div className="page-heading"><div><p className="page-eyebrow">YOUR LEARNING IDENTITY</p><h2>Your space to grow.</h2><p className="page-description">A little about you. Everything you’re working towards.</p></div></div>
        {/* Profile overview */}
        <div className="profile-overview">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <div className="flex size-16 sm:size-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-slate-900 to-slate-700 text-xl sm:text-2xl font-bold text-white shadow-xs">
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.image} alt={user.name} className="size-full rounded-2xl object-cover" />
                ) : (
                  user.name.slice(0, 2).toUpperCase()
                )}
              </div>

              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{user.name}</h1>
                  {role === "MENTOR" && user.profile?.mentorLevel === "Assessment passed" && (
                    <svg className="size-4 text-blue-600 shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-label="Mentoring assessment passed">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  )}
                  <span className="text-xs font-medium text-slate-500">
                    • {role === "MENTOR" && user.profile?.mentorLevel ? user.profile.mentorLevel : role === "MENTOR" ? "Mentor" : role === "ADMIN" ? "Admin" : "Member"}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{user.email}</p>
                {user.profile?.headline && (
                  <p className="text-xs font-medium text-slate-700 mt-1">{user.profile.headline}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(!isEditing);
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`h-10 px-4 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  isEditing
                    ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    : "bg-slate-900 text-white hover:bg-slate-800 shadow-xs"
                }`}
              >
                {isEditing ? "Cancel Editing" : "Edit Profile"}
              </button>
            </div>
          </div>

          {/* Activity / XP Bar */}
          <div className="pt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900">Profile Status:</span>
              <span className={`inline-flex items-center gap-1 font-semibold ${role === "ADMIN" ? "text-indigo-700" : isProfileComplete ? "text-blue-600" : "text-blue-600"}`}>
                <span className={`size-2 rounded-full ${role === "ADMIN" ? "bg-indigo-600" : isProfileComplete ? "bg-blue-500" : "bg-blue-500"}`} />
                {role === "ADMIN" ? "Administrator Account" : isProfileComplete ? "Profile complete" : "Incomplete (Fill all fields for +20 XP)"}
              </span>
            </div>

            <div className="flex items-center gap-4">
              {role === "ADMIN" ? (
                <Link href="/admin" className="text-indigo-700 hover:underline font-semibold flex items-center gap-1">
                  <span>Admin Command Center →</span>
                </Link>
              ) : role === "MENTOR" ? (
                <>
                  <Link href="/assessment?quiz=mentor_accreditation" className="text-blue-700 hover:underline font-semibold flex items-center gap-1">
                    <span>Mentor knowledge assessment & Rating →</span>
                  </Link>
                  <Link href="/mentor/dashboard" className="text-blue-600 hover:underline font-semibold">
                    Mentor Studio & Ads →
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/assessment" className="text-blue-600 hover:underline font-semibold">
                    Take AI Assessment →
                  </Link>
                  <Link href="/roadmap" className="text-blue-600 hover:underline font-semibold">
                    View Career Roadmap →
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        <div id="sessions" className="scroll-mt-28"><MySessions />
          <PointsHistory userId={user.id} balance={user.xp || 0} /></div>

        {/* MENTOR AI LEVEL ACCREDITATION STATUS CARD */}
        {role === "MENTOR" && !isEditing && (
          <div className="clay-card rounded-3xl border border-blue-300/80 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 p-6 sm:p-7 text-white shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-blue-400 text-slate-950 shadow-md">
                  <Award className="size-7 text-slate-950" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-400/20 border border-blue-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-300">
                      Mentor knowledge assessment
                    </span>
                    {user.profile?.mentorScore && (
                      <span className="text-xs text-indigo-200 font-semibold">
                        Score: {user.profile.mentorScore}%
                      </span>
                    )}
                  </div>

                  <h3 className="mt-1 text-xl font-extrabold text-white">
                    {user.profile?.mentorLevel ? (
                      <>
                        Decided Level: <span className="text-blue-300">{user.profile.mentorLevel}</span>
                      </>
                    ) : (
                      "No server-graded mentor assessment pass yet"
                    )}
                  </h3>

                  <p className="mt-1 text-xs text-slate-300 max-w-xl leading-relaxed">
                    Assessment results describe learning progress, not professional certification. Public ratings come from completed-session reviews.
                  </p>
                </div>
              </div>

              <Link
                href="/assessment?quiz=mentor_accreditation"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-400 hover:bg-blue-300 px-5 py-3 text-xs font-black text-slate-950 shadow-md transition hover:scale-[1.02]"
              >
                <span>{user.profile?.mentorLevel ? "Retake assessment" : "Take mentor assessment"}</span>
                <span>→</span>
              </Link>
            </div>
          </div>
        )}

        {/* MENTOR SKILL ADS & DISCOVERY PORTAL CARD */}
        {role === "MENTOR" && !isEditing && (
          <div className="clay-card rounded-3xl border border-blue-200 bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-white p-6 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md">
                <Megaphone className="size-6 text-white" />
              </div>
              <div>
                <span className="rounded-full bg-blue-100 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  Student Discovery Hub
                </span>
                <h3 className="mt-1 text-lg font-extrabold text-slate-900">
                  Post Skill Ads to Let Students Find You
                </h3>
                <p className="mt-0.5 text-xs text-slate-600 max-w-xl leading-relaxed">
                  List your technical expertise, offer free sessions, and publish bookable time slots. Published ads appear directly in the student search directory.
                </p>
              </div>
            </div>

            <Link
              href="/mentor/dashboard"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 px-5 py-3 text-xs font-bold text-white shadow-xs transition hover:scale-[1.02]"
            >
              <span>Go to Mentor Studio & Post Ad</span>
              <span>→</span>
            </Link>
          </div>
        )}

        {/* STUDENT AI GROQ PROFILE SKILLS VALIDATOR & ROLE RECOMMENDATION */}
        {!isEditing && (
          <div className="clay-card rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-indigo-50/40 p-6 sm:p-7 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xs">
                  <Zap className="size-6 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                      AI learning suggestions
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Learning suggestions
                    </span>
                  </div>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">
                    Explore skills for a target role
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 max-w-2xl leading-relaxed">
                    AI suggests learning gaps from your self-reported profile. Its score is a rough estimate, not proof of ability, hiring readiness, or a professional credential.
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Role Presets & Custom Input */}
            <div className="clay-card mt-5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Select or Type Any Target Job Position:
              </label>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  "Full-Stack Software Engineer",
                  "Digital Marketer & Growth Strategist",
                  "UI/UX Product Designer",
                  "Data Analyst & BI Specialist",
                  "Cyber Security Analyst",
                  "Product Manager",
                ].map((rolePreset) => (
                  <button
                    key={rolePreset}
                    type="button"
                    onClick={() => {
                      setValidatorRole(rolePreset);
                      handleValidateSkillsWithGroq(rolePreset);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      validatorRole === rolePreset
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50"
                    }`}
                  >
                    {rolePreset}
                  </button>
                ))}
              </div>

              {/* Custom Input Bar */}
              <div className="mt-3 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={validatorRole}
                  onChange={(e) => setValidatorRole(e.target.value)}
                  placeholder="E.g., SEO Specialist, DevOps Engineer, Mobile iOS Developer..."
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isValidatingSkills || !validatorRole.trim()}
                  onClick={() => handleValidateSkillsWithGroq()}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-indigo-600 px-5 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
                >
                  {isValidatingSkills ? (
                    <>
                      <div className="size-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Groq AI Analyzing...</span>
                    </>
                  ) : (
                    <span>Validate with Groq AI</span>
                  )}
                </button>
              </div>

              {validationError && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                  {validationError}
                </div>
              )}
            </div>

            {/* Validation Results Display */}
            {validationResult && (
              <div className="clay-card mt-5 space-y-4 rounded-2xl border border-indigo-100 bg-white p-5 shadow-xs animate-fade-in">
                {/* Header: Fit Score + Readiness */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Target Role Evaluation
                    </span>
                    <h4 className="text-base font-bold text-slate-900 mt-0.5">
                      {validationResult.targetRole}
                    </h4>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-2xl font-black text-indigo-600">
                        {validationResult.overallFitScore}%
                      </span>
                      <p className="text-[10px] font-semibold text-slate-500">Skill Fit Match</p>
                    </div>
                    <span className="rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-bold text-indigo-800">
                      {validationResult.readinessLevel}
                    </span>
                  </div>
                </div>

                {/* Groq AI Summary */}
                <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 border border-slate-100">
                  <span className="font-bold text-slate-900">AI Assessment: </span>
                  {validationResult.analysisSummary}
                </div>

                {/* Strong Skills vs Missing Gaps */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
                    <p className="text-[11px] font-bold text-blue-900 uppercase tracking-wide">
                      Strong Matched Skills
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {validationResult.matchingStrengths && validationResult.matchingStrengths.length > 0 ? (
                        validationResult.matchingStrengths.map((s: string) => (
                          <span
                            key={s}
                            className="rounded-lg bg-white border border-blue-200 px-2 py-0.5 text-xs font-semibold text-blue-800 shadow-2xs"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-500 italic">No strong matches found yet.</span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
                    <p className="text-[11px] font-bold text-blue-900 uppercase tracking-wide">
                      Missing Skill Gaps to Bridge
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {validationResult.criticalGaps && validationResult.criticalGaps.length > 0 ? (
                        validationResult.criticalGaps.map((s: string) => (
                          <Link
                            key={s}
                            href={`/search?q=${encodeURIComponent(s)}`}
                            className="group inline-flex items-center gap-1 rounded-lg bg-white border border-blue-200 px-2 py-0.5 text-xs font-semibold text-blue-900 shadow-2xs hover:border-blue-400"
                            title={`Find peer mentor to learn ${s}`}
                          >
                            <span>{s}</span>
                          </Link>
                        ))
                      ) : (
                        <span className="text-xs text-slate-500 italic">No critical gaps identified!</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Recommended Role-Aligned AI Assessments */}
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-bold text-slate-900 mb-2">
                    Recommended Real AI Assessments for this Role:
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {validationResult.recommendedAssessments.map((rec) => (
                      <div
                        key={rec.skillName}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900">{rec.skillName}</span>
                            <span className="rounded bg-slate-200 px-1.5 py-0.2 text-[9px] font-bold text-slate-700">
                              {rec.difficulty}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                            {rec.reason}
                          </p>
                        </div>
                        <Link
                          href={`/assessment?skill=${encodeURIComponent(rec.skillName)}&role=${encodeURIComponent(validationResult.targetRole)}`}
                          className="mt-2.5 inline-flex h-8 items-center justify-center rounded-lg bg-indigo-600 px-3 text-[11px] font-bold text-white transition hover:bg-indigo-700 shadow-2xs"
                        >
                          Take AI Assessment (+10 XP) →
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. EDIT FORM OR VIEW PROFILE */}
        {isEditing ? (
          <ProfileEditForm key={user.id}
            user={user}
            onSave={handleSaveProfile}
            onCancel={() => setIsEditing(false)}
            isSaving={isSaving}
          />
        ) : (
          /* 3. READ-ONLY PROFILE DISPLAY */
          <div className="grid gap-6 md:grid-cols-3">
            {/* Left Column: Education & Goal */}
            <div className="space-y-6 md:col-span-2">
              {/* About / Bio */}
              <div className="clay-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900">
                  {role === "MENTOR" ? "Experience & Background" : "About & Career Vision"}
                </h3>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  {user.profile?.bio || "No summary provided yet. Click 'Edit Profile' to add your background."}
                </p>

                {role === "STUDENT" && user.profile?.careerGoal && (
                  <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs">
                    <span className="font-bold text-blue-900">Target Career Goal: </span>
                    <span className="text-blue-800 font-medium">{user.profile.careerGoal}</span>
                  </div>
                )}
              </div>

              {/* Skills */}
              <div className="clay-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    {role === "MENTOR" ? "Mentoring Domains & Skills" : "Self-reported skills"}
                  </h3>
                  <Link
                    href={role === "MENTOR" ? "/assessment?quiz=mentor_accreditation" : "/assessment"}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    {role === "MENTOR" ? "Accredit Competency →" : "Test Skills →"}
                  </Link>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {user.profile?.skills && user.profile.skills.length > 0 ? (
                    user.profile.skills.map((skill) => (
                      <Link
                        key={skill}
                        href={`/assessment?skill=${encodeURIComponent(skill)}`}
                        className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-700"
                        title={role === "MENTOR" ? `Take AI Mentor Evaluation in ${skill}` : `Take 5-Question AI Quiz in ${skill}`}
                      >
                        <span>{skill}</span>
                      </Link>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No skills listed yet.</p>
                  )}
                </div>
              </div>

              {/* Interests */}
              <div className="clay-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900">Areas of Interest</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {user.profile?.interests && user.profile.interests.length > 0 ? (
                    user.profile.interests.map((interest) => (
                      <span
                        key={interest}
                        className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700"
                      >
                        {interest}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No interests listed yet.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Meta details, Education, Admin box */}
            <div className="space-y-6">
              {/* Education Box */}
              <div className="clay-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900">Education</h3>
                <p className="mt-2 text-xs font-medium text-slate-700">
                  {user.profile?.education || "Not specified"}
                </p>
              </div>

              {/* Student XP Badge & Paid Mentor Discount Wallet */}
              {role !== "ADMIN" && (
                <div className="clay-card rounded-3xl border border-blue-200/80 bg-gradient-to-br from-blue-50/60 via-white to-blue-50/30 p-6 shadow-xs">
                {(() => {
                  const studentXp = user.xp || 0;
                  const currentBadge = getBadgeForXp(studentXp);
                  const nextBadgeInfo = getNextBadge(studentXp);

                  return (
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-blue-100 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-800">
                          Learning progress
                        </span>
                        <span className="text-base font-black text-blue-600">
                          {studentXp} XP
                        </span>
                      </div>

                      {/* Current Tier Spotlight */}
                      <div className="mt-3.5 flex items-center gap-3 rounded-2xl border border-blue-200 bg-white p-3.5 shadow-2xs">
                        <span className="flex size-12 items-center justify-center rounded-xl bg-blue-100 text-blue-800">
                          <Award className="size-6 text-blue-700" />
                        </span>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">{currentBadge.name}</h4>
                          <p className="text-[11px] font-semibold text-blue-700">
                            Participation level · no monetary value
                          </p>
                        </div>
                      </div>

                      {/* Progress to next tier */}
                      {nextBadgeInfo.nextBadge && (
                        <div className="mt-3.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                            <span>Next: {nextBadgeInfo.nextBadge.name}</span>
                            <span>{nextBadgeInfo.xpNeeded} XP needed</span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full bg-blue-500 rounded-full transition-all"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((studentXp / nextBadgeInfo.nextBadge.minXp) * 100)
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      <p className="mt-5 text-xs leading-6 text-slate-500">XP tracks participation. It cannot be spent or exchanged for money, and it does not certify skills. Legacy XP is retained separately in your history.</p>
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Profile Completion</span>
                        <span className={user.completedActivities?.includes("profile_completed") ? "font-bold text-blue-600" : "text-slate-400"}>
                          {user.completedActivities?.includes("profile_completed") ? "Completed (+20 XP)" : "Pending (+20 XP)"}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
              )}

              {/* Social Links */}
              <div className="clay-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900">Connect</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {user.profile?.githubUrl ? (
                    <a
                      href={user.profile.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 text-slate-600 hover:text-slate-900 font-medium"
                    >
                      <span>GitHub</span> →
                    </a>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">No GitHub URL added</p>
                  )}
                  {user.profile?.linkedinUrl ? (
                    <a
                      href={user.profile.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 text-slate-600 hover:text-slate-900 font-medium"
                    >
                      <span>LinkedIn</span> →
                    </a>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">No LinkedIn URL added</p>
                  )}
                </div>
              </div>

              {/* Admin Panel Link / Info (if ADMIN) */}
              {role === "ADMIN" && (
                <div className="clay-card rounded-3xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                    Administrator Controls
                  </h3>
                  <p className="mt-1 text-xs text-indigo-800">
                    You have administrative access to view or remove users and moderate skill ads.
                  </p>
                  <Link
                    href="/admin"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition"
                  >
                    <span>Open Admin Dashboard</span>
                    <span>→</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


function PointsHistory({
  userId,
  balance,
}: {
  userId: string;
  balance: number;
}) {
  const [state, setState] = useState<{
    userId: string;
    entries: {
      id: string;
      amount: number;
      reason: string;
      createdAt: string;
    }[];
  } | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let ignore = false;
    fetch("/api/profile", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!ignore) {
          setState({ userId, entries: data.points });
          setError("");
        }
      })
      .catch(() => {
        if (!ignore) setError("Unable to load XP history");
      });
    return () => {
      ignore = true;
    };
  }, [userId, balance, revision]);
  const entries = state?.userId === userId ? state.entries : null;
  return (
    <section className="clay-card mt-6 rounded-2xl border border-slate-200 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Points history</h2>
        <button
          type="button"
          className="text-xs text-indigo-700"
          onClick={() => setRevision((value) => value + 1)}
        >
          Refresh
        </button>
      </div>
      <p className="mt-2 text-xs leading-6 text-slate-500">
        {balance} XP · Participation only. No cash value, discounts, or skill
        certification. Showing the latest 30 entries.
      </p>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-rose-700">
          {error}
        </p>
      ) : !entries ? (
        <p className="mt-4 text-sm text-slate-500">Loading history…</p>
      ) : !entries.length ? (
        <p className="mt-4 text-sm text-slate-500">
          {balance
            ? "Your existing balance predates the audited ledger and is unverified."
            : "No points earned yet. Complete your profile or an eligible activity."}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-start justify-between gap-5 py-3 text-xs leading-5"
            >
              <div>
                <p>{entry.reason}</p>
                <time className="text-slate-400">
                  {new Date(entry.createdAt).toLocaleString()}
                </time>
              </div>
              <strong className="shrink-0 text-indigo-700">
                {entry.amount > 0 ? "+" : ""}
                {entry.amount} XP
              </strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

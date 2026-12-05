"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Project } from "@/lib/types";

type FormState = {
  name: string;
  tagline: string;
  description: string;
  inspiration: string;
  howWeBuilt: string;
  challenges: string;
  accomplishments: string;
  whatsNext: string;
  tags: string;
  builtWith: string;
  githubUrl: string;
  websiteUrl: string;
  videoUrl: string;
  imageUrl: string;
  imageUrls: string;
  boothNumber: string;
  memberNames: string;
};

function fromProject(project?: Project | null): FormState {
  return {
    name: project?.name ?? "",
    tagline: project?.tagline ?? "",
    description: project?.description ?? "",
    inspiration: project?.inspiration ?? "",
    howWeBuilt: project?.howWeBuilt ?? "",
    challenges: project?.challenges ?? "",
    accomplishments: project?.accomplishments ?? "",
    whatsNext: project?.whatsNext ?? "",
    tags: (project?.tags ?? []).join(", "),
    builtWith: (project?.builtWith ?? []).join(", "),
    githubUrl: project?.githubUrl ?? "",
    websiteUrl: project?.websiteUrl ?? "",
    videoUrl: project?.videoUrl ?? "",
    imageUrl: project?.imageUrl ?? "",
    imageUrls: (project?.imageUrls ?? []).join(", "),
    boothNumber: project?.boothNumber ?? "",
    memberNames: (project?.memberNames ?? []).join(", "),
  };
}

export function SubmissionForm({
  mode,
  project,
}: {
  mode: "create" | "edit";
  project?: Project | null;
}) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => fromProject(project));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function uploadImage(file: File) {
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("projectId", project?.id || "draft");
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setForm((prev) => {
        const urls = prev.imageUrls
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        urls.push(data.url);
        return {
          ...prev,
          imageUrl: prev.imageUrl || data.url,
          imageUrls: urls.join(", "),
        };
      });
      setMessage("Image uploaded to Supabase Storage.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    setMessage(null);
    const payload = {
      name: form.name,
      tagline: form.tagline,
      description: form.description,
      inspiration: form.inspiration,
      howWeBuilt: form.howWeBuilt,
      challenges: form.challenges,
      accomplishments: form.accomplishments,
      whatsNext: form.whatsNext,
      tags: form.tags,
      builtWith: form.builtWith,
      githubUrl: form.githubUrl,
      websiteUrl: form.websiteUrl || null,
      videoUrl: form.videoUrl || null,
      imageUrl: form.imageUrl || null,
      imageUrls: form.imageUrls,
      boothNumber: form.boothNumber || null,
      memberNames: form.memberNames,
      revalidate: true,
    };

    try {
      const res = await fetch(
        mode === "create" ? "/api/projects" : `/api/projects/${project!.id}`,
        {
          method: mode === "create" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setMessage("Submission saved.");
      router.push(`/projects/${data.project.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Project title *" htmlFor="name">
          <Input
            id="name"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
          />
        </Field>
        <Field label="Tagline *" htmlFor="tagline">
          <Input
            id="tagline"
            value={form.tagline}
            onChange={(e) => update("tagline", e.target.value)}
            placeholder="One-line elevator pitch"
          />
        </Field>
      </div>

      <Field label="About the project *" htmlFor="description">
        <Textarea
          id="description"
          rows={5}
          value={form.description}
          onChange={(e) => update("description", e.target.value)}
          placeholder="What is it? Who is it for?"
        />
      </Field>

      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Inspiration *" htmlFor="inspiration">
          <Textarea
            id="inspiration"
            rows={4}
            value={form.inspiration}
            onChange={(e) => update("inspiration", e.target.value)}
          />
        </Field>
        <Field label="How we built it *" htmlFor="howWeBuilt">
          <Textarea
            id="howWeBuilt"
            rows={4}
            value={form.howWeBuilt}
            onChange={(e) => update("howWeBuilt", e.target.value)}
          />
        </Field>
        <Field label="Challenges we ran into" htmlFor="challenges">
          <Textarea
            id="challenges"
            rows={4}
            value={form.challenges}
            onChange={(e) => update("challenges", e.target.value)}
          />
        </Field>
        <Field label="Accomplishments" htmlFor="accomplishments">
          <Textarea
            id="accomplishments"
            rows={4}
            value={form.accomplishments}
            onChange={(e) => update("accomplishments", e.target.value)}
          />
        </Field>
      </div>

      <Field label="What's next" htmlFor="whatsNext">
        <Textarea
          id="whatsNext"
          rows={3}
          value={form.whatsNext}
          onChange={(e) => update("whatsNext", e.target.value)}
        />
      </Field>

      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Tags * (comma-separated)" htmlFor="tags">
          <Input
            id="tags"
            value={form.tags}
            onChange={(e) => update("tags", e.target.value)}
            placeholder="health, bilingual, social-good"
          />
        </Field>
        <Field label="Built with * (comma-separated)" htmlFor="builtWith">
          <Input
            id="builtWith"
            value={form.builtWith}
            onChange={(e) => update("builtWith", e.target.value)}
            placeholder="Next.js, TypeScript, Tailwind"
          />
        </Field>
        <Field label="GitHub repository *" htmlFor="githubUrl">
          <Input
            id="githubUrl"
            value={form.githubUrl}
            onChange={(e) => update("githubUrl", e.target.value)}
            placeholder="https://github.com/org/repo"
          />
        </Field>
        <Field label="Live website (optional)" htmlFor="websiteUrl">
          <Input
            id="websiteUrl"
            value={form.websiteUrl}
            onChange={(e) => update("websiteUrl", e.target.value)}
            placeholder="https://…"
          />
        </Field>
        <Field label="Demo video (optional)" htmlFor="videoUrl">
          <Input
            id="videoUrl"
            value={form.videoUrl}
            onChange={(e) => update("videoUrl", e.target.value)}
            placeholder="YouTube / Vimeo link"
          />
        </Field>
        <Field label="Booth number" htmlFor="boothNumber">
          <Input
            id="boothNumber"
            value={form.boothNumber}
            onChange={(e) => update("boothNumber", e.target.value)}
            placeholder="A12"
          />
        </Field>
        <Field label="Cover image URL (optional)" htmlFor="imageUrl">
          <Input
            id="imageUrl"
            value={form.imageUrl}
            onChange={(e) => update("imageUrl", e.target.value)}
          />
        </Field>
        <div className="md:col-span-2 space-y-2">
          <Label htmlFor="imageUpload">Project photos (Supabase Storage)</Label>
          <Input
            id="imageUpload"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadImage(file);
              e.target.value = "";
            }}
          />
          <Input
            value={form.imageUrls}
            onChange={(e) => update("imageUrls", e.target.value)}
            placeholder="Uploaded image URLs (comma-separated)"
          />
          <p className="text-xs text-sky-800/60">
            {uploading
              ? "Uploading…"
              : "Upload images for the public gallery, or paste URLs."}
          </p>
        </div>
        <Field
          label="Extra teammate names (comma-separated)"
          htmlFor="memberNames"
        >
          <Input
            id="memberNames"
            value={form.memberNames}
            onChange={(e) => update("memberNames", e.target.value)}
            placeholder="People not yet signed in"
          />
        </Field>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {message}
        </p>
      )}

      <Button
        onClick={save}
        disabled={busy}
        className="bg-sky-700 text-white hover:bg-sky-800"
      >
        {busy
          ? "Saving…"
          : mode === "create"
            ? "Create submission"
            : "Save submission"}
      </Button>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

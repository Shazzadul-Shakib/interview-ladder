"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Editor } from "@/components/editor";
import { Select } from "@/components/select";
import { useSubmit } from "@/components/use-submit";
import { send } from "@/lib/client";
import { LEVELS } from "@/lib/types";

export function Contribute({
  topics,
  topic,
  level,
}: {
  topics: { slug: string; title: string }[];
  topic: string;
  level: string;
}) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  const [body, setBody] = useState("");
  const [answer, setAnswer] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        submit(async () => {
          const r = await send<{ slug: string }>("POST", "/api/questions", {
            topic: f.get("topic"),
            level: Number(f.get("level")),
            title: f.get("title"),
            body,
            answer,
          });
          router.push(`/q/${r.slug}`);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <div className="font-bold">
          Topic
          <Select
            name="topic"
            label="Topic"
            defaultValue={topic}
            className="mt-1"
            options={[
              { value: "", label: "Choose a topic" },
              ...topics.map((t) => ({ value: t.slug, label: t.title })),
            ]}
          />
        </div>
        <div className="font-bold">
          Level
          <Select
            name="level"
            label="Level"
            defaultValue={level}
            className="mt-1"
            options={[{ value: "", label: "Choose" }, ...LEVELS.map((n, i) => ({ value: String(i + 1), label: n }))]}
          />
        </div>
      </div>
      <label className="block font-bold">
        Question
        <input name="title" required minLength={10} maxLength={250} className="field mt-1 font-normal" />
      </label>
      <div className="space-y-1">
        <p className="font-bold">Details (optional)</p>
        <Editor label="Question details" onChange={setBody} />
      </div>
      <div className="space-y-1">
        <p className="font-bold">Your answer (optional)</p>
        <Editor label="Answer" onChange={setAnswer} />
      </div>
      <div className="actions">
        <button className="btn btn-primary" disabled={busy}>
          Publish question
        </button>
      </div>
      <p role="alert" className="text-right text-danger">
        {message}
      </p>
    </form>
  );
}

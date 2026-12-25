import type { Metadata } from "next";
import Link from "next/link";

import { AnswerForm, BookmarkButton, Like, Note, Remove, Report, Reveal } from "@/components/question-actions";
import { Breadcrumbs } from "@/components/json-ld";
import { Level, Title } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import type { Answer, Question, QuestionLink } from "@/lib/types";

type Data = { question: Question; answers: Answer[]; prev: QuestionLink | null; next: QuestionLink | null };

const load = (slug: string) => api<Data>(`/api/questions/${encodeURIComponent(slug)}`);

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&amp;": "&" };

/** The start of an answer as plain text, cut at a word for a search result. */
function excerpt(html: string) {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(lt|gt|quot|#39|amp);/g, (e) => ENTITIES[e])
    .replace(/\s+/g, " ")
    .trim();
  return text.length <= 155 ? text : `${text.slice(0, text.lastIndexOf(" ", 154))}…`;
}

export async function generateMetadata({ params }: PageProps<"/q/[slug]">): Promise<Metadata> {
  const { question: q, answers } = await load((await params).slug);
  const answer = answers.find((a) => a.editorial) ?? answers[0];
  return {
    title: q.title.replaceAll("`", ""),
    description: (answer && excerpt(answer.body)) || `${q.topic} interview question with a model answer.`,
    alternates: { canonical: `/q/${q.slug}` },
  };
}

export default async function QuestionPage({ params }: PageProps<"/q/[slug]">) {
  const [{ slug }, me] = await Promise.all([params, getMe()]);
  const { question: q, answers, prev, next } = await load(slug);
  const signedIn = me.user !== null;
  const staff = me.user?.role === "admin" || me.user?.role === "moderator";
  const mine = answers.find((a) => a.mine);

  return (
    <article key={q.id} className="mx-auto max-w-3xl space-y-6">
      <Breadcrumbs
        trail={[
          ["Learn", "/learn"],
          [q.topic, `/learn/${q.topicSlug}`],
          [q.title.replaceAll("`", ""), `/q/${q.slug}`],
        ]}
      />
      <header className="space-y-3">
        <p className="text-sm text-muted">
          <Link prefetch={false} href="/learn" className="underline underline-offset-4">
            Learn
          </Link>{" "}
          ·{" "}
          <Link prefetch={false} href={`/learn/${q.topicSlug}`} className="underline underline-offset-4">
            {q.topic}
          </Link>
        </p>
        <h1 className="text-2xl leading-snug font-bold sm:text-3xl">
          <Title text={q.title} />
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Level level={q.level} />
          <span className="tag">{q.kind}</span>
          {q.author && (
            <span>
              Added by{" "}
              <Link prefetch={false} href={`/u/${q.author}`} className="underline">
                {q.author}
              </Link>
            </span>
          )}
          {q.state === "known" && <span className="tag text-success">Known</span>}
          {q.state === "learning" && <span className="tag text-danger">Review again</span>}
        </div>
        {q.body && <div className="prose" dangerouslySetInnerHTML={{ __html: q.body }} />}
        {signedIn && (
          <div className="flex flex-wrap gap-2">
            {q.source === "community" && (q.mine || staff) && (
              <Remove path={`/api/questions/${q.id}`} label="Delete question" to={`/learn/${q.topicSlug}`} />
            )}
            <Like type="question" id={q.id} likes={q.likes} liked={q.liked} />
            <BookmarkButton id={q.id} bookmarked={q.bookmarked} />
          </div>
        )}
      </header>

      <Reveal
        id={q.id}
        state={q.state}
        signedIn={signedIn}
        after={signedIn && <AnswerForm questionId={q.id} initial={mine?.body ?? ""} />}
      >
        {answers.length === 0 && <p className="text-muted">No answer yet.</p>}
        {answers.map((a) => (
          <section key={a.id} className="card rise sm:p-8!">
            <h2 className="mb-3 text-sm font-bold text-muted">
              {a.editorial ? (
                "Model answer"
              ) : a.author ? (
                <Link prefetch={false} href={`/u/${a.author}`} className="underline">
                  {a.authorName}
                </Link>
              ) : (
                "Deleted user"
              )}
            </h2>
            <div className="prose reading" dangerouslySetInnerHTML={{ __html: a.body }} />
            {signedIn && (
              <div className="mt-4 flex flex-wrap items-start gap-2">
                {!a.editorial && (a.mine || staff) && <Remove path={`/api/answers/${a.id}`} label="Delete answer" />}
                <Like type="answer" id={a.id} likes={a.likes} liked={a.liked} />
                <Report type="answer" id={a.id} />
              </div>
            )}
          </section>
        ))}
      </Reveal>

      {signedIn && (
        <>
          <Note questionId={q.id} initial={q.note} />
          <Report type="question" id={q.id} />
        </>
      )}

      <nav aria-label="Previous and next question" className="grid gap-3 sm:grid-cols-2">
        {prev && (
          <Link prefetch={false} href={`/q/${prev.slug}`} className="card hover:border-foreground">
            <small className="block text-muted">Previous</small>
            <Title text={prev.title} />
          </Link>
        )}
        {next && (
          <Link prefetch={false} href={`/q/${next.slug}`} className="card hover:border-foreground sm:col-start-2 sm:text-right">
            <small className="block text-muted">Next</small>
            <Title text={next.title} />
          </Link>
        )}
      </nav>
    </article>
  );
}

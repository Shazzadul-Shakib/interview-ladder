import type { Metadata } from "next";
import Link from "next/link";

import { AnswerForm, BookmarkButton, Like, Note, Remove, Report, Reveal } from "@/components/question-actions";
import { Level, Title } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import type { Answer, Question } from "@/lib/types";

type Link_ = { slug: string; title: string } | null;
type Data = { question: Question; answers: Answer[]; prev: Link_; next: Link_ };

const load = (slug: string) => api<Data>(`/api/questions/${encodeURIComponent(slug)}`);

export async function generateMetadata({ params }: PageProps<"/q/[slug]">): Promise<Metadata> {
  const { question } = await load((await params).slug);
  return { title: question.title.replaceAll("`", ""), description: `${question.topic} interview question with a model answer.` };
}

export default async function QuestionPage({ params }: PageProps<"/q/[slug]">) {
  const [{ slug }, me] = await Promise.all([params, getMe()]);
  const { question: q, answers, prev, next } = await load(slug);
  const signedIn = me.user !== null;
  const staff = me.user?.role === "admin" || me.user?.role === "moderator";
  const mine = answers.find((a) => a.mine);

  return (
    <article key={q.id} className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-3">
        <p className="text-sm text-muted">
          <Link href="/learn" className="underline underline-offset-4">Learn</Link> ·{" "}
          <Link href={`/learn/${q.topicSlug}`} className="underline underline-offset-4">{q.topic}</Link>
        </p>
        <h1 className="text-2xl leading-snug font-bold sm:text-3xl"><Title text={q.title} /></h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Level level={q.level} />
          <span className="tag">{q.kind}</span>
          {q.author && <span>Added by <Link href={`/u/${q.author}`} className="underline">{q.author}</Link></span>}
          {q.state === "known" && <span className="tag text-success">Known</span>}
          {q.state === "learning" && <span className="tag text-danger">Review again</span>}
        </div>
        {q.body && <div className="prose" dangerouslySetInnerHTML={{ __html: q.body }} />}
        {signedIn && (
          <div className="flex flex-wrap gap-2">
            <Like type="question" id={q.id} likes={q.likes} liked={q.liked} />
            <BookmarkButton id={q.id} bookmarked={q.bookmarked} />
            {q.source === "community" && (q.mine || staff) && <Remove path={`/api/questions/${q.id}`} label="Delete question" to={`/learn/${q.topicSlug}`} />}
          </div>
        )}
      </header>

      <Reveal id={q.id} state={q.state} signedIn={signedIn} after={signedIn && <AnswerForm questionId={q.id} initial={mine?.body ?? ""} />}>
        {answers.length === 0 && <p className="text-muted">No answer yet.</p>}
        {answers.map((a) => (
          <section key={a.id} className="card">
            <h2 className="mb-3 text-sm font-bold text-muted">
              {a.editorial ? "Model answer" : a.author ? <Link href={`/u/${a.author}`} className="underline">{a.authorName}</Link> : "Deleted user"}
            </h2>
            <div className="prose" dangerouslySetInnerHTML={{ __html: a.body }} />
            {signedIn && (
              <div className="mt-4 flex flex-wrap items-start gap-2">
                <Like type="answer" id={a.id} likes={a.likes} liked={a.liked} />
                {!a.editorial && (a.mine || staff) && <Remove path={`/api/answers/${a.id}`} label="Delete answer" />}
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
        {prev && <Link href={`/q/${prev.slug}`} className="card hover:border-foreground"><small className="block text-muted">Previous</small><Title text={prev.title} /></Link>}
        {next && <Link href={`/q/${next.slug}`} className="card hover:border-foreground sm:col-start-2 sm:text-right"><small className="block text-muted">Next</small><Title text={next.title} /></Link>}
      </nav>
    </article>
  );
}

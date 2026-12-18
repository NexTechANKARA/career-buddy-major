import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { DetailSkeleton } from '@/components/PageSkeleton';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { buildAdaptiveQuestions, scoreQuizAnswers } from '@/lib/quizEngine';

export const route = { path: '/quiz/take', layout: 'owner', access: 'authenticated' };

const { eq } = window.ApperSDK.CoreSDK;

export default function QuizTake() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);

  const { data: primaryResume, loading } = useFetch(async () => {
    const res = await sdk
      .table('resumes_c')
      .select(['Id', 'Name', 'target_role_c', 'skills_list_c', 'is_active_c'])
      .where(eq('is_active_c', true))
      .limit(1)
      .fetch();
    if (!res.success) return null;
    return res.data?.[0] ?? null;
  }, []);

  const questions = useMemo(
    () => buildAdaptiveQuestions(primaryResume),
    [primaryResume]
  );

  const current = questions[step];
  const currentValue = current ? answers[current.id] : undefined;
  const progressPct = Math.round(((step + 1) / questions.length) * 100);

  const hasAnswer =
    currentValue !== undefined &&
    (Array.isArray(currentValue)
      ? currentValue.length > 0
      : String(currentValue).length > 0);

  function selectSingle(option) {
    setAnswers((prev) => ({ ...prev, [current.id]: option }));
  }

  function toggleMulti(option) {
    setAnswers((prev) => {
      const existing = Array.isArray(prev[current.id]) ? prev[current.id] : [];
      const next = existing.includes(option)
        ? existing.filter((x) => x !== option)
        : [...existing, option];
      return { ...prev, [current.id]: next };
    });
  }

  async function handleNextOrSubmit() {
    if (!hasAnswer) return;
    if (step < questions.length - 1) {
      setStep((s) => s + 1);
      return;
    }

    setSaving(true);
    try {
      const formattedAnswers = questions.map((q) => ({
        id: q.id,
        category: q.category,
        value: answers[q.id],
      }));
      const payload = scoreQuizAnswers(formattedAnswers, primaryResume);
      const res = await sdk.table('quizzes_c').create(payload);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Quiz completed — career match ready');
      navigate(`/quiz/${res.data[0].Id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/quiz">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Personal Quiz</span>
        </Link>
      </Button>

      {loading ? (
        <DetailSkeleton />
      ) : (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Question {step + 1} of {questions.length}
              </span>
              <span className="font-semibold text-foreground">{progressPct}%</span>
            </div>
            <Progress value={progressPct} className="h-2" />
          </div>

          <Card>
            <CardContent className="pt-6 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{current.category}</Badge>
                {current.referencesResume && (
                  <Badge className="bg-highlight text-highlight-foreground">
                    Personalized to your resume
                  </Badge>
                )}
              </div>

              <h1 className="font-heading text-xl sm:text-2xl font-bold leading-snug">
                {current.question}
              </h1>

              {current.type === 'single' && (
                <div className="space-y-2.5">
                  {current.options.map((option) => {
                    const selected = currentValue === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => selectSingle(option)}
                        className={cn(
                          'w-full text-left rounded-xl border p-4 text-sm transition-colors flex items-center justify-between gap-3',
                          selected
                            ? 'border-primary bg-primary/10 text-foreground font-medium'
                            : 'border-border hover:bg-accent'
                        )}
                      >
                        <span>{option}</span>
                        <ApperIcon
                          name={selected ? 'CheckCircle2' : 'Circle'}
                          size={18}
                          className={selected ? 'text-primary shrink-0' : 'text-muted-foreground shrink-0'}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {current.type === 'multi' && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {current.options.map((option) => {
                    const selected = Array.isArray(currentValue) && currentValue.includes(option);
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => toggleMulti(option)}
                        className={cn(
                          'text-left rounded-xl border p-3.5 text-sm transition-colors flex items-center justify-between gap-2',
                          selected
                            ? 'border-primary bg-primary/10 text-foreground font-medium'
                            : 'border-border hover:bg-accent'
                        )}
                      >
                        <span>{option}</span>
                        <ApperIcon
                          name={selected ? 'CheckSquare' : 'Square'}
                          size={16}
                          className={selected ? 'text-primary shrink-0' : 'text-muted-foreground shrink-0'}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {current.type === 'scale' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((num) => {
                      const selected = Number(currentValue) === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => selectSingle(num)}
                          className={cn(
                            'rounded-xl border py-3 text-base font-heading font-bold transition-colors',
                            selected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border hover:bg-accent'
                          )}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{current.options[0]}</span>
                    <span>{current.options[1]}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  disabled={step === 0 || saving}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  disabled={!hasAnswer || saving}
                  onClick={handleNextOrSubmit}
                >
                  {saving ? (
                    <>
                      <ApperIcon name="LoaderCircle" size={16} className="animate-spin" />
                      <span>Analyzing…</span>
                    </>
                  ) : step === questions.length - 1 ? (
                    <>
                      <span>Finish &amp; View Match</span>
                      <ApperIcon name="Sparkles" size={16} />
                    </>
                  ) : (
                    <>
                      <span>Next</span>
                      <ApperIcon name="ArrowRight" size={16} />
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

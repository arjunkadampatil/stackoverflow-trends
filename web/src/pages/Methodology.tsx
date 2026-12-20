import type { ReactNode } from 'react';
import { PageHeader } from '../components/ui';
import { useTitle } from '../lib/useTitle';
import { useData } from '../lib/data';
import { int, monthLong } from '../lib/format';

const REPO = 'https://github.com/arjunkadampatil/stackoverflow-trends';

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="card scroll-mt-28 p-4 sm:p-6">
      <h2 id={`${id}-title`} className="text-lg font-bold tracking-tight">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{children}</div>
    </section>
  );
}

export default function Methodology() {
  useTitle('Methodology');
  const { data: meta } = useData('meta');
  const { data: forecasts } = useData('forecasts');
  const { data: network } = useData('network');
  const fc = forecasts ? Object.values(forecasts.tags) : [];
  const beats = fc.filter((f) => f.backtest.beatsBaseline).length;

  return (
    <>
      <PageHeader title="Methodology" description="Where the numbers come from, how they are processed, and what they cannot tell you." />
      <div className="grid grid-cols-1 gap-4">
        <Section id="data" title="Data">
          <p>
            Monthly counts of new questions for {meta ? meta.tags.length : 65} tags, plus the total number of questions on the site, from January 2009
            {meta && <> to {monthLong(meta.through)}, the last complete month</>}. The tags cover languages, web and mobile frameworks, databases, cloud and DevOps tools, and AI and data
            libraries.
          </p>
          <p>
            The history comes from one query on the{' '}
            <a className="link" href="https://data.stackexchange.com/stackoverflow/query/new" rel="noopener" target="_blank">
              Stack Exchange Data Explorer
            </a>{' '}
            (the{' '}
            <a className="link" href={`${REPO}/blob/main/data/sede/monthly_counts.sql`} rel="noopener" target="_blank">
              SQL is in the repository
            </a>
            ), exported as CSV. A scheduled job then adds new months from the{' '}
            <a className="link" href="https://api.stackexchange.com/docs" rel="noopener" target="_blank">
              Stack Exchange API
            </a>
            , respecting its rate limits and caching every response, and opens a pull request with the refreshed data. Spot checks agree: for March 2024 the two sources give 44,703 and
            44,699 questions in total, and 5,825 and 5,824 for python.
          </p>
          <p>
            Everything is computed ahead of time by Python scripts and saved as JSON files. The site is static: nothing runs on a server when you visit.
          </p>
          {meta && meta.warnings.length > 0 && (
            <ul className="list-disc pl-5">
              {meta.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="share" title="Why share, not raw counts">
          <p>
            Stack Overflow grew to over two million questions a year in the mid-2010s and has since shrunk to a small fraction of that. Raw counts mostly show that rise and fall. Share divides
            each tag’s questions by all questions that month, so it shows whether a technology is gaining or losing ground among the questions people still ask.
          </p>
          <p>
            A question can have up to five tags, so shares across tags do not add up to 100%. Counts include only questions that still exist: deleted questions are not counted, which
            lowers older months slightly.
          </p>
        </Section>

        <Section id="growth" title="Growth and the leaderboard">
          <p>
            For each tag: its share of questions over the last 12 months, the same 12 months a year earlier, and three years earlier. The leaderboard ranks tags by compound annual growth of
            share over those three years. A tag is left unranked if it had fewer than 100 questions in the last 12 months or less than four years of history, because at those sizes a few
            questions swing the rate.
          </p>
        </Section>

        <Section id="network" title="Co-occurrence network">
          <p>
            A sample of recent questions: up to 100 of the newest from each tracked tag over the last 12 months
            {network && <> ({int(network.questions)} distinct questions)</>}. Two tags are linked when they appear on the same question. Each tag keeps its two strongest links, and the
            remaining strongest pairs with at least three shared questions are added up to 150 links. Lift compares how often a pair appears together with what you would expect if the tags
            were unrelated. The sample is the newest questions per tag, not a random sample, so it shows what is being asked now.
          </p>
        </Section>

        <Section id="forecast" title="Forecast">
          <p>
            For the 20 tags with the most recent questions: exponential smoothing on the log of monthly share (additive errors, damped trend, 12-month seasonality), fitted on the last 96
            months, forecasting 12 months ahead with 80% and 95% prediction ranges. If that fit fails, a version without seasonality, then a random walk, is used instead.
          </p>
          <p>
            It is backtested over the last 24 months: the model is refitted at each starting point using only earlier data, and its 1 to 12 month forecasts are compared with what happened.
            Error is the mean absolute percentage error (MAPE). The same test is run for two simple rules: repeat the last month, and repeat the same month a year earlier. The model is
            compared with whichever simple rule did better for that tag.
          </p>
          {forecasts && (
            <p className="rounded-card bg-slate-50 p-3 font-medium text-slate-900 dark:bg-slate-800/60 dark:text-white">
              Result: the model beat the better simple rule for {beats} of {fc.length} tags. Model errors range from{' '}
              {Math.min(...fc.map((f) => f.backtest.mape ?? Infinity)).toFixed(1)}% to {Math.max(...fc.map((f) => f.backtest.mape ?? 0)).toFixed(1)}%. Shares have moved sharply and
              unevenly since 2022, which makes them hard to forecast; read the forecasts as a rough range, not a prediction.
            </p>
          )}
        </Section>

        <Section id="chatgpt" title="Before and after ChatGPT">
          <p>
            ChatGPT was released on 30 November 2022. The Insights page compares the 12 months before (November 2021 to October 2022), the 12 months after (December 2022 to November 2023),
            and the latest 12 months. November 2022 itself is left out. This is a description of what changed, not evidence of why: other AI tools, changes to Stack Overflow, and the job
            market all moved over the same period.
          </p>
        </Section>

        <Section id="licence" title="Licence and credits">
          <p>
            Stack Overflow content and data are published under{' '}
            <a className="link" href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener" target="_blank">
              CC BY-SA 4.0
            </a>
            . The derived counts on this site are shared under the same licence. This site is not affiliated with or endorsed by Stack Overflow or Stack Exchange.
          </p>
          <p>
            Built by Arjun Kadam. It grew out of a 2025 data project that charted five tags from a static CSV; that code is kept in the{' '}
            <a className="link" href={`${REPO}/tree/main/legacy`} rel="noopener" target="_blank">
              legacy folder
            </a>{' '}
            with its original history. The code is MIT licensed.
          </p>
        </Section>
      </div>
    </>
  );
}

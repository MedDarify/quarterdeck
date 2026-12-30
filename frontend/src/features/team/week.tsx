import { Face } from "@/components/face";
import { Card } from "@/components/state";
import { count, first } from "@/lib/format";
import type { Person, Work } from "@/lib/types";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** On which days people talk to customers. The darker, the more. */
export function Week({ people, work }: { people: Person[]; work: Work[] }) {
  // Nobody has to see an empty weekend.
  const days = DAYS.map((name, i) => ({ name, i, all: work.reduce((s, w) => s + w.days[i], 0) })).filter((d) => d.i < 5 || d.all > 0);
  const most = Math.max(1, ...work.flatMap((w) => w.days));
  const best = [...days].sort((a, b) => b.all - a.all)[0];
  return (
    <Card title="When people talk to customers" note={best.all ? `Most calls, meetings and emails are on a ${best.name}.` : "Nothing is written down yet."}>
      <div className="mt-4">
        <table className="w-full table-fixed border-separate border-spacing-1">
          <thead>
            <tr className="text-[0.8125rem] text-soft">
              <th className="w-10 sm:w-28">
                <span className="sr-only">Person</span>
              </th>
              {days.map((d) => (
                <th key={d.i} scope="col" className="pb-1 font-normal">
                  <abbr title={d.name} className="no-underline sm:hidden">
                    {d.name.slice(0, 3)}
                  </abbr>
                  <span className="max-sm:hidden">{d.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map((p) => {
              const w = work.find((w) => w.id === p.id);
              return (
                <tr key={p.id}>
                  <th scope="row" className="text-left font-medium">
                    <span className="flex items-center gap-2.5">
                      <Face name={p.name} className="size-8" />
                      <span className="max-sm:sr-only">{first(p.name)}</span>
                    </span>
                  </th>
                  {days.map((d) => {
                    const n = w?.days[d.i] ?? 0;
                    const part = Math.round((n / most) * 100);
                    return (
                      <td
                        key={d.i}
                        title={`${first(p.name)} on a ${d.name}: ${count(n, "talk")}`}
                        className="h-11 rounded-lg text-center text-sm font-medium"
                        style={{ background: n ? `color-mix(in oklab, var(--main) ${12 + part * 0.88}%, var(--sheet))` : "var(--well)", color: n ? "var(--ink)" : "var(--soft)" }}
                      >
                        {n}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

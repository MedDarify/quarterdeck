import { type BaseQueryFn, createApi, type FetchArgs, fetchBaseQuery, type FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { toast } from "sonner";
import type { Problem } from "@/lib/problem";
import type * as T from "@/lib/types";

const raw = fetchBaseQuery({ baseUrl: "/api", credentials: "same-origin" });

function problemOf(e: FetchBaseQueryError): Problem {
  if (typeof e.status !== "number") return { status: 0, message: "No connection. Check your network and try again." };
  const data = e.data as { message?: unknown; field?: unknown } | null | undefined;
  if (typeof data?.message === "string") return { status: e.status, message: data.message, ...(typeof data.field === "string" && { field: data.field }) };
  return { status: e.status, message: e.status >= 500 ? "Quarterdeck does not answer right now. Try again in a moment." : "That did not work. Try again." };
}

/** fetchBaseQuery, with errors turned into words a person can read. */
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, Problem> = async (args, call, extra) => {
  const { data, error, meta } = await raw(args, call, extra);
  if (error?.status === 401 && !/^(start|enter)$/.test(call.endpoint)) call.dispatch(api.util.invalidateTags(["Start"]));
  return error ? { error: problemOf(error), meta } : { data, meta };
};

/** Leaves out empty filters, so the same question always has the same cache entry. */
const get = (url: string, params: Record<string, string | undefined | null> = {}) => ({ url, params: Object.fromEntries(Object.entries(params).filter(([, v]) => v)) });
const send = (method: string) => (url: string, body: unknown = {}) => ({ url, method, body });
const [post, put, del] = ["POST", "PUT", "DELETE"].map(send);

export type Which = { quarter?: string; who?: string };
const tags = ["Start", "Deal", "Lead", "Person", "Notice"] as const;

/**
 * One API for the whole app. A query says which data it shows (providesTags). The server tells every open browser which
 * data has changed, and RTK Query loads what is on the screen again.
 */
export const api = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: tags,
  refetchOnReconnect: true,
  keepUnusedDataFor: 120,
  endpoints: (b) => ({
    samples: b.query<T.Sample[], void>({ query: () => "/samples" }),
    enter: b.mutation<T.Done, T.Enter>({ query: (x) => post("/session", x) }),
    leave: b.mutation<T.Done, void>({ query: () => del("/session") }),
    startAgain: b.mutation<T.Done, void>({ query: () => post("/sample"), invalidatesTags: [...tags] }),
    start: b.query<T.Start, void>({ query: () => "/start", providesTags: ["Start", "Person"], keepUnusedDataFor: 3600 }),

    report: b.query<T.Report, Which>({ query: (w) => get("/report", w), providesTags: ["Deal", "Person"] }),
    deals: b.query<T.Deal[], Which>({ query: (w) => get("/deals", w), providesTags: ["Deal"] }),
    deal: b.query<T.DealPage, string>({ query: (id) => `/deals/${id}`, providesTags: ["Deal"] }),
    addDeal: b.mutation<T.DealPage, T.NewDeal>({ query: (x) => post("/deals", x), invalidatesTags: ["Deal", "Lead"] }),
    changeDeal: b.mutation<T.DealPage, { id: string } & T.ChangeDeal>({
      query: ({ id, ...x }) => put(`/deals/${id}`, x),
      invalidatesTags: ["Deal"],
    }),
    moveDeal: b.mutation<T.DealPage, { id: string } & T.MoveDeal>({
      query: ({ id, ...x }) => post(`/deals/${id}/stage`, x),
      // The card is in its new place at once. It goes back when the server says no.
      async onQueryStarted({ id, to }, { dispatch, queryFulfilled, getState }) {
        const places = api.util.selectInvalidatedBy(getState(), ["Deal"]).filter((e) => e.endpointName === "deals");
        const done = places.map((e) => dispatch(api.util.updateQueryData("deals", e.originalArgs as Which, (all) => void all.filter((d) => d.id === id).forEach((d) => (d.stage = to)))));
        await queryFulfilled.catch(() => done.forEach((d) => d.undo()));
      },
      invalidatesTags: ["Deal"],
    }),
    logDeal: b.mutation<T.DealPage, { id: string } & T.NewDoing>({ query: ({ id, ...x }) => post(`/deals/${id}/doings`, x), invalidatesTags: ["Deal"] }),
    watchDeal: b.mutation<T.DealPage, { id: string; on: boolean }>({ query: ({ id, on }) => put(`/deals/${id}/watch`, { on }), invalidatesTags: ["Deal"] }),

    leads: b.query<T.Lead[], void>({ query: () => "/leads", providesTags: ["Lead"] }),
    lead: b.query<T.LeadPage, string>({ query: (id) => `/leads/${id}`, providesTags: ["Lead"] }),
    addLead: b.mutation<T.LeadPage, T.NewLead>({ query: (x) => post("/leads", x), invalidatesTags: ["Lead"] }),
    handOut: b.mutation<T.Owner[], T.Owner[]>({ query: (x) => put("/leads/owners", x), invalidatesTags: ["Lead"] }),
    logLead: b.mutation<T.LeadPage, { id: string } & T.LeadDoing>({ query: ({ id, ...x }) => post(`/leads/${id}/doings`, x), invalidatesTags: ["Lead"] }),
    dropLead: b.mutation<T.LeadPage, { id: string } & T.DropLead>({ query: ({ id, ...x }) => post(`/leads/${id}/drop`, x), invalidatesTags: ["Lead"] }),

    work: b.query<T.Work[], Which>({ query: (w) => get("/people/work", w), providesTags: ["Deal", "Lead"] }),
    statement: b.query<T.Statement, { id: string; quarter?: string }>({ query: ({ id, quarter }) => get(`/people/${id}/statement`, { quarter }), providesTags: ["Deal", "Person"] }),
    agree: b.mutation<T.Done, { id: string } & T.Quota>({ query: ({ id, ...x }) => put(`/people/${id}/quota`, x), invalidatesTags: ["Person"] }),
    addPerson: b.mutation<T.FirstPassword, T.NewPerson>({ query: (x) => post("/people", x), invalidatesTags: ["Person"] }),

    paper: b.query<T.Paper, { kind: string; about: Record<string, string | undefined> }>({
      query: ({ kind, about }) => get(`/papers/${kind}`, about),
      providesTags: ["Deal", "Lead", "Person"],
    }),
    search: b.query<T.Hits, string>({ query: (q) => get("/search", { q }), providesTags: ["Deal", "Lead", "Person"] }),
    notices: b.query<T.Notice[], void>({ query: () => "/notices", providesTags: ["Notice"] }),
    seen: b.mutation<T.Done, void>({ query: () => post("/notices/read"), invalidatesTags: ["Notice"] }),
  }),
});

export const {
  useSamplesQuery,
  useEnterMutation,
  useLeaveMutation,
  useStartAgainMutation,
  useStartQuery,
  useReportQuery,
  useDealsQuery,
  useDealQuery,
  useAddDealMutation,
  useChangeDealMutation,
  useMoveDealMutation,
  useLogDealMutation,
  useWatchDealMutation,
  useLeadsQuery,
  useLeadQuery,
  useAddLeadMutation,
  useHandOutMutation,
  useLogLeadMutation,
  useDropLeadMutation,
  useWorkQuery,
  useStatementQuery,
  useAgreeMutation,
  useAddPersonMutation,
  usePaperQuery,
  useSearchQuery,
  useNoticesQuery,
  useSeenMutation,
} = api;

/** Listens as long as the app is open. Gives back how to stop. */
export function listen(dispatch: (a: ReturnType<typeof api.util.invalidateTags>) => unknown, go: (link: string) => void) {
  const line = new EventSource("/api/live");
  const again = () => dispatch(api.util.invalidateTags(["Deal", "Lead", "Person", "Notice"]));
  let lost = false;
  line.onopen = () => {
    if (lost) again(); // something may have happened while the line was cut
    lost = false;
  };
  line.onerror = () => void (lost = true);
  line.addEventListener("missed", again);
  line.onmessage = ({ data }) => {
    const n = JSON.parse(data as string) as T.News;
    dispatch(api.util.invalidateTags(n.tags));
    if (n.title) toast(n.title, { description: n.text, ...(n.link && { action: { label: "Open", onClick: () => go(n.link!) } }) });
  };
  return () => line.close();
}

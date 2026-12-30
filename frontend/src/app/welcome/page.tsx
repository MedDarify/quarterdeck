import { Welcome } from "@/features/welcome";

/** What people see at "/" before they sign in. proxy.ts puts it there. */
export default function Page() {
  return <Welcome />;
}

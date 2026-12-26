"use client";

import { api } from "@/lib/api";
import { useAction } from "@/lib/use-action";

/** Local development only (see isDemoEnabled), so it isn't translated. */
export function DemoPeople({ people }: { people: { id: string; name: string; role: string }[] }) {
  const [pending, run] = useAction();
  const post = (userId: string | null) =>
    run(async () => {
      await api("POST", "/api/demo", { userId });
      window.location.assign("/");
    });
  return (
    <div className="flex flex-wrap gap-2">
      {people.map((person) => (
        <button
          key={person.id}
          type="button"
          disabled={pending}
          className="btn btn-alt btn-sm"
          onClick={() => post(person.id)}
        >
          {person.name} ({person.role})
        </button>
      ))}
      <button type="button" disabled={pending} className="btn btn-sm" onClick={() => post(null)}>
        Reset data
      </button>
    </div>
  );
}

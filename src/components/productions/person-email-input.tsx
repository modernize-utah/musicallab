"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { personLabel, type ProductionPerson } from "@/hooks/use-production-people";

/** An email field that suggests people the production already knows. */
export function PersonEmailInput({
  people,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type" | "list"> & { people: ProductionPerson[] }) {
  const listId = useId();
  return (
    <>
      <Input type="email" autoComplete="off" list={listId} {...props} />
      <datalist id={listId}>
        {people
          .filter((person) => person.email)
          .map((person) => (
            <option key={person.userId} value={person.email}>
              {personLabel(person)}
            </option>
          ))}
      </datalist>
    </>
  );
}

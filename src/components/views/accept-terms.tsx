"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField } from "@/components/common/form-field";
import { apiFetch } from "@/lib/api";

export function AcceptTerms({ slug }: { slug: string }) {
  const [companyName, setCompanyName] = useState("");
  const [companyError, setCompanyError] = useState<string | null>(null);
  const accept = useMutation({
    mutationFn: () =>
      apiFetch<{ license: { id: string; status: string } }>(`/api/bff/catalog/${slug}/licenses`, { body: { companyName } }),
    onSuccess: ({ license }) => {
      window.location.assign(
        license.status === "awaiting_payment"
          ? `/payments/return?purpose=license_fee&localId=${license.id}`
          : `/app/productions/${license.id}`,
      );
    },
  });
  const pending = accept.isPending || accept.isSuccess;
  const fieldError = companyError ?? (accept.error instanceof Error && accept.error.message === "Name the company" ? accept.error.message : null);

  return (
    <form
      className="flex max-w-sm flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!companyName.trim()) {
          setCompanyError("Name the company");
          return;
        }
        setCompanyError(null);
        accept.mutate();
      }}
    >
      <FormField label="Company name" description="The theater company producing the show." error={fieldError}>
        {(field) => (
          <Input
            {...field}
            value={companyName}
            onChange={(event) => {
              setCompanyName(event.target.value);
              setCompanyError(null);
            }}
          />
        )}
      </FormField>
      {fieldError ? null : <FormError error={accept.error} />}
      <Button type="submit" className="w-fit" disabled={pending}>
        {pending ? "Accepting…" : "Accept terms"}
      </Button>
    </form>
  );
}

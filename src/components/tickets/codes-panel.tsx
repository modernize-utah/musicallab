"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageSection } from "@/components/common/page";
import { personLabel, type ProductionPerson } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";

export function CodesPanel({ licenseId, people }: { licenseId: string; people: ProductionPerson[] }) {
  const [memberId, setMemberId] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [discountCode, setDiscountCode] = useState("");
  const [percent, setPercent] = useState("10");

  const referral = useMutation({
    mutationFn: () => apiFetch(`/api/bff/productions/${licenseId}/referral-codes`, { body: { userId: memberId, code: referralCode } }),
    onSuccess: () => toast.success("Referral code saved"),
  });
  const discount = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/productions/${licenseId}/discount-codes`, {
        body: { code: discountCode, percent: Number(percent), amountCents: null },
      }),
    onSuccess: () => toast.success("Discount code saved"),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PageSection title="Referral code" description="Sales with this code count toward a member on the sellers board.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            referral.mutate();
          }}
        >
          <FormField label="Member">
            {(field) => (
              <NativeSelect {...field} required value={memberId} onChange={(event) => setMemberId(event.target.value)}>
                <option value="">Choose a member</option>
                {people.map((person) => (
                  <option key={person.userId} value={person.userId}>
                    {personLabel(person)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField label="Referral code">
            {(field) => <Input {...field} required value={referralCode} onChange={(event) => setReferralCode(event.target.value)} />}
          </FormField>
          <FormError error={referral.error} />
          <FormStatus message={referral.isSuccess ? "Referral code saved." : null} />
          <Button type="submit" className="w-fit" disabled={referral.isPending}>
            Add referral code
          </Button>
        </form>
      </PageSection>
      <PageSection title="Discount code" description="Takes a percentage off the order.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            discount.mutate();
          }}
        >
          <FormField label="Discount code">
            {(field) => <Input {...field} required value={discountCode} onChange={(event) => setDiscountCode(event.target.value)} />}
          </FormField>
          <FormField label="Percent off">
            {(field) => (
              <Input {...field} type="number" min={1} max={100} step={1} required value={percent} onChange={(event) => setPercent(event.target.value)} />
            )}
          </FormField>
          <FormError error={discount.error} />
          <FormStatus message={discount.isSuccess ? "Discount code saved." : null} />
          <Button type="submit" className="w-fit" disabled={discount.isPending}>
            Add discount code
          </Button>
        </form>
      </PageSection>
    </div>
  );
}

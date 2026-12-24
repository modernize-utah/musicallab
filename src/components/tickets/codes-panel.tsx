"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageSection } from "@/components/common/page";
import { FormReveal } from "@/components/common/form-reveal";
import { useUnsavedField } from "@/components/common/unsaved-draft";
import { personLabel, type ProductionPerson } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";

function fieldError(error: unknown) {
  return error instanceof Error && error.message === "That code is already in use" ? error.message : null;
}

export function CodesPanel({
  licenseId,
  people,
  canManage,
}: {
  licenseId: string;
  people: ProductionPerson[];
  canManage: boolean;
}) {
  const [memberId, setMemberId] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [discountCode, setDiscountCode] = useState("");
  const [percent, setPercent] = useState("10");
  const [savedReferral, setSavedReferral] = useState("");
  const [savedDiscount, setSavedDiscount] = useState("");
  // Fields keep their values after a save, so only a change from the last saved code is a draft.
  const [savedReferralForm, setSavedReferralForm] = useState({ memberId: "", code: "" });
  const [savedDiscountForm, setSavedDiscountForm] = useState({ code: "", percent: "10" });
  const [referralOpen, setReferralOpen] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  useUnsavedField(
    "referral-code",
    canManage && (memberId !== savedReferralForm.memberId || referralCode !== savedReferralForm.code),
  );
  useUnsavedField(
    "discount-code",
    canManage && (discountCode !== savedDiscountForm.code || percent !== savedDiscountForm.percent),
  );

  const referral = useMutation({
    mutationFn: () => apiFetch(`/api/bff/productions/${licenseId}/referral-codes`, { body: { userId: memberId, code: referralCode } }),
    onSuccess: () => {
      setSavedReferral(referralCode.trim().toUpperCase());
      setSavedReferralForm({ memberId, code: referralCode });
      toast.success("Referral code saved");
    },
  });
  const discount = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/productions/${licenseId}/discount-codes`, {
        body: { code: discountCode, percent: Number(percent), amountCents: null },
      }),
    onSuccess: () => {
      setSavedDiscount(discountCode.trim().toUpperCase());
      setSavedDiscountForm({ code: discountCode, percent });
      toast.success("Discount code saved");
    },
  });

  if (!canManage) {
    return (
      <PageSection title="Codes" description="Referral and discount codes are created by production staff.">
        <p className="text-sm text-muted-foreground">Only production staff can add codes. Ask a manager if you need a referral code.</p>
      </PageSection>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PageSection title="Referral code" description="Sales with this code count toward a member on the sellers board. Copy the code now; this screen cannot list it later.">
        <FormReveal label="Add a referral code" open={referralOpen} onOpen={() => setReferralOpen(true)}>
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
          <FormField label="Referral code" error={fieldError(referral.error)}>
            {(field) => <Input {...field} required value={referralCode} onChange={(event) => setReferralCode(event.target.value)} />}
          </FormField>
          {fieldError(referral.error) ? null : <FormError error={referral.error} />}
          <FormStatus message={referral.isSuccess ? "Referral code saved." : null} />
          {savedReferral ? (
            <p className="text-sm">
              Code {savedReferral}.{" "}
              <Button type="button" variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(savedReferral)}>
                Copy code
              </Button>
            </p>
          ) : null}
          <Button type="submit" className="w-fit" disabled={referral.isPending}>
            Add referral code
          </Button>
        </form>
        </FormReveal>
      </PageSection>
      <PageSection title="Discount code" description="Takes a percentage off the order. Copy the code now; this screen cannot list it later.">
        <FormReveal label="Add a discount code" open={discountOpen} onOpen={() => setDiscountOpen(true)}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            discount.mutate();
          }}
        >
          <FormField label="Discount code" error={fieldError(discount.error)}>
            {(field) => <Input {...field} required value={discountCode} onChange={(event) => setDiscountCode(event.target.value)} />}
          </FormField>
          <FormField label="Percent off">
            {(field) => (
              <Input {...field} type="number" min={1} max={100} step={1} required value={percent} onChange={(event) => setPercent(event.target.value)} />
            )}
          </FormField>
          {fieldError(discount.error) ? null : <FormError error={discount.error} />}
          <FormStatus message={discount.isSuccess ? "Discount code saved." : null} />
          {savedDiscount ? (
            <p className="text-sm">
              Code {savedDiscount}.{" "}
              <Button type="button" variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(savedDiscount)}>
                Copy code
              </Button>
            </p>
          ) : null}
          <Button type="submit" className="w-fit" disabled={discount.isPending}>
            Add discount code
          </Button>
        </form>
        </FormReveal>
      </PageSection>
    </div>
  );
}

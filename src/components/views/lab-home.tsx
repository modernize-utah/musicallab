"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FormError, FormStatus } from "@/components/common/form-field";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, LoadingState, QueryState } from "@/components/common/states";
import { useState } from "react";
import { useCompanies } from "@/hooks/use-companies";
import { usePlatformMe } from "@/hooks/use-platform";
import { CompanySwitchConfirm } from "@/components/layout/company-switch-confirm";
import { useUiStore } from "@/stores/ui-store";

const nextActions = [
  { href: "/app/pitches", label: "Create a pitch", description: "Start a premise or full storyline." },
  { href: "/app/lab-projects", label: "Open lab projects", description: "Continue sponsored musicals." },
  { href: "/app/productions", label: "Open productions", description: "Run a licensed school show." },
] as const;

export function LabHome() {
  const membership = usePlatformMe();
  const companies = useCompanies();
  const tenantDraftDirty = useUiStore((state) => state.tenantDraftDirty);
  const setTenantDraftDirty = useUiStore((state) => state.setTenantDraftDirty);
  const [pendingSwitch, setPendingSwitch] = useState<{ id: string; name: string } | null>(null);

  return (
    <PageContainer>
      <PageHeader title="Musical Lab" description="You are a member of Musical Lab." />

      <nav aria-label="Next actions" className="grid gap-3 sm:grid-cols-3">
        {nextActions.map((action, index) => (
          <Button
            key={action.href}
            variant={index === 0 ? "default" : "outline"}
            className="h-auto min-h-11 flex-col items-start gap-1 whitespace-normal px-4 py-3 text-left"
            asChild
          >
            <Link href={action.href}>
              <span className="font-medium">{action.label}</span>
              <span className={`text-xs font-normal ${index === 0 ? "text-primary-foreground" : "text-muted-foreground"}`}>
                {action.description}
              </span>
            </Link>
          </Button>
        ))}
      </nav>

      <FormError error={membership.error} />

      {membership.data?.role === "staff" ? (
        <section aria-label="Staff" className="rounded-lg border border-border p-4">
          <h2 className="text-base font-medium">Staff</h2>
          <p className="mt-1 text-sm text-muted-foreground">You can read every pitch and decide sponsorship.</p>
          <p className="mt-3">
            <Button variant="outline" asChild>
              <Link href="/app/staff/pitches">Pitch queue</Link>
            </Button>
          </p>
        </section>
      ) : null}

      <PageSection
        title="Companies"
        description="Switch the active company. A producer company is created when a license is accepted. You can also switch from the header."
      >
        <QueryState
          query={companies}
          loading={<LoadingState label="Loading companies…" />}
          empty={<EmptyState title="No companies yet" description="Accept a production license to create a producer company." />}
          isEmpty={(data) => data.communities.length === 0}
        >
          {(data) => (
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {data.communities.map((company) => {
                const active = company.id === data.activeTenantId;
                return (
                  <li key={company.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate font-medium">{company.name}</span>
                      {active ? <span className="text-xs text-muted-foreground">Active</span> : null}
                    </span>
                    {active ? null : (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={companies.activate.isPending}
                        onClick={() => {
                          if (tenantDraftDirty) {
                            setPendingSwitch({ id: company.id, name: company.name });
                            return;
                          }
                          companies.activate.mutate(company.id);
                        }}
                      >
                        Use {company.name}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </QueryState>
        <FormStatus message={companies.activate.isPending ? "Switching company…" : null} />
        <FormError error={companies.activate.error} />
        <CompanySwitchConfirm
          open={pendingSwitch !== null}
          companyName={pendingSwitch?.name ?? "the other company"}
          onStay={() => setPendingSwitch(null)}
          onDiscard={() => {
            const next = pendingSwitch;
            setPendingSwitch(null);
            setTenantDraftDirty(false);
            if (next) companies.activate.mutate(next.id);
          }}
        />
      </PageSection>
    </PageContainer>
  );
}

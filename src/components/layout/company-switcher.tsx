"use client";

import { Building2Icon, CheckIcon } from "lucide-react";
import { useState } from "react";
import { useCompanies } from "@/hooks/use-companies";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FormError, FormStatus } from "@/components/common/form-field";
import { LoadingState } from "@/components/common/states";
import { CompanySwitchConfirm } from "@/components/layout/company-switch-confirm";
import { useUiStore } from "@/stores/ui-store";

export function CompanySwitcher() {
  const { companies, activeTenantId, activate, isPending, isError, error } = useCompanies();
  const tenantDraftDirty = useUiStore((state) => state.tenantDraftDirty);
  const setTenantDraftDirty = useUiStore((state) => state.setTenantDraftDirty);
  const [pendingSwitch, setPendingSwitch] = useState<{ id: string; name: string } | null>(null);
  const active = companies.find((company) => company.id === activeTenantId) ?? companies[0];
  const label = active?.name ?? "Company";

  function requestSwitch(company: { id: string; name: string }) {
    if (tenantDraftDirty) {
      setPendingSwitch(company);
      return;
    }
    activate.mutate(company.id);
  }

  if (isPending && !active) {
    return <LoadingState label="Loading company…" rows={1} className="w-36" />;
  }

  if (!companies.length) {
    return null;
  }

  return (
    <div className="flex min-w-0 flex-col items-end gap-1">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-w-[min(14rem,100%)] min-w-0 gap-2"
            aria-label={`Company: ${label}`}
            disabled={activate.isPending}
          >
            <Building2Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Active company</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {companies.map((company) => {
            const current = company.id === activeTenantId;
            return (
              <DropdownMenuItem
                key={company.id}
                disabled={current || activate.isPending}
                onSelect={() => {
                  if (!current) requestSwitch(company);
                }}
              >
                <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                  <span className="truncate">{current ? company.name : `Use ${company.name}`}</span>
                  {current ? <CheckIcon className="size-4 shrink-0" aria-hidden="true" /> : null}
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <FormStatus message={activate.isPending ? "Switching company…" : null} className="text-xs" />
      <FormError error={activate.error ?? (isError ? error : null)} className="text-xs" />
      <CompanySwitchConfirm
        open={pendingSwitch !== null}
        companyName={pendingSwitch?.name ?? "the other company"}
        onStay={() => setPendingSwitch(null)}
        onDiscard={() => {
          const next = pendingSwitch;
          setPendingSwitch(null);
          setTenantDraftDirty(false);
          if (next) activate.mutate(next.id);
        }}
      />
    </div>
  );
}

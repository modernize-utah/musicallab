"use client";

import { useState } from "react";
import { useTenantDraftDirty } from "@/hooks/use-tenant-draft-dirty";
import { useBrand, useSaveBrand } from "@/hooks/use-brand";
import { meetsTextContrast, normalizeHex, type TenantBrand } from "@/lib/brand";
import { ErrorState, LoadingState } from "@/components/common/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormStatus } from "@/components/common/form-field";
import { PageContainer, PageHeader } from "@/components/common/page";

const emptyBrand: TenantBrand = {
  name: "",
  slug: "",
  primary: "#18181b",
  foreground: "#fafafa",
  radius: "0.625rem",
  logoUrl: null,
};

export function SettingsView() {
  const brand = useBrand();

  if (brand.isLoading) {
    return (
      <PageContainer size="narrow">
        <LoadingState label="Loading branding…" rows={4} />
      </PageContainer>
    );
  }
  if (brand.isError || !brand.data) {
    return (
      <PageContainer size="narrow">
        <PageHeader title="Settings" description="Branding stays as it was saved until it can be loaded." />
        <ErrorState error={brand.error ?? new Error("Branding could not be loaded")} retry={() => void brand.refetch()} />
      </PageContainer>
    );
  }

  const initial = brand.data.brand ?? emptyBrand;
  return <BrandForm key={`${initial.slug}:${initial.name}`} initial={initial} />;
}

function BrandForm({ initial }: { initial: TenantBrand }) {
  const save = useSaveBrand();
  const [primary, setPrimary] = useState(initial.primary);
  const [foreground, setForeground] = useState(initial.foreground);
  const [radius, setRadius] = useState(initial.radius);
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl ?? "");
  const dirty =
    name !== initial.name ||
    slug !== initial.slug ||
    primary !== initial.primary ||
    foreground !== initial.foreground ||
    radius !== initial.radius ||
    logoUrl !== (initial.logoUrl ?? "");
  useTenantDraftDirty(dirty);
  const primaryHex = normalizeHex(primary);
  const foregroundHex = normalizeHex(foreground);
  const hexOk = Boolean(primaryHex && foregroundHex);
  const contrastOk = hexOk && meetsTextContrast(foregroundHex ?? foreground, primaryHex ?? primary);
  const colorError = !hexOk ? "Enter hex colors such as #18181b." : contrastOk ? null : "Contrast is too low for text.";

  return (
    <PageContainer size="narrow">
      <PageHeader title="Settings" description="Your organization's name, slug, logo, and colors. Colors replace the primary tokens in light and dark mode." />
      <Card>
        <CardHeader>
          <CardTitle>Color pair</CardTitle>
          <CardDescription>Text on the primary color must meet WCAG AA contrast.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate({
                name,
                slug,
                primary,
                foreground,
                radius,
                logoUrl: logoUrl || null,
              });
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="brand-name">Name</Label>
              <Input id="brand-name" value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="brand-slug">Slug</Label>
              <Input id="brand-slug" value={slug} onChange={(event) => setSlug(event.target.value)} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="brand-primary">Primary</Label>
                <Input
                  id="brand-primary"
                  value={primary}
                  onChange={(event) => setPrimary(event.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="brand-foreground">Foreground</Label>
                <Input
                  id="brand-foreground"
                  value={foreground}
                  onChange={(event) => setForeground(event.target.value)}
                  required
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="brand-radius">Radius</Label>
              <Input id="brand-radius" value={radius} onChange={(event) => setRadius(event.target.value)} required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="brand-logo">Logo URL</Label>
              <Input
                id="brand-logo"
                type="url"
                value={logoUrl}
                onChange={(event) => setLogoUrl(event.target.value)}
                placeholder="https://"
              />
            </div>
            <p className="rounded-lg px-3 py-2 text-sm" style={{ background: primaryHex ?? "#18181b", color: foregroundHex ?? "#fafafa" }}>
              {colorError ?? "Contrast passes AA."}
            </p>
            {save.isError ? (
              <Alert variant="destructive">
                <AlertTitle>Could not save branding</AlertTitle>
                <AlertDescription>{save.error.message}</AlertDescription>
              </Alert>
            ) : null}
            <FormStatus message={save.isSuccess ? "Branding saved." : null} />
            <Button type="submit" disabled={save.isPending || !hexOk || !contrastOk}>
              {save.isPending ? "Saving" : "Save branding"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </PageContainer>
  );
}

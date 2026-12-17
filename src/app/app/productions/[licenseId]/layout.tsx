import { ProductionNav } from "@/components/layout/section-nav";

export default function ProductionLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ProductionNav />
      {children}
    </>
  );
}
